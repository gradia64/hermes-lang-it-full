#!/usr/bin/env node
/** Generate locales/it.desktop.yaml from the fork's typed Italian desktop
 *  catalog (apps/desktop/src/i18n/it.ts). Run from the pack repo with the
 *  hermes-agent checkout path as $HERMES_SRC (default: sibling directory).
 *
 *  Pack format rules (mirrors `hermes plugins validate`): text-only leaves;
 *  functions become positional `{0}` templates; array leaves (composer
 *  placeholder rotations, intro personalities) cannot ship and are skipped. */
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const src = process.env.HERMES_SRC || resolve('..', 'gradia-desktop-it')
const desktop = resolve(src, 'apps/desktop')
// js-yaml resolves from the hermes-agent checkout (the pack repo ships no node_modules).
const require = createRequire(resolve(src, 'package.json'))
const yaml = require('js-yaml')

// Bundle the TS catalog with the checkout's own toolchain. String-concat only:
// the entry below cannot contain template literals (it is itself a template).
const itPath = JSON.stringify(resolve(desktop, 'src/i18n/it.ts'))
const redesignPath = JSON.stringify(resolve(desktop, 'src/i18n/redesign-copy-keys.ts'))
const entry = [
  "import { itOverrides } from " + itPath,
  "import { REDESIGN_COPY_MODULES } from " + redesignPath,
  "const flat = (obj, prefix = '') => {",
  "  const out = []",
  "  for (const [k, v] of Object.entries(obj)) {",
  "    const p = prefix ? prefix + '.' + k : k",
  "    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flat(v, p))",
  "    else out.push([p, v])",
  "  }",
  "  return out",
  "}",
  "const leaves = {}",
  "for (const [path, value] of flat(itOverrides)) {",
  "  if (path.startsWith('intro.')) continue // display-only, lives in the app",
  "  if (typeof value === 'function') {",
  "    const probes = Array.from({ length: Math.max(value.length, 1) }, (_, i) => '\\u00A7' + i + '\\u00A7')",
  "    const out = value(...probes)",
  "    // A function that returns a non-string (e.g. sidebar.projects.branchOff",
  "    // returns {before, after} for styled-span word order) cannot ship: the",
  "    // pack layer would string-ify to '[object Object]' or, as a nested",
  "    // object, replace the function and break the consumer's call. Omit it",
  "    // so the English fallback wins.",
  "    if (typeof out !== 'string') continue",
  "    leaves[path] = out.replace(/\\u00A7(\\d+)\\u00A7/g, (_, i) => '{' + i + '}')",
  "  } else if (Array.isArray(value)) {",
  "    continue // the pack format is text-only; arrays fall back to English",
  "  } else {",
  "    leaves[path] = String(value)",
  "  }",
  "}",
  "// The redesigned shell's copy modules: what the fork's Italian dictionary says differently",
  "// from English, under redesign.<namespace>. Tuple slots are keys of their own (rows.0).",
  "const leaf = (value) => {",
  "  if (typeof value !== 'function') return String(value)",
  "  // A `{0}` string from the fork's dictionary reaches here as a `(...args)` formatter, whose length is 0:",
  "  // probe more slots than any template has, or every value after the first comes out empty.",
  "  const probes = Array.from({ length: value.length || 10 }, (_, i) => '\\u00A7' + i + '\\u00A7')",
  "  const out = value(...probes)",
  "  // A branch that drops an argument (on/off, a missing amount) cannot become one template: English wins.",
  "  if (typeof out !== 'string' || probes.slice(0, value.length).some(probe => !out.includes(probe))) return undefined",
  "  return out.replace(/\\u00A7(\\d+)\\u00A7/g, (_, i) => '{' + i + '}')",
  "}",
  "const differs = (it, en, path) => {",
  "  if (en && typeof en === 'object') {",
  "    for (const key of Object.keys(en)) differs(it?.[key], en[key], path + '.' + key)",
  "    return",
  "  }",
  "  const mine = leaf(it)",
  "  if (mine !== undefined && mine !== leaf(en)) leaves[path] = mine",
  "}",
  "for (const module of REDESIGN_COPY_MODULES) differs(module('it'), module.english, 'redesign.' + module.namespace)",
  "console.log(JSON.stringify(leaves))"
].join('\n')
const tmpIn = resolve('scripts/.gen-entry.mjs')
writeFileSync(tmpIn, entry)
const tmpOut = resolve('scripts/.gen-bundle.mjs')
execFileSync('npx', ['esbuild', tmpIn, '--bundle', '--format=esm', '--platform=node',
  '--alias:@=' + resolve(desktop, 'src'), '--outfile=' + tmpOut, '--log-level=error'],
  { cwd: desktop, stdio: 'inherit' })
const leaves = JSON.parse(execFileSync('node', [tmpOut], { encoding: 'utf8' }))

// Copy whose function picks a branch the pack cannot see (on/off, a missing amount) is skipped above.
// These say less than the fork's Italian but hold for every branch, so the pack still reads in Italian.
const BRANCH_FREE = {
  'redesign.agentOverview.bulkDone': 'Elementi modificati: {0}',
  'redesign.cloudMachines.disconnectConfirmDesc':
    '“{0}” verrà disconnessa da questa app. Hermes non la riaggiungerà da solo e puoi riconnetterla qui quando vuoi. Il tuo account Nous resta connesso.',
  'redesign.cloudMachines.disconnectHandSavedDesc':
    '“{0}” verrà rimossa da questa app. Il tuo account Nous resta connesso.',
  'redesign.cloudMachines.errors.insufficient_balance':
    'Il saldo è troppo basso per avviare una macchina. Aggiungi crediti su Nous Portal, poi riprova.',
  'redesign.library.range': '{0}–{1} di {2}'
}
for (const [path, value] of Object.entries(BRANCH_FREE)) {
  if (path in leaves) throw new Error(path + ' is generated now: drop it from BRANCH_FREE')
  leaves[path] = value
}
const broken = Object.keys(leaves).filter(path => /\bNaN\b|\bundefined\b|\[object /.test(leaves[path]))
if (broken.length) throw new Error('probe text leaked into: ' + broken.join(', '))

// dot keys → nested document, matching the bundled locales' shape.
const nest = (doc, path, value) => {
  const parts = path.split('.')
  let node = doc
  while (parts.length > 1) {
    node = node[parts[0]] ??= {}
    parts.shift()
  }
  node[parts[0]] = value
}
const doc = {}
for (const [path, value] of Object.entries(leaves).sort()) nest(doc, path, value)
mkdirSync('locales', { recursive: true })
const out = yaml.dump(doc, { lineWidth: -1, noRefs: true, quotingType: '"' })
writeFileSync('locales/it.desktop.yaml', out + '\n')
console.error('locales/it.desktop.yaml: ' + Object.keys(leaves).length + ' keys')
