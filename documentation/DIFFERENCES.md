# Differences, corrections, and unverified items

As of v1.4.0 the page files are the original Incompetech page code
(CC0), copied verbatim. The long list of reconstructions and
approximations that used to live here is gone, because the code that
was approximated is now the original code. What remains is: the small
number of deliberate deviations, the record of what the earlier
reconstruction got wrong (kept so the correction is on the record),
and what is still unverified.

## The page is the original code

- `index.html`, `style.css`, `js/core.js`, `js/audio.js`, `js/ui.js`
  and `favicon.ico` are the files served by
  https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html,
  recovered 2026-12-05 from a HAR capture of the live page plus a saved
  copy of the rendered page. Each file carries a CC0 marker (header
  comment, or the page footer "License: CC0"). Untouched copies are kept
  under `original-page/`; `tests/verbatim.js` fails if a live file
  drifts from them.
- The synthesis engine as served (`js/core.js`, 76,969 bytes) and the
  downloadable Synthesis Core (`original-source/`, 78,121 bytes) are
  two packagings of the same engine body. The zip adds a header comment,
  a 128-sample block-chunking wrapper on `process()`, a `mod()`
  override and an `info` object; the page uses neither `mod()` nor
  `info`. `tests/engine-equivalence.js` renders the same notes with the
  same seed through both and requires sample-identical output (0
  differing samples out of 288,000).

## Deliberate deviations (the only ones)

- **`index.html` is `play.html` renamed, plus one line.** GitHub
  Pages needs an index file, and the original has no `<link
  rel="icon">`, so the browser's default `/favicon.ico` request would
  404 on a Pages subpath. The one added line is `<link rel="icon"
  href="favicon.ico">`. Everything else is byte-identical to
  play.html. Enforced by `tests/verbatim.js`. The favicon itself is
  the site-wide icon served from `incompetech.com/favicon.ico`
  alongside the CC0-licensed page; it carries no CC0 marker of its
  own because it is a binary file, so its inclusion rests on the page
  footer's "License: CC0" statement and the site's CC0 licensing
  rather than a marker in the file.
- **Hosting.** Served from GitHub Pages (a subpath) instead of
  incompetech.com. No code change follows from this except the favicon
  line above.
- **The zip engine is kept alongside.** `original-source/` holds the
  downloadable Synthesis Core for the test suite and provenance. The
  page itself runs `js/core.js`.

## What the earlier reconstruction got wrong (corrected in v1.4.0)

The v1.0.0–v1.3.1 builds reconstructed the page from screenshots and
browser inspections because view-source and DevTools were not openable
in the inspection browser. The recovered source shows these were wrong:

