# Controls — Fantasy Ensemble: Whistles

Every control on the page, its default, its range, how it is shown, and
the engine parameter it drives. This is the original page's own
behaviour (from `js/ui.js` and `js/audio.js`), not a reconstruction.
Engine parameter ranges and defaults are from `PARAMS` in `js/core.js`.
UI percentages are the engine value × 100 unless noted. Slider step is
`(max-min)/400`, computed in ui.js.

## Instruments (engine `type`, 0–6)

| # | Instrument | Range | MIDI notes |
|---|---|---|---|
| 0 (default) | Ocarina | A4 to F6 | 69–89 |
| 1 | Bass Ocarina | A#3 to F5 | 58–77 |
| 2 | Tin Whistle in C | C5 to C7 | 72–96 |
| 3 | Tin Whistle in D | D5 to D7 | 74–98 |
| 4 | Conical Whistle in D | C5 to D7 | 72–98 |
| 5 | Conic Tin Whistle in C | C5 to D7 | 72–98 |
| 6 | Tenor Recorder | C4 to D6 | 60–86 |

Notes outside the chosen instrument's range are silent. The range label
under the instrument list updates per instrument. Each instrument has
its own inline SVG icon (ocarina, bass ocarina, tube, tube, seamed
conical ×2, recorder).

## The 15 sliders (MIDI Learn shows one Learn button per slider)

### Room and Output

| Label | UI default | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|
| Room | 30 | `30%` | `wet` | 0–1 | 0.3 |
| Room size | 0.8 | `0.8 s` | `size` | 0–1 | 0.4 |
| Volume | 70 | `70%` | `vol` | 0–1 | 0.7 |

Room % is `wet` × 100. Room size in seconds is
`(0.4 + 2.6*size^2)` s, so size 0 → 0.4 s, 0.4 → 0.8 s, 1 → 3.0 s.
Volume is the engine `vol`.

### Pitch

| Label | UI default | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|
| Breath drift | 100 | `100%` | `sens` | 0–2 | 1 |
| Keep in tune | 75 | `75%` | `skill` | 0–1 | 0.75 |
| Bend range | 2 | `2 st` | `bendRange` | 1–12 | 2 |
| Tuning A | 440.0 | `440.0 Hz` | `tuneA` | 415–466 | 440 |

### Articulation

| Label | UI default | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|
| Dynamics (toggle) | Velocity | — | `breathSrc` | 0–1 | 0 |
| Attack | 60 | `60%` | `tongue` | 0–1 | 0.6 |
| Chiff | 100 | `100%` | `chiff` | 0–2 | 1 |
| Release | 50 | `50%` | `release` | 0–1 | 0.5 |

### Vibrato

| Label | UI default | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|
| Depth | 15 | `15%` | `vib` | 0–1 | 0.15 |
| Rate | 5.2 | `5.2 Hz` | `vibRate` | 3–8 | 5.2 |
| Delayed | 50 | `50%` | `autoVib` | 0–1 | 0.5 |

### Noise

| Label | UI default | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|
| Air | 100 | `100%` | `noise` | 0–2 | 1 |
| Fingers | 100 | `100%` | `inc` | 0–2 | 1 |

Double-clicking a slider resets it to its default. Hovering a slider
label shows its description (verbatim tooltips from ui.js):

