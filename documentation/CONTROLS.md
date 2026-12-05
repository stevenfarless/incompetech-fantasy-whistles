# Controls — Fantasy Ensemble: Whistles recreation

Every control on the page, its default, its range, how it is shown, and the
engine parameter it drives. Engine parameter ranges and defaults are from
`SynthesisCoreWhistles.PARAMS` in the original engine. UI percentages are
the engine value × 100 unless noted.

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
under the instrument list updates per instrument.

## The 15 sliders (MIDI Learn shows one Learn button per slider)

### Room and Output

| Label | UI default | UI range | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|---|
| Room | 30 | 0–100 | `30%` | `wet` | 0–1 | 0.3 |
| Room size | 0.8 | 0–2 | `0.8 s` | `size` | 0–1 | 0.4 |
| Volume | 70 | 0–100 | `70%` | `vol` | 0–1 | 0.7 |

Room % is `wet` × 100. Room size in seconds is `size` × 2 s. Volume is the
engine `vol`; the engine scales its output as vol squared.

### Pitch

| Label | UI default | UI range | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|---|
| Breath drift | 100 | 0–200 | `100%` | `sens` | 0–2 | 1 |
| Keep in tune | 75 | 0–100 | `75%` | `skill` | 0–1 | 0.75 |
| Bend range | 2 | 1–12 | `2 st` | `bendRange` | 1–12 | 2 |
| Tuning A | 440.0 | 415–466 | `440.0 Hz` | `tuneA` | 415–466 | 440 |

### Articulation

| Label | UI default | UI range | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|---|
| Dynamics (toggle) | Velocity | Velocity / Mod | — | `breathSrc` | 0–1 | 0 |
| Attack | 60 | 0–100 | `60%` | `tongue` | 0–1 | 0.6 |
| Chiff | 100 | 0–200 | `100%` | `chiff` | 0–2 | 1 |
| Release | 50 | 0–100 | `50%` | `release` | 0–1 | 0.5 |

### Vibrato

| Label | UI default | UI range | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|---|
| Depth | 15 | 0–100 | `15%` | `vib` | 0–1 | 0.15 |
| Rate | 5.2 | 3–8 | `5.2 Hz` | `vibRate` | 3–8 | 5.2 |
| Delayed | 50 | 0–100 | `50%` | `autoVib` | 0–1 | 0.5 |

### Noise

| Label | UI default | UI range | Shown as | Engine param | Engine range | Engine default |
|---|---|---|---|---|---|---|
| Air | 100 | 0–200 | `100%` | `noise` | 0–2 | 1 |
| Fingers | 100 | 0–200 | `100%` | `inc` | 0–2 | 1 |

Double-clicking a slider resets it to its default. Hovering a slider label
shows its description (see the tooltips listed in
`documentation/DIFFERENCES.md` where a description was reconstructed).

## Engine parameters with no UI slider

These keep their defaults and are included in the exported settings JSON:

| Param | Default | Meaning |
|---|---|---|
| `floor` | 0.2 | Controller mode: the breath with the controller at zero |
| `legato` | 1 | 1: overlapping notes slur; 0: every note is tongued |
| `slop` | 0.5 | Finger timing spread on slurs |

## Keyboard, wheels, expression pad

- On-screen keyboard A3–D7 (MIDI 57–98), 25 white keys. Keys inside
  the current instrument's range are lit cream; keys outside it are
  muted (white #4A3E30, black #1A140F) and silent. Held keys turn
  #E8C27A. Clicking lower on a key gives a harder
  attack. Dragging across keys slurs (overlapping notes).
- Computer keys (labels shown on the keys): A=C5, W=C#5, S=D5, E=D#5, D=E5,
  F=F5, T=F#5, G=G5, Y=G#5, H=A5, U=A#5, J=B5, K=C6, O=C#6, L=D6, P=D#6,
  ;=E6. Their velocity comes from the Expression pad (default 102/127).
- Pitch wheel: vertical, springs back to centre on release; bend ± the Bend
  range, in semitones. Mod wheel: vertical, stays where dragged; the breath
  in Mod mode.
- Expression pad: left/right sets the computer keys' velocity (0–127),
  up/down sets the breath (0–100%). Default dot position: velocity 102,
  breath 50%.

## Centre readout and graphs

- Large note name (last sounding note; `C5` at rest), dim #6B5A44 at
  rest and bright #F3E2BF while sounding; a horizontal cents
  tick-scale with a 24px gold centre tick over a #3A2F22 line (the
  orange #F0A060 dot shows only while a note sounds), and the
  `· cents` / `· Hz` readouts, which show the live deviation and frequency
  while a note sounds and the `·` placeholders at rest.
- Spectrum: log scale 100 Hz to 12 kHz, 6 faint vertical gridlines, tan
  line, flat baseline at rest. Waveform: tan line, flat at rest, sine-like
  while sounding. No numeric axis ticks on either.

## MIDI

Web MIDI, channel 1. Incoming notes are transposed +12 semitones into the
engine (see `documentation/DIFFERENCES.md`).

| MIDI | Action |
|---|---|
| Note on/off | `noteOn` / `noteOff` (velocity / 127) |
| CC1 mod wheel | Breath (`mod`); also moves the Mod wheel and pad dot |
| CC2 breath, CC11 expression | Breath (`control`) |
| Pitch bend | `bend((value − 8192) / 8192)` |
| Channel aftertouch | `aftertouch(value / 127)` |
| CC64 sustain | `sustain(value >= 64)` |
| CC120, CC123 | `panic()` |

MIDI Learn: the header `MIDI Learn` pill adds a Learn button beside every
slider. Click one, then move a knob or fader to bind it (knobs must send
absolute values). The button then shows the CC number. Click it to learn a
different control, right-click to clear it, Esc or a second click cancels
while waiting. A learned control replaces what that CC did before. Learned
mappings persist in localStorage and keep showing their CC when MIDI Learn
is off. The header `MIDI` dot is grey with no device and lit when a device
is connected.

## Tools (in the How to play dialog)

| Tool | What it does |
|---|---|
| Copy settings | Copies the settings + MIDI Learn JSON to the clipboard |
| Export learned MIDI | Downloads `whistles-midi-learn.json` |
| Clear learned MIDI | Clears all MIDI Learn mappings |
| Revert to defaults | Restores all settings and the instrument to defaults |
| Panic (all notes off) | Silences everything immediately |

Toasts: `Settings copied`, `Learned MIDI exported`, `Learned MIDI cleared`,
`Defaults restored`, `Move a knob or fader for {Label}`. Panic shows no toast.

## Header and footer

- Header: title `Fantasy Ensemble: Whistles`, `MIDI Learn` pill, `MIDI` dot,
  `?` help button.
- Footer: `Version 1.1` / `Kevin MacLeod · incompetech.com` (link) /
  `License: CC0`.
- Start overlay: gold serif title and a gold-outlined `Start` button;
  clicking Start (or anywhere on the overlay) starts the audio.
