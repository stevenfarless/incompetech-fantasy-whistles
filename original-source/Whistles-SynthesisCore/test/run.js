/* node test/run.js - stability, pitch and speed checks. CC0.
   node test/run.js --wav writes test/demo.wav, demo-bass.wav and demo-whistle.wav (short phrases). */
var core = require('../whistles-core.js');
var fs = require('fs'), path = require('path');
var SR = 48000, fails = 0;
function ok(c, msg) { if (!c) { fails++; console.log('FAIL ' + msg); } else console.log('ok   ' + msg); }

function render(e, sec) {
  var n = Math.floor(sec * SR), L = new Float32Array(n), R = new Float32Array(n), b = 128, i;
  for (i = 0; i < n; i += b) e.process(L.subarray(i, i + b), R.subarray(i, i + b), Math.min(b, n - i));
  return L;
}
function stats(x) {
  var pk = 0, s = 0, bad = false, i;
  for (i = 0; i < x.length; i++) { if (!isFinite(x[i])) bad = true; pk = Math.max(pk, Math.abs(x[i])); s += x[i] * x[i]; }
  return { pk: pk, rms: Math.sqrt(s / Math.max(1, x.length)), bad: bad };
}
// pitch by autocorrelation, refined with parabolic interpolation
function pitch(x, lo, hi) {
  var n = x.length, best = 0, bl = 0, l, i, s, minL = Math.floor(SR / hi), maxL = Math.ceil(SR / lo), r = [];
  for (l = minL; l <= maxL; l++) { s = 0; for (i = 0; i + l < n; i++) s += x[i] * x[i + l]; r[l] = s; if (s > best) { best = s; bl = l; } }
  var a = r[bl - 1] || 0, b = r[bl], c = r[bl + 1] || 0, d = (a - c) / (2 * (a - 2 * b + c) || 1);
  return SR / (bl + d);
}
function cents(f, ref) { return 1200 * Math.log(f / ref) / Math.LN2; }
function fresh(params) { var e = new core.Engine(SR, 7); for (var k in params || {}) e.setParam(k, params[k]); return e; }

// 1. every note of every type is finite and within level
core.TYPES.forEach(function (T, ti) {
  var e = fresh({ type: ti }), worst = 0, bad = false, nn;
  for (nn = T.lo; nn <= T.hi; nn++) {
    e.noteOn(nn, 1); var s = stats(render(e, 0.25)); e.noteOff(nn); render(e, 0.1);
    worst = Math.max(worst, s.pk); bad = bad || s.bad;
  }
  ok(!bad && worst < 0.95, T.name + ': all notes finite, peak ' + worst.toFixed(3));
});

// 2. pitch at medium breath is in tune once the player settles
var e = fresh({ breathSrc: 1, floor: 0, vib: 0, autoVib: 0 });
e.control(0.55); e.noteOn(76, 0.7); render(e, 0.6);
var f = pitch(render(e, 0.3), 400, 1000), ref = 440 * Math.pow(2, 7 / 12);
ok(Math.abs(cents(f, ref)) < 6, 'E5 at medium breath: ' + f.toFixed(2) + ' Hz, ' + cents(f, ref).toFixed(1) + ' cents');

// 3. pitch rises with breath (no player correction)
function pitchAt(b) {
  var e = fresh({ breathSrc: 1, floor: 0, vib: 0, autoVib: 0, skill: 0 });
  e.control(b); e.noteOn(76, 0.7); render(e, 0.5); return cents(pitch(render(e, 0.3), 400, 1000), ref);
}
var lo = pitchAt(0.3), hi = pitchAt(0.8);
ok(hi - lo > 30 && hi - lo < 90, 'breath 0.3 -> 0.8 raises pitch ' + (hi - lo).toFixed(1) + ' cents (want 30 to 90)');

