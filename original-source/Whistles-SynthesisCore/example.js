// node example.js - renders example.wav (48 kHz, 16-bit stereo). CC0.
var Whistles = require('./whistles-core.js');
var SR = 48000, secs = 6, N = SR * secs, L = new Float32Array(N), R = new Float32Array(N), BLOCK = 128;
var e = new Whistles.Engine(SR);
e.setParam('breathSrc', 1); e.setParam('floor', 0);
var swell = function (t) { return 0.4 + 0.3 * Math.sin(Math.PI * Math.min(1, t / 5)); };
var events = ([
  [0.1, function () { e.noteOn(72, 0.7); }],
  [0.6, function () { e.noteOn(74, 0.7); }],
  [0.65, function () { e.noteOff(72); }],
  [0.85, function () { e.noteOn(76, 0.7); }],
  [0.9, function () { e.noteOff(74); }],
  [1.1, function () { e.noteOn(79, 0.7); }],
  [1.15, function () { e.noteOff(76); }],
  [2, function () { e.noteOn(77, 0.8); }],
  [2.05, function () { e.noteOff(79); }],
  [2.25, function () { e.noteOn(76, 0.8); }],
  [2.3, function () { e.noteOff(77); }],
  [2.5, function () { e.noteOn(74, 0.8); }],
  [2.55, function () { e.noteOff(76); }],
  [2.95, function () { e.noteOff(74); }],
  [3, function () { e.noteOn(72, 0.8); }],
  [3.18, function () { e.noteOff(72); }],
  [3.25, function () { e.noteOn(72, 0.8); }],
  [3.43, function () { e.noteOff(72); }],
  [3.5, function () { e.noteOn(74, 0.8); }],
  [3.68, function () { e.noteOff(74); }],
  [3.75, function () { e.noteOn(76, 0.8); }],
  [3.93, function () { e.noteOff(76); }],
  [4, function () { e.noteOn(74, 0.3); }],
  [5.4, function () { e.noteOff(74); }]
]).concat([[0, function () { e.control(swell(0)); }], [0.05, function () { e.control(swell(0.05)); }], [0.1, function () { e.control(swell(0.1)); }], [0.15, function () { e.control(swell(0.15)); }], [0.2, function () { e.control(swell(0.2)); }], [0.25, function () { e.control(swell(0.25)); }], [0.3, function () { e.control(swell(0.3)); }], [0.35, function () { e.control(swell(0.35)); }], [0.4, function () { e.control(swell(0.4)); }], [0.45, function () { e.control(swell(0.45)); }], [0.5, function () { e.control(swell(0.5)); }], [0.55, function () { e.control(swell(0.55)); }], [0.6, function () { e.control(swell(0.6)); }], [0.65, function () { e.control(swell(0.65)); }], [0.7, function () { e.control(swell(0.7)); }], [0.75, function () { e.control(swell(0.75)); }], [0.8, function () { e.control(swell(0.8)); }], [0.85, function () { e.control(swell(0.85)); }], [0.9, function () { e.control(swell(0.9)); }], [0.95, function () { e.control(swell(0.95)); }], [1, function () { e.control(swell(1)); }], [1.05, function () { e.control(swell(1.05)); }], [1.1, function () { e.control(swell(1.1)); }], [1.15, function () { e.control(swell(1.15)); }], [1.2, function () { e.control(swell(1.2)); }], [1.25, function () { e.control(swell(1.25)); }], [1.3, function () { e.control(swell(1.3)); }], [1.35, function () { e.control(swell(1.35)); }], [1.4, function () { e.control(swell(1.4)); }], [1.45, function () { e.control(swell(1.45)); }], [1.5, function () { e.control(swell(1.5)); }], [1.55, function () { e.control(swell(1.55)); }], [1.6, function () { e.control(swell(1.6)); }], [1.65, function () { e.control(swell(1.65)); }], [1.7, function () { e.control(swell(1.7)); }], [1.75, function () { e.control(swell(1.75)); }], [1.8, function () { e.control(swell(1.8)); }], [1.85, function () { e.control(swell(1.85)); }], [1.9, function () { e.control(swell(1.9)); }], [1.95, function () { e.control(swell(1.95)); }], [2, function () { e.control(swell(2)); }], [2.05, function () { e.control(swell(2.05)); }], [2.1, function () { e.control(swell(2.1)); }], [2.15, function () { e.control(swell(2.15)); }], [2.2, function () { e.control(swell(2.2)); }], [2.25, function () { e.control(swell(2.25)); }], [2.3, function () { e.control(swell(2.3)); }], [2.35, function () { e.control(swell(2.35)); }], [2.4, function () { e.control(swell(2.4)); }], [2.45, function () { e.control(swell(2.45)); }], [2.5, function () { e.control(swell(2.5)); }], [2.55, function () { e.control(swell(2.55)); }], [2.6, function () { e.control(swell(2.6)); }], [2.65, function () { e.control(swell(2.65)); }], [2.7, function () { e.control(swell(2.7)); }], [2.75, function () { e.control(swell(2.75)); }], [2.8, function () { e.control(swell(2.8)); }], [2.85, function () { e.control(swell(2.85)); }], [2.9, function () { e.control(swell(2.9)); }], [2.95, function () { e.control(swell(2.95)); }], [3, function () { e.control(swell(3)); }], [3.05, function () { e.control(swell(3.05)); }], [3.1, function () { e.control(swell(3.1)); }], [3.15, function () { e.control(swell(3.15)); }], [3.2, function () { e.control(swell(3.2)); }], [3.25, function () { e.control(swell(3.25)); }], [3.3, function () { e.control(swell(3.3)); }], [3.35, function () { e.control(swell(3.35)); }], [3.4, function () { e.control(swell(3.4)); }], [3.45, function () { e.control(swell(3.45)); }], [3.5, function () { e.control(swell(3.5)); }], [3.55, function () { e.control(swell(3.55)); }], [3.6, function () { e.control(swell(3.6)); }], [3.65, function () { e.control(swell(3.65)); }], [3.7, function () { e.control(swell(3.7)); }], [3.75, function () { e.control(swell(3.75)); }], [3.8, function () { e.control(swell(3.8)); }], [3.85, function () { e.control(swell(3.85)); }], [3.9, function () { e.control(swell(3.9)); }], [3.95, function () { e.control(swell(3.95)); }], [4, function () { e.control(swell(4)); }], [4.05, function () { e.control(swell(4.05)); }], [4.1, function () { e.control(swell(4.1)); }], [4.15, function () { e.control(swell(4.15)); }], [4.2, function () { e.control(swell(4.2)); }], [4.25, function () { e.control(swell(4.25)); }], [4.3, function () { e.control(swell(4.3)); }], [4.35, function () { e.control(swell(4.35)); }], [4.4, function () { e.control(swell(4.4)); }], [4.45, function () { e.control(swell(4.45)); }], [4.5, function () { e.control(swell(4.5)); }], [4.55, function () { e.control(swell(4.55)); }], [4.6, function () { e.control(swell(4.6)); }], [4.65, function () { e.control(swell(4.65)); }], [4.7, function () { e.control(swell(4.7)); }], [4.75, function () { e.control(swell(4.75)); }], [4.8, function () { e.control(swell(4.8)); }], [4.85, function () { e.control(swell(4.85)); }], [4.9, function () { e.control(swell(4.9)); }], [4.95, function () { e.control(swell(4.95)); }], [5, function () { e.control(swell(5)); }], [5.05, function () { e.control(swell(5.05)); }], [5.1, function () { e.control(swell(5.1)); }], [5.15, function () { e.control(swell(5.15)); }], [5.2, function () { e.control(swell(5.2)); }], [5.25, function () { e.control(swell(5.25)); }], [5.3, function () { e.control(swell(5.3)); }], [5.35, function () { e.control(swell(5.35)); }], [5.4, function () { e.control(swell(5.4)); }], [5.45, function () { e.control(swell(5.45)); }], [5.5, function () { e.control(swell(5.5)); }], [5.55, function () { e.control(swell(5.55)); }], [5.6, function () { e.control(swell(5.6)); }], [5.65, function () { e.control(swell(5.65)); }], [5.7, function () { e.control(swell(5.7)); }], [5.75, function () { e.control(swell(5.75)); }], [5.8, function () { e.control(swell(5.8)); }], [5.85, function () { e.control(swell(5.85)); }], [5.9, function () { e.control(swell(5.9)); }], [5.95, function () { e.control(swell(5.95)); }], [6, function () { e.control(swell(6)); }]]).sort(function (a, b) { return a[0] - b[0]; });   // [seconds, function]
var k = 0;
for (var i = 0; i < N; i += BLOCK) {
  while (k < events.length && events[k][0] * SR <= i) events[k++][1]();
  var c = Math.min(BLOCK, N - i);
  e.process(L.subarray(i, i + c), R.subarray(i, i + c), c);
}
var buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
}
require('fs').writeFileSync(require('path').join(__dirname, 'example.wav'), buf);
console.log('wrote example.wav');
