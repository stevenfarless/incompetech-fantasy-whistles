// The engine's parameters, instruments and the page's slider definitions,
// read from the original files themselves (js/core.js for PARAMS/TYPES,
// js/ui.js for the GROUPS slider table). The slider step is (max-min)/400,
// computed in ui.js; the expected steps below are the ones the live page
// shows (verified against the saved original page DOM).
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var core = require('../js/core.js')();
var uiSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8');

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

// ---- 20 engine parameters with their defaults ----
var EXPECTED_PARAMS = {
  type: 0, breathSrc: 0, floor: 0.2, sens: 1, skill: 0.75, vib: 0.15,
  vibRate: 5.2, autoVib: 0.5, legato: 1, tongue: 0.6, release: 0.5,
  slop: 0.5, noise: 1, chiff: 1, inc: 1, bendRange: 2, tuneA: 440,
  vol: 0.7, wet: 0.3, size: 0.4
};
var paramKeys = Object.keys(core.PARAMS);
check('20 engine parameters', paramKeys.length === 20, paramKeys.length + ' found');
Object.keys(EXPECTED_PARAMS).forEach(function (k) {
  var spec = core.PARAMS[k];
  check('param ' + k + ' default ' + EXPECTED_PARAMS[k],
    !!spec && spec[2] === EXPECTED_PARAMS[k] && spec[0] <= spec[2] && spec[2] <= spec[1],
    spec ? JSON.stringify(spec) : 'missing');
});

// ---- 7 instruments with their ranges ----
var EXPECTED_TYPES = [
  ['Ocarina', 69, 89], ['Bass Ocarina', 58, 77], ['Tin Whistle in C', 72, 96],
  ['Tin Whistle in D', 74, 98], ['Conical Whistle in D', 72, 98],
  ['Conic Tin Whistle in C', 72, 98], ['Tenor Recorder', 60, 86]
];
check('7 instrument types', core.TYPES.length === 7);
EXPECTED_TYPES.forEach(function (t, i) {
  var got = core.TYPES[i];
  check('type ' + i + ' ' + t[0] + ' ' + t[1] + '-' + t[2],
    got && got.name === t[0] && got.lo === t[1] && got.hi === t[2],
    got ? got.name + ' ' + got.lo + '-' + got.hi : 'missing');
});

// ---- 15 sliders, from ui.js GROUPS ----
var m = uiSrc.match(/var GROUPS = (\{[\s\S]*?\n  \});/);
check('GROUPS table found in ui.js', !!m);
var pct = function (v) { return Math.round(v * 100) + '%'; };
var GROUPS = vm.runInNewContext('(' + m[1] + ')', { pct: pct });
var sliderCount = 0, sliderParams = [];
Object.keys(GROUPS).forEach(function (g) {
  GROUPS[g].forEach(function (s) { sliderCount++; sliderParams.push(s[0]); });
});
check('15 sliders across 5 groups', sliderCount === 15, sliderCount + ' found');
check('5 slider groups', Object.keys(GROUPS).length === 5);
['wet', 'size', 'vol', 'sens', 'skill', 'bendRange', 'tuneA', 'tongue',
 'chiff', 'release', 'vib', 'vibRate', 'autoVib', 'noise', 'inc'].forEach(function (k) {
  check('slider for ' + k, sliderParams.indexOf(k) !== -1);
  check('slider ' + k + ' is an engine param', k in core.PARAMS);
});
// Slider step is (max-min)/400; expected steps from the live original page.
var EXPECTED_STEPS = { wet: 0.0025, size: 0.0025, vol: 0.0025, sens: 0.005,
  skill: 0.0025, bendRange: 0.0275, tuneA: 0.1275, tongue: 0.0025,
  chiff: 0.005, release: 0.0025, vib: 0.0025, vibRate: 0.0125,
  autoVib: 0.0025, noise: 0.005, inc: 0.005 };
Object.keys(EXPECTED_STEPS).forEach(function (k) {
  var spec = core.PARAMS[k];
  var step = (spec[1] - spec[0]) / 400;
  check('slider ' + k + ' step ' + EXPECTED_STEPS[k],
    Math.abs(step - EXPECTED_STEPS[k]) < 1e-12, 'computed ' + step);
});
// Room size formatter: size 0..1 -> decay 0.4..3.0 s, quadratic.
var sizeFmt = GROUPS.gOut[1][2];
check('Room size 0 -> 0.4 s', sizeFmt(0) === '0.4 s', sizeFmt(0));
check('Room size 0.4 -> 0.8 s', sizeFmt(0.4) === '0.8 s', sizeFmt(0.4));
check('Room size 1 -> 3.0 s', sizeFmt(1) === '3.0 s', sizeFmt(1));

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('param-mapping: all checks passed.');
