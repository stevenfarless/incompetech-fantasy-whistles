// The live page files are the original Incompetech page files (CC0), copied
// verbatim from the HAR capture kept under original-page/. This test pins
// that: the live files must stay byte-identical to the untouched reference,
// and index.html must differ from the original play.html by exactly one
// added line (the favicon link, needed because GitHub Pages serves the site
// from a subpath so the browser's default /favicon.ico request would 404).
// If any of these fail, a live file has drifted from the original.
'use strict';

var crypto = require('crypto');
var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');
var REF = path.join(ROOT, 'original-page');

function sha(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

// Live files byte-identical to the untouched reference.
['style.css', 'js/core.js', 'js/audio.js', 'js/ui.js', 'favicon.ico'].forEach(function (rel) {
  check(rel + ' identical to original-page/' + rel,
    sha(path.join(ROOT, rel)) === sha(path.join(REF, rel)));
});

// index.html is play.html plus exactly one favicon link line.
var live = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
var orig = fs.readFileSync(path.join(REF, 'play.html'), 'utf8');
var faviconLine = '<link rel="icon" href="favicon.ico">';
check('index.html has exactly one favicon link',
  live.split(faviconLine).length - 1 === 1);
check('index.html minus the favicon line equals original play.html',
  live.replace(faviconLine + '\n', '') === orig);

// Every original file carries its CC0 marker.
['play.html', 'style.css', 'js/core.js', 'js/audio.js', 'js/ui.js'].forEach(function (rel) {
  var text = fs.readFileSync(path.join(REF, rel), 'utf8');
  check(rel + ' carries a CC0 marker', /CC0/i.test(text));
});

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('verbatim: all checks passed.');
