// Param-mapping test: every UI slider default maps to the engine PARAMS
// default, every slider exists in the DOM, and the instrument list matches
// the engine's TYPES. Static checks only; no browser needed.
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');
var S = require('../src/settings.js');
var engine = require('../original-source/Whistles-SynthesisCore/whistles-core.js');

function fail(msg) {
  console.error('FAIL param-mapping: ' + msg);
  process.exit(1);
}

var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
var settingsSrc = fs.readFileSync(path.join(ROOT, 'src', 'settings.js'), 'utf8');
var controls = fs.readFileSync(path.join(ROOT, 'documentation', 'CONTROLS.md'), 'utf8');

// 1. All 20 engine params are in the shared defaults, with the engine default.
var engineParams = Object.keys(engine.PARAMS);
if (engineParams.length !== 20) fail('engine has ' + engineParams.length + ' params, expected 20');
if (S.PARAM_ORDER.length !== 20) fail('PARAM_ORDER has ' + S.PARAM_ORDER.length + ' entries');
engineParams.forEach(function (k) {
  if (S.PARAM_ORDER.indexOf(k) < 0) fail('param ' + k + ' missing from PARAM_ORDER');
  if (S.DEFAULTS[k] !== engine.PARAMS[k][2]) {
    fail('default for ' + k + ' is ' + S.DEFAULTS[k] + ', engine says ' + engine.PARAMS[k][2]);
  }
});

// 2. The 15 sliders exist in index.html with slider/value/learn ids,
//    and their labels appear in CONTROLS.md.
var SLIDERS = ['wet', 'size', 'vol', 'sens', 'skill', 'bendRange', 'tuneA',
  'tongue', 'chiff', 'release', 'vib', 'vibRate', 'autoVib', 'noise', 'inc'];
SLIDERS.forEach(function (p) {
  ['slider-', 'value-', 'learn-'].forEach(function (prefix) {
    if (html.indexOf('id="' + prefix + p + '"') < 0) {
      fail('index.html is missing id="' + prefix + p + '"');
    }
  });
  if (html.indexOf('data-param="' + p + '"') < 0) {
    fail('index.html is missing data-param="' + p + '"');
  }
  if (app.indexOf(p + ':') < 0 && app.indexOf("'" + p + "'") < 0) {
    fail('src/app.js does not reference slider param ' + p);
  }
});

// 3. Instrument names and ranges match the engine TYPES.
if (engine.TYPES.length !== 7) fail('engine has ' + engine.TYPES.length + ' types, expected 7');
engine.TYPES.forEach(function (t, i) {
  var inst = S.INSTRUMENTS[i];
  if (!inst) fail('INSTRUMENTS missing index ' + i);
  if (inst.name !== t.name) fail('instrument ' + i + ' is ' + inst.name + ', engine says ' + t.name);
  if (inst.lo !== t.lo || inst.hi !== t.hi) {
    fail(inst.name + ' range is ' + inst.lo + '-' + inst.hi +
      ', engine says ' + t.lo + '-' + t.hi);
  }
  if (html.indexOf(inst.name) < 0 && app.indexOf(inst.name) < 0 &&
      settingsSrc.indexOf(inst.name) < 0) {
    fail('instrument name ' + inst.name + ' appears nowhere in the app');
  }
});

// 4. Every slider label is documented in CONTROLS.md.
var LABELS = ['Room', 'Room size', 'Volume', 'Breath drift', 'Keep in tune',
  'Bend range', 'Tuning A', 'Attack', 'Chiff', 'Release', 'Depth', 'Rate',
  'Delayed', 'Air', 'Fingers'];
LABELS.forEach(function (label) {
  if (controls.indexOf(label) < 0) fail('CONTROLS.md does not document "' + label + '"');
});

console.log('ok   param-mapping: 20 params match engine defaults; 15 sliders in DOM; 7 instruments match TYPES');
