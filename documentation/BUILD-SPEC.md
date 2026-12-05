# BUILD SPEC — Incompetech Fantasy Ensemble Whistles, standalone recreation

## Goal
Host the original Whistles web instrument v1.1
(https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html)
as a standalone page, using the original CC0 page code verbatim. No
redesign, no new features beyond what the original has. This spec
replaces the earlier reconstruction brief: on 2026-12-05 the original
page source was recovered (HAR capture plus a saved copy of the live
page), and the app was rebuilt around it. The reconstruction that
preceded it is gone; what it got wrong is recorded in
`documentation/DIFFERENCES.md` so the correction is on the record.

## Sources of truth (read these first)
- `original-page/` — the untouched original page files, recovered from a
  HAR capture of the live page (play.html, style.css, js/core.js,
  js/audio.js, js/ui.js, favicon.ico). DO NOT MODIFY. The live files
  must stay byte-identical to these (enforced by `tests/verbatim.js`),
  except `index.html`, which is play.html renamed plus one favicon link
  line (see below).
- Engine + README: `original-source/Whistles-SynthesisCore/` — DO NOT
  MODIFY. The downloadable Synthesis Core zip. Its engine body is the
  same as the page's `js/core.js` (sample-identical render, proven by
  `tests/engine-equivalence.js`); the zip adds a header comment, a
  128-sample block-chunking wrapper, a `mod()` override and an `info`
  object, none of which the page uses.
- Verified export format: `tests/fixtures/whistles-midi-learn.json`
  (500 bytes, the exact `Export learned MIDI` output at defaults,
  captured from the live original page).

## Repo layout
```
incompetech-fantasy-whistles/
├── README.md
├── LICENSE                     # CC0, copied from the zip
├── index.html                  # the original play.html, renamed for Pages
│                               # + one <link rel="icon"> line (documented)
├── style.css                   # the original stylesheet, verbatim
├── js/
│   ├── core.js                 # the original synthesis engine as served
│   ├── audio.js                # the original audio host, verbatim
│   └── ui.js                   # the original interface, verbatim
├── favicon.ico                 # the original favicon
├── original-page/              # UNTOUCHED original page files (reference)
├── original-source/Whistles-SynthesisCore/   # UNTOUCHED zip distribution
├── tests/                      # node tests (see Testing)
├── documentation/
│   ├── BUILD-SPEC.md           # this file
│   ├── SOURCE-DISCOVERY.md
│   ├── CONTROLS.md
│   └── DIFFERENCES.md
└── .github/workflows/          # node tests workflow + Pages deploy workflow
```
No `assets/` audio: there are no samples. No build step, no dependencies.

## The one intentional deviation
`index.html` is `original-page/play.html` renamed (GitHub Pages needs
an index) with exactly one added line in `<head>`:
`<link rel="icon" href="favicon.ico">`. The original page has no icon
link; the browser requests `/favicon.ico`, which on a Pages subpath
would 404. The link makes the shipped favicon load. Everything else
in the file is byte-identical to play.html. `tests/verbatim.js`
enforces this: it fails if index.html differs from play.html by
anything other than that line.

## Engine integration (original code, not a rewrite)
- The page loads `js/core.js`, `js/audio.js`, `js/ui.js` in that order.
  `audio.js` assembles the worklet source from function text
  (`whistlesCore.toString()` + `whistlesWorklet.toString()`) and loads
  it through a Blob URL — or a `data:` URL on `file://`, so the page
  works by double-clicking `index.html` with no server. Do not change
  this to a separate worklet file; the function-text assembly is how
  the original works offline.
- The worklet creates `new core.Engine(sampleRate, (Math.random()*1e9)|0)`
  — a random seed per start, not the fixed 12345. Do not "fix" this to
  a fixed seed; the original is non-deterministic across loads.
