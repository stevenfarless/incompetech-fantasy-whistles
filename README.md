# Fantasy Ensemble: Whistles — standalone recreation

The Incompetech Fantasy Ensemble Whistles web instrument (v1.1) by
Kevin MacLeod, hosted standalone using the original page code verbatim.

- **Original:** https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html
- **License:** CC0 1.0 Universal (see `LICENSE`). All original code is
  public domain; the test suite and documentation in this repo are also
  released under CC0.
- **Live:** https://stevenfarless.github.io/incompetech-fantasy-whistles/

## What it is

Seven duct flutes — Ocarina, Bass Ocarina, Tin Whistle in C, Tin Whistle
in D, Conical Whistle in D, Conic Tin Whistle in C, Tenor Recorder —
played from an on-screen keyboard, the computer keyboard, or a MIDI
controller, with pitch, articulation, vibrato, and noise controls, a
room, and MIDI Learn. The sound is the original engine, and the page
around it is the original page: `index.html`, `style.css` and `js/`
are the files served by incompetech.com, copied verbatim (CC0).
Untouched copies are kept under `original-page/`; `tests/verbatim.js`
fails if a live file drifts from them. The only intentional deviation
is one line in `index.html`: it is `play.html` renamed for GitHub
Pages, plus a `<link rel="icon" href="favicon.ico">` (the original has
no icon link and the browser's default `/favicon.ico` request would
404 on a Pages subpath). The downloadable Synthesis Core zip is kept
untouched under `original-source/`; its engine body is the same as
the page's `js/core.js` (sample-identical render, proven by test).

There are no samples; the engine synthesises the tone from measured
partial tables. See `documentation/DIFFERENCES.md` for the deviations,
what the earlier reconstruction got wrong, and what is still
unverified.

## Run it locally

Double-click `index.html` — the page works from `file://` (the worklet
loads from a `data:` URL there). Or serve the folder:

```sh
python3 -m http.server
```

Then open http://localhost:8000/ and click **Start**. No build step,
no dependencies, nothing to install, nothing leaves your machine.

## Features

- All 7 instruments with their original ranges (notes outside the range
  are silent), 15 sliders with the original labels, defaults and
  tooltips, and the Dynamics Velocity/Mod toggle.
- On-screen keyboard (A3–D7) with computer-key labels and octave
  labels, Pitch and Mod wheels, Expression pad, live note/cents/Hz
  readout with a canvas tuner (green dot within 5 cents, orange
  beyond), spectrum (100 Hz–12 kHz) and waveform displays.
- Web MIDI: notes transposed +12 per the original help text, pitch
  bend, channel and poly aftertouch, CC1/CC2/CC11 breath, CC64 sustain,
  CC120/CC123 panic. Built-in mappings respond on any channel; learned
  mappings are channel-specific.
- MIDI Learn on every slider, with Copy settings (human-readable text),
  Export learned MIDI, Clear learned MIDI, Revert to defaults, and
  Panic in the How to play dialog. Settings and learned mappings
  persist in localStorage.
- Export learned MIDI matches the original's output byte-for-byte at
  defaults (`whistles-midi-learn.json`, 500 bytes).

## Testing

```sh
npm test
```

Runs the node test suite (`verbatim`, `engine-equivalence`,
`export-format`, `param-mapping`, `worklet-processor`,
`example-render`, `offline`) plus the original engine suite in
`original-source/Whistles-SynthesisCore/test/run.js`. Zero
dependencies. The page was also verified live in headless Chromium
over http and `file://`: Start, mouse and computer-key notes, live
readout, MIDI Learn buttons, help dialog, and slider changes, with no
console errors; and on the deployed Pages site.

## Project layout

```
incompetech-fantasy-whistles/
├── index.html                  # the original play.html (+ favicon link)
├── style.css                   # the original stylesheet, verbatim
├── js/
│   ├── core.js                 # the original engine as served, verbatim
│   ├── audio.js                # the original audio host, verbatim
│   └── ui.js                   # the original interface, verbatim
├── favicon.ico                 # the original favicon
├── original-page/              # UNTOUCHED original page files (reference)
├── original-source/Whistles-SynthesisCore/   # UNTOUCHED original distribution
├── tests/                      # node tests (npm test)
│   └── fixtures/whistles-midi-learn.json   # captured export at defaults
├── documentation/
│   ├── SOURCE-DISCOVERY.md     # how the original was found and recovered
│   ├── CONTROLS.md             # every control, default, and engine mapping
│   ├── DIFFERENCES.md          # deviations, corrections, unverified items
│   └── BUILD-SPEC.md           # the build brief this repo is built to
└── .github/workflows/          # node tests + GitHub Pages deploy
```

## Documentation

- `documentation/SOURCE-DISCOVERY.md` — the source-discovery report.
- `documentation/CONTROLS.md` — full control → engine parameter tables.
- `documentation/DIFFERENCES.md` — deviations, corrections, unverified items.
