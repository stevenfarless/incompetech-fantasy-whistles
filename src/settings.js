// Shared settings and export logic for the Whistles recreation.
// Works in the browser (window.WhistlesSettings) and in node (module.exports).
// Single source of truth for the 20 engine parameters, their defaults, the
// instrument list, and the exact Export learned MIDI JSON format.
// The default export must match the observed file byte-for-byte:
// JSON.stringify(exportObject, null, 2), no trailing newline.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WhistlesSettings = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Key order is load-bearing: it is the order in the exported JSON.
  var PARAM_ORDER = [
    'type', 'breathSrc', 'floor', 'sens', 'skill', 'vib', 'vibRate',
    'autoVib', 'legato', 'tongue', 'release', 'slop', 'noise', 'chiff',
    'inc', 'bendRange', 'tuneA', 'vol', 'wet', 'size'
  ];

  var DEFAULTS = {
    type: 0, breathSrc: 0, floor: 0.2, sens: 1, skill: 0.75,
    vib: 0.15, vibRate: 5.2, autoVib: 0.5, legato: 1, tongue: 0.6,
    release: 0.5, slop: 0.5, noise: 1, chiff: 1, inc: 1,
    bendRange: 2, tuneA: 440, vol: 0.7, wet: 0.3, size: 0.4
  };

  var INSTRUMENTS = [
    { name: 'Ocarina', lo: 69, hi: 89, range: 'A4 to F6' },
    { name: 'Bass Ocarina', lo: 58, hi: 77, range: 'A#3 to F5' },
    { name: 'Tin Whistle in C', lo: 72, hi: 96, range: 'C5 to C7' },
    { name: 'Tin Whistle in D', lo: 74, hi: 98, range: 'D5 to D7' },
    { name: 'Conical Whistle in D', lo: 72, hi: 98, range: 'C5 to D7' },
    { name: 'Conic Tin Whistle in C', lo: 72, hi: 98, range: 'C5 to D7' },
    { name: 'Tenor Recorder', lo: 60, hi: 86, range: 'C4 to D6' }
  ];

  function defaultSettings() {
    var s = {};
    PARAM_ORDER.forEach(function (k) { s[k] = DEFAULTS[k]; });
    return s;
  }

  // The export object, in the exact observed key order.
  // learn maps engine parameter name -> MIDI CC number.
  function buildExport(settings, instrumentName, controller, learn) {
    var s = {};
    PARAM_ORDER.forEach(function (k) { s[k] = settings[k]; });
    return {
      what: 'Whistles MIDI Learn and settings',
      version: '1.1',
      instrument: instrumentName,
      controller: controller || '',
      learn: learn || {},
      settings: s
    };
  }

  function exportJSON(settings, instrumentName, controller, learn) {
    return JSON.stringify(buildExport(settings, instrumentName, controller, learn), null, 2);
  }

  function noteName(n) {
    var names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    return names[n % 12] + (Math.floor(n / 12) - 1);
  }

  return {
    PARAM_ORDER: PARAM_ORDER,
    DEFAULTS: DEFAULTS,
    INSTRUMENTS: INSTRUMENTS,
    defaultSettings: defaultSettings,
    buildExport: buildExport,
    exportJSON: exportJSON,
    noteName: noteName
  };
});