// 4. the player corrects most of it after a moment
function pitchSkill(b) {
  var e = fresh({ breathSrc: 1, floor: 0, vib: 0, autoVib: 0, skill: 1 });
  e.control(b); e.noteOn(76, 0.7); render(e, 1.0); return cents(pitch(render(e, 0.3), 400, 1000), ref);
}
var slo = pitchSkill(0.3), shi = pitchSkill(0.8);
ok(shi - slo < 0.5 * (hi - lo), 'with full player skill the spread is ' + (shi - slo).toFixed(1) + ' cents');

// 5. silence after release, and no tone below threshold
e = fresh(); e.noteOn(72, 0.8); render(e, 0.4); e.noteOff(72); render(e, 0.5);
ok(stats(render(e, 0.2)).pk < 1e-4, 'silent after release');
e = fresh({ breathSrc: 1, floor: 0 }); e.control(0.03); e.noteOn(72, 0.8); render(e, 0.2);
ok(stats(render(e, 0.2)).rms < 0.003, 'below the threshold only a whisper of air: rms ' + stats(render(e, 0.05)).rms.toFixed(5));

// 6. louder with more breath
function rmsAt(b) { var e = fresh({ breathSrc: 1, floor: 0, vib: 0, autoVib: 0 }); e.control(b); e.noteOn(76, 0.7); render(e, 0.4); return stats(render(e, 0.3)).rms; }
var r3 = rmsAt(0.3), r8 = rmsAt(0.8);
ok(r8 > r3 * 1.5, 'breath 0.3 -> 0.8 is ' + (20 * Math.log10(r8 / r3)).toFixed(1) + ' dB louder');

// 7. slur lands on the new note
e = fresh({ vib: 0, autoVib: 0, slop: 1 }); e.noteOn(72, 0.7); render(e, 0.3); e.noteOn(79, 0.7); render(e, 0.4);
f = pitch(render(e, 0.3), 400, 1200); ref = 440 * Math.pow(2, 10 / 12);
ok(Math.abs(cents(f, ref)) < 15, 'slur C5 -> G5 lands at ' + cents(f, ref).toFixed(1) + ' cents');

// 8. retongue (notes not overlapping, played quickly) re-articulates
e = fresh({ vib: 0, autoVib: 0 }); e.noteOn(72, 0.8); var full = stats(render(e, 0.15)).rms; e.noteOff(72); render(e, 0.002); e.noteOn(74, 0.8);
var gap = render(e, 0.03), minEnv = 1, j, w = 96;
for (j = 0; j + w < gap.length; j += 24) { var s = 0, q; for (q = 0; q < w; q++) s += gap[j + q] * gap[j + q]; minEnv = Math.min(minEnv, Math.sqrt(s / w)); }
ok(minEnv < 0.25 * full, 'quick repeated notes are separated by the tongue (gap ' + (20 * Math.log10(minEnv / full)).toFixed(1) + ' dB)');

// 10. range: notes outside A4..F6 (alto) are silent, edges sound
e = fresh(); e.noteOn(68, 0.8); var outLo = stats(render(e, 0.3)).rms; e.noteOff(68);
e.noteOn(90, 0.8); var outHi = stats(render(e, 0.3)).rms; e.noteOff(90);
e.noteOn(69, 0.8); var inLo = stats(render(e, 0.3)).rms; e.noteOff(69); render(e, 0.3);
e.noteOn(89, 0.8); var inHi = stats(render(e, 0.3)).rms;
ok(outLo < 1e-6 && outHi < 1e-6 && inLo > 0.02 && inHi > 0.02, 'G#4 and F#6 silent, A4 and F6 sound');