- Port messages: `{t:'p',k,v}`, `{t:'on',n,v}`, `{t:'off',n}`,
  `{t:'cc',v}`, `{t:'at',v}`, `{t:'bend',v}`, `{t:'sus',v}`,
  `{t:'panic'}`. Viz is posted every 8 blocks; load is measured in the
  worklet over 375 blocks and exposed as `viz[7]`.
- The audio chain is the original's: worklet → dry/wet convolver room
  → sum → DynamicsCompressor (threshold -6, knee 6, ratio 8, attack
  0.002, release 0.2) → trim -5.7 dB → analyser → destination; the
  spectrum analyser hangs off the worklet output. Room decay is
  `0.4 + 2.6*size^2` seconds; dry gain `1 - 0.4*wet`, wet gain
  `0.9*wet`. Do not "improve" any of these constants.

## UI — the original's structure (do not re-derive it)
- `main` is a 2-column grid (230px left column + content); `footer` is
  a separate 4-column grid (230px tail, wheels auto, keys 1fr, pad
  auto). The left-column cards have no chrome
  (`.leftcol .card { background: none; border: 0; }`).
- The keyboard is absolutely positioned keys inside `#keys` (130px
  tall): white keys 4% wide, black keys 2.4% wide at the white-key
  boundary minus 1.2%, black keys 60% tall. Held white key `#e8c27a`,
  held black key `#8a6a3a`. Octave labels (`<i>`) are `#6b5a44`
  in-range and `#2a2118` out-of-range — not tan; the tan reading in
  the v1.3.1 round was anti-aliased text.
- The note is 52px Georgia with a 14px gap to the readouts. The tuner
  (scale line, ticks, dot) is drawn on a `<canvas>`, not DOM: the dot
  is green `#9fd28a` when |cents| < 5, orange `#f0a060` otherwise, and
  shows only while a note sounds. Cents are smoothed
  (`centsS += (c - centsS) * 0.25`).
- The Mod wheel thumb follows the engine's breath (`viz[8]`); the
  Pitch wheel thumb follows bend (`viz[11]`) when not dragged. The
  wheels are 36×108px with a 12%-tall thumb.
- The spectrum is log 100 Hz–12 kHz with gridlines at 200/500/1000/
  2000/5000/10000 Hz, drawn from an 8192-point FFT analyser
  (minDecibels -120, smoothing 0.6) with the trace mapped -110..0 dB.
  The waveform draws 700 samples from the first upward zero-crossing.
- Fonts: Georgia / "Iowan Old Style" serif for the title and note,
  system-ui sans-serif for controls. No webfonts.

## Controls — exact labels, defaults, mapping (UI → engine param)
15 sliders (MIDI Learn shows exactly 15 Learn buttons, one per slider).
Slider step is `(max-min)/400`, computed in ui.js. Room size is shown
as `(0.4 + 2.6*size^2)` seconds, so 0.4 → "0.8 s", 1 → "3.0 s".
- ROOM AND OUTPUT: Room 30% → `wet` 0.3; Room size 0.8 s → `size` 0.4;
  Volume 70% → `vol` 0.7.
- PITCH: Breath drift 100% → `sens` 1; Keep in tune 75% → `skill`
  0.75; Bend range 2 st → `bendRange` 2 (1–12 st); Tuning A 440.0 Hz →
  `tuneA` 440 (415–466).
- ARTICULATION: Dynamics toggle Velocity/Mod → `breathSrc` 0/1
  (Velocity selected); Attack 60% → `tongue` 0.6; Chiff 100% →
  `chiff` 1; Release 50% → `release` 0.5.
- VIBRATO: Depth 15% → `vib` 0.15; Rate 5.2 Hz → `vibRate` 5.2 (3–8
  Hz); Delayed 50% → `autoVib` 0.5.
- NOISE: Air 100% → `noise` 1; Fingers 100% → `inc` 1.
- Engine params with NO UI slider (kept at defaults, but ARE in the
  exported settings JSON): `floor` 0.2, `legato` 1, `slop` 0.5. At
  init the page also forces `legato` to 1 and `floor` to its default.