- Breath drift: `Blowing harder makes a duct flute go sharp, softer goes flat. 100% is as much as the real instrument; 0% keeps the pitch steady whatever the breath.`
- Keep in tune: `How much the player fixes that by ear, shading holes as they blow harder or softer. 0%: none, the pitch drifts with the breath; 100%: almost all of it.`
- Bend range: `Pitch bend wheel range, in semitones. Bending is half-holing.`
- Tuning A: `Concert pitch: the frequency of A4.`
- Attack: `How sharply notes start, from a soft "doo" to a hard "too" (with velocity).`
- Chiff: `The burst of air as the tongue lets the note go.`
- Release: `How notes end: 0% the tongue stops the air, 100% the breath fades away.`
- Depth: `Vibrato from the start of every note. Aftertouch adds to it.`
- Delayed: `Vibrato that fades in as a note is held, the way players add it to long notes.`
- Air: `The breath noise.`
- Fingers: `Fingers tapping the holes, and the tongue clicking.`
- Dynamics: `Where each note's loudness comes from. See How to play.`
- Pitch wheel: `Pitch bend (half-holing). Drag; it springs back.`
- Mod wheel: `Mod wheel: the breath in Mod (CC1) mode. Drag to move it.`

## Engine parameters with no UI slider

These keep their defaults and are included in the exported settings JSON:

| Param | Default | Meaning |
|---|---|---|
| `floor` | 0.2 | Controller mode: the breath with the controller at zero |
| `legato` | 1 | 1: overlapping notes slur; 0: every note is tongued |
| `slop` | 0.5 | Finger timing spread on slurs |

At init the page forces `legato` to 1 and `floor` to its default.

## Keyboard, wheels, expression pad

