// Runs every test for the Whistles recreation, plus the original engine
// suite (kept as the reference; it is not modified). Zero dependencies.
'use strict';

var childProcess = require('child_process');
var path = require('path');

var TESTS = [
  'verbatim.js',
  'engine-equivalence.js',
  'export-format.js',
  'param-mapping.js',
  'worklet-processor.js',
  'example-render.js',
  'offline.js'
];

var failures = 0;

function run(label, command, args, cwd) {
  console.log('--- ' + label + ' ---');
  try {
    childProcess.execFileSync(command, args, { cwd: cwd, stdio: 'inherit' });
  } catch (e) {
    failures++;
    console.error('FAILED: ' + label);
  }
}

TESTS.forEach(function (file) {
  run(file, 'node', [path.join(__dirname, file)], __dirname);
});

run('original engine suite',
  'node',
  [path.join(__dirname, '..', 'original-source', 'Whistles-SynthesisCore', 'test', 'run.js')],
  __dirname);

if (failures > 0) {
  console.error(failures + ' test file(s) failed');
  process.exit(1);
}
console.log('All tests passed.');
