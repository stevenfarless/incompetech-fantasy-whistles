# Source discovery — Incompetech Fantasy Ensemble Whistles

Condensed report of the investigation that preceded this recreation.
The original instrument is Kevin MacLeod's Fantasy Ensemble Whistles,
version 1.1, at
`https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html`.

## The six questions

### 1. Was the original JavaScript source located?
Yes. There is no GitHub repository. The source is distributed as a zip
from the Fantasy Ensemble page:
`https://incompetech.com/music/instruments/Fantasy%20Ensemble/downloads/Whistles-SynthesisCore.zip`
(34,304 bytes, dated 2026-11-26). It contains the complete synthesis
engine as a single file, `whistles-core.js` (78,121 bytes, 989 lines),
plus a README, a test suite, an example renderer, and a CC0 LICENSE.
An untouched copy is kept in `original-source/Whistles-SynthesisCore/`.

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
The engine can: `node original-source/Whistles-SynthesisCore/test/run.js`
passes, and `example.js` renders a WAV with no other software. The web
page itself was never directly read (the browser tools available could
not open view-source or DevTools on it), so whether a saved copy of
`play.html` runs offline was not verified. This recreation is built to
run locally instead: serve the folder over http and open `index.html`.
`file://` does not work because AudioWorklet `addModule` needs http/https.

### 5. What files or functionality are missing?
- The zip is engine only: no HTML, no CSS, no UI code, no MIDI parsing,
  no room. The UI, MIDI handling, and room in this repo are
  reconstructions from the observed page (see `DIFFERENCES.md`).
- The original page has no preset save/load, no settings import, and no
  audio export or recording. The only export-adjacent tools are Copy
  settings and Export learned MIDI. This recreation adds none of those.
- The original page has no effects beyond Room and Room size.
- Three engine parameters (`floor`, `legato`, `slop`) have no UI slider
  on the original page; they keep their defaults here too.

### 6. Can the original project be preserved without rewriting the audio engine?
Yes. The engine is distributed precisely for reuse, under CC0, and the
README states it is "the same code the web page and the plug-ins run".
This recreation uses `whistles-core.js` verbatim and rebuilds only the
surrounding page.

## Verified control inventory (original page, v1.1)

Seven instruments (Ocarina default, Bass Ocarina, Tin Whistle in C, Tin
Whistle in D, Conical Whistle in D, Conic Tin Whistle in C, Tenor
Recorder), range A4–F6 for the default. Room 30%, Room size 0.8 s,
Volume 70%. Pitch: Breath drift 100%, Keep in tune 75%, Bend range 2 st,
Tuning A 440.0 Hz. Articulation: Dynamics Velocity/Mod, Attack 60%,
Chiff 100%, Release 50%. Vibrato: Depth 15%, Rate 5.2 Hz, Delayed 50%.
Noise: Air 100%, Fingers 100%. On-screen keyboard C4–C7, computer keys
A4–F6 range labels, Pitch and Mod wheels, Expression pad, spectrum
(100 Hz–12 kHz) and waveform displays, MIDI Learn (15 Learn buttons),
Web MIDI notes 69–89 on channel 1, pitch bend, aftertouch, CC1/CC2/CC11,
and the tools Copy settings, Export learned MIDI, Clear learned MIDI,
Revert to defaults, Panic. Footer: `Version 1.1 / Kevin MacLeod ·
incompetech.com / License: CC0`.

## License

Everything in the original distribution is CC0 1.0 Universal. The
LICENSE file from the zip is preserved at the repo root and in
`original-source/`.
