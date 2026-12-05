# Fantasy Ensemble Whistles — Incompetech

A loyal 1:1 fork of Kevin MacLeod's Fantasy Ensemble Whistles (v1.1),
hosted on GitHub Pages.

- **Original:** https://incompetech.com/music/instruments/Fantasy%20Ensemble/whistles/play.html
- **License:** CC0 1.0 Universal (see `LICENSE`)
- **Live:** https://stevenfarless.github.io/incompetech-fantasy-whistles/

Seven duct flutes — Ocarina, Bass Ocarina, Tin Whistle in C, Tin Whistle
in D, Conical Whistle in D, Conic Tin Whistle in C, Tenor Recorder —
played from an on-screen keyboard, the computer keyboard, or a MIDI
controller. The sound is synthesised from measured partial tables; there
are no samples.

## Run it

Double-click `index.html` — the page works from `file://`. Or serve the
folder (`python3 -m http.server`) and open http://localhost:8000/, then
click **Start**. No build step, no dependencies.

## Differences from the original

Two, both needed to host it here:

- `play.html` is named `index.html`, so the site root serves it.
- One line added to `index.html`: `<link rel="icon" href="favicon.ico">`
  (the original has no icon link, and the browser's default `/favicon.ico`
  request would 404 on a Pages subpath).

Everything else is the original page, verbatim.
