# Differences, reconstructions, and unverified items

This recreation uses the original synthesis engine verbatim. Everything
else on the page was reconstructed from browser inspections of the
original, which could not read the page's raw source (view-source and
DevTools were not openable in the inspection browser). Nothing below is
claimed to be the original's code; each item says what was done instead.

## Reconstructed, not original code

- **UI, MIDI parsing, room, and tools.** The Synthesis Core zip contains
  no HTML, CSS, UI code, MIDI parsing, or room. `index.html`,
  `styles/styles.css`, `src/app.js`, and the room in `src/app.js` are new
  code written for this repo, following the observed labels, defaults,
  layout, and colours.
- **Colours.** The hex values in `styles/styles.css` are screenshot-
  sampled from the original page, not computed styles. They may differ
  slightly from the original's stylesheet values.
- **Help dialog text.** The dialog's sections and facts follow the
  inspection reports and the engine README, but the full verbatim
  transcript of the original dialog was not available to the builder, so
  the wording is a reconstruction. The two quoted sentences in the Info
  section ("This is an early release (Version 1.1)…" and "The synthesis
  core is the pure JavaScript engine…") are verbatim from inspection.
- **Keep-in-tune tooltip.** The inspected text was truncated
  ("…0%: none, the pi…"), so the tooltip uses the engine README wording:
  "How much of that pitch rise the player corrects (with a lag of
  160 ms)".
- **Chiff / Air / Fingers slider ranges.** The original shows these at
  100% with no observed maximum; the engine range is 0–2, so the UI
  uses 0–200%. If the original caps them at 100%, the extra range is a
  reconstruction difference.

## Approximations

- **Room.** The original room implementation is unknown. This repo uses
  a generated stereo impulse reverb (exponentially decaying noise) with
  a reverb send level from `wet` (dry stays at unity; `wet` scales the
  convolver output) and a decay length of `size` × 2 seconds,
  followed by a DynamicsCompressor as the output limiter. The UI
  mappings (Room % → `wet`, Room size seconds → `size` on a 0–2 s scale)
  are inferred from the defaults (30% = 0.3, 0.8 s = 0.4).
- **Volume.** The engine applies `vol` internally (output scales as vol
  squared), so the Volume slider sends `setParam('vol', …)` and the
  main-thread gain stays at 1.0.
- **Spectrum and waveform.** Drawn from an AnalyserNode on the dry
  worklet output (pre-room), plus `Engine.prototype.getViz` for the note
  name, frequency, cents, and held-note count. The spectrum uses float
  dB data (-110 to 0 dB, log 100 Hz to 12 kHz) with an 8192-point FFT,
  chosen because it renders the fundamental as the sharp spike the
  original shows; the -110 dB floor was set from a pixel measurement
  of the rendered trace while holding C5 (floor median ~16% of canvas
  height, matching the original's ~13%). The waveform draws only enough
  samples for ~7 cycles at the sounding pitch. The original's exact tap point, FFT size, and
  smoothing are unknown.
- **Note readout.** Frequency and cents come from the engine's live
  state (`getViz` plus the engine's `cents` property). At rest the
  readouts show the `· cents` / `· Hz` placeholders and the last note
  name persists, as on the original.
- **Keyboard and layout (measured).** Pixel scans of the original at
  1920×1000: the on-screen keyboard spans A3–D7 (MIDI 57–98, 25 white
  keys) and is 128px tall, as are the wheels and Expression pad; the
  control panels are 164px tall. The note name is dim `#6B5A44` at rest
  and bright `#F3E2BF` while sounding. The cents dot is orange
  `#F0A060` and shows only while a note sounds (no dot at rest); the
  centre tick is 24px gold `#E8C27A` over a `#3A2F22` scale line. Held
  keys are `#E8C27A`; muted white keys `#4A3E30`, muted black keys
  `#1A140F`. The recreation's grid (237px / 547px columns, centre
  column inset 4px left / 17px right, main right padding 24px) puts
  the keyboard at x=362, the panels at x=265, the note at x=269, and
  the spectrum label at x=831, matching the original's measured
  anchors within a few px. Remaining small deltas: the keyboard is
  1410px wide vs the original's 1416px (6px), the wheels sit ~10px
  left of the original's, and the octave labels are tan `#c9a36a` as
  measured.
  On a 390px phone viewport the page has ~5px of horizontal overflow
  (pre-existing; the slider-row columns were narrowed to reduce it).
- **Audio load.** The engine's `getViz` exposes a `load` field, but the
  engine never updates it (it stays 0). The worklet measures its own
  `process()` time fraction instead and posts average and peak. The
  "Audio load: n% (peak n%)" line in the help dialog is therefore a
  live measured value, but the measurement method is a reconstruction.
- **MIDI +12 transpose.** The help text states "MIDI notes sound an
  octave up, so the instruments sit an octave lower on your keyboard",
  so incoming MIDI notes are transposed +12 semitones into the engine.
  This was not verified live with a MIDI device.
- **Learned CCs are channel-agnostic.** A CC learned to a slider
  responds on any MIDI channel. The built-in CC mappings (CC1/CC2/CC11
  and the rest) are channel 1 only.
- **Export learned MIDI `learn` shape.** The verified export format
  covers the empty-`learn` case byte-for-byte. With mappings learned,
  this repo writes `{ "<engine param>": <CC number> }`. That shape was
  not observable on the original page and is an assumption.
- **Copy settings string.** The exact string the original copies was
  not observable; this repo copies the same JSON as the export file.
  That is inferred, not verified.
- **Settings persistence.** Settings, instrument, and MIDI Learn
  mappings are saved in localStorage. The original's persistence
  behaviour was not verified; this is a reconstruction choice.
- **Revert to defaults.** Restores all settings and the instrument to
  defaults but keeps MIDI Learn mappings (Clear learned MIDI exists for
  those). The original's exact scope was not observable.
- **Mouse-click velocity.** Clicking lower on a key gives a harder
  attack, as on the original; the exact curve (0.35 at the top of the
  key to 1.0 at the bottom) is a reconstruction.
- **Computer-key range.** The on-screen key labels map A to C5 through
  ; to E6. An early inspection note said the computer keyboard "plays
  A4 to F6"; the observed labels win, and the help text follows them.
  A4–F6 is the default instrument's range and the MIDI note range
  (69–89), not the computer-key range.

## Deliberately not present

- **No Load example song, no Test MIDI.** One first-opening inspection
  showed alternate Tools labels ("Reset all settings / Reset MIDI
  learning / Load example settings"), but the repeatedly confirmed
  Tools list is Copy settings, Export learned MIDI, Clear learned MIDI,
  Revert to defaults, Panic. Neither Load example song nor Test MIDI
  exists on the original page, so neither is in this repo.
- **No preset save/load, no settings import, no audio export or
  recording, no EQ/chorus/delay.** None of these exist on the original.
- **No `file://` support.** AudioWorklet `addModule` needs http/https;
  the app must be served (see README). This matches the engine README.

## Documentation discrepancies in the original

- The engine README says the engine is "about 27 KB"; the file is
  78,121 bytes.
- The engine file header says "five duct flutes"; the code and README
  define seven instrument types.
