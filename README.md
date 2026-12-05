# Fantasy Ensemble: Whistles — standalone recreation

A faithful standalone recreation of the Incompetech Fantasy Ensemble
Whistles web instrument (v1.1) by Kevin MacLeod, using the original
synthesis engine verbatim.

- **Original:** https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html
- **License:** CC0 1.0 Universal (see `LICENSE`). All original code is
  public domain; the recreation code in this repo is also released
  under CC0.
- **Live:** https://stevenfarless.github.io/incompetech-fantasy-whistles/

## What it is

Seven duct flutes — Ocarina, Bass Ocarina, Tin Whistle in C, Tin Whistle
in D, Conical Whistle in D, Conic Tin Whistle in C, Tenor Recorder —
played from an on-screen keyboard, the computer keyboard, or a MIDI
controller, with pitch, articulation, vibrato, and noise controls, a
room, and MIDI Learn. The sound is the original engine:
`original-source/Whistles-SynthesisCore/whistles-core.js`, used
unmodified. There are no samples; the engine synthesises the tone from
measured partial tables. The UI, MIDI handling, and room around it are
reconstructions — see `documentation/DIFFERENCES.md` for everything
that was approximated and why.

## Run it locally

AudioWorklet modules need http/https, so serve the folder; `file://`
will not work.

```sh
python3 -m http.server
```

Then open http://localhost:8000/ and click **Start**. No build step,
no dependencies, nothing to install, nothing leaves your machine.

## Features

- All 7 instruments with their original ranges (notes outside the range
  are silent), 15 sliders with the original labels and defaults, and the
  Dynamics Velocity/Mod toggle.
- On-screen keyboard (C4–C7) with computer-key labels, Pitch and Mod
  wheels, Expression pad, live note/cents/Hz readout, spectrum
  (100 Hz–12 kHz) and waveform displays.
- Web MIDI: notes on channel 1 (transposed +12 per the original help
  text), pitch bend, aftertouch, CC1/CC2/CC11 breath, CC64 sustain,
  CC120/CC123 panic.
- MIDI Learn on every slider, with Copy settings, Export learned MIDI,
  Clear learned MIDI, Revert to defaults, and Panic in the How to play
  dialog. Settings and learned mappings persist in localStorage.
- Export learned MIDI matches the original's observed output
  byte-for-byte at defaults (`whistles-midi-learn.json`).

## Testing

```sh
npm test
```

Runs the new node test suite (export-format, param-mapping,
worklet-processor, example-render, offline) plus the original engine
suite in `original-source/Whistles-SynthesisCore/test/run.js`. Zero
dependencies. The page was also smoke-tested in headless Chromium:
Start, mouse and computer-key notes, live readout, MIDI Learn buttons,
help dialog, and slider changes, with no console errors.

## Project layout

```
incompetech-fantasy-whistles/
├── index.html                  # the recreation of play.html
├── styles/styles.css
├── src/
│   ├── app.js                  # UI, MIDI, keyboard, wheels, pad, tools
│   ├── settings.js             # shared settings + export format (browser + node)
│   └── worklet-processor.js    # AudioWorkletProcessor wrapping the engine
├── original-source/Whistles-SynthesisCore/   # UNTOUCHED original distribution
├── tests/                      # node tests (npm test)
├── documentation/
│   ├── SOURCE-DISCOVERY.md     # how the original was found and identified
│   ├── CONTROLS.md             # every control, default, and engine mapping
│   ├── DIFFERENCES.md          # reconstructions, assumptions, unverified items
│   └── BUILD-SPEC.md           # the build brief this repo was built to
└── .github/workflows/          # node tests + GitHub Pages deploy
```

## Documentation

- `documentation/SOURCE-DISCOVERY.md` — the source-discovery report.
- `documentation/CONTROLS.md` — full control → engine parameter tables.
- `documentation/DIFFERENCES.md` — every reconstruction and assumption.
