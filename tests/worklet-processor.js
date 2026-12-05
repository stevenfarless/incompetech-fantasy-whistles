// The original audio host (js/audio.js): the worklet source is assembled
// from function text and loaded through a Blob URL (or a data: URL on
// file://, so the page works without a server). This test verifies the
// assembled worklet source is syntactically valid, the message protocol
// covers every case ui.js sends, and the room/compressor/analyser constants
// are the original's (not the reconstruction's guesses).
'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var audioSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
var whistlesCore = require('../js/core.js');

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

// Load audio.js in a sandbox (it only defines functions at load time) and
// assemble the worklet source exactly as start() does.
var sandbox = {};
vm.createContext(sandbox);
vm.runInContext(audioSrc, sandbox);
check('audio.js defines whistlesWorklet', typeof sandbox.whistlesWorklet === 'function');
check('audio.js defines WhistlesAudio', !!sandbox.WhistlesAudio);
var src = 'var core=(' + whistlesCore.toString() + ')();(' + sandbox.whistlesWorklet.toString() + ')(core);';
var compiled = null;
try { compiled = new vm.Script(src); } catch (e) { compiled = null; }
check('assembled worklet source is syntactically valid', !!compiled, compiled ? '' : 'compile error');

// Message protocol: every message type ui.js sends must have a case.
var workletSrc = sandbox.whistlesWorklet.toString();
['p', 'on', 'off', 'cc', 'at', 'bend', 'sus', 'panic'].forEach(function (t) {
  check("worklet handles message '" + t + "'",
    new RegExp("case '" + t + "':").test(workletSrc));
});
check('viz posted every 8 blocks', /if \(\+\+this\.c >= 8\)/.test(workletSrc));
check('load measured over 375 blocks in the worklet',
  /if \(\+\+this\.nb >= 375\)/.test(workletSrc));
check('engine seed is random per start (not the fixed default)',
  /new core\.Engine\(sampleRate, \(Math\.random\(\) \* 1e9\) \| 0\)/.test(workletSrc));

// Room, compressor and analyser constants (the reconstruction had guessed
// several of these wrong: room decay was assumed 0-2 s, no trim, no comp).
check('room decay: size 0..1 -> 0.4..3 s, quadratic',
  /0\.4 \+ 2\.6 \* room\.size \* room\.size/.test(audioSrc));
check('dry gain 1 - 0.4*wet', /1 - 0\.4 \* room\.wet/.test(audioSrc));
check('wet gain 0.9*wet', /0\.9 \* room\.wet/.test(audioSrc));
check('compressor threshold -6, knee 6, ratio 8, attack 0.002, release 0.2',
  /threshold\.value = -6/.test(audioSrc) && /knee\.value = 6/.test(audioSrc) &&
  /ratio\.value = 8/.test(audioSrc) && /attack\.value = 0\.002/.test(audioSrc) &&
  /release\.value = 0\.2/.test(audioSrc));
check('output trim -5.7 dB (Kevin\'s Logic balance)',
  /Math\.pow\(10, -5\.7 \/ 20\)/.test(audioSrc));
check('analyser fftSize 2048, spectrum fftSize 8192, smoothing 0.6',
  /g\.an\.fftSize = 2048/.test(audioSrc) && /g\.sp\.fftSize = 8192/.test(audioSrc) &&
  /smoothingTimeConstant = 0\.6/.test(audioSrc));
check('spectrum minDecibels -120, maxDecibels 0',
  /minDecibels = -120/.test(audioSrc) && /maxDecibels = 0/.test(audioSrc));
check('file:// uses a data: URL for the worklet module',
  /location\.protocol === 'file:'/.test(audioSrc) &&
  /data:text\/javascript;base64,/.test(audioSrc));

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('worklet-processor: all checks passed.');
