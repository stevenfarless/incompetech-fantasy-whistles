# BUILD SPEC — Incompetech Fantasy Ensemble Whistles, standalone recreation

## Goal
Faithful standalone recreation of the original Whistles web instrument v1.1
(https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html),
using the original CC0 synthesis engine verbatim. No redesign, no new features
beyond what the original has. Everything reconstructed (UI, MIDI, room) must be
documented as reconstructed in `documentation/DIFFERENCES.md`.

## Sources of truth (read these first)
- Engine + README: `original-source/Whistles-SynthesisCore/` — DO NOT MODIFY.
  Read `whistles-core.js` fully, especially the header model comment,
  `Engine.prototype.getViz` (~line 968), and the Node/worklet export wrapper
  (~lines 978-989). Read `README.md` fully (interface, 20 params, MIDI map).
- Verified export format: `~/workspace/incompetech-whistles-discovery/whistles-midi-learn.json`
  (500 bytes, exact `Export learned MIDI` output at defaults).
- Visual fidelity + help text + tools behavior: the two browser inspection
  reports in this chat (controls, defaults, colors, layout, help dialog text,
  toasts, spectrum/waveform behavior, MIDI Learn behavior).
- This spec. Where this spec and the reports disagree, the reports win and
  the difference goes in DIFFERENCES.md.

## Repo layout (scaffold already exists)
```
incompetech-fantasy-whistles/
├── README.md
├── LICENSE                     # CC0, already copied from the zip
├── index.html                  # the recreation of play.html
├── styles/styles.css
├── src/
│   ├── app.js                  # UI, MIDI, keyboard, wheels, pad, tools
│   └── worklet-processor.js    # AudioWorkletProcessor wrapping the engine
├── original-source/Whistles-SynthesisCore/   # UNTOUCHED, do not edit
├── tests/                      # node tests (see Testing)
├── documentation/
│   ├── BUILD-SPEC.md           # this file
│   ├── SOURCE-DISCOVERY.md
│   ├── CONTROLS.md
│   └── DIFFERENCES.md
└── .github/workflows/          # node tests workflow + Pages deploy workflow
```
No `assets/` audio: there are no samples. Do not duplicate the engine file;
`index.html` / the worklet load it from
`original-source/Whistles-SynthesisCore/whistles-core.js`.
AudioWorklet `addModule` needs http/https, so the app must be served
(`python3 -m http.server`); document that `file://` will not work.

## Engine integration (verbatim, no rewrite)
- Host: `AudioWorkletNode`, processor in `src/worklet-processor.js` creates
  `new SynthesisCoreWhistles.Engine(sampleRate)` (seed default 12345) and calls
  `e.process(o[0], o[1], o[0].length)` per block.
