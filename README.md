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

Write normal Manim in a `manim` code block and tap play. For 51 ready-made scenes, download
[demo.md](https://github.com/kl012007/obsidian-manim-live/releases/latest/download/demo.md) and put it in your vault.

## Addons

Scenes can import extra Python packages, on desktop and mobile. Open Settings → Manim Live → Addons and either:

- type a PyPI name such as `manim-circuit` and press Install, or
- put your own `.py` file or package folder in the addons folder (`Manim Addons` in your vault by default).

Then import it as usual:

    from manim import *
    from manim_circuit import *

    class Parts(Scene):
        def construct(self):
            self.play(Create(Resistor(3)))

Installing downloads one file from pypi.org and checks it against PyPI's checksum. Nothing is downloaded unless you
press Install, and addons work offline afterwards. A package's own dependencies are not installed for you.

These packages have been tried with at least one scene each. That is not a promise that every feature works.

| Works | Notes |
| --- | --- |
| manim-circuit, manim-eng | |
| manim-data-structures, manim-dsa | |
| manim-gearbox, manim-CAD-Drawing-Utils | |
| manim-neural-network, manim-sequence-diagram | |
| manim-play-timeline, manim-extras | |
| manim-rubikscube | The solver needs `kociemba`, which is not included |
| manim-physics | Fields, waves and pendulum drawings. `SpaceScene` needs `pymunk` and `Lens` needs `shapely`, so neither works |

These do not work: manim-ml, manim-automata, manim-chemistry, manim-tikz, manim-voiceover, manim-slides, and anything else that
needs compiled code, LaTeX packages, files on disk or a server.

Parts of the standard library are built in (`typing`, `dataclasses`, `enum`, `functools`, `collections` and similar), along with small
stand-ins for `scipy.optimize` and `networkx`.

## Limits

- This is a reimplementation of the ManimCE API, not ManimCE. Some scenes will look different or fail.
- Other Python packages have to be added as addons, and must be pure Python.
- One scene plays at a time, and scenes stop when scrolled off screen.
- Chinese/Japanese text downloads a font on first use. Apart from installing addons, everything else works offline.
- Code blocks and addons run with access to your vault. Only play code and install addons you trust.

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