- Instrument buttons (type 0–6): Ocarina (default), Bass Ocarina,
  Tin Whistle in C, Tin Whistle in D, Conical Whistle in D,
  Conic Tin Whistle in C, Tenor Recorder. Range label updates per
  instrument: Ocarina A4 to F6, Bass Ocarina A#3 to F5, Tin Whistle in
  C C5 to C7, Tin Whistle in D D5 to D7, Conical Whistle in D C5 to
  D7, Conic Tin Whistle in C C5 to D7, Tenor Recorder C4 to D6. Notes
  outside the range are silent.
- Slider hover descriptions: the verbatim tooltips are in ui.js
  `GROUPS` (see CONTROLS.md). Do not paraphrase them.
- Computer keys: `awsedftgyhujkolp;` from the octave base (default
  C5, A=C5 … ;=E6). Z/X shift the octave ±12 (48–96). Shift+key plays
  at half the pad velocity. Escape closes help and cancels a waiting
  Learn.

## Keyboard, wheels, pad
- On-screen keyboard A3–D7 (MIDI 57–98, 25 white keys); only the
  current instrument range is lit, outside keys are muted and silent.
  Clicking lower on a key gives a harder attack (velocity from the
  click's Y fraction of the keyboard, clamped 0.15–1). Drag across
  keys to slur: the new note starts before the old one lifts.
- Pitch wheel: vertical, springs back to centre on release; bend
  ±`bendRange` semitones. Mod wheel: vertical, stays where dragged;
  breath in Mod mode; moving it switches Dynamics to Mod with the
  toast `Breath now follows the controller`.
- Expression pad: 108×108, crosshairs, tan dot. Up/down = breath,
  left/right = computer-key velocity (default 102/127, breath 50%).
  The pad velocity persists in localStorage (`ocarina-kbvel`); the pad
  title live-updates with the current values.

## MIDI
- Web MIDI (`navigator.requestMIDIAccess`). Built-in mappings respond
  on ANY channel (the handler masks the status nibble only); learned
  mappings are channel-specific (stored as `{ch, cc}`, channels 1–16).
- Incoming notes transposed +12 semitones into the engine (help text:
  "MIDI notes sound an octave up"). CC1/CC2/CC11 → breath; pitch bend
  14-bit → `bend`; channel aftertouch (0xD0) and poly aftertouch (0xA0)
  → vibrato; CC64 sustain; CC120/CC123 panic. Sysex/clock/active
  sensing (0xF0+) are ignored.
- MIDI Learn: toggle adds a Learn button beside every slider. Click
  one → it shows `...` and toast `Move a knob or fader for {Label}`;
  the next CC binds (replacing any previous mapping for that CC on
  that channel); the button then shows `CCn`. Click to relearn,
  right-click to clear, Esc or second click cancels. Learned sliders
  keep showing their CC when MIDI Learn is off. Knobs must send
  absolute values.
- Header `MIDI` dot: grey with no device, lit when a device is
  connected. Help INFO shows the live MIDI status string and
  `Audio load: n% (peak n%)` from the worklet-measured load.

## Tools (help dialog) — only these exist
- Copy settings: copies a multi-line human-readable text (header line
  `Whistles 1.1 | <instrument> | breath from <velocity|controller>`,
  one line per slider group, a MIDI/rate/load line, `Notes: `), NOT
  JSON. Toast `Settings copied` (falls back to a prompt if clipboard
  write fails).
- Export learned MIDI: downloads `whistles-midi-learn.json`:
  `{"what":"Whistles MIDI Learn and settings","version":"1.1",
  "instrument":"<name>","controller":"<names or empty>",
  "learn":{"<param>":{"slider":"<label>","ch":<n>,"cc":<n>}},
  "settings":{all 20 engine params, rounded to 4 decimals}}`,
  pretty-printed with 2-space indent. At defaults it matches
  `tests/fixtures/whistles-midi-learn.json` byte-for-byte. Toast
  `Learned MIDI exported`.
- Clear learned MIDI: clears mappings; toast `Learned MIDI cleared`.
- Revert to defaults: restores all 20 params (and the instrument) to
  defaults; toast `Defaults restored`.
- Panic (all notes off): silences everything; no toast.
- DO NOT add `Load example song` or `Test MIDI`: neither exists on the
  original page. No preset save/load, no settings import, no audio
  export/record, no EQ/chorus/delay. Do not invent them.

## Settings persistence
- localStorage keys, as in the original: settings
  `ocarina-settings-v1`, learned MIDI `whistles-midi-learn-v1`,
  pad velocity `ocarina-kbvel`. Inside the plugin build
  (`window.__JUCE__`) settings come from the host instead; that path
  is not testable on the web and is left as-is.

## Testing
- Run the original engine suite: `node original-source/Whistles-SynthesisCore/test/run.js`
  must pass (it already does; keep it as the reference, do not modify it).
- `tests/` (node, no dependencies):
  - `verbatim.js`: live files byte-identical to `original-page/`;
    index.html differs from play.html by exactly the favicon line;
    every original file carries a CC0 marker.
  - `engine-equivalence.js`: served engine vs zip engine render
    sample-identical (same seed, same notes); records the known
    packaging differences (`mod`, `info` are zip-only).
  - `export-format.js`: exportLearn structure from ui.js source, and
    the rebuilt default export matches the captured 500-byte fixture
    byte-for-byte; copy settings is human-readable text, not JSON.
  - `param-mapping.js`: 20 params + defaults, 7 types + ranges, 15
    sliders from ui.js GROUPS, step formula (max-min)/400, Room size
    formatter (0 → 0.4 s, 0.4 → 0.8 s, 1 → 3.0 s).
  - `worklet-processor.js`: the assembled worklet source (function
    text, Blob/data: URL) compiles; the message protocol covers every
    case; room/compressor/analyser constants are the original's.
  - `example-render.js`: 6 s render with the served engine, RIFF WAV
    48 kHz stereo 16-bit, sounds then fades after note-off.
  - `offline.js`: no external loads in the page files; exactly one
    absolute hyperlink (the footer link to incompetech.com).
- `npm test` runs all of the above plus the engine suite. Zero
  dependencies. No build step.
- Live checks (headless Chromium, local): HTTP and `file://` at
  1920×1000 and 1920×1080 (rest + held C5, geometry, zero errors),
  mobile 390px (no horizontal overflow). The cloud browser checks
  the deployed Pages site.

## Docs to write
- `README.md`: what it is (the original page code, CC0), how to run
  (double-click `index.html` or serve it), features/controls summary,
  MIDI, testing, project layout, link to `documentation/`.
- `documentation/SOURCE-DISCOVERY.md`: the discovery report, now
  including the page-source recovery (HAR + saved page, 2026-12-05).
- `documentation/CONTROLS.md`: full control → engine param table with
  defaults, ranges, formatting, tooltips, MIDI, tools, persistence.
- `documentation/DIFFERENCES.md`: the only deviations from the
  original, the corrections to the earlier reconstruction, and what is
  still unverified (real MIDI hardware, the plugin/DAW path).

## Git rules (standing, do not break)
- Repo-local identity is already set: Steven /
  `125781365+stevenfarless@users.noreply.github.com`. Never attribute work to
  any AI assistant in commits, PRs, or docs. No co-author trailers, and no
  notes claiming an assistant authored the work.
- Commit in small logical commits with clear messages.
- Do NOT modify anything under `original-source/` or `original-page/`.
  Verify at the end that the engine copy is still byte-identical
  (whistles-core.js sha256 `b3e8181ee7625fe03dd9d8ab60202157ded570e40e55aa19e0e69dfb551726e3`)
  and that `tests/verbatim.js` passes.
