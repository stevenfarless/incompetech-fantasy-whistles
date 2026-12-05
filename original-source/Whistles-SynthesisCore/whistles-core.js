/*
 * Synthesis Core - Whistles (five duct flutes: ocarina, bass ocarina, tin whistles in C and D, conical whistle in D)
 * One file, no dependencies. Runs in node, in a web page and in an AudioWorklet.
 * See README.md for the interface, parameters and behavior.
 *
 * CC0 1.0 Universal: https://creativecommons.org/publicdomain/zero/1.0/
 */
var SynthesisCoreWhistles = (function () {
/* Whistles - core: the synthesis engine. CC0 1.0.
   No dependencies. Runs in the page, in an AudioWorklet (via Function.toString)
   and in node (for tests). Plain loops over numbers so it ports to C++ nearly
   line for line.

   Model in one paragraph: an ocarina is a Helmholtz resonator driven by an air
   jet. It has one resonance, so the tone is close to a sine with a few weak
   harmonics, and the pitch is set by the total open hole area. Blowing harder
   raises the pitch. The engine keeps a single phase-locked oscillator (a
   fundamental plus up to 8 harmonics whose levels depend on breath), noise
   shaped by the same resonance, edge hiss, and short incidental sounds
   (chiff, tongue clicks, finger taps on the body). A small "player" layer
   turns notes and controllers into breath pressure, tongue gating, finger
   transitions, vibrato and imperfect pitch compensation. */
function whistlesCore() {
  'use strict';
  var TWO_PI = 2 * Math.PI;
  var NH = 16;           // partials the oscillator can make (types use np of them: 8 for the ocarinas)
  var NC = 8;            // breath resonators (whistle comb)
  var BLOCK = 16;        // control-rate update interval in samples
  var VIZ_SIZE = 12;

  // Instrument types. lo/hi: sounding range as MIDI notes. tab: measured
  // partial levels (dB relative to the fundamental, partials 2 to 8) at
  // anchor notes, interpolated by the sounding pitch and held flat past the
  // ends. slope: dB each partial gains per dB of tone level, at the bottom
  // of the range, fading to none at the top. noise/hiss: breath noise and
  // edge hiss multipliers. q: resonance sharpness of the breath noise.
  // sens: how strongly pitch follows breath.
  // Alto: measured from a Nighthawk 12-hole alto, three recordings, B4 to
  // F6 (no data below B4 or at E6; held flat / interpolated there). Near-
  // sine, and every fingering has its own colour (E5 to F5's 3rd, F#5 to
  // G5's 5th, A#5 to B5's 3rd and 4th, D6's 4th stand out), so the table is
  // per pitch, not one body filter. Partials are exactly harmonic.
  var ALTO_TAB = {   // generated from the recordings: 87 steady stretches, smoothed over about half a semitone, keyed by sounding pitch
    notes: [70.5, 71, 71.5, 72, 72.5, 73, 73.5, 74, 74.5, 75, 75.5, 76, 76.5, 77, 77.5, 78, 78.5, 79, 79.5, 80, 80.5, 81, 81.5, 82, 82.5, 83, 83.5, 84, 84.5, 85, 85.5, 86, 86.5, 87, 88.5, 89, 89.5],
    lv: [
      [0, -56.4, -56.7, -58, -72.5, -84.3, -76.9, -77.7],
      [0, -53.6, -53.5, -56.7, -69.3, -80.8, -72.6, -76.1],
      [0, -49.1, -48.1, -54.8, -64.7, -76.8, -66.4, -71.7],
      [0, -48, -46.7, -54.6, -63.9, -76.7, -66.3, -69.5],
      [0, -47.6, -46, -54.8, -63.3, -76.7, -67.6, -68.4],
      [0, -46.7, -44.5, -55.4, -62.1, -75.9, -69, -68.1],
      [0, -45, -42.5, -56.6, -62.7, -71.7, -71.4, -69.2],
      [0, -46, -43.1, -57.5, -69, -66.5, -73.5, -71.8],
      [0, -45.7, -41.8, -57.2, -70.8, -63.2, -69.6, -71.1],
      [0, -46.2, -41.7, -57.3, -70.5, -60.6, -66, -70.9],
      [0, -49.4, -44.5, -57.4, -64.8, -62.4, -69.4, -73.6],
      [0, -48.7, -38.6, -54.6, -59.5, -62.8, -67.3, -70.7],
      [0, -48.3, -33.7, -52.2, -56.3, -63.2, -65.5, -67.6],
      [0, -48.5, -32.6, -52.5, -56.2, -63.5, -66.1, -67.4],
      [0, -48.3, -34.9, -56.2, -58.2, -63.4, -69, -70.9],
      [0, -48.6, -39.1, -60.2, -53.7, -63.7, -69, -79.3],
      [0, -48.3, -41.9, -61.7, -48.5, -63.7, -66.8, -83],
      [0, -47.4, -44.1, -60.9, -48.3, -63.3, -65.4, -77],
      [0, -48.3, -46, -61.3, -49.2, -63, -66, -74.9],
      [0, -48.7, -46.8, -61.9, -50.4, -62.9, -67.1, -75],
      [0, -47.9, -47.6, -62.4, -52.6, -63.1, -68.8, -75.6],
      [0, -44, -50.3, -57.5, -52.5, -66.8, -70.6, -77.4],
      [0, -42.2, -49.9, -50.5, -50.3, -71, -70.9, -78.8],
      [0, -45.3, -40.1, -47.1, -56.1, -74.8, -76.2, -81.7],
      [0, -46.4, -38.7, -47.1, -59, -76.9, -79.1, -83.7],
      [0, -45.5, -40.9, -48, -58.7, -76.9, -79.3, -83.8],
      [0, -44.5, -46.9, -53.3, -59.8, -76.2, -81, -82.3],
      [0, -45.8, -53.1, -60, -63.3, -75.5, -82.8, -82],
      [0, -47.3, -52.6, -57.5, -65.3, -75.5, -81, -84],
      [0, -48.8, -54.2, -53.2, -68.5, -76.8, -80.6, -86.6],
      [0, -48.3, -56.4, -49.6, -71, -77.5, -80.4, -87],
      [0, -44.3, -58, -48, -74.5, -78.1, -78.5, -84.6],
      [0, -44.7, -56.4, -49.7, -77, -79.8, -78.5, -83.4],
      [0, -48.3, -53.5, -51.9, -78.3, -81.6, -79.6, -83.8],
      [0, -34.7, -46.7, -39.8, -58.7, -62.7, -64.4, -78.4],
      [0, -34.7, -46.7, -39.8, -58.7, -62.7, -64.4, -78.4],
      [0, -34.7, -46.7, -39.8, -58.7, -62.7, -64.4, -78.4]]
  };
  // Bass: measured from Kevin's printed bass ocarina, one recording ("bass
  // ocarina.wav": a slow scale D4 to E5, then arpeggios and runs up to F5).
  // Much richer at the bottom than the alto: the 2nd partial is only about
  // 23 dB down on the lowest notes (the alto's is 45 to 55), fading to the
  // alto's level by A4. Breathier too (see NOTES, 0.14).
  var BASS_TAB = {   // generated from the recording: 51 steady stretches, smoothed over about half a semitone, keyed by sounding pitch
    notes: [62, 62.5, 63, 63.5, 64, 64.5, 65, 65.5, 66, 66.5, 67, 67.5, 68, 68.5, 69, 69.5, 70, 70.5, 71, 71.5, 72, 72.5, 73, 74, 74.5, 75, 76, 76.5, 77, 77.5],
    lv: [
      [0, -23.3, -42.2, -47.8, -61.1, -57.3, -55.9, -59.8],
      [0, -23.9, -44.1, -48.4, -60.6, -56.6, -56.7, -59.5],
      [0, -25.1, -47.2, -47.9, -59.9, -54.5, -58, -59.5],
      [0, -25.9, -48.2, -47.7, -59.9, -54.7, -58.3, -60.2],
      [0, -31, -51.8, -55.4, -64.2, -65.6, -55.1, -66.6],
      [0, -30.6, -51.4, -54.8, -63.7, -65, -54.8, -66.4],
      [0, -27.6, -48.9, -48.3, -57.4, -58.5, -53.6, -63.2],
      [0, -31.6, -50.3, -53.8, -56.3, -55.8, -57.7, -61.3],
      [0, -36, -50.5, -62.2, -59.3, -54.2, -64.6, -66.5],
      [0, -36.6, -49.4, -62.7, -59.9, -53.4, -65.8, -68.1],
      [0, -37, -47.4, -54.8, -59, -54.3, -62.4, -71],
      [0, -37, -48, -49.8, -55.7, -52.5, -57.6, -71.2],
      [0, -37.7, -48.6, -48, -54.4, -51.8, -55.3, -71.1],
      [0, -46.8, -50.4, -58.5, -54.2, -56.8, -63.9, -70.6],
      [0, -47.4, -50.1, -59.8, -53.3, -57.8, -65.7, -69],
      [0, -45, -48.8, -57.8, -51.1, -57.7, -65.5, -65.9],
      [0, -45.8, -47.5, -54.9, -48.6, -57, -62.5, -63.5],
      [0, -46.8, -46.3, -54.3, -48.4, -57.4, -61.9, -60.8],
      [0, -46.6, -45, -57.4, -50, -60.8, -64.6, -58.2],
      [0, -48.4, -50.8, -63.9, -54.5, -64.7, -63.4, -62.3],
      [0, -48.4, -50.7, -63.3, -54.5, -65.3, -63.5, -63.1],
      [0, -45.6, -47.7, -58.7, -52.5, -66.3, -62.6, -65.4],
      [0, -43.4, -44.5, -56.1, -50.9, -64.5, -60, -65.7],
      [0, -49, -53.7, -51.8, -58.7, -59.4, -57.8, -63.5],
      [0, -48.7, -53.3, -51.6, -58.7, -59.2, -58.4, -63.3],
      [0, -47.2, -51.5, -51.1, -59.2, -58.3, -61.3, -61.6],
      [0, -45.5, -57.9, -54.4, -58.8, -47.8, -59.2, -62.8],
      [0, -45.5, -57.3, -54.7, -58.7, -48.6, -59.3, -63],
      [0, -44.4, -54.4, -55.6, -57.2, -52.4, -59.7, -65.2],
      [0, -42.2, -51, -56.5, -53.5, -57.4, -59.4, -69.5]]
  };
  // Bass level: measured D4 to F5 (the low notes are much weaker, about 12 dB under the
  // top), extrapolated down to Bb3, which is quiet (Kevin: the real low notes are weak).
  var BASS_LEV = { lo: 58, zp: 0.6, db: [-23, -19.5, -16.5, -14, -12, -10.5, -9, -8.2, -7.5, -6.5, -5.7, -5, -4.5, -4, -3, -2, -1, -0.5, 0, 0] };
  // Tin whistle: measured from Kevin's C whistle, one recording ("tin whistle.wav": a slow
  // scale C5 to A6 with tongued and staccato notes on each, then octave jumps C5/C6 to
  // C6/C7). A tube, not a vessel: rich, the 3rd partial often as strong as the 2nd, and
  // the low register much darker in level than the second (see NOTES, 0.15). Each diatonic
  // note keeps its colour within 0.3 semitone; half-holed notes blend their neighbours.
  // Partials 9 to 16 (Kevin heard a brassy top on the low notes that the model lacked): measured
  // from the same frames, 46 to 66 dB under the fundamental on C5 to E5, fading out by G6; -90 = none.
  var WHISTLE_TAB = {   // generated from the recording: 1400 steady frames, median per note, keyed by sounding pitch; 16 partials
    notes: [72, 72.3, 73.7, 74.3, 75.7, 76.3, 76.7, 77.3, 78.7, 79.3, 80.7, 81.3, 82.7, 83.3, 83.7, 84.3, 85.7, 86.3, 87.7, 88.3, 88.7, 89.3, 90.7, 91.3, 92.7, 93.3, 94.7, 95.3, 95.7, 96],
    lv: [
      [0, -15.5, -9.5, -20.4, -17.6, -29.4, -31.2, -33.8, -48.7, -51.2, -58.8, -61.3, -64, -66.2, -66, -67.4],
      [0, -15.5, -9.5, -20.4, -17.6, -29.4, -31.2, -33.8, -48.7, -51.2, -58.8, -61.3, -64, -66.2, -66, -67.4],
      [0, -12.7, -13.5, -22.5, -31.0, -39.8, -35.1, -38.0, -46.3, -48.8, -56.3, -52.9, -58.4, -57.5, -61.6, -64.4],
      [0, -12.7, -13.5, -22.5, -31.0, -39.8, -35.1, -38.0, -46.3, -48.8, -56.3, -52.9, -58.4, -57.5, -61.6, -64.4],
      [0, -11.3, -9.0, -36.3, -20.8, -26.9, -38.3, -42.7, -52.5, -49.5, -55.4, -51.9, -55.9, -60.3, -65.3, -68.1],
      [0, -11.3, -9.0, -36.3, -20.8, -26.9, -38.3, -42.7, -52.5, -49.5, -55.4, -51.9, -55.9, -60.3, -65.3, -68.1],
      [0, -11.3, -12.5, -22.8, -33.2, -42.6, -40.1, -42.7, -55.3, -55.8, -58.9, -58.9, -61.8, -67, -71.3, -73.2],
      [0, -11.3, -12.5, -22.8, -33.2, -42.6, -40.1, -42.7, -55.3, -55.8, -58.9, -58.9, -61.8, -67, -71.3, -73.2],
      [0, -14.0, -16.8, -36.7, -22.8, -40.0, -42.6, -48.2, -59, -55, -59.2, -62, -68.6, -70.9, -74.3, -78.2],
      [0, -14.0, -16.8, -36.7, -22.8, -40.0, -42.6, -48.2, -59, -55, -59.2, -62, -68.6, -70.9, -74.3, -78.2],
      [0, -18.7, -13.5, -38.5, -28.1, -38.6, -45.0, -48.2, -54.8, -52.7, -63.6, -64.6, -70.8, -74.6, -74, -79.4],
      [0, -18.7, -13.5, -38.5, -28.1, -38.6, -45.0, -48.2, -54.8, -52.7, -63.6, -64.6, -70.8, -74.6, -74, -79.4],
      [0, -17.1, -25.7, -31.9, -41.6, -44.4, -53.4, -49.6, -59.2, -62.3, -68, -71.9, -77, -78.3, -90, -90],
      [0, -17.1, -25.7, -31.9, -41.6, -44.4, -53.4, -49.6, -59.2, -62.3, -68, -71.9, -77, -78.3, -90, -90],
      [0, -17.6, -18.6, -22.8, -33.3, -41.0, -49.7, -47.3, -60.4, -60.5, -69.6, -71.8, -74.8, -82.8, -90, -90],
      [0, -17.6, -18.6, -22.8, -33.3, -41.0, -49.7, -47.3, -60.4, -60.5, -69.6, -71.8, -74.8, -82.8, -90, -90],
      [0, -15.3, -27.5, -33.4, -41.1, -44.4, -49.5, -50.5, -60.9, -66.7, -70, -76.6, -90, -90, -90, -90],
      [0, -15.3, -27.5, -33.4, -41.1, -44.4, -49.5, -50.5, -60.9, -66.7, -70, -76.6, -90, -90, -90, -90],
      [0, -21.3, -15.1, -34.0, -41.7, -45.1, -53.5, -57.9, -69.2, -70.3, -78.1, -90, -90, -90, -90, -90],
      [0, -21.3, -15.1, -34.0, -41.7, -45.1, -53.5, -57.9, -69.2, -70.3, -78.1, -90, -90, -90, -90, -90],
      [0, -20.4, -23.5, -35.5, -43.6, -46.4, -56.6, -60.1, -68.5, -72.2, -90, -90, -84, -83.6, -90, -90],
      [0, -20.4, -23.5, -35.5, -43.6, -46.4, -56.6, -60.1, -68.5, -72.2, -90, -90, -84, -83.6, -90, -90],
      [0, -23.5, -22.5, -31.2, -40.4, -44.5, -57.1, -62.6, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -23.5, -22.5, -31.2, -40.4, -44.5, -57.1, -62.6, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -15.8, -18.0, -36.2, -39.5, -46.2, -54.3, -57.0, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -15.8, -18.0, -36.2, -39.5, -46.2, -54.3, -57.0, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -13.7, -18.8, -24.3, -36.6, -41.1, -54.5, -70.0, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -13.7, -18.8, -24.3, -36.6, -41.1, -54.5, -70.0, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -13.1, -27.2, -28.5, -46.4, -52.8, -68.0, -77.5, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90],
      [0, -13.1, -27.2, -28.5, -46.4, -52.8, -68.0, -77.5, -69.8, -83.5, -83.6, -81.3, -81.4, -90, -90, -90]]
  };
  // Whistle level, measured (fundamental): the low register is about 13 dB under the second.
  // B6 and C7 measured 6.5 and 8 dB over G6, but only in the hard-blown octave jumps; held
  // to 3.5 and 4.5 here. 0 dB is 4 dB over G6, so the whistle sits with the alto. Breath
  // noise follows the level to the power 0.8, plus 5 dB in the second register (the
  // overblown jet is breathier). Both fitted by rendering the model and measuring it the
  // same way as the recording.
  var WHISTLE_LEV = { lo: 72, zp: 0.8, zdb: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5], db: [-17.5, -17.9, -18.2, -17.6, -16.9, -16, -13.5, -11, -9.5, -7.9, -7.1, -6.2, -5, -4.8, -4.6, -4.9, -5.2, -5.3, -4.7, -4, -3.7, -3.4, -2, -0.5, 0.5] };
  // Tin whistle in D: Kevin's D whistle, one recording (a swelled scale D5 to C#7). It shares
  // every behaviour of the C whistle a tone up; only the tone colour and level per note are its
  // own. Level: 0 dB is 4 dB over the second register's average, C#7 held to the C whistle's
  // top (+4.5); D7 (not recorded) repeats C#7. Pitch: about 15 to 25 cents sharp throughout on
  // the recording; the engine stays in equal temperament.
  var WHISTLE_D_TAB = {   // generated from "tin whistle in D.wav": a slow swelled scale D5 to C#7, frames 1 to 6 dB under each note's peak; 16 partials
    notes: [74, 74.3, 75.7, 76.3, 77.7, 78.3, 78.7, 79.3, 80.7, 81.3, 82.7, 83.3, 84.7, 85.3, 85.7, 86.3, 87.7, 88.3, 89.7, 90.3, 90.7, 91.3, 92.7, 93.3, 94.7, 95.3, 96.7, 97.3, 97.7, 98],
    lv: [
      [0, -13.0, -12.4, -27.7, -20.2, -35.6, -34.5, -39.3, -41.5, -45.0, -52.6, -57.0, -59.6, -59.5, -58.3, -61.4],
      [0, -13.0, -12.4, -27.7, -20.2, -35.6, -34.5, -39.3, -41.5, -45.0, -52.6, -57.0, -59.6, -59.5, -58.3, -61.4],
      [0, -8.4, -8.5, -25.9, -25.7, -37.0, -32.0, -31.9, -36.6, -40.0, -49.2, -45.6, -48.6, -48.8, -55.6, -63.3],
      [0, -8.4, -8.5, -25.9, -25.7, -37.0, -32.0, -31.9, -36.6, -40.0, -49.2, -45.6, -48.6, -48.8, -55.6, -63.3],
      [0, -19.6, -9.4, -36.4, -19.2, -33.1, -37.1, -43.9, -49.1, -52.5, -52.5, -53.2, -58.7, -69.9, -72.2, -70.5],
      [0, -19.6, -9.4, -36.4, -19.2, -33.1, -37.1, -43.9, -49.1, -52.5, -52.5, -53.2, -58.7, -69.9, -72.2, -70.5],
      [0, -18.6, -5.2, -29.4, -19.1, -41.5, -31.2, -41.6, -50.9, -50.1, -53.5, -56.3, -70.4, -72.0, -71.3, -74.4],
      [0, -18.6, -5.2, -29.4, -19.1, -41.5, -31.2, -41.6, -50.9, -50.1, -53.5, -56.3, -70.4, -72.0, -71.3, -74.4],
      [0, -23.6, -15.6, -30.4, -41.2, -42.0, -43.1, -52.1, -52.5, -54.7, -64.4, -74.8, -75.6, -76.2, -78.0, -80.6],
      [0, -23.6, -15.6, -30.4, -41.2, -42.0, -43.1, -52.1, -52.5, -54.7, -64.4, -74.8, -75.6, -76.2, -78.0, -80.6],
      [0, -22.2, -20.8, -27.9, -31.0, -48.5, -46.9, -49.3, -52.7, -65.4, -74.5, -72.5, -79.8, -81.4, -90, -90],
      [0, -22.2, -20.8, -27.9, -31.0, -48.5, -46.9, -49.3, -52.7, -65.4, -74.5, -72.5, -79.8, -81.4, -90, -90],
      [0, -21.2, -32.1, -40.8, -37.4, -51.8, -48.4, -54.1, -65.3, -69.8, -71.0, -73.9, -83.4, -90, -90, -90],
      [0, -21.2, -32.1, -40.8, -37.4, -51.8, -48.4, -54.1, -65.3, -69.8, -71.0, -73.9, -83.4, -90, -90, -90],
      [0, -31.2, -20.9, -30.5, -31.8, -44.9, -37.4, -48.3, -61.7, -61.3, -65.8, -69.8, -81.2, -84.6, -90, -90],
      [0, -31.2, -20.9, -30.5, -31.8, -44.9, -37.4, -48.3, -61.7, -61.3, -65.8, -69.8, -81.2, -84.6, -90, -90],
      [0, -13.9, -20.3, -31.2, -30.0, -32.4, -34.9, -54.7, -50.4, -55.1, -61.7, -69.7, -74.3, -76.9, -82.0, -90],
      [0, -13.9, -20.3, -31.2, -30.0, -32.4, -34.9, -54.7, -50.4, -55.1, -61.7, -69.7, -74.3, -76.9, -82.0, -90],
      [0, -16.8, -12.5, -28.2, -24.4, -28.1, -43.3, -48.9, -51.6, -63.5, -71.2, -73.4, -79.0, -90, -90, -90],
      [0, -16.8, -12.5, -28.2, -24.4, -28.1, -43.3, -48.9, -51.6, -63.5, -71.2, -73.4, -79.0, -90, -90, -90],
      [0, -17.7, -27.2, -30.1, -27.2, -37.1, -47.8, -58.1, -58.6, -67.6, -75.5, -76.3, -90, -90, -90, -90],
      [0, -17.7, -27.2, -30.1, -27.2, -37.1, -47.8, -58.1, -58.6, -67.6, -75.5, -76.3, -90, -90, -90, -90],
      [0, -12.8, -21.4, -30.7, -26.0, -46.3, -48.0, -56.0, -65.9, -71.2, -75.7, -90, -90, -90, -90, -90],
      [0, -12.8, -21.4, -30.7, -26.0, -46.3, -48.0, -56.0, -65.9, -71.2, -75.7, -90, -90, -90, -90, -90],
      [0, -28.6, -27.9, -35.6, -40.7, -56.3, -59.0, -74.6, -78.9, -81.2, -90, -90, -90, -90, -90, -90],
      [0, -28.6, -27.9, -35.6, -40.7, -56.3, -59.0, -74.6, -78.9, -81.2, -90, -90, -90, -90, -90, -90],
      [0, -25.2, -32.4, -39.6, -52.8, -60.8, -73.3, -81.8, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -25.2, -32.4, -39.6, -52.8, -60.8, -73.3, -81.8, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -25.2, -32.4, -39.6, -52.8, -60.8, -73.3, -81.8, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -25.2, -32.4, -39.6, -52.8, -60.8, -73.3, -81.8, -90, -90, -90, -90, -90, -90, -90, -90]]
  };
  var WHISTLE_D_LEV = { lo: 74, zp: 0.8, zdb: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5], db: [-14.2, -16.3, -18.3, -15.8, -13.2, -12.9, -9.9, -6.9, -4.7, -2.5, -1.1, 0.4, -4.4, -4.1, -3.8, -6, -8.2, -4, -1.7, 0.6, 0, -0.5, 0, 0.5, 0.5] };
  // Seamed whistle in D: Kevin's crimped-cone D whistle, one recording ("seamed whistle in D.wav":
  // long notes D5 to D7, then a tongued scale). Same behaviour as the tube D; its own tone (the
  // 2nd partial weaker, the 3rd stronger than on the tubes), level, and breath noise: 4 to 7 dB
  // more than the tube D in the low register, about the same in the second (measured, same mic).
  // On the recording it runs sharp up the scale (D5 in tune, G5 to A6 30 to 65 cents sharp).
  var SEAM_TAB = {   // long notes, frames 1 to 6 dB under each note's peak; 16 partials
    notes: [74, 74.3, 75.7, 76.3, 77.7, 78.3, 78.7, 79.3, 80.7, 81.3, 82.7, 83.3, 84.7, 85.3, 85.7, 86.3, 87.7, 88.3, 89.7, 90.3, 90.7, 91.3, 92.7, 93.3, 94.7, 95.3, 96.7, 97.3, 97.7, 98],
    lv: [
      [0, -28.6, -20.6, -44.2, -37.8, -51.4, -44.1, -61.5, -56.2, -58.5, -66.2, -67.2, -69.4, -70.8, -71.5, -71.6],
      [0, -28.6, -20.6, -44.2, -37.8, -51.4, -44.1, -61.5, -56.2, -58.5, -66.2, -67.2, -69.4, -70.8, -71.5, -71.6],
      [0, -21.7, -12.6, -20.1, -41.4, -36.4, -48.0, -44.6, -52.7, -61.9, -57.2, -65.9, -65.1, -65.2, -72.1, -73.4],
      [0, -21.7, -12.6, -20.1, -41.4, -36.4, -48.0, -44.6, -52.7, -61.9, -57.2, -65.9, -65.1, -65.2, -72.1, -73.4],
      [0, -23.5, -13.7, -29.9, -25.9, -35.7, -35.8, -45.4, -55.8, -53.8, -57.5, -56.9, -61.8, -70.1, -76.7, -76.8],
      [0, -23.5, -13.7, -29.9, -25.9, -35.7, -35.8, -45.4, -55.8, -53.8, -57.5, -56.9, -61.8, -70.1, -76.7, -76.8],
      [0, -24.6, -19.2, -38.6, -11.7, -52.1, -41.7, -44.0, -48.5, -59.5, -56.1, -59.2, -63.3, -76.1, -73.6, -76.2],
      [0, -24.6, -19.2, -38.6, -11.7, -52.1, -41.7, -44.0, -48.5, -59.5, -56.1, -59.2, -63.3, -76.1, -73.6, -76.2],
      [0, -21.0, -6.7, -28.7, -16.8, -37.5, -43.1, -42.7, -57.3, -49.8, -57.2, -71.4, -75.4, -74.1, -74.5, -78.5],
      [0, -21.0, -6.7, -28.7, -16.8, -37.5, -43.1, -42.7, -57.3, -49.8, -57.2, -71.4, -75.4, -74.1, -74.5, -78.5],
      [0, -21.4, -16.6, -23.1, -31.8, -41.7, -46.0, -60.0, -54.0, -61.9, -70.9, -73.4, -72.6, -78.3, -81.4, -82.2],
      [0, -21.4, -16.6, -23.1, -31.8, -41.7, -46.0, -60.0, -54.0, -61.9, -70.9, -73.4, -72.6, -78.3, -81.4, -82.2],
      [0, -23.1, -31.7, -31.4, -32.3, -55.8, -52.4, -52.0, -65.5, -70.1, -65.2, -78.4, -84.8, -83.3, -90, -84.6],
      [0, -23.1, -31.7, -31.4, -32.3, -55.8, -52.4, -52.0, -65.5, -70.1, -65.2, -78.4, -84.8, -83.3, -90, -84.6],
      [0, -22.5, -17.4, -46.4, -28.0, -50.5, -45.9, -53.4, -59.8, -69.7, -77.1, -80.2, -80.1, -83.8, -83.3, -83.2],
      [0, -22.5, -17.4, -46.4, -28.0, -50.5, -45.9, -53.4, -59.8, -69.7, -77.1, -80.2, -80.1, -83.8, -83.3, -83.2],
      [0, -15.4, -9.3, -30.8, -32.1, -47.0, -41.0, -55.9, -65.7, -72.8, -74.4, -80.4, -79.7, -80.1, -90, -90],
      [0, -15.4, -9.3, -30.8, -32.1, -47.0, -41.0, -55.9, -65.7, -72.8, -74.4, -80.4, -79.7, -80.1, -90, -90],
      [0, -24.0, -15.4, -35.7, -30.1, -46.6, -52.3, -64.5, -68.0, -74.8, -83.5, -78.0, -80.8, -90, -90, -90],
      [0, -24.0, -15.4, -35.7, -30.1, -46.6, -52.3, -64.5, -68.0, -74.8, -83.5, -78.0, -80.8, -90, -90, -90],
      [0, -28.5, -26.2, -35.5, -44.1, -39.1, -56.4, -66.1, -75.3, -80.5, -81.3, -75.3, -90, -90, -90, -90],
      [0, -28.5, -26.2, -35.5, -44.1, -39.1, -56.4, -66.1, -75.3, -80.5, -81.3, -75.3, -90, -90, -90, -90],
      [0, -35.8, -13.9, -40.8, -35.0, -56.0, -57.6, -65.3, -83.1, -83.8, -81.9, -90, -90, -90, -90, -90],
      [0, -35.8, -13.9, -40.8, -35.0, -56.0, -57.6, -65.3, -83.1, -83.8, -81.9, -90, -90, -90, -90, -90],
      [0, -34.1, -20.8, -52.7, -48.1, -71.1, -71.2, -80.8, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -34.1, -20.8, -52.7, -48.1, -71.1, -71.2, -80.8, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -22.5, -36.3, -52.2, -62.2, -66.4, -81.7, -90, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -22.5, -36.3, -52.2, -62.2, -66.4, -81.7, -90, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -31.1, -34.7, -58.2, -58.2, -76.0, -78.5, -90, -90, -90, -90, -90, -90, -90, -90, -90],
      [0, -31.1, -34.7, -58.2, -58.2, -76.0, -78.5, -90, -90, -90, -90, -90, -90, -90, -90, -90]]
  };
  // C5 and C#5 (Kevin: extend it down to C, replacing the broken seamed C whistle) repeat D5's level.
  var SEAM_LEV = { lo: 72, zp: 0.8, zdb: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], db: [-16.6, -16.6, -16.6, -16, -15.5, -13.6, -11.7, -12.2, -11, -9.9, -7.9, -6, -4.2, -2.4, -4.7, -6.1, -7.5, -6.1, -4.8, -2.3, -1.6, -0.9, -0.7, -0.5, 0, 0.5, 0.5] };
  // Conic Tin Whistle in C: Kevin's seamed (crimped-cone) C whistle, repaired with vinyl tape along its length;
  // one recording ("Conic Tin Whistle in C.wav": long notes C5 to B6, short C7 and D7, then octave jumps).
  // Same behaviour as the Conical Whistle in D, a tone down (second register from C6); its own tone and level.
  // Level: same reference as the seamed D (both recordings measured the same way, offset 14.9 dB); G6 to D7 were
  // hard-blown and are held to the top of the other whistles. Breath noise between the harmonics within 2 dB
  // of the seamed D, so the same noise. Pitch on the recording: the low register 40 to 60 cents sharp, the rest
  // 10 to 40 sharp; the engine is in equal temperament.
  var CONIC_C_TAB = {
    notes: [72, 72.3, 73.7, 74.3, 75.7, 76.3, 76.7, 77.3, 78.7, 79.3, 80.7, 81.3, 82.7, 83.3, 83.7, 84.3, 85.7, 86.3, 87.7, 88.3, 88.7, 89.3, 90.7, 91.3, 92.7, 93.3, 94.7, 95.3, 95.7, 96.3, 98],
    lv: [
      [0, -19.6, -16.6, -31, -30.6, -39.7, -56.8, -57, -58.9, -58, -65, -68.5, -73.5, -74.4, -74.1, -76.8],
      [0, -19.6, -16.6, -31, -30.6, -39.7, -56.8, -57, -58.9, -58, -65, -68.5, -73.5, -74.4, -74.1, -76.8],
      [0, -20.9, -14.1, -31.5, -29.6, -50.3, -49, -55.8, -56.2, -62.6, -68.7, -68.2, -72.7, -73.2, -73.9, -76.5],
      [0, -20.9, -14.1, -31.5, -29.6, -50.3, -49, -55.8, -56.2, -62.6, -68.7, -68.2, -72.7, -73.2, -73.9, -76.5],
      [0, -15.7, -15.1, -31.9, -46.1, -55.6, -44.8, -51.8, -57.5, -63.7, -67.3, -70.4, -70.4, -70.2, -77.2, -81],
      [0, -15.7, -15.1, -31.9, -46.1, -55.6, -44.8, -51.8, -57.5, -63.7, -67.3, -70.4, -70.4, -70.2, -77.2, -81],
      [0, -16.9, -19.7, -38.6, -41.1, -47.5, -56.6, -52.3, -58, -64.8, -71.6, -71.2, -71.1, -76.5, -81, -83.9],
      [0, -16.9, -19.7, -38.6, -41.1, -47.5, -56.6, -52.3, -58, -64.8, -71.6, -71.2, -71.1, -76.5, -81, -83.9],
      [0, -18.3, -22.3, -31.5, -39.5, -43.4, -49.3, -57, -59.5, -67.8, -68.6, -68.8, -78.1, -81.5, -82.4, -84.8],
      [0, -18.3, -22.3, -31.5, -39.5, -43.4, -49.3, -57, -59.5, -67.8, -68.6, -68.8, -78.1, -81.5, -82.4, -84.8],
      [0, -15, -22.4, -47.7, -42.3, -48.2, -54.3, -54.8, -61.7, -60.4, -68.6, -77, -81.3, -83.4, -84.2, -86.9],
      [0, -15, -22.4, -47.7, -42.3, -48.2, -54.3, -54.8, -61.7, -60.4, -68.6, -77, -81.3, -83.4, -84.2, -86.9],
      [0, -16.9, -34.8, -39.5, -48.8, -56.7, -62.5, -63.3, -61.3, -70.2, -80.2, -81.1, -87.9, -87.3, -90, -90],
      [0, -16.9, -34.8, -39.5, -48.8, -56.7, -62.5, -63.3, -61.3, -70.2, -80.2, -81.1, -87.9, -87.3, -90, -90],
      [0, -15, -26.6, -33.4, -41.2, -39.8, -50, -44.9, -56, -60.8, -71.1, -72, -70.7, -79.6, -86.3, -87.7],
      [0, -15, -26.6, -33.4, -41.2, -39.8, -50, -44.9, -56, -60.8, -71.1, -72, -70.7, -79.6, -86.3, -87.7],
      [0, -19.3, -22.3, -33.4, -44.5, -53.4, -50.6, -58.4, -68.4, -69.6, -76.8, -77.7, -85.2, -86.4, -86.6, -85.6],
      [0, -19.3, -22.3, -33.4, -44.5, -53.4, -50.6, -58.4, -68.4, -69.6, -76.8, -77.7, -85.2, -86.4, -86.6, -85.6],
      [0, -14.4, -22.1, -44.8, -44.1, -51.1, -48.2, -59.6, -62.1, -74.7, -77.8, -88.1, -87.2, -87.6, -88.5, -90],
      [0, -14.4, -22.1, -44.8, -44.1, -51.1, -48.2, -59.6, -62.1, -74.7, -77.8, -88.1, -87.2, -87.6, -88.5, -90],
      [0, -20.3, -19, -39.7, -48.3, -54.6, -57.5, -66.1, -69.6, -73.4, -83, -87.3, -87.3, -87.9, -88.4, -87.9],
      [0, -20.3, -19, -39.7, -48.3, -54.6, -57.5, -66.1, -69.6, -73.4, -83, -87.3, -87.3, -87.9, -88.4, -87.9],
      [0, -18.1, -27.8, -43.1, -49.5, -49.8, -58.7, -64.1, -70.1, -85, -86.8, -87.7, -90, -90, -90, -90],
      [0, -18.1, -27.8, -43.1, -49.5, -49.8, -58.7, -64.1, -70.1, -85, -86.8, -87.7, -90, -90, -90, -90],
      [0, -32, -33, -43.4, -57, -58.4, -72, -74.4, -89.4, -90, -90, -90, -90, -90, -90, -90],
      [0, -32, -33, -43.4, -57, -58.4, -72, -74.4, -89.4, -90, -90, -90, -90, -90, -90, -90],
      [0, -24.8, -32.1, -42, -52, -62.7, -68.1, -81.9, -83.2, -89.2, -90, -90, -90, -90, -90, -90],
      [0, -24.8, -32.1, -42, -52, -62.7, -68.1, -81.9, -83.2, -89.2, -90, -90, -90, -90, -90, -90],
      [0, -21.3, -29.8, -40.5, -63.1, -62, -69.5, -79.4, -82.1, -90, -90, -90, -90, -90, -90, -90],
      [0, -21.3, -29.8, -40.5, -63.1, -62, -69.5, -79.4, -82.1, -90, -90, -90, -90, -90, -90, -90],
      [0, -21.3, -29.8, -40.5, -63.1, -62, -69.5, -79.4, -82.1, -90, -90, -90, -90, -90, -90, -90]]
  };
  var CONIC_C_LEV = { lo: 72, zp: 0.8, zdb: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], db: [-10.3, -12.3, -14.4, -13.1, -11.8, -11, -9, -7, -5.5, -4, -1.4, 1.2, -5.7, -7.5, -9.2, -6.4, -3.6, -5.6, -3.5, -1.5, -1, -0.5, 0, 0.5, 0.5, 0.5, 0.5] };
  // Tenor Recorder: Kevin's recorder, one recording ("Alto Recorder.wav": a slow scale C4 to D5 lifting one finger
  // at a time, then D5 to C6, then tunes). Its bottom note is C4 (all holes closed): a tenor in C, not an F alto. Range C4 to D6. A duct flute tube like the whistles, so the same behaviour moved down an octave (second
  // register from D5, where the thumb hole pinches); its own tone, level and breath noise. Much richer upper
  // partials than the whistles in the low register (the 6th to 8th only 20 to 35 dB down). The low register is about
  // 3 dB less breathy than the seamed whistle, the second register 6 to 10 dB more (between the harmonics, same mic).
  // C5, G5 and D6 come from short notes in the tunes; B5 is interpolated; D#6 was squeaky and is not used.
  var RECORDER_TAB = {
    notes: [60, 60.3, 61.7, 62.3, 63.7, 64.3, 65.7, 66.3, 66.7, 67.3, 68.7, 69.3, 70.7, 71.3, 71.7, 72.3, 72.7, 73.3, 73.7, 74.3, 75.7, 76.3, 77.7, 78.3, 78.7, 79.3, 80.7, 81.3, 83.7, 84.3, 85.7, 86],
    lv: [
      [0, -10.6, -23.3, -32.3, -46.3, -33.5, -40.7, -30.4, -34.9, -35, -32.7, -33.3, -39.2, -43.1, -43.5, -44.2],
      [0, -10.6, -23.3, -32.3, -46.3, -33.5, -40.7, -30.4, -34.9, -35, -32.7, -33.3, -39.2, -43.1, -43.5, -44.2],
      [0, -9.7, -13.8, -14, -28.4, -28, -31.8, -26.4, -27.9, -29.5, -26.3, -34.9, -33.4, -34.5, -33.6, -35.9],
      [0, -9.7, -13.8, -14, -28.4, -28, -31.8, -26.4, -27.9, -29.5, -26.3, -34.9, -33.4, -34.5, -33.6, -35.9],
      [0, -11.1, -19.9, -26.7, -39.2, -20.8, -27, -26.5, -27.7, -31.2, -34.7, -40.4, -35.2, -37.5, -40.3, -44.3],
      [0, -11.1, -19.9, -26.7, -39.2, -20.8, -27, -26.5, -27.7, -31.2, -34.7, -40.4, -35.2, -37.5, -40.3, -44.3],
      [0, -15.5, -23.5, -34.4, -31.6, -26.4, -36.7, -24.2, -29.7, -33, -33.6, -33.2, -33.5, -41.5, -40.2, -43.5],
      [0, -15.5, -23.5, -34.4, -31.6, -26.4, -36.7, -24.2, -29.7, -33, -33.6, -33.2, -33.5, -41.5, -40.2, -43.5],
      [0, -14.3, -28.3, -22.1, -23.6, -18.7, -29.4, -22.6, -33.9, -26.2, -30.2, -28.9, -34.9, -35.5, -37.3, -43.9],
      [0, -14.3, -28.3, -22.1, -23.6, -18.7, -29.4, -22.6, -33.9, -26.2, -30.2, -28.9, -34.9, -35.5, -37.3, -43.9],
      [0, -25.6, -19.6, -29.5, -24.8, -24.8, -24.6, -29.1, -26.1, -27.7, -33.4, -32.9, -39.8, -38.4, -48, -47.8],
      [0, -25.6, -19.6, -29.5, -24.8, -24.8, -24.6, -29.1, -26.1, -27.7, -33.4, -32.9, -39.8, -38.4, -48, -47.8],
      [0, -35.2, -33.5, -38.2, -29.4, -29.2, -30.4, -37.1, -32.9, -34.3, -44.7, -39.3, -53.5, -47, -62.9, -59],
      [0, -35.2, -33.5, -38.2, -29.4, -29.2, -30.4, -37.1, -32.9, -34.3, -44.7, -39.3, -53.5, -47, -62.9, -59],
      [0, -26.3, -8, -23, -18.5, -18.3, -16.6, -21.5, -16.1, -23.3, -23, -25.4, -29.6, -35.6, -40.8, -39],
      [0, -26.3, -8, -23, -18.5, -18.3, -16.6, -21.5, -16.1, -23.3, -23, -25.4, -29.6, -35.6, -40.8, -39],
      [0, -30.9, -31, -31.8, -26.2, -31.6, -32.3, -30.9, -33.6, -36, -44.7, -42.4, -56.4, -50.4, -60.4, -48.8],
      [0, -30.9, -31, -31.8, -26.2, -31.6, -32.3, -30.9, -33.6, -36, -44.7, -42.4, -56.4, -50.4, -60.4, -48.8],
      [0, -12.3, -15.4, -20.7, -15.1, -21.2, -19.3, -21, -25.7, -24.5, -33.2, -32.6, -42.2, -36.4, -41.7, -40.6],
      [0, -12.3, -15.4, -20.7, -15.1, -21.2, -19.3, -21, -25.7, -24.5, -33.2, -32.6, -42.2, -36.4, -41.7, -40.6],
      [0, -25.9, -11, -19.6, -15.9, -18.9, -19.4, -23, -28.1, -29.2, -38.5, -45.4, -39.4, -38.2, -47.3, -51.5],
      [0, -25.9, -11, -19.6, -15.9, -18.9, -19.4, -23, -28.1, -29.2, -38.5, -45.4, -39.4, -38.2, -47.3, -51.5],
      [0, -36.6, -14.6, -19.2, -21.3, -20.2, -21.3, -23.7, -28.5, -31, -45.2, -30.7, -38.5, -42.3, -54.5, -52.2],
      [0, -36.6, -14.6, -19.2, -21.3, -20.2, -21.3, -23.7, -28.5, -31, -45.2, -30.7, -38.5, -42.3, -54.5, -52.2],
      [0, -26.7, -8.5, -21.3, -17.8, -30.5, -18.9, -42.5, -32.5, -51.1, -36.1, -46.1, -50.9, -56.3, -56.8, -63.2],
      [0, -26.7, -8.5, -21.3, -17.8, -30.5, -18.9, -42.5, -32.5, -51.1, -36.1, -46.1, -50.9, -56.3, -56.8, -63.2],
      [0, -24.8, -5.5, -19.5, -13.6, -23.4, -22.3, -36.7, -40.5, -42.4, -37.9, -49.3, -54.7, -53.3, -64.2, -61.1],
      [0, -24.8, -5.5, -19.5, -13.6, -23.4, -22.3, -36.7, -40.5, -42.4, -37.9, -49.3, -54.7, -53.3, -64.2, -61.1],
      [0, -26.5, -13.1, -22.4, -16.2, -27, -27.5, -37.2, -29.8, -43.3, -48.6, -52, -49.6, -64.6, -68.7, -77.6],
      [0, -26.5, -13.1, -22.4, -16.2, -27, -27.5, -37.2, -29.8, -43.3, -48.6, -52, -49.6, -64.6, -68.7, -77.6],
      [0, -33.4, -17.1, -27.6, -28.3, -43.3, -38.8, -49.6, -58, -63.5, -75, -70.3, -81.1, -84.5, -84.9, -83.3],
      [0, -33.4, -17.1, -27.6, -28.3, -43.3, -38.8, -49.6, -58, -63.5, -75, -70.3, -81.1, -84.5, -84.9, -83.3]]
  };
  var RECORDER_LEV = { lo: 60, zp: 0.8, zdb: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9], db: [-15.4, -14, -12.6, -13.1, -13.6, -11.9, -10.2, -10, -8.8, -7.6, -7.1, -6.6, -6.2, -5.9, -9, -9.6, -10.1, -7.7, -5.2, -5.9, -5.1, -4.2, -2.6, -1.1, 0.5, -0.2, -1] };
  // Less nasal (Kevin: the recorder sounded very nasal below D6; D6 sounded right). The measured low notes carry
  // strong partials from about 1 to 6 kHz; each partial above 800 Hz is turned down 9 dB per octave of its
  // frequency, at most 18 dB, in full up to B5, fading to none at D6 (left as measured).
  // C5 came from short notes in the tunes and stood out (Kevin); it takes D5's tone instead.
  (function () {
    var t = RECORDER_TAB, d5 = t.lv[t.notes.indexOf(73.7)];
    [71.7, 72.3].forEach(function (n) { t.lv[t.notes.indexOf(n)] = d5.slice(); });
  })();
  (function () {
    var t = RECORDER_TAB, i, k;
    for (i = 0; i < t.notes.length; i++) {
      var n = t.notes[i], w = n <= 83 ? 1 : n >= 86 ? 0 : (86 - n) / 3, f0 = 440 * Math.pow(2, (n - 69) / 12);
      if (!w) continue;
      t.lv[i] = t.lv[i].slice();
      for (k = 1; k < t.lv[i].length; k++) {
        var f = f0 * (k + 1);
        if (f > 800) t.lv[i][k] = Math.max(-90, t.lv[i][k] - w * Math.min(18, 9 * Math.log(f / 800) / Math.LN2));
      }
    }
  })();
  var ALTO_SLOPE = [0, 1.15, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  // Whistle: measured from four swells ("tin whistle swells": C5, F5, B5, D6, softest to the edge
  // of breaking): the 2nd and 3rd partials barely move, the 4th gains about 1.5 dB per dB of
  // level, the 5th and up about 1 (see NOTES, 0.20).
  var WHISTLE_SLOPE = [0, 0.05, 0.5, 1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  // Per type: hissNz 1: edge hiss follows the per-note level like the breath noise; hissFc
  // its band centre (Hz); glp breath grain low-pass (Hz); dyn how much tone level follows
  // breath (1 = ocarina); chFc/chTf/chQ/chB the chiff's low-pass, band centre, band Q and gain; grow dB the
  // upper partials start under their level after a tongued attack (they fill in by 65 ms);
  // oct 1: octave slurs change register (same fingering, overblown) instead of moving fingers;
  // reg: first note of the second register; slideV/slideW: slurs at velocity under slideV slide
  // (slower the softer), over it they are quick, fastest at slideV + slideW; slurK scales the
  // quick slur time; slurDip dB the level dips mid-way through a quick leap; relPitch how much
  // of the closing breath reaches the pitch on a release (1 = all); sagDb how far the upper
  // note fades before an octave drop; leapLo: slurs from this many semitones up to 11 (6ths and
  // 7ths on the whistle) jump like the octave, the old note crossfading into the new one;
  // sensTab: per-note pitch-with-breath factor ({ notes, v }, interpolated; null = sens
  // everywhere); thr/thrW: breath where the tone starts to speak and how wide that onset is;
  // slopeFade 1: the breath slope fades to none at the top of the range (0: holds); bRef: the
  // breath at which notes are in tune; obE: breath over which the pitch goes sharp fast; smooth 1:
  // breath is dense noise pulsed by the tone by smoothMod (0: the ocarina's sparse grains); bowl 0:
  // no inner cavity modes in the breath (a tube has none); comb 1: the breath rings through
  // resonances at harmonics 1 to 8 of the note (Q combQ, gain combG, each next one times combA)
  // instead of the single resonance at the fundamental; np: partials used (8 or 16); incG: level
  // of clicks and finger taps (the whistle's breath, chiff and clicks are scaled so the sliders'
  // defaults give Kevin's 15, 10 and 32 percent); jit: how much breath turbulence (smoothed at
  // jitHz) roughens partials 2 and up, full from the 5th; obDb: dB per unit of breath over 0.85 the upper
  // partials gain when overblown (120 on the ocarina; on the whistle that made an oboe).
  var OCA = { vibK: 1, hissNz: 0, hissFc: 4500, glp: 1500, dyn: 1, chFc: 800, chTf: 350, chQ: 1.5, chB: 0.9, grow: 0, oct: 0, reg: 999,
    slideV: 0.55, slideW: 0.45, slurK: 1, slurDip: 0, relPitch: 1, sagDb: 0, leapLo: 99, sensTab: null, obDb: 120, thr: 0.07, thrW: 0.22, slopeFade: 1, bRef: 0.55, obE: 0.85, smooth: 0, smoothMod: 0, bowl: 1, comb: 0, combQ: 8, combG: 1, combA: 0.8, np: 8, incG: 1, jit: 0, jitHz: 400, jet: 0, jetHp: 2000, jetHpQ: 0.7, jetHp2: 500, jetLp: 9000, jetLpQ: 0.7, jetG: 1, airAtk: 0, chAtk: 0, tgK: 0, tgD: 0.02, chK: 1 };
  function withOca(o) { for (var k in OCA) if (!(k in o)) o[k] = OCA[k]; return o; }
  var TYPES = [
    withOca({ name: 'Ocarina', lo: 69, hi: 89, tab: ALTO_TAB, slope: ALTO_SLOPE, noise: 0.92, hiss: 0.92, q: 10, sens: 1, body: 620 }),
    withOca({ name: 'Bass Ocarina', lo: 58, hi: 77, tab: BASS_TAB, slope: ALTO_SLOPE, noise: 2.6 * 0.73, hiss: 2 * 0.73, q: 11, sens: 1, body: 680, lev: BASS_LEV }),
    withOca({ name: 'Tin Whistle in C', lo: 72, hi: 96, tab: WHISTLE_TAB, slope: WHISTLE_SLOPE, noise: 0.03, hiss: 20 * 0.15, q: 4, sens: 1, body: 800, lev: WHISTLE_LEV,
      hissNz: 1, hissFc: 4000, glp: 12000, dyn: 1, chFc: 7000, chTf: 2800, chQ: 0.8, chB: 0.25 * 0.1, grow: 13, oct: 1, reg: 84,
      slideV: 0.3, slideW: 0.7, slurK: 0.45, slurDip: 8, relPitch: 0.05, sagDb: 5, leapLo: 8, sensTab: { notes: [72, 77, 83, 86], v: [0.22, 0.62, 0.86, 0.36] }, obDb: 0, thr: 0.17, thrW: 0.02, slopeFade: 0, bRef: 0.8, obE: 0.97, smooth: 1, smoothMod: 0.3, bowl: 0, comb: 1, combQ: 8, combG: 0.3, combA: 1, np: 16, incG: 0.32, jit: 0, jitHz: 400,
      jet: 1, jetHp: 4500, jetHpQ: 0.45, jetHp2: 20, jetLp: 7000, jetLpQ: 0.8, jetG: 1, airAtk: 0.04, chAtk: 0.006, tgK: 16, tgD: 0.04, chK: 0.25 }),
    withOca({ name: 'Tin Whistle in D', lo: 74, hi: 98, tab: WHISTLE_D_TAB, slope: WHISTLE_SLOPE, noise: 0.03, hiss: 20 * 0.15, q: 4, sens: 1, body: 800, lev: WHISTLE_D_LEV,
      hissNz: 1, hissFc: 4000, glp: 12000, dyn: 1, chFc: 7000, chTf: 2800, chQ: 0.8, chB: 0.25 * 0.1, grow: 13, oct: 1, reg: 86,
      slideV: 0.3, slideW: 0.7, slurK: 0.45, slurDip: 8, relPitch: 0.05, sagDb: 5, leapLo: 8, sensTab: { notes: [74, 79, 85, 88], v: [0.22, 0.62, 0.86, 0.36] }, obDb: 0, thr: 0.17, thrW: 0.02, slopeFade: 0, bRef: 0.8, obE: 0.97, smooth: 1, smoothMod: 0.3, bowl: 0, comb: 1, combQ: 8, combG: 0.3, combA: 1, np: 16, incG: 0.32, jit: 0, jitHz: 400,
      jet: 1, jetHp: 4500, jetHpQ: 0.45, jetHp2: 20, jetLp: 7000, jetLpQ: 0.8, jetG: 1, airAtk: 0.04, chAtk: 0.006, tgK: 16, tgD: 0.04, chK: 0.25 }),
    withOca({ name: 'Conical Whistle in D', lo: 72, hi: 98, tab: SEAM_TAB, slope: WHISTLE_SLOPE, noise: 0.03 * 1.9 * 0.55, hiss: 20 * 0.15, q: 4, sens: 1, body: 800, lev: SEAM_LEV,
      hissNz: 1, hissFc: 4000, glp: 12000, dyn: 1, chFc: 7000, chTf: 2800, chQ: 0.8, chB: 0.25 * 0.1, grow: 13, oct: 1, reg: 86,
      slideV: 0.3, slideW: 0.7, slurK: 0.45, slurDip: 8, relPitch: 0.05, sagDb: 5, leapLo: 8, sensTab: { notes: [74, 79, 85, 88], v: [0.22, 0.62, 0.86, 0.36] }, obDb: 0, thr: 0.17, thrW: 0.02, slopeFade: 0, bRef: 0.8, obE: 0.97, smooth: 1, smoothMod: 0.3, bowl: 0, comb: 1, combQ: 8, combG: 0.3, combA: 1, np: 16, incG: 0.32, jit: 0, jitHz: 400,
      jet: 1, jetHp: 4500, jetHpQ: 0.45, jetHp2: 20, jetLp: 7000, jetLpQ: 0.8, jetG: 1, airAtk: 0.04, chAtk: 0.006, tgK: 16, tgD: 0.04, chK: 0.25 }),
    withOca({ name: 'Conic Tin Whistle in C', lo: 72, hi: 98, tab: CONIC_C_TAB, slope: WHISTLE_SLOPE, noise: 0.03 * 1.9 * 0.55, hiss: 20 * 0.15, q: 4, sens: 1, body: 800, lev: CONIC_C_LEV,
      hissNz: 1, hissFc: 4000, glp: 12000, dyn: 1, chFc: 7000, chTf: 2800, chQ: 0.8, chB: 0.25 * 0.1, grow: 13, oct: 1, reg: 84,
      slideV: 0.3, slideW: 0.7, slurK: 0.45, slurDip: 8, relPitch: 0.05, sagDb: 5, leapLo: 8, sensTab: { notes: [72, 77, 83, 86], v: [0.22, 0.62, 0.86, 0.36] }, obDb: 0, thr: 0.17, thrW: 0.02, slopeFade: 0, bRef: 0.8, obE: 0.97, smooth: 1, smoothMod: 0.3, bowl: 0, comb: 1, combQ: 8, combG: 0.3, combA: 1, np: 16, incG: 0.32, jit: 0, jitHz: 400,
      jet: 1, jetHp: 4500, jetHpQ: 0.45, jetHp2: 20, jetLp: 7000, jetLpQ: 0.8, jetG: 1, airAtk: 0.04, chAtk: 0.006, tgK: 16, tgD: 0.04, chK: 0.25 }),
    withOca({ name: 'Tenor Recorder', vibK: 1.5, lo: 60, hi: 86, tab: RECORDER_TAB, slope: WHISTLE_SLOPE, noise: 0.03 * 1.9 * 0.55 * 0.7, hiss: 20 * 0.15, q: 4, sens: 1, body: 700, lev: RECORDER_LEV,
      hissNz: 1, hissFc: 4000, glp: 12000, dyn: 1, chFc: 7000, chTf: 2800, chQ: 0.8, chB: 0.25 * 0.1, grow: 13, oct: 1, reg: 74,
      slideV: 0.3, slideW: 0.7, slurK: 0.45, slurDip: 8, relPitch: 0.05, sagDb: 5, leapLo: 8, sensTab: { notes: [60, 65, 71, 74], v: [0.22, 0.62, 0.86, 0.36] }, obDb: 0, thr: 0.17, thrW: 0.02, slopeFade: 0, bRef: 0.8, obE: 0.97, smooth: 1, smoothMod: 0.3, bowl: 0, comb: 1, combQ: 8, combG: 0.3, combA: 1, np: 16, incG: 0.32, jit: 0, jitHz: 400,
      jet: 1, jetHp: 4500, jetHpQ: 0.45, jetHp2: 20, jetLp: 7000, jetLpQ: 0.8, jetG: 1, airAtk: 0.04, chAtk: 0.006, tgK: 16, tgD: 0.04, chK: 0.25 })
  ];
  // Per-semitone tone level for types that have one (dB, from lev.lo up), replacing the
  // general rise across the range. Breath noise follows it to the power zp (bass 0.6: weak
  // low notes are airier, measured). Tables in linear gain, made once here.
  TYPES.forEach(function (T) {
    if (!T.lev) return;
    T.levG = T.lev.db.map(function (d) { return 1.12 * Math.pow(10, d / 20); });
    T.levZ = T.levG.map(function (g, i) { return Math.pow(g / 1.12, T.lev.zp) * (T.lev.zdb ? Math.pow(10, T.lev.zdb[i] / 20) : 1); });
  });

  // name: [min, max, default]
  var PARAMS = {
    type: [0, 6, 0],        // 0 alto, 1 bass, 2 tin whistle in C, 3 tin whistle in D, 4 seamed whistle in D, 5 conic tin whistle in C, 6 tenor recorder
    breathSrc: [0, 1, 0],   // 0 velocity, 1 controller (mod wheel / breath / expression)
    floor: [0, 0.6, 0.2],   // controller mode: breath with the wheel at zero
    sens: [0, 2, 1],        // pitch rise with breath (1 = natural)
    skill: [0, 1, 0.75],     // how well the player corrects that pitch rise
    vib: [0, 1, 0.15],      // vibrato depth (manual; aftertouch adds to it)
    vibRate: [3, 8, 5.2],
    autoVib: [0, 1, 0.5],   // vibrato that grows on long notes
    legato: [0, 1, 1],      // 1: overlapping notes slur, 0: always tongue
    tongue: [0, 1, 0.6],    // tongue hardness
    release: [0, 1, 0.5],   // 0 tongue stop, 1 slow breath release
    slop: [0, 1, 0.5],      // finger timing spread on slurs
    noise: [0, 2, 1],       // breath noise
    chiff: [0, 2, 1],       // onset chiff
    inc: [0, 2, 1],         // incidentals (clicks, finger taps)
    bendRange: [1, 12, 2],
    tuneA: [415, 466, 440],
    vol: [0, 1, 0.7],
    wet: [0, 1, 0.3],       // room (handled by the page's audio graph)
    size: [0, 1, 0.4]
  };

  var BW = 0.8;   // cavity modes (breath grain low-pass and chiff are per type, fitted to the recordings)
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function dbToLin(d) { return Math.pow(10, d / 20); }
  // one-pole smoothing coefficient for a time constant in seconds
  function coef(tau, sr) { return tau <= 0 ? 1 : 1 - Math.exp(-1 / (tau * sr)); }

  // Topology-preserving state variable filter, band output normalised to
  // unity gain at the centre.
  function Svf() { this.ic1 = 0; this.ic2 = 0; this.a1 = 0; this.a2 = 0; this.a3 = 0; this.k = 1; }
  Svf.prototype.set = function (fc, q, sr) {
    var g = Math.tan(Math.PI * clamp(fc, 10, 0.45 * sr) / sr);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  };
  Svf.prototype.bp = function (x) {
    var v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    return this.k * v1;
  };
  Svf.prototype.lp = function (x) {
    var v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    return v2;
  };
  Svf.prototype.hp = function (x) {
    var v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    return x - this.k * v1 - v2;
  };
  Svf.prototype.reset = function () { this.ic1 = 0; this.ic2 = 0; };

  function Engine(sr, seed) {
    this.sr = sr;
    this.p = {};
    for (var k in PARAMS) this.p[k] = PARAMS[k][2];
    this.seed = (seed || 12345) | 0;
    this.held = [];          // held MIDI notes, in press order
    this.pedal = false;
    this.cc = 0.5; this.at = 0; this.bendV = 0;   // the wheel starts in the middle (Kevin: with no mod message yet it was stuck quiet and flat)
    this.vel = 0.7;
    this.breathT = 0; this.breathS = 0;
    this.gate = 0; this.gateT = 0; this.gateK = coef(0.01, sr); this.closure = 0; this.pendingAttack = 0; this.pendingNote = 0;
    this.note = 72; this.lfT = Math.log(523.25) / Math.LN2; this.lf = this.lfT;
    this.tq = [0, 0, 0]; this.td = [0, 0, 0]; this.tn = 0; this.ti = 0; this.tTimer = 0;
    this.amp = 0; this.dip = 0;
    this.phase = 0; this.comp = 0;
    this.vibPh = 0; this.vibEnv = 0; this.age = 0; this.sounding = false;
    this.tSlow = 0; this.tMid = 0; this.tFast = 0;
    this.chiffEnv = 0; this.chR = 1; this.neA = 0; this.neB = 0; this.tgEnv = 0; this.tgR = 1; this.puffEnv = 0; this.clickEnv = 0; this.clackEnv = 0; this.clackHz = 500;
    this.res = new Svf(); this.res2 = new Svf(); this.bowl = [new Svf(), new Svf(), new Svf()];
    this.comb = []; for (var ci = 0; ci < NC; ci++) this.comb.push(new Svf());   // whistle: the tube's resonances
    this.jetA = new Svf(); this.jetB = new Svf(); this.jetC = new Svf();      // whistle: the shape of the jet's noise
    this.gA = 0; this.gB = 0; this.gT = 0; this.gN = 0; this.gHole = 0; this.gW = [0, 0, 0, 0, 0]; this.gSeg = 1; this.gGam = 1; this.gDip = 0; this.gK = 1; this.kF0 = coef(0.0022, sr); this.kCur = this.kF0; this.gJq = 0; this.gJt = 0; this.gOver = 0; this.overC = 0; this.sweepDip = 0; this.hissF = new Svf(); this.chiffF = new Svf(); this.chiffLP = new Svf(); this.chiffT = new Svf(); this.clickF = new Svf(); this.clackF = new Svf();
    this.gLp = 0; this.hA = new Float64Array(NH); this.tb = new Float64Array(NH); this.tb2 = new Float64Array(NH);
    // register change (whistle octave slurs): counter, push and total length in samples, direction,
    // base pitch from/to, push cents, level dip, weight of the upper series, its level ratio
    this.rgN = 0; this.rgP = 0; this.rgT = 0; this.rgDir = 1; this.rgA = 0; this.rgB = 0; this.rgPushC = 0; this.rgC = 0; this.rgDip = 0; this.rgR = 0; this.rgG = 1; this.rgFall = 0; this.forceUpd = false; this.growA = 0; this.rgSag = 0; this.gsS = 1; this.jN = 0;
    // 6th and 7th jumps: the old note as a second voice while it crossfades out
    this.rgMode = 0; this.rgW = 1; this.rgNext = 0; this.rgWait = 0; this.rgHoldS = 0; this.rgHoldDip = 0; this.rgLand = 0; this.rgRise = 0; this.oPh = 0; this.oF = 0; this.oG = 0; this.hB = new Float64Array(NH);
    this.cnt = 0;
    this.f = 523.25; this.e = 0; this.cents = 0;
    this.load = 0;
    this.clickF.set(1800, 0.9, sr);
    this.setType();
  }
  Engine.prototype.rnd = function () {      // uniform in [0, 1)
    var x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x;
    return (x >>> 0) / 4294967296;
  };
  Engine.prototype.setParam = function (k, v) {
    if (!(k in PARAMS)) return;
    this.p[k] = clamp(+v, PARAMS[k][0], PARAMS[k][1]);
    if (k === 'type') this.setType();
    if (k === 'tuneA' || k === 'type') { this.lfT = this.noteLf(this.note); this.lf = this.lfT; this.tn = 0; }
  };
  Engine.prototype.setType = function () {
    this.T = TYPES[Math.round(this.p.type)] || TYPES[0];
    this.clackF.set(this.T.body, 7, this.sr); this.hissF.set(this.T.hissFc, 0.7, this.sr);
    if (this.T.jet) { this.jetA.set(this.T.jetHp, this.T.jetHpQ, this.sr); this.jetB.set(this.T.jetHp2, 0.6, this.sr); this.jetC.set(this.T.jetLp, this.T.jetLpQ, this.sr); }
    // inner cavity modes of the vessel (the "rock bowl"): inharmonic, a few kHz for an alto
    var BR = [3.4, 5.3, 7.6];
    for (var i = 0; i < 3; i++) this.bowl[i].set(this.T.body * BR[i], 14, this.sr);
  };
  // Notes outside the instrument's range do not sound.
  Engine.prototype.inRange = function (n) { return n >= this.T.lo && n <= this.T.hi; };
  Engine.prototype.noteLf = function (n) { return Math.log(this.p.tuneA * Math.pow(2, (n - 69) / 12)) / Math.LN2; };

  // velocity mode: the breath a player would use for this velocity
  Engine.prototype.velBreath = function (v) { return 0.26 + 0.58 * Math.pow(clamp(v, 0, 1), 0.8); };

  Engine.prototype.attack = function (v) {
    var h = clamp(v * (0.35 + 1.1 * this.p.tongue), 0, 1);
    var ta = 0.032 * (1 - h) + 0.003 * h;           // seconds for the gate to open
    this.gateT = 1; this.gateK = coef(ta / 2.2, this.sr);
    this.chiffEnv = this.p.chiff * this.T.chK * (0.25 + 0.75 * h); if (this.T.chAtk) this.chR = 0;
    if (this.T.airAtk) { this.tgEnv = this.p.chiff * this.T.chK * 1.5 * h * h; this.tgR = 0; }   // the tongue lets the air out at once (soft starts hardly at all)
    this.clickEnv = this.p.inc * h * h;
    this.chiffF.set(clamp(Math.pow(2, this.lfT) * (2.2 + 1.6 * this.rnd()), 1200, 8000), 1.6, this.sr);
    this.chiffLP.set(this.T.chFc * (0.85 + 0.3 * this.rnd()), 0.7, this.sr); this.chiffT.set(this.T.chTf * (0.8 + 0.4 * this.rnd()), this.T.chQ, this.sr);
    this.growA = this.T.grow * h; this.rgFall = 0; this.gsS = 1;
    this.age = 0; this.vibEnv = 0; this.comp *= 0.5; this.sounding = true;
  };

  Engine.prototype.slurTo = function (n, v) {
    var a = this.lfT, b = this.noteLf(n), s = this.p.slop, i, u, k = 0, r;
    // Slurs over more than a few semitones, and soft slurs of any size, sweep.
    // Fitted to octave slurs on a 12-hole alto (Nighthawk): even quick ones
    // take 50 to 90 ms, the slowest about 750 ms (but Kevin: at velocity 70+ fingers can flap in about 40 ms or less); the sweep is uneven (each
    // finger is a segment with its own speed, giving small shelves), the
    // level dips about 4 dB on the way, and quick upward ones overshoot by
    // 30 to 50 cents and settle back.
    var semis = Math.abs(b - this.lf) * 12;
    var iv = Math.abs(n - this.note);
    if (this.rgNext) { this.rgNext = 0; this.sweepDip = 0; }
    // whistle (Kevin): an octave or more always jumps; a 3rd up to a 7th jumps unless played soft (then it slides)
    if (this.T.oct && (iv >= 12 || (iv >= 3 && v >= this.T.slideV))) { this.regTo(n, v); return; }
    var sv = this.T.slideV, sw = this.T.slideW;
    if (v < sv || semis > 1.5) {
      // Measured (thirds, fifths, octaves): quick slurs take about the same
      // time up to a fifth (15 to 30 ms, 10 to 90 percent), octaves longer
      // (more fingers change). Slow ones scale with the interval.
      var Tq = (0.022 + 0.018 * clamp((semis - 6) / 6, 0, 1)) * (1 - 0.4 * clamp((v - sv) / sw, 0, 1)) * this.T.slurK;
      var Ts = 0.9 * Math.pow(Math.max(semis, 1) / 12, 0.7);
      var T = v >= sv ? Tq : Tq * Math.pow(Ts / Tq, (sv - v) / sv), nseg = 2 + Math.floor(this.rnd() * 3), tw = 0, j;
      this.tn = 0; this.lfT = b; this.gA = this.lf; this.gB = b;
      this.gT = Math.max(1, Math.floor(this.sr * T)); this.gN = 0;
      this.gK = coef(clamp(0.12 * T, 0.003, 0.03), this.sr); this.kCur = this.gK;
      for (j = 0; j < nseg; j++) { this.gW[j] = 0.35 + 1.3 * this.rnd(); tw += this.gW[j]; }
      for (j = 0; j < nseg; j++) this.gW[j] /= tw;
      this.gSeg = nseg;
      this.gGam = 0.6 + 0.7 * this.rnd();
      this.gJq = semis > 3 ? (0.8 + 1.2 * this.rnd()) / semis : 0;          // 0.8 to 2 semitones right away
      this.gJt = this.gJq ? Math.min(0.35, (0.012 + 0.012 * this.rnd()) / T) : 0;
      this.gHole = 0.6 * clamp((sv - v) / 0.4, 0, 1);
      // overshoot 8 to 25 cents either way, any speed; level dip bigger going down
      var port = clamp((sv - v) / sv, 0, 1), up = b > this.gA, pd = this.T.slurDip * (1 - port) * clamp((semis - 1.5) / 2, 0, 1);
      this.gOver = (up ? 1 : -1) * (8 + 17 * this.rnd());
      this.gDip = 1 - Math.pow(10, -(up ? 0.5 + 4 * port + 2 * clamp((semis - 9) / 3, 0, 1) + pd : 6 + 3 * port + 0.5 * pd) / 20);
      this.puffEnv = Math.max(this.puffEnv, 0.3);
      if (b < this.gA) { this.clackEnv = this.p.inc * (0.4 + 0.4 * this.rnd()); this.clackF.reset(); }
      this.note = n;
      return;
    }
    this.gT = 0; this.kCur = this.kF0; r = this.rnd();
    if (r < 0.25 + 0.6 * s) k = this.rnd() < 0.55 * s ? 2 : 1;
    for (i = 0; i < k; i++) {
      u = -0.3 + 1.6 * this.rnd();                    // a fingering in between, or a little past
      this.tq[i] = a + u * (b - a);
      this.td[i] = Math.floor(this.sr * (0.002 + 0.016 * s * this.rnd()));
    }
    this.tq[k] = b; this.td[k] = 0; this.tn = k + 1; this.ti = 0; this.tTimer = 0;
    this.dip = Math.max(this.dip, 0.08 + 0.22 * s * Math.abs(b - a) * 3);
    this.puffEnv = Math.max(this.puffEnv, 0.4 + 0.6 * s);
    if (b < a) { this.clackEnv = this.p.inc * (0.5 + 0.5 * this.rnd()); this.clackF.reset(); }
    this.note = n;
  };
  Engine.prototype.jumpTo = function (n) { this.note = n; this.lfT = this.noteLf(n); this.lf = this.lfT; this.tn = 0; this.gT = 0; this.sweepDip = 0; this.overC = 0; this.kCur = this.kF0; this.rgN = this.rgT = 0; this.rgR = 0; this.rgC = 0; this.rgFall = 0; this.rgMode = 0; this.rgW = 1; this.rgNext = 0; this.rgLand = 0; };

  // Register change on a whistle: same fingering, the breath flips the tube to its octave.
  // Measured on Kevin's C whistle (octave jumps C5/C6 to C6/C7): going up, the low note first
  // pushes 30 to 60 cents sharp (about 50 ms when played deliberately), then the octave grows
  // out of the 2nd partial while the fundamental fades, 25 to 40 ms, no dip, and the level
  // rises to the upper note's. Going down the fundamental grows back in 35 to 55 ms with a
  // 6 to 8 dB dip. The oscillator runs at the low pitch throughout; the upper note is its even
  // partials, so the phase stays continuous.
  // 6ths and 7ths (Kevin: make them jump like the octaves): the same push or sag, then the old
  // note, frozen at its last pitch and colour, crossfades into the new one.
  Engine.prototype.regFinish = function () {
    if (this.rgT === 0) return;
    if (this.rgMode) { this.lf = this.rgB; this.rgMode = 0; this.rgW = 1; }
    else if (this.rgDir > 0) { this.lf = this.rgB + 1; this.phase = 2 * this.phase; this.phase -= Math.floor(this.phase); }
    else this.lf = this.rgB;
    this.rgN = this.rgT = 0; this.rgR = 0; this.rgC = 0; this.sweepDip = this.rgNext ? this.rgHoldDip : 0; this.forceUpd = true;
    if (this.rgLand) { this.overC = this.rgLand; this.rgLand = 0; }   // lands flat and rises to pitch
  };
  // stage: 0 a slur; 1 the first half of a 6th/7th (or wider) drop; 2 its second half, the octave drop
  Engine.prototype.regTo = function (n, v, stage) {
    var b = this.noteLf(n), up = n > this.note, push, x, iv = Math.abs(n - this.note), T = this.T;
    stage = stage || 0;
    this.regFinish();
    if (this.rgNext) { this.rgNext = 0; this.sweepDip = 0; }
    this.tn = 0; this.gT = 0; this.kCur = this.kF0; this.overC = 0; this.rgLand = 0; this.rgRise = 0;
    // Drops of a 6th or more (not the octave itself), measured ("tin whistle 6th-7th jumps"):
    // the fingers move first while the tube is still overblown, so it goes to the note an octave
    // above the target (B5 to C5 passes C6, D6 to F5 passes F6), holds there 40 to 120 ms,
    // fading a little, then drops an octave, landing 30 to 90 cents flat.
    if (stage === 0 && !up && iv >= T.leapLo && iv !== 12 && n + 12 <= T.hi && n + 12 !== this.note) {
      // Kevin: the passing note was far too loud and long; now 10 to 14 dB down and brief
      this.rgHoldDip = 1 - Math.pow(10, -(10 + 4 * this.rnd()) / 20);
      this.regTo(n + 12, v, 1); this.rgRise = this.rgHoldDip;
      this.rgNext = n; this.rgWait = 0; this.rgHoldS = Math.floor(this.sr * (0.012 + 0.02 * (1 - clamp(v, 0, 1))) * (0.7 + 0.6 * this.rnd()));
      return;
    }
    this.rgMode = iv === 12 ? 0 : 1; this.rgW = this.rgMode ? 0 : 1;
    if (this.rgMode && (iv < T.leapLo || (up && iv < 12))) {
      // 3rds to 5ths: a quick handover with the level dipping while the jet relocks (measured: 4 to
      // 15 ms, about 10 dB). 6ths and 7ths up: 15 to 40 ms, 4 to 7 dB, the old note pushing only
      // 4 to 9 cents in its last 15 ms (measured).
      var big = iv >= T.leapLo;
      push = big ? 0.015 : 0; this.rgPushC = big ? 4 + 5 * this.rnd() : 0; this.rgSag = 0;
      this.rgDip = 1 - Math.pow(10, -(big ? 4 + 3 * this.rnd() : 6 + 4 * this.rnd()) / 20);
      x = big ? 0.015 + 0.025 * this.rnd() : 0.008 + 0.006 * this.rnd();
      this.rgDir = up ? 1 : -1; this.rgA = this.lf; this.rgB = b; this.rgR = 0;
    } else if (this.rgMode) {
      // over an octave up (register and fingers), or a drop that cannot go through the octave above
      if (up) { push = (0.008 + 0.045 * (1 - clamp(v, 0, 1))) * (0.7 + 0.6 * this.rnd()); this.rgPushC = 30 + 30 * this.rnd(); this.rgSag = 0; this.rgDip = 0; }
      else {
        push = (0.012 + 0.08 * (1 - clamp(v, 0, 1))) * (0.7 + 0.6 * this.rnd()); this.rgPushC = -(25 + 25 * this.rnd());
        this.rgSag = 1 - Math.pow(10, -T.sagDb / 20); this.rgDip = 1 - Math.pow(10, -(3 + 3 * this.rnd()) / 20);
      }
      x = 0.025 + 0.015 * this.rnd();
      this.rgDir = up ? 1 : -1; this.rgA = this.lf; this.rgB = b; this.rgR = 0;
    } else if (up) {
      push = (0.008 + 0.045 * (1 - clamp(v, 0, 1))) * (0.7 + 0.6 * this.rnd());
      x = 0.025 + 0.015 * this.rnd();
      this.rgDir = 1; this.rgA = this.lf; this.rgB = b - 1; this.rgPushC = 30 + 30 * this.rnd(); this.rgDip = 0; this.rgSag = 0; this.rgR = 0;
    } else {
      // the upper note first sags 25 to 50 cents flat and fades (the breath easing off), then breaks.
      // As the second half of a wider drop it has already faded: no sag, and it lands flat.
      var sag = v > 0 && stage !== 2;
      push = sag ? (0.012 + 0.08 * (1 - clamp(v, 0, 1))) * (0.7 + 0.6 * this.rnd()) : 0; x = (0.03 + 0.015 * this.rnd()) * (v > 0 ? 1 : 0.8);
      this.lf -= 1; this.phase *= 0.5;
      this.rgDir = -1; this.rgA = this.lf; this.rgB = b; this.rgPushC = sag ? -(25 + 25 * this.rnd()) : 0; this.rgR = 1;
      this.rgSag = sag ? 1 - Math.pow(10, -T.sagDb / 20) : (stage === 2 ? this.rgHoldDip : 0);
      this.rgDip = v > 0 ? 1 - Math.pow(10, -(stage === 2 ? 2 + 3 * this.rnd() : 3 + 3 * this.rnd()) / 20) : 0;
      if (stage === 2) this.rgLand = -(30 + 60 * this.rnd());
      this.forceUpd = true;
    }
    this.rgP = Math.floor(this.sr * push); this.rgT = this.rgP + Math.max(1, Math.floor(this.sr * x)); this.rgN = 0; this.rgC = 0;
    this.lfT = b; this.note = n;
  };

  Engine.prototype.noteOn = function (raw, v) {
    if (!this.inRange(raw)) return;
    var n = raw, wasHeld = this.held.length > 0;
    this.held.push(raw);
    this.vel = v;
    if (this.p.breathSrc < 0.5) this.breathT = this.velBreath(v);
    if (wasHeld && (this.p.legato >= 0.5 || this.pedal)) { this.slurTo(n, v); this.age = Math.min(this.age, this.sr * 0.25); return; }
    if (this.gate > 0.03) {
      // tongue blocks the windway, fingers move, tongue releases
      this.gateT = 0; this.gateK = coef(0.003, this.sr);
      this.closure = Math.floor(this.sr * (0.01 + 0.01 * (1 - this.p.tongue)));
      this.pendingAttack = v; this.pendingNote = n; this.clickEnv = Math.max(this.clickEnv, 0.4 * this.p.inc);
      return;   // the fingers move once the tongue has stopped the air (moving them under the sound clicked)
    }
    this.jumpTo(n);
    if (this.p.breathSrc < 0.5) this.breathS = this.breathT;
    else this.breathS = this.ctlBreath();
    this.attack(v);
  };
  Engine.prototype.noteOff = function (raw) {
    var i = this.held.lastIndexOf(raw);
    if (i < 0) return;
    var wasTop = i === this.held.length - 1;
    this.held.splice(i, 1);
    if (this.held.length) {
      if (wasTop) this.slurTo(this.held[this.held.length - 1], this.vel);
      return;
    }
    if (this.closure > 0) { this.closure = 0; this.pendingAttack = 0; }
    var dur = this.age / this.sr, r = this.p.release, tau;
    if (dur < 0.18 || r < 0.05) { tau = 0.004; this.clickEnv = Math.max(this.clickEnv, 0.5 * this.p.inc); }   // tongue stop
    else tau = 0.01 + 0.13 * r * Math.min(1, dur / 0.6);                                                       // breath dies away
    this.gateT = 0; this.gateK = coef(tau, this.sr);
    // whistle: a breath release from the second register drops back to the low octave as it dies (measured)
    if (this.T.oct && tau > 0.005 && this.note >= this.T.reg && this.note - 12 >= this.T.lo) this.rgFall = 1;
  };
  Engine.prototype.ctlBreath = function () { var f = this.p.floor; return f + (1 - f) * this.cc; };
  Engine.prototype.control = function (v) { this.cc = clamp(v, 0, 1); };
  Engine.prototype.aftertouch = function (v) { this.at = clamp(v, 0, 1); };
  Engine.prototype.bend = function (v) { this.bendV = clamp(v, -1, 1); };
  Engine.prototype.sustain = function (on) { this.pedal = !!on; };
  Engine.prototype.panic = function () {
    this.held = []; this.gate = 0; this.gateT = 0; this.amp = 0; this.closure = 0; this.tn = 0;
    this.chiffEnv = this.puffEnv = this.clickEnv = this.clackEnv = 0; this.chR = 1; this.neA = this.neB = 0; this.tgEnv = 0; this.tgR = 1; this.sounding = false;
    this.res.reset(); this.res2.reset(); this.bowl[0].reset(); this.bowl[1].reset(); this.bowl[2].reset(); for (var ci = 0; ci < NC; ci++) this.comb[ci].reset(); this.gT = 0; this.sweepDip = 0; this.overC = 0; this.rgN = this.rgT = 0; this.rgR = 0; this.rgC = 0; this.rgFall = 0; this.jetA.reset(); this.jetB.reset(); this.jetC.reset(); this.hissF.reset(); this.chiffF.reset(); this.chiffLP.reset(); this.chiffT.reset(); this.clickF.reset(); this.clackF.reset();
  };

  // control-rate update: filters and harmonic levels
  // interpolate the anchor tables at a sounding pitch (slides morph through them)
  Engine.prototype.tabAt = function (m, tb) {
    var tn = this.T.tab.notes, tl = this.T.tab.lv, i, j = 0, w, np = this.T.np;
    if (m <= tn[0]) { for (i = 0; i < np; i++) tb[i] = tl[0][i]; }
    else if (m >= tn[tn.length - 1]) { for (i = 0; i < np; i++) tb[i] = tl[tn.length - 1][i]; }
    else {
      while (m > tn[j + 1]) j++;
      w = (m - tn[j]) / (tn[j + 1] - tn[j]);
      for (i = 0; i < np; i++) tb[i] = tl[j][i] + (tl[j + 1][i] - tl[j][i]) * w;
    }
  };
  // per-semitone level (types with a lev table) at a base pitch in log2 Hz
  Engine.prototype.levAt = function (lf) {
    var T = this.T, lx = 69 + 12 * (lf - Math.log(this.p.tuneA) / Math.LN2) - T.lev.lo, lj = lx <= 0 ? 0 : Math.min(T.levG.length - 2, Math.floor(lx)), lw = clamp(lx - lj, 0, 1);
    return T.levG[lj] + (T.levG[lj + 1] - T.levG[lj]) * lw;
  };
  Engine.prototype.updateBlock = function (f, e, u) {
    var T = this.T, i, d, ny = 0.45 * this.sr, toneDb = 14 * Math.log(Math.max(e, 0.05) / 0.55) / Math.LN10;
    var m = 69 + 12 * Math.log(f / this.p.tuneA) / Math.LN2, tb = this.tb, r = this.rgR, a, j, ob = e > 0.85 ? (e - 0.85) * T.obDb : 0;
    // upper partials start low after a tongued attack and fill in (whistle, measured)
    var gr = this.growA ? this.growA * clamp((0.065 - this.age / this.sr) / 0.045, 0, 1) : 0;
    this.tabAt(m, tb);
    this.res.set(f, T.q * 1.6, this.sr);
    if (T.comb) for (i = 0; i < NC; i++) this.comb[i].set(Math.min((i + 1) * f, ny), T.combQ, this.sr);
    this.res2.set(2 * f, T.q * 0.7, this.sr);
    this.hA[0] = 1 - r;
    for (i = 1; i < NH; i++) {
      if (i >= T.np) { this.hA[i] = 0; continue; }
      d = tb[i] + T.slope[i] * (T.slopeFade ? 1 - u : 1) * toneDb - gr;
      d += ob;                                        // overblowing gets edgy fast
      this.hA[i] = (i + 1) * f < ny ? (1 - r) * dbToLin(d) : 0;
    }
    if (r > 0) {                                      // register change: the octave is the even partials
      this.tabAt(m + 12, this.tb2); this.rgG = this.levAt(this.lf + 1) / this.levAt(this.lf);
      for (j = 1; 2 * j <= T.np; j++) {
        a = j === 1 ? 1 : dbToLin(this.tb2[j - 1] + ob - gr);
        if (2 * j * f < ny) this.hA[2 * j - 1] += r * this.rgG * a;
      }
    }
  };

  Engine.prototype.process = function (L, R, n) {
    var sr = this.sr, p = this.p, T = this.T, i, k, h;
    var kB = coef(p.breathSrc < 0.5 ? 0.05 : 0.012, sr);
    var kSlow = coef(1 / (TWO_PI * 3), sr), kMid = coef(1 / (TWO_PI * 18), sr), kFast = coef(1 / (TWO_PI * 90), sr);
    var nSlow = Math.sqrt((2 - kSlow) / kSlow) * 0.58, nMid = Math.sqrt((2 - kMid) / kMid) * 0.58, nFast = Math.sqrt((2 - kFast) / kFast) * 0.58;
    var kF = coef(0.0022, sr), kComp = coef(0.16, sr), kUp = coef(0.004, sr), kDn = coef(0.006, sr);
    var dChiff = Math.exp(-1 / (0.02 * sr)), dPuff = Math.exp(-1 / (0.025 * sr)), dClick = Math.exp(-1 / (0.0018 * sr)), dClack = Math.exp(-1 / (0.006 * sr)), dDip = Math.exp(-1 / (0.018 * sr));
    var kG = coef(1 / (TWO_PI * T.glp), sr), dVibIn = coef(0.7, sr), dOver = Math.exp(-1 / (0.07 * sr));
    // u: where the sounding pitch sits in the range, followed sample by sample so the level
    // glides with a slur instead of stepping (a step here was an audible click)
    var sensC = 110 * p.sens * T.sens, lfA = Math.log(p.tuneA) / Math.LN2, u;
    var noteGain, nz = 1, lx, lj, lw, out = 0.8 * p.vol * p.vol, bendC = this.bendV * 100 * p.bendRange, hole = Math.min(1, Math.abs(bendC) / 200);
    var kGs = coef(0.004, sr), mod, ep, os1, oc1, ot, sc, cg, gj, ny = 0.45 * sr;
    // whistles: the air swells in over airAtk s (10 to 90%, two one-pole stages), falls fast; the chiff over chAtk s
    var kAirA = coef(T.airAtk / 3.36, sr), kAirR = coef(0.003, sr), kChR = coef(T.chAtk / 2.2, sr), kTg = coef(0.0015 / 2.2, sr), dTg = Math.exp(-1 / (T.tgD * sr + 1));
    var kJ = coef(1 / (TWO_PI * T.jitHz), sr), nJ = Math.sqrt((2 - kJ) / kJ) * 1.73;   // jitter noise, unit variance
    var w, e, c, f, x, u2, holeS = hole, g, prob, s1, c1, sk, skm1, tmp, tone, aT, ne, vib, depth, sig, cl, ck;
    for (i = 0; i < n; i++) {
      // breath controller / velocity breath
      var bT = p.breathSrc < 0.5 ? this.breathT : this.ctlBreath();
      this.breathS += (bT - this.breathS) * kB;
      // tongue gate
      if (this.closure > 0) {
        this.gate += (0 - this.gate) * this.gateK;
        if (--this.closure === 0) { this.jumpTo(this.pendingNote); this.attack(this.pendingAttack); }
      } else this.gate += (this.gateT - this.gate) * this.gateK;
      if (this.gate < 1e-5 && this.gateT === 0) { this.gate = 0; this.sounding = false; }
      // turbulence: three bands of smoothed noise, roughly unit variance
      w = this.rnd() * 2 - 1;
      this.tSlow += (w - this.tSlow) * kSlow; this.tMid += (w - this.tMid) * kMid; this.tFast += (w - this.tFast) * kFast;
      // vibrato (breath pulses, so it moves pitch and level together)
      if (this.sounding) this.age++;
      this.vibEnv += ((this.age > 0.3 * sr ? p.autoVib : 0) - this.vibEnv) * dVibIn;
      depth = Math.min(1, p.vib + this.at + this.vibEnv * 0.6);
      this.vibPh += p.vibRate * (1 + 0.06 * this.tSlow * nSlow) / sr;
      if (this.vibPh >= 1) this.vibPh -= 1;
      // vibK: how deep the vibrato gets at the top of the slider (1 = as before); the extra comes in near the top,
      // so low settings barely change (Kevin: the recorder's 100% was very slight)
      vib = (depth + (T.vibK - 1) * depth * depth * depth) * Math.sin(TWO_PI * this.vibPh);
      mod = 1 + 0.09 * vib + 0.018 * this.tSlow * nSlow + 0.006 * this.tMid * nMid;
      e = this.breathS * this.gate * mod;
      if (e < 0) e = 0;
      // the breath the pitch hears: on a release only part of the closing reaches it (whistle)
      this.gsS += ((this.gateT > 0 ? 1 : T.relPitch) - this.gsS) * kGs;
      ep = this.gsS === 1 ? e : Math.max(0, this.breathS * (1 - this.gsS * (1 - this.gate)) * mod);
      // finger transitions on slurs
      if (this.tn > 0) {
        if (this.tTimer <= 0) {
          this.lfT = this.tq[this.ti]; this.tTimer = this.td[this.ti];
          if (++this.ti >= this.tn) this.tn = 0;
        } else this.tTimer--;
      }
      if (this.rgFall && this.rgT === 0 && this.gateT === 0 && this.gate < 0.5) { this.rgFall = 0; this.regTo(this.note - 12, 0); }
      if (this.rgNext && this.rgT === 0) {             // first half of a wide drop done: hold, fading, then the octave drop
        if (this.rgWait < this.rgHoldS) { this.rgWait++; this.sweepDip = this.rgHoldDip; }
        else { k = this.rgNext; this.rgNext = 0; this.regTo(k, this.vel, 2); }
      }
      if (this.rgT > 0) {                              // register change: push sharp, then crossfade
        k = ++this.rgN;
        if (k <= this.rgP) { x = k / this.rgP; u2 = x * x * (3 - 2 * x); this.rgC = this.rgPushC * u2; this.sweepDip = this.rgSag * u2; }
        else {
          if (this.rgMode && k === this.rgP + 1) {          // freeze the old note as the second voice, move to the new one
            this.oPh = this.phase; this.oF = Math.pow(2, this.lf + this.rgC / 1200); this.oG = this.levAt(this.lf);
            for (h = 0; h < NH; h++) this.hB[h] = this.hA[h];
            this.lf = this.rgB; this.rgC = 0; this.forceUpd = true;
          }
          x = (k - this.rgP) / (this.rgT - this.rgP); u2 = x * x * (3 - 2 * x);
          if (this.rgMode) this.rgW = u2;
          else {
            this.rgR = this.rgDir > 0 ? u2 : 1 - u2;
            this.rgC = this.rgPushC * (1 - u2);
            this.lf = this.rgA + (this.rgB - this.rgA) * u2;
          }
          this.sweepDip = 1 - (1 - this.rgDip * Math.sin(Math.PI * x)) * (1 - this.rgSag * (1 - u2)) * (1 - this.rgRise * u2);
        }
        if (k >= this.rgT) this.regFinish();
        holeS = hole;
      } else if (this.gT > 0) {                        // sweep: eased, uneven finger by finger
        x = ++this.gN / this.gT;
        var acc = 0, q = 0, sg;
        if (x < this.gJt) { u2 = x / this.gJt; q = this.gJq * u2 * u2 * (3 - 2 * u2); }   // first finger: quick step off the note
        else {
          u2 = Math.pow((x - this.gJt) / (1 - this.gJt), this.gGam);
          for (sg = 0; sg < this.gSeg; sg++) {          // then finger by finger, each at its own speed
            if (u2 <= acc + this.gW[sg] || sg === this.gSeg - 1) { q = (sg + Math.min(1, (u2 - acc) / this.gW[sg])) / this.gSeg; break; }
            acc += this.gW[sg];
          }
          q = this.gJq + (1 - this.gJq) * q;
        }
        this.lf += (this.gA + (this.gB - this.gA) * q - this.lf) * this.gK;   // rounds the corners
        holeS = hole + this.gHole * Math.sin(Math.PI * x);
        this.sweepDip = this.gDip * Math.sin(Math.PI * x);
        this.overC = this.gOver * x * x * x * x;
        if (this.gN >= this.gT) { this.gT = 0; this.sweepDip = 0; }
      } else { this.lf += (this.lfT - this.lf) * this.kCur; holeS = hole; }
      // pitch: rises with breath, the player corrects part of it, late
      // whistle: the low register follows breath half as much (Kevin: low notes played soft went twice too flat)
      if (T.sensTab) {
        var sn = T.sensTab.notes, sv2 = T.sensTab.v, sm = 69 + 12 * (this.lf - lfA), sj = 0;
        if (sm <= sn[0]) sc = sensC * sv2[0];
        else if (sm >= sn[sn.length - 1]) sc = sensC * sv2[sn.length - 1];
        else { while (sm > sn[sj + 1]) sj++; sc = sensC * (sv2[sj] + (sv2[sj + 1] - sv2[sj]) * (sm - sn[sj]) / (sn[sj + 1] - sn[sj])); }
      } else sc = sensC;
      this.comp += (-sc * (this.breathS - T.bRef) * p.skill * 0.85 - this.comp) * kComp;
      c = sc * (ep - T.bRef) + this.comp + bendC + this.overC + this.rgC;
      this.overC *= dOver;
      if (e > T.obE) c += 900 * (e - T.obE) * (e - T.obE) + this.tFast * nFast * 25 * (e - T.obE);
      c += this.tMid * nMid * 1.2;
      f = Math.pow(2, this.lf + c / 1200);
      u = clamp((69 + 12 * (this.lf - lfA) - T.lo) / (T.hi - T.lo), 0, 1); noteGain = 0.72 + 0.4 * u; nz = 1;
      if (T.levG) {
        lx = 69 + 12 * (this.lf - lfA) - T.lev.lo; lj = lx <= 0 ? 0 : Math.min(T.levG.length - 2, Math.floor(lx)); lw = clamp(lx - lj, 0, 1);
        noteGain = T.levG[lj] + (T.levG[lj + 1] - T.levG[lj]) * lw; nz = T.levZ[lj] + (T.levZ[lj + 1] - T.levZ[lj]) * lw;
      }
      if ((this.cnt++ & (BLOCK - 1)) === 0 || this.forceUpd) { this.forceUpd = false; this.updateBlock(f, e, u); }
      // tone: grows in a few periods once the jet is above threshold
      x = (e - T.thr) / T.thrW;
      aT = x <= 0 ? 0 : (x >= 1 ? 1 : x * x * (3 - 2 * x)) * Math.pow(e, 0.7 * T.dyn);
      aT *= (1 - 0.25 * holeS) * (1 - this.dip) * (1 - this.sweepDip);
      this.amp += (aT - this.amp) * (aT > this.amp ? kUp : kDn);
      this.dip *= dDip;
      this.phase += f / sr;
      if (this.phase >= 1) this.phase -= Math.floor(this.phase);
      s1 = Math.sin(TWO_PI * this.phase); c1 = Math.cos(TWO_PI * this.phase);
      tone = this.hA[0] * s1; skm1 = 0; sk = s1;
      if (T.jit) {
        // whistle: the jet's turbulence roughens the harmonics themselves (more on the upper
        // ones), so part of the air lives inside the tone instead of beside it
        this.jN += ((this.rnd() * 2 - 1) - this.jN) * kJ;
        var hr = 0, jn = this.jN * nJ * T.jit, jk;
        for (k = 1; k < NH; k++) {
          tmp = 2 * c1 * sk - skm1; skm1 = sk; sk = tmp;
          h = this.hA[k]; if (h) { jk = k < 4 ? k / 4 : 1; hr += h * sk * (1 + jn * jk); }
        }
        tone += hr;
      } else {
        for (k = 1; k < NH; k++) {                     // sin((k+1) phi) by recurrence
          tmp = 2 * c1 * sk - skm1; skm1 = sk; sk = tmp;
          h = this.hA[k]; if (h) tone += h * sk;
        }
      }
      tone *= this.amp * noteGain;
      if (this.rgMode && this.rgT > 0 && this.rgN > this.rgP) {   // the old note, fading out
        this.oPh += this.oF / sr; if (this.oPh >= 1) this.oPh -= Math.floor(this.oPh);
        os1 = Math.sin(TWO_PI * this.oPh); oc1 = Math.cos(TWO_PI * this.oPh); ot = this.hB[0] * os1; skm1 = 0; sk = os1;
        for (k = 1; k < NH; k++) { tmp = 2 * oc1 * sk - skm1; skm1 = sk; sk = tmp; ot += this.hB[k] * sk; }
        tone = tone * this.rgW + ot * this.amp * this.oG * (1 - this.rgW);
      }
      // breath noise shaped by the resonance, edge hiss, chiff
      // Breath: not smooth white noise but a scrape. Sparse random grains
      // whose density follows breath and stutters (stick-slip), pulsed by the
      // oscillation itself, then rung through the Helmholtz resonance and the
      // vessel's inner cavity modes. Grains are scaled so level stays even
      // while the density changes.
      if (T.smooth) {
        // whistle: the jet is smooth, dense turbulence, lightly pulsed by the tone (Kevin: the
        // ocarina's grains sounded crunchy, not airy)
        g = (this.rnd() * 2 - 1) * (1 + T.smoothMod * s1);
      } else {
        prob = (350 + 2400 * e) * Math.exp(1.4 * this.tMid * nMid) / sr;
        if (prob > 1) prob = 1;
        g = this.rnd() < prob ? (this.rnd() * 2 - 1) / Math.sqrt(prob) : 0;
        g = (0.8 * g + 0.2 * w) * (1 + 0.75 * s1);
      }
      this.gLp += (g - this.gLp) * kG; g = this.gLp;   // the scrape is dull: little energy above a few kHz (measured)
      ne = Math.pow(e, 1.3) * p.noise * T.noise * nz * (1 + 1.5 * holeS + 2.5 * this.puffEnv);
      if (T.airAtk) { this.neA += (ne - this.neA) * (ne > this.neA ? kAirA : kAirR); this.neB += (this.neA - this.neB) * (this.neA > this.neB ? kAirA : kAirR); ne = this.neB;
        if (this.tgEnv > 1e-4) { ne += Math.sqrt(e) * p.noise * T.noise * nz * T.tgK * this.tgEnv * this.tgR; this.tgEnv *= dTg; this.tgR += (1 - this.tgR) * kTg; } }
      if (T.jet) {
        // whistles (0.32): the jet's noise, shaped as measured with the edge disrupted ("tube C air",
        // "tube D air", "seamed D air"): a broad hump around 3 to 6 kHz, 20 to 35 dB down below 800 Hz,
        // falling past 8 kHz; the tube's resonances at the note's harmonics ring on that shaped noise
        gj = this.jetC.lp(this.jetB.hp(this.jetA.bp(g)));
        sig = gj * T.jetG; cg = 1;
        for (k = 0; k < NC; k++) { if ((k + 1) * f < ny) sig += this.comb[k].bp(gj) * T.combG * cg; cg *= T.combA; }
        sig *= ne;
      } else if (T.comb) {
        // whistle: the jet noise rings through the tube's resonances at every harmonic of the note
        // being fingered, so each note's air has its own pitch colour; gains fall as combA per harmonic
        sig = 0; cg = 1;
        for (k = 0; k < NC; k++) { if ((k + 1) * f < ny) sig += this.comb[k].bp(g) * cg; cg *= T.combA; }
        sig *= T.combG * ne;
      } else sig = this.res.bp(g) * 1.3 * ne + this.res2.bp(g) * 0.025 * ne;
      if (T.bowl) sig += (this.bowl[0].bp(g) * BW * 0.12 + this.bowl[1].bp(g) * BW * 0.07 + this.bowl[2].bp(g) * BW * 0.04) * ne;
      if (!T.jet) sig += this.hissF.bp(g) * 0.003 * p.noise * T.hiss * e * e * (1 + this.puffEnv) * (T.hissNz ? nz : 1);
      // chiff: a plosive "t" - body below 1 kHz, falling off steeply above
      // (measured from 48 tongued attacks; see NOTES)
      if (this.chiffEnv > 1e-4) { x = this.chiffLP.lp(w); sig += this.chiffT.bp(x) * T.chB * this.chiffEnv * this.chR * Math.min(1, e * 2); this.chiffEnv *= dChiff; this.chR += (1 - this.chR) * kChR; }
      this.puffEnv *= dPuff;
      // incidentals: tongue click, finger tap on the body
      cl = 0;
      if (this.clickEnv > 1e-4) { cl += this.clickF.bp(w) * 0.05 * this.clickEnv; this.clickEnv *= dClick; }
      if (this.clackEnv > 1e-4) { ck = w * this.clackEnv; cl += this.clackF.bp(ck) * 0.25; this.clackEnv *= dClack; }
      x = (tone + sig + cl * T.incG) * out;
      L[i] = x; R[i] = x;
    }
    this.f = f; this.e = e; this.cents = c;
  };

  Engine.prototype.getViz = function (o) {
    o[0] = this.f; o[1] = this.lfT; o[2] = this.e; o[3] = this.amp; o[4] = this.breathS; o[5] = this.gate;
    o[6] = this.note; o[7] = this.load || 0; o[8] = this.cc; o[9] = this.held.length; o[10] = Math.pow(2, this.lfT); o[11] = this.bendV;
    return o;
  };

  return { TYPES: TYPES, PARAMS: PARAMS, NH: NH, VIZ_SIZE: VIZ_SIZE, clamp: clamp, Engine: Engine };
}

  var core = whistlesCore();
  var BLOCK = 128, proc0 = core.Engine.prototype.process;
  core.Engine.prototype.process = function (L, R, n) {
    if (n === undefined) n = L.length;
    for (var i = 0; i < n; i += BLOCK) { var c = Math.min(BLOCK, n - i); proc0.call(this, L.subarray(i, i + c), R.subarray(i, i + c), c); }
  };
  // mod wheel, breath controller or expression pedal: breath, as in the plugin
  core.Engine.prototype.mod = function (v) { if (this.p.breathSrc < 0.5) this.setParam('breathSrc', 1); this.control(v); };
  core.info = { name: 'Whistles', model: '0.13', lowNote: 69, highNote: 89, voices: 1 };
  return core;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SynthesisCoreWhistles;
if (typeof globalThis !== 'undefined') globalThis.SynthesisCoreWhistles = SynthesisCoreWhistles;
