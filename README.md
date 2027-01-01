# hermes-lang-it-full — Italian Desktop language pack

Italian UI translation for the **Hermes Agent desktop app**, generated from the
hand-reviewed typed catalog maintained in
[gradia64/hermes-agent](https://github.com/gradia64/hermes-agent/tree/gradia-desktop-it)
(branch `gradia-desktop-it`).

- `locales/it.desktop.yaml`: 8,655 of 8,701 desktop keys, including the
  redesigned shell's copy modules (`redesign.*`). The rest fall back to English:
  see [Missing keys](#missing-keys).
- Core (CLI/gateway) and TUI Italian are **already bundled with Hermes** and are
  intentionally not shipped here; this pack only fills the Desktop gap.
- Functions (plurals, ETAs, conditional tips) ship as positional `{0}` templates,
  a pack-format constraint; the fork's bundled locale renders them natively.

## Missing keys

Some keys are absent on purpose, and adding them to the YAML changes nothing
or breaks a sentence:

- **Text identical to English** (`Chat`, `Provider`, `v{0}`): the fallback
  already shows it.
- **Leaves the format cannot carry**: composer placeholder rotations,
  `intro.custom`, array and object leaves.
- **Functions that pick a sentence** from an on/off flag or a missing amount: one
  `{0}` template cannot follow the choice, and filling it in by hand gives
  "$NaN" or "3 attivati" when three were turned off. Those listed in
  `BRANCH_FREE` in the generator ship a shorter sentence that is always true,
  or stay in English where the state is the whole message (YOLO on/off). The
  generator stops if a new function of this kind is not listed there.

To fix or add a translation, open an issue or a pull request with the key and
the Italian text: it goes into the fork's catalog or the generator, and the next
regeneration keeps it.

## Regenerating

The YAML is an artifact — never edit it by hand. From a checkout of the fork:

```sh
HERMES_SRC=/path/to/hermes-agent node scripts/generate-desktop-pack.mjs
```

Then validate against the same rules as `hermes plugins validate`
(text-only leaves; keys ⊆ `locales/_keys.desktop.json`):

```sh
python3 scripts/validate.py
```

## Why `-full` and not `hermes-lang-it`

The catalog id `hermes-lang-it` is taken by
[Lazzdaycod/hermes-lang-it](https://github.com/Lazzdaycod/hermes-lang-it), an
independent community translation. This pack is generated from the typed
catalog of [gradia64/hermes-agent](https://github.com/gradia64/hermes-agent)
(`gradia-desktop-it` branch) and tracks upstream main closely — it carried
`firstRun`, `themePicker`, connector accounts and the update-channel picker
from day one. Both packs can be installed; the last registered one wins for
overlapping keys.

License: MIT.