- Port messages from main thread: `{t:'on',n,v}`, `{t:'off',n}`,
  `{t:'mod',v}`, `{t:'bend',v}`, `{t:'param',k,v}`, `{t:'control',v}`,
  `{t:'aftertouch',v}`, `{t:'sustain',on}`, `{t:'panic'}` (mirror the README
  example's processor).
- `process()` output is dry stereo. Main thread adds room + limiting + volume.
- Viz: use `Engine.prototype.getViz`. Read its actual output shape in the
  source first, then have the worklet post viz data to the main thread
  throttled (~30 Hz). Do not run a second engine on the main thread for viz.
- Note readout (name/cents/Hz): derive from viz data if it provides frequency;
  otherwise compute from the sounding note and engine state and say so in
  DIFFERENCES.md. At rest show `· cents` / `· Hz`, note name persists.

## Room (reconstructed approximation — say so in DIFFERENCES.md)
- Generated stereo impulse reverb (noise-decay impulse), no external files.
- UI `Room` % maps to engine `wet` (30% = 0.3); UI `Room size` seconds maps to
  engine `size` on a 0–2 s scale (0.8 s = 0.4). Wet/dry mix from `wet`.
- Output limiting on top (soft clip or DynamicsCompressor), then Volume.
- `vol` scales as vol squared (per engine README).

## UI — layout and style (from screenshot-sampled fidelity data)
- Single screen, no scroll at desktop size. Dark warm brown/black theme.
  Page bg sampled `#17120d` / header `#1d1610`; panels `#201913` with thin
  lighter border, rounded corners. Text pale cream/tan; title gold `#e8c26c`;
  accent tan/gold `#c9a36a` (slider fill/knobs, selected toggle,
  toast bg); held key `#E8C27A`. Slider unfilled track grey `#858585`.
  White keys cream `#eadcc2`; black keys `#2a2118`; out-of-range keys
  muted white `#4A3E30`, black `#1a140f`. Selected
  instrument button `#6b4e26`; unselected `#2a2118`. "?" button `#4d2713`.
  (Hexes are screenshot-sampled, not computed styles — note that in DIFFERENCES.md.)
- Title serif ~28px gold, top-left: `Fantasy Ensemble: Whistles`. Body small
  sans-serif ~13–14px; section headings uppercase ~12–13px.
- Header: title left; `MIDI Learn` pill, `MIDI` + grey dot, `?` at top right.
- Left column: INSTRUMENT (7 buttons), range label under it, ROOM AND OUTPUT
  (Room, Room size, Volume), footer bottom-left.
- Centre: large note name (dim `#6B5A44` at rest, bright `#F3E2BF` while
  sounding), horizontal cents tick-scale with 24px gold centre tick
  over a `#3A2F22` line (orange `#F0A060` dot, shown only while
  sounding), `· cents` / `· Hz` readouts.
- Right: `SPECTRUM 100 Hz to 12 kHz` graph above `WAVEFORM` graph.
  Spectrum: log scale 100 Hz–12 kHz, 6 faint vertical gridlines, tan line,
  flat baseline at rest. Waveform: tan line, flat at rest, sine-like live.
  No numeric axis ticks on either.
- Middle row, four panels left to right: PITCH, ARTICULATION, VIBRATO, NOISE
  (164px tall).
- Bottom row (128px tall): Pitch and Mod vertical wheels left, on-screen
  keyboard centre, Expression pad right.
- Sliders: thin track, tan fill left of knob, small round tan knob, value
  right-aligned in tan text. Double-click a slider resets it. Hover on a
  slider name shows its description (tooltips below).
- Footer: `Version 1.1` / `Kevin MacLeod · incompetech.com` (link) /
  `License: CC0`.
- Start overlay: dimmed page behind; centred dark-brown rounded dialog with
  only the gold serif title and a gold-outlined `Start` button. Clicking Start
  (or anywhere) enters the instrument and resumes audio.
- Toasts: small rounded tan/brown pills, bottom-centre. Exact strings:
  `Settings copied`, `Learned MIDI exported`, `Learned MIDI cleared`,
  `Defaults restored`, `Move a knob or fader for {Label}`.
- Help dialog (`?`): dark-brown rounded panel, tan text, three columns, `x`
  close top-right, title `How to play`. Full verbatim text (CC0) from the
  fidelity report — ON-SCREEN KEYS, SETTINGS, DYNAMICS, MIDI LEARN, MIDI,
  INFO (live `MIDI: ...` status + `Audio load: n% (peak n%)`), TOOLS.
  Implement Audio load as a live measured value: worklet measures its
  `process()` time fraction and posts it (avg + peak); document as reconstruction.

## Controls — exact labels, defaults, mapping (UI → engine param)
15 sliders (MIDI Learn shows exactly 15 Learn buttons, one per slider):
- ROOM AND OUTPUT: Room 30% → `wet` 0.3 (0–100%); Room size 0.8 s → `size`
  0.4 (0–2 s, 1 decimal); Volume 70% → `vol` 0.7 (0–100%).
- PITCH: Breath drift 100% → `sens` 1; Keep in tune 75% → `skill` 0.75;
  Bend range 2 st → `bendRange` 2 (1–12 st); Tuning A 440.0 Hz → `tuneA` 440.
- ARTICULATION: Dynamics toggle Velocity/Mod → `breathSrc` 0/1 (Velocity
  selected); Attack 60% → `tongue` 0.6; Chiff 100% → `chiff` 1; Release 50%
  → `release` 0.5.
- VIBRATO: Depth 15% → `vib` 0.15; Rate 5.2 Hz → `vibRate` 5.2 (3–8 Hz);
  Delayed 50% → `autoVib` 0.5.
- NOISE: Air 100% → `noise` 1; Fingers 100% → `inc` 1.
- Engine params with NO UI slider (keep at defaults, but they ARE in the
  exported settings JSON): `floor` 0.2, `legato` 1, `slop` 0.5.
- Instrument buttons (type 0–6): Ocarina (default), Bass Ocarina,
  Tin Whistle in C, Tin Whistle in D, Conical Whistle in D,
  Conic Tin Whistle in C, Tenor Recorder. Range label under the list updates
  per instrument: Ocarina A4 to F6, Bass Ocarina A#3 to F5, Tin Whistle in C C5 to C7,
  Tin Whistle in D D5 to D7, Conical Whistle in D C5 to D7, Conic Tin Whistle in C
  C5 to D7, Tenor Recorder C4 to D6. Notes outside the range are silent.
- Slider hover descriptions (verbatim tooltips):
  - Breath drift: `Blowing harder makes a duct flute go sharp, softer goes flat. 100% is as much as the real instrument`
  - Keep in tune: full text was truncated in inspection (`…0%: none, the pi…`);
    use the README wording: `How much of that pitch rise the player corrects (with a lag of 160 ms)` and flag it in DIFFERENCES.md.
  - Bend range: `Pitch bend wheel range, in semitones. Bending is half-holing.`
  - Tuning A: `Concert pitch: the frequency of A4.`
  - Attack: `How sharply notes start, from a soft ‘doo’ to a hard ‘too’ (with velocity).`
  - Chiff: `The burst of air as the tongue lets the note go.`
  - Release: `How notes end: 0% the tongue stops the air, 100% the breath fades away.`
  - Depth: `Vibrato from the start of every note. Aftertouch adds to it.`
  - Delayed: `Vibrato that fades in as a note is held, the way players add it to long notes.`
  - Air: `The breath noise.`
  - Fingers: `Fingers tapping the holes, and the tongue clicking.`
  - Dynamics: `Where each note's loudness comes from. See How to play.`
  - Pitch wheel: `Pitch bend (half-holing). Drag; it springs back.`
  - Mod wheel: `Mod wheel: the breath in Mod (CC1) mode. Drag to move it.`
  - Expression pad: `Expression: computer keys velocity 102, breath 50%. Up and down is the breath (like the mod wheel), left and right the velocity of the computer keys.` (values live-update)

## Keyboard, wheels, pad
- On-screen keyboard A3–D7 (25 white keys), 128px tall; only the current
  instrument range is lit cream, outside keys muted (white `#4A3E30`,
  black `#1a140f`). White-key computer letters: A S D F G H J K L ;
  (C5 under A, C6 under K; C4/C5/C6/C7 octave labels under the C keys).
  Black-key letters: W E T Y U O P. Held key turns `#E8C27A`. Clicking lower on a key gives a harder attack. Drag across keys
  to slur (overlapping notes). Computer-key mapping (from observed labels):
  A=C5, W=C#5, S=D5, E=D#5, D=E5, F=F5, T=F#5, G=G5, Y=G#5, H=A5, U=A#5,
  J=B5, K=C6, O=C#6, L=D6, P=D#6, ;=E6. Velocity for computer keys comes from
  the Expression pad X position (default 102/127).
- Pitch wheel: vertical, springs back to centre on release; bend ±`bendRange`.
  Mod wheel: vertical, stays where dragged; breath in Mod mode.
- Expression pad: square dark pad, faint crosshairs, small tan dot (default
  right-centre: velocity 102, breath 50%). Up/down = breath, left/right =
  computer-key velocity.

## MIDI
- Web MIDI (`navigator.requestMIDIAccess`): notes on channel 1, pitch bend,
  aftertouch (vibrato), CC1 mod wheel / CC2 breath / CC11 expression → breath,
  CC64 sustain, CC120/CC123 panic.
- Help text states: `MIDI notes sound an octave up, so the instruments sit an
  octave lower on your keyboard.` Implement incoming MIDI notes transposed
  +12 semitones into the engine, and flag this in DIFFERENCES.md as
  following the help text (not live-verified with a device).
- Header `MIDI` dot: grey when no access/refused, lit when a device is
  connected/active. Help INFO line shows the live MIDI status string.
- MIDI Learn: toggle adds 15 small dark pill `Learn` buttons in tan text,
  one right of each slider value. Click one → it shows `...` and toast
  `Move a knob or fader for {Label}`; the next CC received binds to that
  slider; the button then shows the CC number. Click it to learn a different
  control, right-click to clear, Esc or second click cancels a waiting Learn.
  A learned control replaces what that CC did before (learning the mod wheel
  takes CC1 off the breath). Learned sliders keep showing their CC when MIDI
  Learn is off. Knobs must send absolute values. Persist mappings in
  localStorage.

## Tools (help dialog) — only these exist
- Copy settings: copies the settings+learn JSON (same format as the export
  file) to the clipboard; toast `Settings copied`. (Exact copied string was
  not observable on the page; the export format is the verified format —
  flag as inferred in DIFFERENCES.md.)
- Export learned MIDI: downloads `whistles-midi-learn.json` in the exact
  observed format: `{"what":"Whistles MIDI Learn and settings","version":"1.1",
  "instrument":"<name>","controller":"<name or empty>","learn":{...},
  "settings":{all 20 engine params}}`. At defaults it must match the
  discovery copy byte-for-byte (see Testing). Toast `Learned MIDI exported`.
- Clear learned MIDI: clears mappings; toast `Learned MIDI cleared`.
- Revert to defaults: restores all defaults; toast `Defaults restored`.
- Panic (all notes off): silences everything; no toast.
- DO NOT add `Load example song` or `Test MIDI`: neither button exists on
  the original page. (One first-opening inspection showed alternate Tools
  labels `Reset all settings / Reset MIDI learning / Load example settings`;
  the repeatedly confirmed list above wins; note the discrepancy in
  DIFFERENCES.md.)
- No preset save/load, no settings import, no audio export/record, no
  EQ/chorus/delay. Do not invent them.

## Settings persistence
- Persist settings, instrument, and MIDI Learn mappings in localStorage.
  This is a reconstruction choice (original persistence behavior was not
  verified); say so in DIFFERENCES.md.

## Testing
- Run the original engine suite: `node original-source/Whistles-SynthesisCore/test/run.js`
  must pass (it already does; keep it as the reference, do not modify it).
- `tests/` (new, node, no dependencies):
  - Export-format test: build the default settings JSON exactly as the app
    exports it and compare byte-for-byte with
    `~/workspace/incompetech-whistles-discovery/whistles-midi-learn.json`.
  - Param-mapping test: every UI slider's default maps to the engine
    `PARAMS` default; every control in CONTROLS.md exists in the DOM
    (parse `index.html` + `src/app.js` statically, or drive the page in
    node with a minimal DOM stub — keep it simple and deterministic).
  - Worklet-processor test: load `src/worklet-processor.js` in node with a
    stub `registerProcessor`/`AudioWorkletProcessor` and a stubbed engine
    global, drive noteOn/process, assert finite stereo output.
  - Example-render smoke test: run the original `example.js` in a temp dir
    (never in `original-source/`) and verify the WAV header (RIFF, 48 kHz,
    stereo, 16-bit).
  - Offline test: grep `index.html`, `styles/`, `src/` for external loads
    (`http://`, `https://`, `//cdn`, `@import`, `fetch(`); the only
    `https://` allowed are the CC0 legal-code link and the incompetech.com
    footer hyperlink (links, not loads). No external scripts, fonts, or
    images anywhere.
- `npm test` equivalent: keep zero dependencies; a `package.json` with
  `"test": "node tests/run-all.js"` (or plain `node` invocations) is fine.
  No build step.

## Docs to write
- `README.md`: what it is, original + license (CC0), how to run locally
  (serve over http; `python3 -m http.server`, open `index.html`),
  features/controls summary, MIDI, testing (`node` tests), project layout,
  link to `documentation/`.
- `documentation/SOURCE-DISCOVERY.md`: condensed source-discovery report
  (engine zip, no samples, CC0, controls inventory, what is reconstructed).
- `documentation/CONTROLS.md`: full control → engine param table with
  defaults, ranges, formatting, and the 15-slider MIDI Learn list.
- `documentation/DIFFERENCES.md`: every reconstruction, assumption, and
  unverified item (room implementation, MIDI +12 transpose, Copy settings
  string, settings persistence, Audio load measurement, Keep-in-tune tooltip,
  screenshot-sampled colors, Tools-label discrepancy, no `Load example song` /
  `Test MIDI`, play.html source never directly read).

## Git rules (standing, do not break)
- Repo-local identity is already set: Steven /
  `125781365+stevenfarless@users.noreply.github.com`. Never attribute work to
  any AI assistant in commits, PRs, or docs. No co-author trailers, and no
  notes claiming an assistant authored the work.
- Commit in small logical commits with clear messages.
- Do NOT create a GitHub repo, do NOT push, do NOT add a remote. That step
  happens after verification, by the main agent with the user.
- Do NOT modify anything under `original-source/`. Verify at the end with
  `sha256sum` against the zip that the engine copy is still byte-identical
  (whistles-core.js sha256 `b3e8181ee7625fe03dd9d8ab60202157ded570e40e55aa19e0e69dfb551726e3`).