// 10b. bass: A3 and F#5 silent, Bb3 (quiet) and F5 sound; D4 in tune at medium breath; a fifth slur lands
e = fresh({ type: 1, vib: 0, autoVib: 0 }); e.noteOn(57, 0.8); outLo = stats(render(e, 0.3)).rms; e.noteOff(57);
e.noteOn(78, 0.8); outHi = stats(render(e, 0.3)).rms; e.noteOff(78);
e.noteOn(58, 0.8); render(e, 0.2); inLo = stats(render(e, 0.3)).rms; e.noteOff(58); render(e, 0.3);
e.noteOn(77, 0.8); render(e, 0.2); inHi = stats(render(e, 0.3)).rms;
ok(outLo < 1e-6 && outHi < 1e-6 && inLo > 0.002 && inHi > 0.02 && inLo < inHi / 6, 'bass: A3 and F#5 silent, Bb3 and F5 sound, Bb3 ' + (20 * Math.log10(inLo / inHi)).toFixed(1) + ' dB under F5');
e = fresh({ type: 1, breathSrc: 1, floor: 0, vib: 0, autoVib: 0 }); e.control(0.55); e.noteOn(62, 0.7); render(e, 0.6);
f = pitch(render(e, 0.3), 200, 500); ref = 440 * Math.pow(2, -7 / 12);
ok(Math.abs(cents(f, ref)) < 6, 'bass D4 at medium breath: ' + f.toFixed(2) + ' Hz, ' + cents(f, ref).toFixed(1) + ' cents');
e = fresh({ type: 1, vib: 0, autoVib: 0, slop: 1 }); e.noteOn(62, 0.7); render(e, 0.3); e.noteOn(69, 0.7); render(e, 0.4);
f = pitch(render(e, 0.3), 200, 600); ref = 440;
ok(Math.abs(cents(f, ref)) < 15, 'bass slur D4 -> A4 lands at ' + cents(f, ref).toFixed(1) + ' cents');

