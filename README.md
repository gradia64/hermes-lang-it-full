# hermes-lang-it-full — Italian Desktop language pack

Italian UI translation for the **Hermes Agent desktop app**, generated from the
hand-reviewed typed catalog maintained in
[gradia64/hermes-agent](https://github.com/gradia64/hermes-agent/tree/gradia-desktop-it)
(branch `gradia-desktop-it`).

- `locales/it.desktop.yaml`: 7,862 of 7,906 desktop keys, including the
  redesigned shell's copy modules (`redesign.*`). The rest fall back to English:
  leaves the pack format cannot carry (composer placeholder rotations,
  `intro.custom`, array and object leaves), functions whose branches drop an
  argument, and text identical to English.
- Core (CLI/gateway) and TUI Italian are **already bundled with Hermes** and are
  intentionally not shipped here; this pack only fills the Desktop gap.
- Functions (plurals, ETAs, conditional tips) ship as positional `{0}` templates,
  a pack-format constraint; the fork's bundled locale renders them natively.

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
