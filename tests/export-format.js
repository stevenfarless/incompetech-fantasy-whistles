// Export-format test: the default export JSON must match the observed
// `Export learned MIDI` output at defaults byte-for-byte (500 bytes,
// JSON.stringify with 2-space indent, no trailing newline).
// The expected string below is the observed file, copied verbatim.
'use strict';

var S = require('../src/settings.js');

var EXPECTED = `{
  "what": "Whistles MIDI Learn and settings",
  "version": "1.1",
  "instrument": "Ocarina",
  "controller": "",
  "learn": {},
  "settings": {
    "type": 0,
    "breathSrc": 0,
    "floor": 0.2,
    "sens": 1,
    "skill": 0.75,
    "vib": 0.15,
    "vibRate": 5.2,
    "autoVib": 0.5,
    "legato": 1,
    "tongue": 0.6,
    "release": 0.5,
    "slop": 0.5,
    "noise": 1,
    "chiff": 1,
    "inc": 1,
    "bendRange": 2,
    "tuneA": 440,
    "vol": 0.7,
    "wet": 0.3,
    "size": 0.4
  }
}`;

function fail(msg) {
  console.error('FAIL export-format: ' + msg);
  process.exit(1);
}

var actual = S.exportJSON(S.defaultSettings(), 'Ocarina', '', {});
if (actual.length !== 500) fail('default export is ' + actual.length + ' bytes, expected 500');
if (actual !== EXPECTED) {
  for (var i = 0; i < Math.max(actual.length, EXPECTED.length); i++) {
    if (actual[i] !== EXPECTED[i]) {
      fail('first difference at byte ' + i + ': got ' +
        JSON.stringify(actual.slice(Math.max(0, i - 20), i + 20)) + ' expected ' +
        JSON.stringify(EXPECTED.slice(Math.max(0, i - 20), i + 20)));
    }
  }
  fail('strings differ');
}
// A non-default export must keep the same key order and shape.
var changed = S.defaultSettings();
changed.sens = 0.5;
var j2 = S.exportJSON(changed, 'Tin Whistle in D', 'My Controller', { sens: 7 });
var o2 = JSON.parse(j2);
if (o2.settings.sens !== 0.5 || o2.instrument !== 'Tin Whistle in D' ||
    o2.controller !== 'My Controller' || o2.learn.sens !== 7) {
  fail('non-default export does not round-trip');
}
if (Object.keys(o2.settings).join(',') !== S.PARAM_ORDER.join(',')) {
  fail('settings key order changed');
}
console.log('ok   export-format: default export matches observed file byte-for-byte (500 bytes)');
