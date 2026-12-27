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

Write normal Manim in a `manim` code block and tap play. For 54 ready-made scenes, download
[demo.md](https://github.com/kl012007/obsidian-manim-live/releases/latest/download/demo.md) and put it in your vault.

Under Settings → Manim Live:

- **Quality:** 480p, 720p or 1080p. Auto uses 480p on mobile and 720p on desktop.
- **Frame rate:** 15, 30 or 60 fps. It is 30 at first.
- **Autoplay:** plays scenes when they scroll into view. It is off at first, because it runs the code in a note without asking.

## Addons

Scenes can import extra Python packages, on desktop and mobile. There are three ways to add them:

- open a note and run **Manim Live: Install missing addons for this note** from the command palette. It checks every
  `manim` block in the note and installs the addons you do not have yet;
- type a PyPI name such as `manim-circuit` under Settings → Manim Live → Addons and press Install;
- put your own `.py` file or package folder in the addons folder (`Manim Addons` in your vault by default).

Then import it as usual:

    from manim import *
    from manim_circuit import *

    class Parts(Scene):
        def construct(self):
            self.play(Create(Resistor(3)))

Installing downloads one file per package from pypi.org and checks it against PyPI's checksum. Nothing is downloaded unless
you run the command or press Install, and addons work offline afterwards. Installing a package again updates it. The settings list
what is installed, and the trash button removes it.

The command installs the packages listed below straight away. For other packages whose name starts with `manim` it asks first,
because anyone can publish on PyPI. Anything else, such as `cv2`, is only reported. A package's own dependencies are not
installed, unless they are in the list too.

These packages have been tried with at least one scene each. That is not a promise that every feature works.

| Works | Notes |
| --- | --- |
| manim-circuit, manim-eng | |
| manim-data-structures, manim-dsa | |
| manim-gearbox, manim-CAD-Drawing-Utils | |
| manim-neural-network, manim-sequence-diagram | |
| manim-play-timeline, manim-extras | |
| manim-rubikscube | The solver needs `kociemba`, which is not included |
| manim-ml | Feed-forward, convolutional, pooling, embedding, image and dropout layers. Long 3D scenes are slow on weak devices. The diffusion, decision tree and `Code` parts do not work |
| manim-automata | Reads JFLAP `.jff` files from your vault. The package's own push-down class draws its rules but does not run them |
| manim-physics | Fields, waves and pendulum drawings. `SpaceScene` needs `pymunk` and `Lens` needs `shapely`, so neither works |

These do not work: manim-chemistry, manim-tikz, manim-voiceover, manim-slides, and anything else that needs compiled code, LaTeX
packages or a server.

Parts of the standard library are built in (`typing`, `dataclasses`, `enum`, `functools`, `collections` and similar), along with small
stand-ins for `scipy.optimize`, `networkx`, `xmltodict` and the parts of Pillow that open and resize pictures.

## Background

Scenes use the background of the note they are in, also inside callouts. On a light background Manim's white, black and greys are
swapped so that nothing disappears; other colours stay as they are. A scene that sets its own background gets Manim's usual colours:

    config.background_color = BLACK          # above the scene, or
    self.camera.background_color = "#1b2a41"  # inside construct

## Pictures and other files

Scenes can use files from your vault. Write the name in quotes in the code block, and keep the file next to the note or anywhere
else in the vault:

    photo = ImageMobject("photo.png")
    machine = ManimAutomaton(xml_file="machine.jff")

Pictures (`png`, `jpg`, `gif`, `webp`, `bmp`) are shrunk to 1024 pixels. `open()` reads `jff`, `xml`, `json`, `csv`, `tsv`, `txt`, `md`
and `svg` files. Writing with `open()` stays in memory and is gone when the scene ends.

## Limits

- This is a reimplementation of the ManimCE API, not ManimCE. Some scenes will look different or fail.
- Other Python packages have to be added as addons, and must be pure Python.
- One scene plays at a time, and scenes stop when scrolled off screen.
- Chinese/Japanese text downloads a font on first use. Apart from installing addons, everything else works offline.
- Code blocks and addons run with access to your vault. Only play code and install addons you trust.

## Important Notice

Please keep in mind this is a personal endeavour filled with some clanker-slop however any issue reported is always welcome

## Build

    npm install && npm run build

## Release

Bump `version` in `manifest.json` (and add it to `versions.json`), then push to `main`. A workflow builds and publishes the release.

## Credits

Wanim (MIT), numpy-ts (MIT), MathJax (Apache-2.0), opentype.js (MIT), rapydscript-ng (BSD-2-Clause), fflate (MIT),
Tinos font (SIL OFL 1.1).

Full texts are in `THIRD_PARTY_LICENSES.txt`. This plugin is MIT licensed.
