# Source discovery — Incompetech Fantasy Ensemble Whistles

Condensed report of the investigation that preceded this recreation.
The original instrument is Kevin MacLeod's Fantasy Ensemble Whistles,
version 1.1, at
`https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html`.

## The six questions

### 1. Was the original JavaScript source located?
Yes. There is no GitHub repository. The synthesis engine is distributed
as a zip from the Fantasy Ensemble page:
`https://incompetech.com/music/instruments/Fantasy%20Ensemble/downloads/Whistles-SynthesisCore.zip`
(34,304 bytes, dated 2026-11-26). It contains the complete synthesis
engine as a single file, `whistles-core.js` (78,121 bytes, 989 lines),
plus a README, a test suite, an example renderer, and a CC0 LICENSE.
An untouched copy is kept in `original-source/Whistles-SynthesisCore/`.

The page source itself was recovered later, on 2026-12-05, from a HAR
capture of the live page (supplied by the user) plus a saved copy of
the rendered page: `play.html` (5,212 bytes), `style.css` (11,764
bytes), `js/core.js` (76,969 bytes), `js/audio.js` (6,113 bytes),
`js/ui.js` (27,033 bytes) and `favicon.ico` (1,150 bytes). Untouched
copies are kept in `original-page/`; the live site runs those files
verbatim (see `documentation/DIFFERENCES.md` for the one-line
exception). The served `js/core.js` and the zip's `whistles-core.js`
are two packagings of the same engine body — sample-identical render
(proven by `tests/engine-equivalence.js`).

### 2. Were the original audio assets located?
There are none. The Whistles page loads no sample or audio files, and the
zip contains no `.wav`, `.mp3`, `.ogg`, or data files. The sound data is
numeric partial-level tables embedded in `whistles-core.js`, generated
from the author's recordings (the recording filenames appear in code
comments; the recordings themselves are not distributed).

### 3. Was the sound-generation engine identified?
Yes. It is a pure-JavaScript, dependency-free engine: a single
phase-locked oscillator (fundamental plus up to 8 harmonics) whose partial
levels come from measured per-pitch tables, breath noise shaped by the
vessel's resonance, edge hiss, and short incidental sounds (chiff, tongue
clicks, finger taps), driven by a "player" layer that turns notes and
controllers into breath pressure, tongue gating, finger transitions,
vibrato, and imperfect pitch compensation. The model is a Helmholtz
resonator driven by an air jet. No samples, no Web Audio oscillator
nodes, no WASM, no waveguide. It runs in Node, in a plain page script,
or in an AudioWorklet, and is driven through
`new SynthesisCoreWhistles.Engine(sampleRate)` with `noteOn`, `noteOff`,
`mod`, `bend`, `sustain`, `setParam`, `panic`, `process`, `control`, and
`aftertouch`.

### 4. Can the original instrument run locally?
Yes, both ways. The engine runs in Node: `node
original-source/Whistles-SynthesisCore/test/run.js` passes, and
`example.js` renders a WAV with no other software. The web page runs
locally too, and from `file://`: the worklet source is assembled from
function text and loaded through a Blob URL on http/https or a `data:`
URL on `file://`. Verified in headless Chromium over http and
`file://` (Start, notes, live readout, no errors). Double-click
`index.html` or serve the folder; no build step, no dependencies.

### 5. What files or functionality are missing?
- Nothing is missing from the page: the recovered files are the whole
  instrument (HTML, CSS, engine, audio host, interface, favicon). The
  zip on its own is engine only (no HTML, CSS, UI code, MIDI parsing,
  or room) — that is why the first builds reconstructed the page
  around it. Those reconstructions are gone as of v1.4.0; what they
  got wrong is recorded in `DIFFERENCES.md`.
- The original page has no preset save/load, no settings import, and no
  audio export or recording. The only export-adjacent tools are Copy
  settings and Export learned MIDI. This repo adds none of those.
- The original page has no effects beyond Room and Room size.
- Three engine parameters (`floor`, `legato`, `slop`) have no UI slider
  on the original page; they keep their defaults here too.

### 6. Can the original project be preserved without rewriting the audio engine?
Yes. The engine is distributed precisely for reuse, under CC0, and the
README states it is "the same code the web page and the plug-ins run".
As of v1.4.0 the whole page is preserved, not just the engine: the
repo runs the original `play.html`, `style.css`, `js/core.js`,
`js/audio.js` and `js/ui.js` verbatim (CC0), with the zip engine kept
alongside for the test suite. The only change is the `index.html`
filename plus one favicon link line.

## Verified control inventory (original page, v1.1)

Seven instruments (Ocarina default, Bass Ocarina, Tin Whistle in C, Tin
Whistle in D, Conical Whistle in D, Conic Tin Whistle in C, Tenor
Recorder), range A4–F6 for the default. Room 30%, Room size 0.8 s,
Volume 70%. Pitch: Breath drift 100%, Keep in tune 75%, Bend range 2 st,
Tuning A 440.0 Hz. Articulation: Dynamics Velocity/Mod, Attack 60%,
Chiff 100%, Release 50%. Vibrato: Depth 15%, Rate 5.2 Hz, Delayed 50%.
Noise: Air 100%, Fingers 100%. On-screen keyboard A3–D7 (25 white
keys), computer keys A=C5 through ;=E6 (Z/X shift octave), Pitch and
Mod wheels, Expression pad, spectrum (100 Hz–12 kHz) and waveform
displays, MIDI Learn (15 Learn buttons), Web MIDI (built-in mappings
respond on any channel; learned mappings are channel-specific), pitch
bend, channel and poly aftertouch, CC1/CC2/CC11, CC64, CC120/CC123,
and the tools Copy settings, Export learned MIDI, Clear learned MIDI,
Revert to defaults, Panic. Footer: `Version 1.1 / Kevin MacLeod ·
incompetech.com / License: CC0`.

## License

Everything in the original distribution is CC0 1.0 Universal. The
LICENSE file from the zip is preserved at the repo root and in
`original-source/`.
