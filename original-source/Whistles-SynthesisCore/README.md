# Whistles - Synthesis Core

The sound engine of the Fantasy Ensemble Whistles, on its own: no interface, no MIDI parsing, no room. It is the same code the web page and the plug-ins run, in one file you can build into anything: a game, a sequencer, a generative score, a different plug-in.

Seven duct flutes, chosen with the `type` parameter: an alto ocarina in C with 12 holes (the default, A4 to F6, MIDI 69 to 89), a bass ocarina, tin whistles in C and D, a conical whistle in D, a conic tin whistle in C and a tenor recorder. Notes outside the chosen instrument's range are silent. One voice: it is a wind instrument.

## Files

- `whistles-core.js` - the engine (about 27 KB, no dependencies)
- `example.js` - renders a phrase to `example.wav`
- `test/run.js` - behavior checks: `node test/run.js`
- `LICENSE` - CC0 1.0

## Using it

In node or with a bundler:

```js
var Whistles = require('./whistles-core.js');
var e = new Whistles.Engine(48000);
var L = new Float32Array(128), R = new Float32Array(128);
e.mod(0.6);                // breath from the mod wheel
e.noteOn(76, 0.7);         // E5
e.process(L, R, 128);      // call once per block
e.noteOff(76);
```

`node example.js` renders a short phrase to `example.wav` with no other software.

In a web page, as an AudioWorklet. Load the engine file into the worklet first; it puts `SynthesisCoreWhistles` on the worklet's global scope. (`addModule` needs the page served over http or https; a local server is fine.)

```js
// main thread
const ctx = new AudioContext();
await ctx.audioWorklet.addModule('whistles-core.js');
await ctx.audioWorklet.addModule('my-processor.js');
const node = new AudioWorkletNode(ctx, 'my-instrument', { numberOfInputs: 0, outputChannelCount: [2] });
node.connect(ctx.destination);
node.port.postMessage({ t: 'on', n: 60, v: 0.8 });

// my-processor.js
class MyInstrument extends AudioWorkletProcessor {
  constructor() {
    super();
    this.e = new SynthesisCoreWhistles.Engine(sampleRate);
    this.port.onmessage = (m) => {
      const d = m.data;
      if (d.t === 'on') this.e.noteOn(d.n, d.v);
      else if (d.t === 'off') this.e.noteOff(d.n);
      else if (d.t === 'mod') this.e.mod(d.v);
      else if (d.t === 'bend') this.e.bend(d.v);
      else if (d.t === 'param') this.e.setParam(d.k, d.v);
    };
  }
  process(inputs, outputs) {
    const o = outputs[0];
    this.e.process(o[0], o[1], o[0].length);
    return true;
  }
}
registerProcessor('my-instrument', MyInstrument);
```

In a plain page script (offline rendering, for example) the same global is available after a `<script src="whistles-core.js">` tag.

## Interface

```js
var e = new SynthesisCoreWhistles.Engine(sampleRate, seed);   // seed is optional (default 12345)
```

| call | what it does |
|---|---|
| `noteOn(note, velocity)` | MIDI note number, velocity 0 to 1. |
| `noteOff(note)` | Releases the note. If other notes are still held, the most recent one takes over (slurred). |
| `mod(value)` | Mod wheel, 0 to 1. Breath (air pressure). Switches `breathSrc` to 1 the first time, as the plug-in does when you move the wheel. |
| `bend(value)` | Pitch wheel, -1 to 1. Scaled by `bendRange`. |
| `sustain(on)` | Sustain pedal, true or false. While held, overlapping notes always slur, even with `legato` at 0. |
| `setParam(name, value)` | Any parameter below. Values are clamped to the range.  |
| `panic()` | Silences everything at once. |
| `process(left, right, count)` | Writes `count` samples into two Float32Array or Float64Array buffers (it overwrites, it does not add). Any count works; `count` defaults to `left.length`. |
| `control(value)` | Breath controller, 0 to 1 (CC1, CC2 or CC11 in the plug-in). Same as `mod()` without switching `breathSrc`. |
| `aftertouch(value)` | Channel pressure, 0 to 1. Adds vibrato. |

Events take effect at the start of the next `process` call. For sample-accurate timing, split your blocks at event times. The engines were built and tested with blocks of 128 samples, like the web pages and plug-ins use; results do not depend on block size.

Output is dry stereo at roughly -1 to 1. Peaks reach about 0.45 at full breath. The web pages and plug-ins add a room and output limiting on top; that is left to you.

## How it plays