// 10c. whistle: B4 and C#7 silent, C5 (quiet) and C7 sound; D5 in tune; octave slurs change register
e = fresh({ type: 2, vib: 0, autoVib: 0 }); e.noteOn(71, 0.8); outLo = stats(render(e, 0.3)).rms; e.noteOff(71);
e.noteOn(97, 0.8); outHi = stats(render(e, 0.3)).rms; e.noteOff(97);
e.noteOn(72, 0.8); render(e, 0.2); inLo = stats(render(e, 0.3)).rms; e.noteOff(72); render(e, 0.3);
e.noteOn(84, 0.8); render(e, 0.2); inHi = stats(render(e, 0.3)).rms; e.noteOff(84); render(e, 0.3);
e.noteOn(96, 0.8); render(e, 0.2); var inTop = stats(render(e, 0.3)).rms;
ok(outLo < 1e-6 && outHi < 1e-6 && inLo > 0.002 && inTop > 0.02 && inLo < inHi / 3, 'whistle: B4 and C#7 silent, C5 and C7 sound, C5 ' + (20 * Math.log10(inLo / inHi)).toFixed(1) + ' dB under C6');
e = fresh({ type: 2, breathSrc: 1, floor: 0, vib: 0, autoVib: 0 }); e.control(0.55); e.noteOn(74, 0.7); render(e, 0.6);
f = pitch(render(e, 0.3), 450, 800); ref = 440 * Math.pow(2, 5 / 12);
ok(Math.abs(cents(f, ref)) < 6, 'whistle D5 at medium breath: ' + f.toFixed(2) + ' Hz, ' + cents(f, ref).toFixed(1) + ' cents');
e = fresh({ type: 2, vib: 0, autoVib: 0 }); e.noteOn(74, 0.7); render(e, 0.4); e.noteOn(86, 0.7); var x = render(e, 0.12), jump = 0, i;
for (i = 2; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
x = render(e, 0.3); f = pitch(x, 900, 1500); ref = 440 * Math.pow(2, 17 / 12); var steadyJ = 0;
for (i = 2; i < x.length; i++) steadyJ = Math.max(steadyJ, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
ok(Math.abs(cents(f, ref)) < 15 && e.rgT === 0 && jump < 1.5 * steadyJ, 'whistle octave slur D5 -> D6 changes register: lands at ' + cents(f, ref).toFixed(1) + ' cents, no click (largest 2nd difference ' + (jump / steadyJ).toFixed(2) + 'x the held note)');
e.noteOn(74, 0.7); e.noteOff(86); render(e, 0.15); f = pitch(render(e, 0.3), 450, 800); ref = 440 * Math.pow(2, 5 / 12);
ok(Math.abs(cents(f, ref)) < 15, 'whistle octave slur D6 -> D5 lands at ' + cents(f, ref).toFixed(1) + ' cents');
e = fresh({ type: 2, vib: 0, autoVib: 0, release: 1 }); e.noteOn(86, 0.7); render(e, 0.8); e.noteOff(86); render(e, 0.03);
var fell = false; for (i = 0; i < 20 && !fell; i++) { render(e, 0.005); fell = e.note === 74; }
ok(fell, 'whistle: a breath release from D6 falls back to D5 as it dies');

// 10d. whistle: breath releases barely droop; fingered leaps pop at velocity 70, slide only when soft
e = fresh({ type: 2, vib: 0, autoVib: 0, release: 1 }); e.noteOn(74, 0.7); render(e, 0.8); var fHeld = pitch(render(e, 0.1), 450, 800);
e.noteOff(74); render(e, 0.03); var fRel = pitch(render(e, 0.05), 450, 800);
ok(Math.abs(cents(fRel, fHeld)) < 6, 'whistle: D5 breath release moves ' + cents(fRel, fHeld).toFixed(1) + ' cents (Kevin: the real one barely droops)');
function leapAt(v, ms) { var e = fresh({ type: 2, vib: 0, autoVib: 0, slop: 0 }); e.noteOn(72, 0.8); render(e, 0.3); e.noteOn(79, v); e.noteOff(72); render(e, ms / 1000); return 1200 * (e.lf - e.noteLf(72)); }
var l1 = leapAt(0.55, 15), l2 = leapAt(0.15, 60);
ok(Math.abs(l1 - 700) < 40 && l2 < 600, 'whistle: C5 -> G5 at velocity 70 is at ' + l1.toFixed(0) + ' cents after 15 ms; at velocity 19 ' + l2.toFixed(0) + ' after 60 ms');

// 10e. whistle: 7ths and 6ths jump like the octave (push or sag, then crossfade), no click
e = fresh({ type: 2, vib: 0, autoVib: 0 }); e.noteOn(74, 0.7); render(e, 0.4); e.noteOn(84, 0.7); e.noteOff(74); x = render(e, 0.12); jump = 0;
for (i = 2; i < x.length; i++) jump = Math.max(jump, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
x = render(e, 0.3); f = pitch(x, 900, 1300); ref = 440 * Math.pow(2, 15 / 12); steadyJ = 0;
for (i = 2; i < x.length; i++) steadyJ = Math.max(steadyJ, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
var f6; e.noteOn(76, 0.7); e.noteOff(84); render(e, 0.2); f6 = pitch(render(e, 0.3), 500, 800);
ok(Math.abs(cents(f, ref)) < 15 && jump < 1.5 * steadyJ && Math.abs(cents(f6, 440 * Math.pow(2, 7 / 12))) < 15 && e.rgT === 0,
  'whistle: 7th D5 -> C6 lands at ' + cents(f, ref).toFixed(1) + ' cents (2nd difference ' + (jump / steadyJ).toFixed(2) + 'x held), 6th C6 -> E5 at ' + cents(f6, 440 * Math.pow(2, 7 / 12)).toFixed(1));

function jumpCheck(a, bn) {
  var e = fresh({ type: 2, vib: 0, autoVib: 0 }), x, i, j = 0, sj = 0; e.noteOn(a, 0.7); render(e, 0.4); e.noteOn(bn, 0.7); e.noteOff(a);
  var l15 = 1200 * (e.lf - e.noteLf(a)); render(e, 0.015); l15 = 1200 * (e.lf - e.noteLf(a));
  x = render(e, 0.1); for (i = 2; i < x.length; i++) j = Math.max(j, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
  x = render(e, 0.3); for (i = 2; i < x.length; i++) sj = Math.max(sj, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
  return { at15: l15, click: j / sj, done: e.rgT === 0 };
}
var j4 = jumpCheck(72, 77), j10 = jumpCheck(72, 88);
ok(Math.abs(j4.at15 - 500) < 5 && j4.click < 1.5 && j4.done && j10.done && j10.click < 1.5,
  'whistle: a 4th and a 10th jump (4th at ' + j4.at15.toFixed(0) + ' cents after 15 ms, 10th at ' + j10.at15.toFixed(0) + ' after 15 ms of its push; 2nd differences ' + j4.click.toFixed(2) + 'x and ' + j10.click.toFixed(2) + 'x the held note)');

// 10f. whistle: a 7th down goes through the octave above the target first (B5 -> C6 -> C5), then lands
e = fresh({ type: 2, vib: 0, autoVib: 0 }); e.noteOn(83, 0.7); render(e, 0.4); e.noteOn(72, 0.7); e.noteOff(83); render(e, 0.02);
var via = e.note; render(e, 0.25); f = pitch(render(e, 0.3), 450, 700);
ok(via === 84 && e.note === 72 && Math.abs(cents(f, 440 * Math.pow(2, 3 / 12))) < 15, 'whistle: B5 -> C5 passes C6 (' + via + '), lands on C5 at ' + cents(f, 440 * Math.pow(2, 3 / 12)).toFixed(1) + ' cents');
// 10g. whistle: below the speaking breath only air, the tone starts in a step (measured swells); with the
// default 20 percent floor the wheel at zero still plays the softest note (Kevin: a fresh plugin was silent)
e = fresh({ type: 2, breathSrc: 1, floor: 0, vib: 0, autoVib: 0 }); e.control(0.12); e.noteOn(74, 0.7); render(e, 0.4); var quiet = stats(render(e, 0.2)).rms;
e = fresh({ type: 2, breathSrc: 1, vib: 0, autoVib: 0 }); e.control(0); e.noteOn(74, 0.7); render(e, 0.4); var soft = stats(render(e, 0.2)).rms; e.control(1); render(e, 0.4); var loud = stats(render(e, 0.2)).rms;
ok(quiet < soft / 4 && soft > 0.005 && 20 * Math.log10(loud / soft) < 11, 'whistle: breath 0.12 is air only (' + (20 * Math.log10(quiet / soft)).toFixed(1) + ' dB), wheel at zero sounds, zero to full is ' + (20 * Math.log10(loud / soft)).toFixed(1) + ' dB (recording 6 to 10)');

// 10h. whistle: in tune where it is comfortable to play (wheel about 77 percent), little swing either side
function whistleAt(n, w) { var e = fresh({ type: 2, breathSrc: 1, vib: 0, autoVib: 0 }); e.control(w); e.noteOn(n, 0.7); render(e, 0.7); return cents(pitch(render(e, 0.2), 450, 1500), 440 * Math.pow(2, (n - 69) / 12)); }
var c77 = whistleAt(84, 0.77), c10 = whistleAt(84, 0.1), c100 = whistleAt(84, 1);
ok(Math.abs(c77) < 4 && c10 > -20 && c100 < 12, 'whistle C6: ' + c77.toFixed(1) + ' cents at 77% wheel, ' + c10.toFixed(1) + ' at the softest, ' + c100.toFixed(1) + ' at full');

// 10i. whistle in D: C#5 and D#7 silent, D5 and D7 sound; in tune at 77% wheel; octave slur and 7th drop as the C whistle
e = fresh({ type: 3, vib: 0, autoVib: 0 }); e.noteOn(73, 0.8); outLo = stats(render(e, 0.3)).rms; e.noteOff(73);
e.noteOn(99, 0.8); outHi = stats(render(e, 0.3)).rms; e.noteOff(99);
e.noteOn(74, 0.8); render(e, 0.2); inLo = stats(render(e, 0.3)).rms; e.noteOff(74); render(e, 0.3);
e.noteOn(98, 0.8); render(e, 0.2); inHi = stats(render(e, 0.3)).rms; e.noteOff(98);
e = fresh({ type: 3, breathSrc: 1, vib: 0, autoVib: 0 }); e.control(0.77); e.noteOn(86, 0.7); render(e, 0.7); var cD = cents(pitch(render(e, 0.2), 900, 1400), 440 * Math.pow(2, 17 / 12));
e = fresh({ type: 3, vib: 0, autoVib: 0 }); e.noteOn(76, 0.7); render(e, 0.4); e.noteOn(88, 0.7); e.noteOff(76); render(e, 0.15); var fE6 = pitch(render(e, 0.3), 1100, 1500);
e.noteOn(78, 0.7); e.noteOff(88); render(e, 0.02); var viaD = e.note; render(e, 0.3); var fF5 = pitch(render(e, 0.3), 600, 900);
ok(outLo < 1e-6 && outHi < 1e-6 && inLo > 0.002 && inHi > 0.02 && Math.abs(cD) < 4 && Math.abs(cents(fE6, 440 * Math.pow(2, 19 / 12))) < 15 && viaD === 90 && Math.abs(cents(fF5, 440 * Math.pow(2, 9 / 12))) < 15,
  'whistle in D: range D5 to D7, D6 ' + cD.toFixed(1) + ' cents at 77% wheel, E5 -> E6 register change, E6 -> F#5 passes F#6 (' + viaD + ')');

// 10j. seamed whistle in D: range D5 to D7, in tune at 77% wheel, noisier than the tube D
e = fresh({ type: 4, breathSrc: 1, vib: 0, autoVib: 0 }); e.control(0.77); e.noteOn(86, 0.7); render(e, 0.7); var cS = cents(pitch(render(e, 0.2), 900, 1400), 440 * Math.pow(2, 17 / 12));
e = fresh({ type: 4, vib: 0, autoVib: 0 }); e.noteOn(71, 0.8); outLo = stats(render(e, 0.3)).rms; e.noteOff(73); e.noteOn(99, 0.8); outHi = stats(render(e, 0.3)).rms;
ok(Math.abs(cS) < 4 && outLo < 1e-6 && outHi < 1e-6 && core.TYPES[4].noise > core.TYPES[3].noise, 'seamed whistle in D: D6 ' + cS.toFixed(1) + ' cents at 77% wheel, B4 and D#7 silent (extended down to C5)');
// conic tin whistle in C: C5 to D7, register change at C6
e = fresh({ type: 5, breathSrc: 1, vib: 0, autoVib: 0 }); e.control(0.77); e.noteOn(84, 0.7); render(e, 0.7); var cK = cents(pitch(render(e, 0.2), 800, 1300), 440 * Math.pow(2, 15 / 12));
e = fresh({ type: 5, vib: 0, autoVib: 0 }); e.noteOn(71, 0.8); outLo = stats(render(e, 0.3)).rms; e.noteOff(71); e.noteOn(99, 0.8); outHi = stats(render(e, 0.3)).rms;
e = fresh({ type: 5, vib: 0, autoVib: 0 }); e.noteOn(74, 0.7); render(e, 0.4); e.noteOn(86, 0.7); e.noteOff(74); render(e, 0.15); var fK = pitch(render(e, 0.3), 900, 1400);
ok(Math.abs(cK) < 4 && outLo < 1e-6 && outHi < 1e-6 && Math.abs(cents(fK, 440 * Math.pow(2, 17 / 12))) < 10, 'conic whistle in C: C6 ' + cK.toFixed(1) + ' cents at 77% wheel, B4 and D#7 silent, D5 -> D6 lands at ' + cents(fK, 440 * Math.pow(2, 17 / 12)).toFixed(1));
// tenor recorder: C4 to D6, register change at D5
e = fresh({ type: 6, breathSrc: 1, vib: 0, autoVib: 0 }); e.control(0.77); e.noteOn(69, 0.7); render(e, 0.7); var cR = cents(pitch(render(e, 0.2), 300, 600), 440);
e = fresh({ type: 6, vib: 0, autoVib: 0 }); e.noteOn(59, 0.8); outLo = stats(render(e, 0.3)).rms; e.noteOff(59); e.noteOn(87, 0.8); outHi = stats(render(e, 0.3)).rms;
e = fresh({ type: 6, vib: 0, autoVib: 0 }); e.noteOn(62, 0.7); render(e, 0.4); e.noteOn(74, 0.7); e.noteOff(62); render(e, 0.15); var fR = pitch(render(e, 0.3), 450, 800);
var rLo = (function () { var e = fresh({ type: 6, vib: 0, autoVib: 0 }); e.noteOn(60, 0.7); render(e, 0.4); return stats(render(e, 0.3)).rms; })();
var rHi = (function () { var e = fresh({ type: 6, vib: 0, autoVib: 0 }); e.noteOn(84, 0.7); render(e, 0.4); return stats(render(e, 0.3)).rms; })();
ok(Math.abs(cR) < 6 && outLo < 1e-6 && outHi < 1e-6 && Math.abs(cents(fR, 440 * Math.pow(2, 5 / 12))) < 10, 'tenor recorder: A4 ' + cR.toFixed(1) + ' cents at 77% wheel, B3 and D#6 silent, D4 -> D5 lands at ' + cents(fR, 440 * Math.pow(2, 5 / 12)).toFixed(1) + ', C4 ' + (20 * Math.log10(rLo / rHi)).toFixed(1) + ' dB under C6');

// 11. soft slur glides (portamento), hard slur does not
function midGlide(v) {
  var e = fresh({ vib: 0, autoVib: 0, slop: 0 }); e.noteOn(72, 0.8); render(e, 0.3); e.noteOn(79, v); render(e, 0.06);
  return 1200 * (e.lf - e.noteLf(72));
}
function octGlide(v, ms) {
  var e = fresh({ vib: 0, autoVib: 0, slop: 0 }); e.noteOn(72, 0.8); render(e, 0.3); e.noteOn(84, v); render(e, ms / 1000);
  return 1200 * (e.lf - e.noteLf(72)) + e.overC;
}
var q1 = octGlide(0.9, 40), q2 = octGlide(0.55, 60), q3 = octGlide(0.4, 30), s1 = octGlide(0.15, 150), s2 = octGlide(0.15, 800);
ok(Math.abs(q1 - 1200) < 30 && Math.abs(q2 - 1200) < 30 && q3 < 1000 && s1 < 900 && Math.abs(s2 - 1200) < 5,
  'octave slur C5 -> C6: velocity 114 at ' + q1.toFixed(0) + ' cents after 40 ms, velocity 70 at ' + q2.toFixed(0) + ' after 60 ms; velocity 51 at ' + q3.toFixed(0) + ' after 30 ms; velocity 19 at ' + s1.toFixed(0) + ' after 150 ms, ' + s2.toFixed(0) + ' after 800 ms');

// 9. speed
e = fresh(); e.noteOn(76, 0.8); e.setParam('autoVib', 1);
var t0 = Date.now(); render(e, 20); var ms = Date.now() - t0;
ok(ms < 2000, '20 s of audio in ' + ms + ' ms (' + (20000 / ms).toFixed(0) + 'x real time)');

// demo phrase
if (process.argv.indexOf('--wav') >= 0) {
  var step = 128, buf = new Float32Array(step), dummy = new Float32Array(step), t;
  [0, 1].forEach(function (ti) {
  e = fresh({ type: ti, breathSrc: 1, floor: 0 });
  var sec = 0, out = [], ccAt = function (t) { return 0.35 + 0.35 * Math.sin(Math.PI * Math.min(1, t / 6)); };
  var tune = [[72, 0.5, 1], [74, 0.25, 1], [76, 0.25, 1], [79, 1.0, 0], [77, 0.25, 1], [76, 0.25, 1], [74, 0.5, 1], [72, 0.25, 0], [72, 0.25, 0], [74, 0.25, 0], [76, 0.25, 0], [74, 1.5, 0]];
  tune.forEach(function (ev, ix) {
    var n = ev[0], d = ev[1], slur = ev[2], t, held;
    n -= ti * 10; e.noteOn(n, 0.75);       // the bass plays it a minor seventh lower (D4 up)
    if (ix > 0) e.noteOff(tune[ix - 1][0] - ti * 10);
    held = slur ? d : d * 0.8;
    for (t = 0; t < held; t += step / SR) { e.control(ccAt(sec)); e.process(buf, dummy, step); out.push(Float32Array.from(buf)); sec += step / SR; }
    if (!slur || ix === tune.length - 1) { e.noteOff(n); for (t = 0; t < d - held; t += step / SR) { e.process(buf, dummy, step); out.push(Float32Array.from(buf)); sec += step / SR; } }
  });
  for (t = 0; t < 1; t += step / SR) { e.process(buf, dummy, step); out.push(Float32Array.from(buf)); }
  writeWav(['demo.wav', 'demo-bass.wav'][ti], out);
  });
  // whistle: tongued and slurred notes, octave jumps (register changes), a 7th up and a 6th down, a breath release from the second register
  e = fresh({ type: 2 });
  var wout = [], wtune = [[74, 0.25, 0], [79, 0.25, 0], [79, 0.25, 0], [81, 0.25, 1], [83, 0.25, 1], [84, 0.25, 0], [86, 0.5, 0], [74, 0.5, 1], [86, 0.5, 1],
    [84, 0.25, 0], [83, 0.25, 1], [81, 0.25, 0], [79, 0.25, 1], [76, 0.25, 0], [79, 0.75, 1], [91, 0.75, 1], [88, 0.5, 0], [74, 0.5, 1], [84, 0.5, 1], [76, 0.5, 0], [86, 1.5, 0]];
  wtune.forEach(function (ev, ix) {
    var n = ev[0], d = ev[1], slur = ix > 0 && wtune[ix - 1][2], held = ev[2] ? d : d * 0.7, t;
    e.noteOn(n, 0.75);
    if (slur) e.noteOff(wtune[ix - 1][0]);
    for (t = 0; t < held; t += step / SR) { e.process(buf, dummy, step); wout.push(Float32Array.from(buf)); }
    if (!ev[2]) { e.noteOff(n); for (t = 0; t < d - held; t += step / SR) { e.process(buf, dummy, step); wout.push(Float32Array.from(buf)); } }
  });
  for (t = 0; t < 1; t += step / SR) { e.process(buf, dummy, step); wout.push(Float32Array.from(buf)); }
  writeWav('demo-whistle.wav', wout);
  function writeWav(name, out) {
  var len = out.length * step, pcm = Buffer.alloc(44 + len * 2), o = 44;
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + len * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(len * 2, 40);
  out.forEach(function (b) { for (var i = 0; i < b.length; i++) { pcm.writeInt16LE(Math.round(core.clamp(b[i], -1, 1) * 32767), o); o += 2; } });
  fs.writeFileSync(path.join(__dirname, name), pcm);
  console.log('wrote test/' + name);
  }
}
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
