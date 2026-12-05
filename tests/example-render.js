// Example-render smoke test: run the original example.js in a temp dir
// (never in original-source/) and verify the WAV it writes.
// Copies of the engine and example are made for the test, then removed.
'use strict';

var fs = require('fs');
var os = require('os');
var path = require('path');
var childProcess = require('child_process');

var ROOT = path.join(__dirname, '..');

function fail(msg) {
  console.error('FAIL example-render: ' + msg);
  process.exit(1);
}

var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'whistles-example-'));
try {
  fs.copyFileSync(
    path.join(ROOT, 'original-source', 'Whistles-SynthesisCore', 'whistles-core.js'),
    path.join(dir, 'whistles-core.js'));
  fs.copyFileSync(
    path.join(ROOT, 'original-source', 'Whistles-SynthesisCore', 'example.js'),
    path.join(dir, 'example.js'));
  childProcess.execFileSync('node', ['example.js'], { cwd: dir, stdio: 'pipe' });
  var wavPath = path.join(dir, 'example.wav');
  if (!fs.existsSync(wavPath)) fail('example.js did not write example.wav');
  var buf = fs.readFileSync(wavPath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF') fail('missing RIFF header');
  if (buf.toString('ascii', 8, 12) !== 'WAVE') fail('missing WAVE header');
  if (buf.readUInt16LE(20) !== 1) fail('not PCM');
  if (buf.readUInt16LE(22) !== 2) fail('not stereo');
  if (buf.readUInt32LE(24) !== 48000) fail('sample rate is not 48000');
  if (buf.readUInt16LE(34) !== 16) fail('not 16-bit');
  var expected = 44 + 48000 * 6 * 4;
  if (buf.length !== expected) fail('WAV is ' + buf.length + ' bytes, expected ' + expected);
  console.log('ok   example-render: example.wav written, RIFF/WAVE, 48 kHz stereo 16-bit, 6 s');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