- Breath is everything. It sets loudness, tone color and pitch together. It comes from velocity (`breathSrc` 0) or from a controller (`breathSrc` 1). A breath controller or expression pedal on `control()` or `mod()` gives a continuous range between staccato and legato.
- Separate notes are tongued: a short "t" chiff and a gate that opens in 3 to 32 ms (harder tongue and higher velocity are faster). A new note while the last is still sounding closes the tongue for 10 to 20 ms first.
- Overlapping notes slur, the way fingers change. At velocity 0.55 and up a slur is quick (about 15 to 25 ms for a third or fifth, up to 40 ms for an octave); a step of a semitone just changes fingering. Softer velocity on the new note makes the slur slower, up to about 0.9 s for an octave. Slurs leave the note at once, move finger by finger at uneven speeds, dip in level and overshoot slightly.
- Pitch rises with breath (about 110 cents per unit of breath above 0.55), and the player corrects part of it, late. Very hard breath goes sharp and unstable, as a real ocarina does instead of overblowing.
- Short notes end with a tongue stop. Long notes end with the breath dying away (`release`).
- Pitch bend is half-holing: it bends and gets breathier.
- The tone is a phase-locked fundamental with partials 2 to 8 at measured levels that change with pitch (each fingering has its own color) and grow with breath on the low notes. The breath noise is a hollow scrape rung through the vessel's resonance, not white noise.

## Parameters

Also in `SynthesisCoreWhistles.PARAMS` as `name: [min, max, default]`.

| name | min | max | default | what it does |
|---|---|---|---|---|
| `type` | 0 | 6 | 0 | Instrument type: 0 Ocarina (A4 to F6), 1 Bass Ocarina (A#3 to F5), 2 Tin Whistle in C (C5 to C7), 3 Tin Whistle in D (D5 to D7), 4 Conical Whistle in D (C5 to D7), 5 Conic Tin Whistle in C (C5 to D7), 6 Tenor Recorder (C4 to D6). |
| `breathSrc` | 0 | 1 | 0 | 0: breath comes from note velocity. 1: breath comes from `control()` / `mod()`. `mod()` switches this to 1. |
| `floor` | 0 | 0.6 | 0.2 | Controller mode: the breath with the controller at zero. |
| `sens` | 0 | 2 | 1 | How strongly pitch rises with breath. 1 is natural. |
| `skill` | 0 | 1 | 0.75 | How much of that pitch rise the player corrects (with a lag of 160 ms). |
| `vib` | 0 | 1 | 0.15 | Vibrato depth. Aftertouch adds to it. |
| `vibRate` | 3 | 8 | 5.2 | Vibrato rate, Hz. |
| `autoVib` | 0 | 1 | 0.5 | Vibrato that grows in on long notes. |
| `legato` | 0 | 1 | 1 | 1: overlapping notes slur. 0: every note is tongued. |
| `tongue` | 0 | 1 | 0.6 | Tongue hardness: faster, sharper attacks. |
| `release` | 0 | 1 | 0.5 | Note ends: 0 tongue stop, 1 slow breath fade (notes shorter than 0.18 s always end with a tongue stop). |
| `slop` | 0 | 1 | 0.5 | Finger timing spread on slurs. |
| `noise` | 0 | 2 | 1 | Breath noise level. |
| `chiff` | 0 | 2 | 1 | Onset chiff level. |
| `inc` | 0 | 2 | 1 | Incidental sounds: tongue clicks, finger taps. |
| `bendRange` | 1 | 12 | 2 | Pitch bend range, semitones. Bending also half-holes: the tone gets breathier. |
| `tuneA` | 415 | 466 | 440 | Tuning reference, Hz. |
| `vol` | 0 | 1 | 0.7 | Output level. The output scales as vol squared. |
| `wet` | 0 | 1 | 0.3 | Not used by the engine (the web page's room). |
| `size` | 0 | 1 | 0.4 | Not used by the engine (the web page's room). |

## MIDI, as the plug-in maps it

| MIDI | call |
|---|---|
| note on / off | `noteOn(note, velocity / 127)`, `noteOff(note)` |
| CC1 mod wheel, CC2 breath, CC11 expression | `mod(value / 127)` |
| pitch bend | `bend((value - 8192) / 8192)` |
| channel aftertouch | `aftertouch(value / 127)` |
| CC64 sustain | `sustain(value >= 64)` |
| CC120, CC123 | `panic()` |

`SynthesisCoreWhistles.info` holds the name, range and voice count.

## Checking a port

`node test/run.js` checks range, tuning at medium breath, pitch against breath, player correction, release to silence, the tone threshold, loudness against breath, slur landing and timing, tonguing between quick notes, and speed. A port that passes these plays like the original.

The engine is plain loops over numbers with no dependencies, so it ports to C, C++, Rust or C# nearly line for line. Keep the same random number generator and seed if you want your port to match sample for sample.

## License

CC0 1.0 Universal. See `LICENSE`.