- On-screen keyboard A3–D7 (MIDI 57–98), 25 white keys, in a 130px
  container. Keys are absolutely positioned: white keys 4% wide, black
  keys 2.4% wide at the white-key boundary, 60% tall. Keys inside the
  current instrument's range are lit cream; keys outside it are muted
  (white #4A3E30, black #1A140F) and silent. Held white keys turn
  #E8C27A, held black keys #8A6A3A. Octave labels under the C keys
  (C4/C5/C6/C7) are #6B5A44 in-range, #2A2118 out-of-range. Clicking
  lower on a key gives a harder attack (velocity from the click's Y
  fraction of the keyboard, clamped 0.15–1). Dragging across keys
  slurs: the new note starts before the old one lifts.
- Computer keys (labels shown on the keys): A=C5, W=C#5, S=D5, E=D#5,
  D=E5, F=F5, T=F#5, G=G5, Y=G#5, H=A5, U=A#5, J=B5, K=C6, O=C#6,
  L=D6, P=D#6, ;=E6, from the octave base (default C5). Z/X shift the
  octave ±12 (48–96). Shift+key plays at half the pad velocity. Their
  velocity comes from the Expression pad (default 102/127).
- Pitch wheel: 36×108px, vertical, springs back to centre on release;
  bend ± the Bend range, in semitones. Its thumb follows the engine's
  bend (`viz[11]`) when not dragged. Mod wheel: 36×108px, vertical,
  stays where dragged; the breath in Mod mode. Its thumb follows the
  engine's breath (`viz[8]`). Moving the Mod wheel switches Dynamics
  to Mod with the toast `Breath now follows the controller`.
- Expression pad: 108×108, crosshairs, small tan dot. Left/right sets
  the computer keys' velocity (0–127), up/down sets the breath
  (0–100%). Default dot position: velocity 102, breath 50%. The
  velocity persists in localStorage (`ocarina-kbvel`); the pad title
  live-updates with the current values.

## Centre readout and graphs

- Large note name (52px Georgia) from the engine viz (the last
  sounding note), dim #6B5A44 at rest and bright #F3E2BF while
  sounding; `· cents` / `· Hz` readouts show the live deviation and
  frequency while a note sounds and the `·` placeholders at rest.
  Cents are smoothed (`centsS += (c - centsS) * 0.25`).
- Tuner: a canvas, -50..+50 cents, with a `#3A2F22` scale line, ticks
  every 10 cents (gold `#E8C27A` centre tick, `#6B5A44` others), and
  a dot that shows only while a note sounds: green `#9FD28A` when
  |cents| < 5, orange `#F0A060` otherwise.
- Spectrum: log scale 100 Hz to 12 kHz, 6 faint vertical gridlines at
  200/500/1000/2000/5000/10000 Hz, tan line, flat baseline at rest.
  Analyser: 8192-point FFT, smoothing 0.6, minDecibels -120; the
  trace is drawn mapped -110..0 dB. Waveform: tan line, 700 samples
  from the first upward zero-crossing, flat at rest, sine-like while
  sounding. No numeric axis ticks on either.

## MIDI

Web MIDI. Built-in mappings respond on ANY channel (the handler masks
only the status nibble); learned mappings are channel-specific
(channels 1–16). Incoming notes are transposed +12 semitones into the
engine (help text: "MIDI notes sound an octave up, so the instruments
sit an octave lower on your keyboard").

| MIDI | Action |
|---|---|
| Note on/off | `noteOn` / `noteOff` (velocity / 127) |
| CC1, CC2, CC11 | Breath (`control`); CC1 also moves the Mod wheel and pad dot |
| Pitch bend | `bend((value − 8192) / 8192)` |
| Channel aftertouch (0xD0), poly aftertouch (0xA0) | `aftertouch(value / 127)` (vibrato) |
| CC64 sustain | `sustain(value >= 64)` |
| CC120, CC123 | `panic()` |
| Sysex / clock / active sensing (0xF0+) | Ignored |

MIDI Learn: the header `MIDI Learn` pill toggles learn mode, which
shows a Learn button beside every slider. Click one (it shows `...`,
toast `Move a knob or fader for {Label}`), then move a knob or fader
to bind it on that channel (knobs must send absolute values). The
button then shows `CCn`. Click it to learn a different control,
right-click to clear it, Esc or a second click cancels while waiting.
A learned control replaces what that CC did before on that channel
(learning the mod wheel takes CC1 off the breath for that channel).
Learned mappings persist in localStorage
(`whistles-midi-learn-v1`) and keep showing their CC when MIDI Learn
is off. The header `MIDI` dot is grey with no device and lit when a
device is connected; the help INFO line shows the live MIDI status.

## Tools (in the How to play dialog)

| Tool | What it does |
|---|---|
| Copy settings | Copies a multi-line human-readable settings text to the clipboard (header line, one line per slider group, MIDI/rate/load line, `Notes: `); NOT JSON |
| Export learned MIDI | Downloads `whistles-midi-learn.json` (`{what, version, instrument, controller, learn: {param: {slider, ch, cc}}, settings: {all 20 params, 4 decimals}}`, 2-space indent) |
| Clear learned MIDI | Clears all MIDI Learn mappings |
| Revert to defaults | Restores all 20 params (and the instrument) to defaults |
| Panic (all notes off) | Silences everything immediately |

Toasts: `Settings copied`, `Learned MIDI exported`, `Learned MIDI cleared`,
`Defaults restored`, `Move a knob or fader for {Label}`,
`Breath now follows the controller`, `{Label}: CC {n}, channel {ch}`,
`{Label}: MIDI cleared`. Panic shows no toast.

## Persistence (localStorage)

| Key | Contents |
|---|---|
| `ocarina-settings-v1` | All 20 engine params |
| `whistles-midi-learn-v1` | Learned mappings `{param: {ch, cc}}` |
| `ocarina-kbvel` | Expression pad computer-key velocity (0–1) |

The Dynamics choice is one of the 20 saved params, so once it is
switched to Mod it stays Mod on later loads; Velocity is only the
fresh-load default.

## Header and footer

- Header: title `Fantasy Ensemble: Whistles`, `MIDI Learn` pill,
  `MIDI` dot, `?` help button (a full-height bar at the right edge,
  not a circle).
- Footer: `Version 1.1` / `Kevin MacLeod · incompetech.com` (link) /
  `License: CC0`, bottom-left, small and dark.
- Start overlay: dimmed page behind; centred dark-brown rounded dialog
  with the gold serif title and a gold-outlined `Start` button.
  Clicking Start starts the audio; the overlay hides. On `file://`
  the worklet loads from a `data:` URL, so no server is needed.
