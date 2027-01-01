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
const enPath = JSON.stringify(resolve(desktop, 'src/i18n/en.ts'))
const itPath = JSON.stringify(resolve(desktop, 'src/i18n/it.ts'))
const redesignPath = JSON.stringify(resolve(desktop, 'src/i18n/redesign-copy-keys.ts'))
const entry = [
  "import { en } from " + enPath,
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
  "// Paths whose one template would state a branch as fact: an argument only picks the wording (on/off),",
  "// or the template lost a value English prints ('search' | 'extract').",
  "const branchy = []",
  "const call = (fn, args) => { try { return fn(...args) } catch { return undefined } }",
  "const picks = (fn, probes) => probes.some((_, i) => {",
  "  const [on, off] = [true, false].map(flag => call(fn, probes.map((probe, j) => (j === i ? flag : probe))))",
  "  return typeof on === 'string' && typeof off === 'string' && on !== off && !/true/.test(on) && !/false/.test(off)",
  "})",
  "const loses = (path, probes, out) => {",
  "  const fn = path.split('.').reduce((node, key) => node?.[key], en)",
  "  const source = typeof fn === 'function' ? call(fn, probes) : undefined",
  "  return typeof source === 'string' && probes.some(probe => source.includes(probe) && !out.includes(probe))",
  "}",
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
  "    if (picks(value, probes) || loses(path, probes, out)) branchy.push(path)",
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
  "console.log(JSON.stringify({ branchy, leaves }))"
].join('\n')
const tmpIn = resolve('scripts/.gen-entry.mjs')
writeFileSync(tmpIn, entry)
const tmpOut = resolve('scripts/.gen-bundle.mjs')
execFileSync('npx', ['esbuild', tmpIn, '--bundle', '--format=esm', '--platform=node',
  '--alias:@=' + resolve(desktop, 'src'), '--outfile=' + tmpOut, '--log-level=error'],
  { cwd: desktop, stdio: 'inherit' })
const { branchy, leaves } = JSON.parse(execFileSync('node', [tmpOut], { encoding: 'utf8' }))

// Copy whose function picks a branch the pack cannot see (on/off, a missing amount).
// These say less than the fork's Italian but hold for every branch, so the pack still reads in Italian.
// `null` ships nothing: the state is the message, and the English function still tells it right.
const BRANCH_FREE = {
  'assistant.thread.errorCodes.local_model_not_found.title': 'Modello locale non trovato su questo computer: {1}',
  'boot.errors.gatewayStopped': 'Hermes è fermo sulla macchina {0}',
  'commandCenter.pets.toggleFailed': 'Impossibile attivare o disattivare la mascotte.',
  'composer.voiceAccessNous': 'Crediti Nous: serve un account Nous a pagamento',
  'desktop.yoloSystem': null,
  'notifications.voice.authFallbackToNous': 'Questa chiamata {0} usa i tuoi crediti Nous (a pagamento al secondo).',
  'notifications.voice.subscriptionRefused':
    '{0} non si è avviato con il tuo piano {1}: la franchigia vocale è esaurita o la voce non è inclusa. Per continuare a parlare serve una chiave API di {2}.',
  'promptNotices.sessionCommands.titleSet': 'Titolo della sessione impostato: {0}',
  'redesign.agentOverview.bulkDone': 'Elementi modificati: {0}',
  'redesign.cloudMachines.disconnectConfirmDesc':
    '“{0}” verrà disconnessa da questa app. Hermes non la riaggiungerà da solo e puoi riconnetterla qui quando vuoi. Il tuo account Nous resta connesso.',
  'redesign.cloudMachines.disconnectHandSavedDesc':
    '“{0}” verrà rimossa da questa app. Il tuo account Nous resta connesso.',
  'redesign.cloudMachines.errors.insufficient_balance':
    'Il saldo è troppo basso per avviare una macchina. Aggiungi crediti su Nous Portal, poi riprova.',
  'redesign.library.range': '{0}–{1} di {2}',
  'redesign.voiceKinds.gptTerms':
    'Accesso ChatGPT o chiave API OpenAI ($0.05/min per la voce). Dove disponibile, anche accesso Nous a pagamento (crediti addebitati al secondo).',
  'settings.model.moaReferenceToggle': 'Attiva o disattiva il riferimento {1}',
  'settings.plugins.installModal.skillsReady': 'Skill pronte: {0}',
  // Wording by BTekV4 (#3).
  'settings.toolsets.webCapabilitySelectedMessage': '{0} ora gestisce la funzione web selezionata.',
  'rightSidebar.terminalExitedBody':
    'Shell terminata. Premi Invio per avviarne una nuova; l’output precedente resta disponibile.',
  'sidebar.projects.toggle': 'Mostra o nascondi le sessioni di {0}',
  'skills.hub.installBlockedMessage':
    'L’analisi di sicurezza ha segnalato pattern di rischio da esaminare. Leggi l’analisi prima di decidere se ti fidi dell’autore.',
  'skills.toggleToolset': 'Attiva o disattiva il set di strumenti {0}',
  // The count of new folders is the warning: reverting deletes them with everything inside.
  'statusStack.coding.revertAllCount':
    'Modifiche che verranno scartate: {0}. Nuove cartelle eliminate con tutto il contenuto: {1}.',
  'ui.sidebar.toggle': 'Mostra o nascondi la barra laterale',
  'webhooks.toggleFailed': 'Impossibile attivare o disattivare "{0}"'
}
const uncovered = branchy.filter(path => !(path in BRANCH_FREE))
if (uncovered.length) throw new Error('one template would freeze a branch, add to BRANCH_FREE: ' + uncovered.join(', '))
for (const [path, value] of Object.entries(BRANCH_FREE)) {
  if (value === null) delete leaves[path]
  else leaves[path] = value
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
