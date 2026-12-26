# Manim Live

Runs `manim` code blocks live inside Obsidian notes, on desktop and mobile. There is no Python install and no server.
Python is compiled to JavaScript on the device by [Wanim](https://github.com/Acfboy/Wanim).

## Install with BRAT

1. Install **BRAT** from Settings → Community plugins.
2. Run the command **BRAT: Add a beta plugin for testing**.
3. Enter `kl012007/obsidian-manim-live`, pick the latest version, and leave "Enable after installing" on.

This works the same way on mobile.

To install by hand, copy `main.js`, `manifest.json` and `styles.css` from the
[latest release](https://github.com/kl012007/obsidian-manim-live/releases/latest) into
`<vault>/.obsidian/plugins/manim-live/`.

## Use

Write normal Manim in a `manim` code block and tap play. See `demo.md`.

## Limits

- This is a reimplementation of the ManimCE API, not ManimCE. Some scenes will look different or fail.
- Only `manim`, `numpy`, `math`, `random` and `itertools` can be imported.
- One scene plays at a time, and scenes stop when scrolled off screen.
- Chinese/Japanese text downloads a font on first use. Everything else works offline.
- Code blocks run with access to your vault. Only play code you trust.

## Important Notice

Please keep in mind this is a personal endavour filled with some clanker-slop however any issue reported is always welcome

## Build

    npm install && npm run build

## Release

Bump `version` in `manifest.json` (and add it to `versions.json`), then push to `main`. A workflow builds and publishes the release.

## Credits

Wanim (MIT), numpy-ts (MIT), MathJax (Apache-2.0), opentype.js (MIT), rapydscript-ng (BSD-2-Clause), fflate (MIT),
Tinos font (SIL OFL 1.1).

Full texts are in `THIRD_PARTY_LICENSES.txt`. This plugin is MIT licensed.
