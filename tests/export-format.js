// The original page's two settings outputs, verified against the ground
// truth captured from the live original page.
//
// Export learned MIDI: ui.js exportLearn() builds
// {what, version, instrument, controller, learn, settings} with
// JSON.stringify(out, null, 2), learn entries {slider, ch, cc} and settings
// rounded to 4 decimals. Rebuilding the default export with that exact
// logic must reproduce the 500-byte file the original page downloaded.
// Copy settings: a multi-line human-readable text (NOT JSON), built from
// the slider labels and formatters. This corrects the earlier reconstruction
// assumption that copy settings copied the JSON export.
'use strict';

var fs = require('fs');
var path = require('path');

var core = require('../js/core.js')();
var uiSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8');

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

// ---- exportLearn structure, read from ui.js source ----
check('exportLearn builds what/version/instrument/controller/learn/settings',
  /what: 'Whistles MIDI Learn and settings'/.test(uiSrc) &&
  /version: VERSION/.test(uiSrc) &&
  /instrument: core\.TYPES\[Math\.round\(P\.type\)\]\.name/.test(uiSrc) &&
  /controller: midiNames\.join\(', '\)/.test(uiSrc));
check('learn entries are {slider, ch, cc} (channel included)',
  /out\.learn\[k\] = \{ slider: sliders\[k\]\.label, ch: learnMap\[k\]\.ch, cc: learnMap\[k\]\.cc \}/.test(uiSrc));
check('settings rounded to 4 decimals',
  /out\.settings\[k\] = Math\.round\(P\[k\] \* 10000\) \/ 10000/.test(uiSrc));
check('export is pretty JSON with 2-space indent',
  /JSON\.stringify\(out, null, 2\)/.test(uiSrc));
check("export downloads as 'whistles-midi-learn.json'",
  /download\('whistles-midi-learn\.json', txt\)/.test(uiSrc));

// ---- rebuilding the default export must match the captured file byte for byte ----
var P = {};
Object.keys(core.PARAMS).forEach(function (k) { P[k] = core.PARAMS[k][2]; });
var out = { what: 'Whistles MIDI Learn and settings', version: '1.1',
  instrument: core.TYPES[Math.round(P.type)].name, controller: '',
  learn: {}, settings: {} };
Object.keys(core.PARAMS).forEach(function (k) { out.settings[k] = Math.round(P[k] * 10000) / 10000; });
var rebuilt = JSON.stringify(out, null, 2);
var fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'whistles-midi-learn.json'), 'utf8');
check('rebuilt default export is 500 bytes', rebuilt.length === 500, rebuilt.length + ' bytes');
check('rebuilt default export matches the file the original page downloaded',
  rebuilt === fixture);

// ---- copy settings is human-readable text, not JSON ----
check('copy settings starts with a readable header line',
  /'Whistles ' \+ VERSION \+ ' \| ' \+ core\.TYPES\[Math\.round\(P\.type\)\]\.name \+ ' \| breath from '/.test(uiSrc));
check('copy settings joins lines with newlines', /lines\.join\('\\n'\)/.test(uiSrc));
var copyFn = uiSrc.match(/\$\('copy'\)\.addEventListener\('click', function \(\) \{([\s\S]*?)\n  \}\);/);
check('copy handler does not use JSON.stringify', !!copyFn && !/JSON\.stringify/.test(copyFn[1]));

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('export-format: all checks passed.');
