// The page's engine (js/core.js, as served on incompetech.com) and the
// downloadable Synthesis Core (original-source/, the zip) are two packagings
// of the same engine body: the zip adds a header comment, a 128-sample
// block-chunking wrapper on process(), a mod() override and an info object.
// This test renders the same notes with the same seed through both and
// requires sample-identical output, proving the body is the same. It also
// records the known packaging differences instead of hiding them.
'use strict';

var served = require('../js/core.js')();
var zip = require('../original-source/Whistles-SynthesisCore/whistles-core.js');

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

check('served engine exposes TYPES, PARAMS, NH, VIZ_SIZE, clamp, Engine',
  ['TYPES', 'PARAMS', 'NH', 'VIZ_SIZE', 'clamp', 'Engine'].every(function (k) { return k in served; }));
// Known packaging differences (the page never uses either of these).
check('served engine has no mod() (zip-only wrapper addition)',
  typeof served.Engine.prototype.mod === 'undefined');
check('zip engine has mod() (wrapper addition)',
  typeof zip.Engine.prototype.mod === 'function');
check('served engine has no info object (zip-only)',
  !('info' in served));
check('zip engine info is Whistles model 0.13',
  zip.info && zip.info.name === 'Whistles' && zip.info.model === '0.13');

function render(core, seed) {
  var e = new core.Engine(48000, seed);
  var L = new Float64Array(48000 * 6), R = new Float64Array(48000 * 6);
  e.noteOn(72, 0.8);
  e.process(L.subarray(0, 48000), R.subarray(0, 48000), 48000);
  e.noteOn(76, 0.7);
  e.process(L.subarray(48000, 96000), R.subarray(48000, 96000), 48000);
  e.noteOff(72);
  e.process(L.subarray(96000, 144000), R.subarray(96000, 144000), 48000);
  e.noteOff(76);
  e.process(L.subarray(144000, 288000), R.subarray(144000, 288000), 144000);
  return { L: L, R: R };
}

var a = render(served, 12345), b = render(zip, 12345);
var maxD = 0, diffs = 0;
for (var i = 0; i < a.L.length; i++) {
  var d = Math.abs(a.L[i] - b.L[i]);
  if (d > maxD) maxD = d;
  if (d !== 0) diffs++;
}
check('served vs zip left channel sample-identical (288000 samples)',
  maxD === 0 && diffs === 0, 'max diff ' + maxD + ', differing ' + diffs);
var maxR = 0;
for (var j = 0; j < a.R.length; j++) { var dr = Math.abs(a.R[j] - b.R[j]); if (dr > maxR) maxR = dr; }
check('served vs zip right channel sample-identical', maxR === 0, 'max diff ' + maxR);
var peak = 0;
for (var k = 0; k < a.L.length; k++) { var v = Math.abs(a.L[k]); if (v > peak) peak = v; }
check('render is non-silent', peak > 0.1, 'peak ' + peak.toFixed(4));

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('engine-equivalence: all checks passed.');