- **Layout structure.** The page is a 2-column `main` grid (230px left
  + content) with a separate 4-column `footer` grid (tail, wheels,
  keys, pad) and absolutely positioned keys — not the 3-column grid
  the reconstruction used. The v1.3.x rounds spent three iterations
  tuning that grid to the original's measured anchors; the real
  structure lands on them by construction (keyboard 1416px wide, not
  the reconstruction's 1410px).
- **Room.** Not a 0–2 s scale with a wet/dry mix. Decay is
  `0.4 + 2.6*size^2` seconds (0.4–3 s, quadratic); dry gain is
  `1 - 0.4*wet`, wet gain `0.9*wet`; the chain is convolver → sum →
  DynamicsCompressor (threshold -6, knee 6, ratio 8, attack 0.002,
  release 0.2) → trim -5.7 dB → analyser → destination.
- **Copy settings.** A multi-line human-readable text (header line,
  one line per slider group, a MIDI/rate/load line, `Notes: `), not
  the JSON export. The reconstruction copied JSON.
- **Export learned MIDI, non-empty case.** Learn entries are
  `{"<param>": {"slider": "<label>", "ch": <1-16>, "cc": <n>}}`,
  not `{"<param>": <CC number>}`. Learned CCs are channel-specific;
  the reconstruction treated them as channel-agnostic.
- **Octave labels.** `#6b5a44` in-range and `#2a2118` out-of-range, not
  tan `#c9a36a`. The tan reading in v1.3.1 was anti-aliased text
  sampled from a screenshot.
- **Cents dot.** Green `#9fd28a` when |cents| < 5, orange `#f0a060`
  otherwise — not always orange. It is drawn on the tuner canvas,
  not a DOM element; the whole tuner (scale line, ticks, dot) is
  canvas-drawn.
- **Note and readouts.** The note is 52px Georgia with a 14px gap to
  the readouts (not 56px / 126px). Cents are smoothed
  (`centsS += (c - centsS) * 0.25`); the note name comes from the
  engine viz, not the pressed key.
- **Wheels.** 36×108px with a 12%-tall thumb, positioned by
  `top = (1-v)*88%`. The Mod wheel thumb follows the engine's breath
  (`viz[8]`); the Pitch wheel thumb follows bend (`viz[11]`) when not
  dragged. The reconstruction's wheels were 128px with a fixed 30px
  thumb and no viz following.
- **Held black key.** `#8a6a3a`, not `#e8c27a` (white held keys are
  `#e8c27a`).
- **Engine seed.** Random per start (`(Math.random()*1e9)|0`), not the
  fixed 12345 the reconstruction used. The original is
  non-deterministic across loads.
- **Audio load.** Measured in the worklet over 375 blocks and exposed
  as `viz[7]`; the engine's `load` field is written by the worklet,
  not stuck at 0. The reconstruction measured `process()` time on the
  main thread.
- **Viz rate.** Posted every 8 blocks (~47 Hz at 48 kHz), not ~30 Hz.
- **Spectrum / waveform.** The analyser min is -120 dB (the trace is
  drawn mapped -110..0 dB); the waveform draws 700 samples from the
  first upward zero-crossing. The reconstruction's -110 dB analyser
  min and ~7-cycle slice were pixel-matched guesses.
- **`file://` support.** The page works from `file://`: the worklet
  source is assembled from function text and loaded via a `data:` URL
  there (Blob URL on http/https). The reconstruction required a
  server and told the user `file://` would not work.
- **Left column.** Its cards have no chrome (no background, no
  border). The reconstruction gave them card styling.
- **Keyboard height.** The container is 130px; the key fill is 128px.
  The reconstruction forced 128px on the container.
- **MIDI scope.** Built-in mappings respond on ANY channel (the
  handler masks only the status nibble); only learned mappings are
  channel-specific. The reconstruction said channel 1 only. Also:
  CC120/CC123 panic, sysex/clock/active sensing ignored, poly
  aftertouch (0xA0) supported alongside channel aftertouch (0xD0).
- **Persistence keys.** Settings `ocarina-settings-v1`, learned MIDI
  `whistles-midi-learn-v1`, pad velocity `ocarina-kbvel` — not the
  keys the reconstruction invented.
- **Slider steps.** `(max-min)/400`, computed in code — e.g. Bend
  range steps 0.0275, Tuning A 0.1275. The reconstruction used
  rounder steps.
- **Pad title.** Dynamic: `Expression: computer keys velocity 102,
  breath 50%. Up and down is the breath …` with live values, not the
  static text in play.html.
- **Mobile overflow.** The reconstruction had ~5px of horizontal
  overflow at 390px after two fix attempts. The original's own
  responsive CSS has none (scrollWidth == clientWidth at 390px).
- **Help text.** The dialog wording in the reconstruction was
  paraphrased from inspection notes. It is now the original's
  verbatim text, including the full Keep-in-tune tooltip (the
  reconstruction had substituted engine README wording for a
  truncated inspection).

## Still unverified

- **Real MIDI hardware.** No MIDI device has been connected and played
  through the page (browser or hardware). The MIDI code is the
  original's, but its behaviour with a real controller is untested by
  this repo. The earlier "access refused" result was the inspection
  browser declining MIDI access, not a page defect.
- **The plugin / DAW path.** `ui.js` and `audio.js` contain branches
  for the AU/VST3 plugin build (`window.__JUCE__`, `A.native`,
  `A.copyText`, `A.onState`): settings from the host, hidden
  export/learn buttons, no splash. None of that runs on the web and
  none of it is tested here. It is left exactly as the original wrote
  it.
- **Full-chain audio comparison.** The audio chain (engine, room,
  compressor, trim, analysers) is now the original's code, so there is
  no reconstructed chain left to compare. What remains is only the
  variation any browser page has: sample rate, the random per-start
  seed, and the host's audio path.

## Deliberately not present

- **No Load example song, no Test MIDI.** Neither exists on the
  original page.
- **No preset save/load, no settings import, no audio export or
  recording, no EQ/chorus/delay.** None of these exist on the original.

## Documentation discrepancies in the original

- The engine README says the engine is "about 27 KB"; the file is
  78,121 bytes.
- The engine file header says "five duct flutes"; the code and README
  define seven instrument types.
