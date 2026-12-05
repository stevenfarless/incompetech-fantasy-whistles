// Worklet-processor test: load src/worklet-processor.js in node with a stub
// AudioWorklet environment and the real engine, drive noteOn/process, and
// assert finite stereo output plus viz messages. No browser needed.
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');

function fail(msg) {
  console.error('FAIL worklet-processor: ' + msg);
  process.exit(1);
}

// Stub the AudioWorklet global scope.
var posted = [];
var ProcessorClass = null;
global.sampleRate = 48000;
global.AudioWorkletProcessor = function () {
  this.port = {
    postMessage: function (m) { posted.push(m); },
    onmessage: null
  };
};
global.registerProcessor = function (name, cls) {
  if (name !== 'whistles') fail('registered processor name is ' + name);
  ProcessorClass = cls;
};

// The real engine, as the worklet would see it after addModule.
global.SynthesisCoreWhistles = require('../original-source/Whistles-SynthesisCore/whistles-core.js');

var code = fs.readFileSync(path.join(ROOT, 'src', 'worklet-processor.js'), 'utf8');
eval(code); // eslint-disable-line no-eval
if (!ProcessorClass) fail('worklet did not call registerProcessor');

var proc = new ProcessorClass();
function render(blocks) {
  var peak = 0, bad = false;
  for (var b = 0; b < blocks; b++) {
    var L = new Float32Array(128), R = new Float32Array(128);
    proc.process([], [[L, R]]);
    for (var i = 0; i < 128; i++) {
      if (!isFinite(L[i]) || !isFinite(R[i])) bad = true;
      peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    }
  }
  return { peak: peak, bad: bad };
}

var out = render(10);
if (out.bad) fail('output contains non-finite samples at rest');
if (out.peak !== 0) fail('output at rest is not silent (peak ' + out.peak + ')');

proc.port.onmessage({ data: { t: 'on', n: 76, v: 0.7 } });
out = render(40);
if (out.bad) fail('output contains non-finite samples while sounding');
if (out.peak < 0.01) fail('output while sounding is too quiet (peak ' + out.peak + ')');

var viz = posted.filter(function (m) { return m.t === 'viz'; });
if (viz.length === 0) fail('no viz messages posted');
var last = viz[viz.length - 1];
if (last.note !== 76) fail('viz note is ' + last.note + ', expected 76');
if (!(last.f > 600 && last.f < 700)) fail('viz frequency is ' + last.f + ', expected ~659 Hz (E5)');
if (typeof last.cents !== 'number') fail('viz has no cents value');
if (typeof last.loadAvg !== 'number' || typeof last.loadPeak !== 'number') {
  fail('viz has no audio-load values');
}

// Param message: retune and confirm the pitch follows.
proc.port.onmessage({ data: { t: 'param', k: 'tuneA', v: 415 } });
proc.port.onmessage({ data: { t: 'off', n: 76 } });
render(200); // let the release die away
proc.port.onmessage({ data: { t: 'on', n: 76, v: 0.7 } });
render(40);
viz = posted.filter(function (m) { return m.t === 'viz'; });
last = viz[viz.length - 1];
if (!(last.f > 600 && last.f < 640)) fail('after tuneA 415, viz frequency is ' + last.f);

// Release to (near) silence: let it die away first, then measure.
proc.port.onmessage({ data: { t: 'off', n: 76 } });
render(300); // ~0.8 s of release
out = render(100);
if (out.bad) fail('output contains non-finite samples during release');
if (out.peak > 0.01) fail('output did not fall silent after release (peak ' + out.peak + ')');

// Panic silences immediately.
proc.port.onmessage({ data: { t: 'on', n: 76, v: 0.7 } });
render(20);
proc.port.onmessage({ data: { t: 'panic' } });
out = render(10);
if (out.peak > 0.01) fail('output did not silence after panic (peak ' + out.peak + ')');

console.log('ok   worklet-processor: note on/off, viz (note 76, ~659 Hz), tuneA, release, panic; ' +
  viz.length + ' viz messages posted');
