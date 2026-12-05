// Renders 6 seconds with the page's engine (js/core.js, as served) and
// verifies the WAV: RIFF header, 48 kHz stereo 16-bit, the first seconds
// sound and the tail fades to near-silence after note-off. The WAV is
// written to /tmp for inspection, not into the repo.
'use strict';

var fs = require('fs');
var path = require('path');

var core = require('../js/core.js')();

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

var SR = 48000, SECS = 6, N = SR * SECS;
var e = new core.Engine(SR, 12345);
var L = new Float64Array(N), R = new Float64Array(N);
e.noteOn(72, 0.8);
e.process(L.subarray(0, SR * 2), R.subarray(0, SR * 2), SR * 2);
e.noteOn(76, 0.7);
e.process(L.subarray(SR * 2, SR * 4), R.subarray(SR * 2, SR * 4), SR * 2);
e.noteOff(72); e.noteOff(76);
e.process(L.subarray(SR * 4, N), R.subarray(SR * 4, N), SR * 2);

var peak = 0, tailPeak = 0;
for (var i = 0; i < N; i++) { var v = Math.abs(L[i]); if (v > peak) peak = v; }
for (var j = SR * 5; j < N; j++) { var w = Math.abs(L[j]); if (w > tailPeak) tailPeak = w; }
check('render is non-silent', peak > 0.1, 'peak ' + peak.toFixed(4));
check('tail fades after note-off', tailPeak < 0.01, 'tail peak ' + tailPeak.toFixed(5));

// 16-bit stereo WAV.
var dataSize = N * 4;
var buf = Buffer.alloc(44 + dataSize);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataSize, 4); buf.write('WAVE', 8);
buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36);
buf.writeUInt32LE(dataSize, 40);
for (var k = 0; k < N; k++) {
  var li = Math.max(-1, Math.min(1, L[k])), ri = Math.max(-1, Math.min(1, R[k]));
  buf.writeInt16LE(Math.round(li * 32767), 44 + k * 4);
  buf.writeInt16LE(Math.round(ri * 32767), 44 + k * 4 + 2);
}
var outPath = '/tmp/whistles-example-render.wav';
fs.writeFileSync(outPath, buf);
var back = fs.readFileSync(outPath);
check('WAV header is RIFF/WAVE, 48 kHz stereo 16-bit',
  back.toString('ascii', 0, 4) === 'RIFF' && back.toString('ascii', 8, 12) === 'WAVE' &&
  back.readUInt32LE(24) === 48000 && back.readUInt16LE(22) === 2 && back.readUInt16LE(34) === 16);
check('WAV data size matches 6 s', back.readUInt32LE(40) === dataSize);
console.log('wrote ' + outPath + ' (' + back.length + ' bytes)');

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('example-render: all checks passed.');
