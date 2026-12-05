// Offline test: the app must load nothing from the network.
// index.html, styles/ and src/ may contain no external URLs, no fetch(),
// no @import, no CDN. The only https:// URLs allowed are the CC0 legal-code
// link and the incompetech.com footer hyperlink (links, not loads).
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');

function fail(msg) {
  console.error('FAIL offline: ' + msg);
  process.exit(1);
}

function walk(dir, out) {
  fs.readdirSync(dir).forEach(function (entry) {
    var p = path.join(dir, entry);
    var stat = fs.statSync(p);
    if (stat.isDirectory()) walk(p, out);
    else out.push(p);
  });
  return out;
}

var files = [path.join(ROOT, 'index.html')]
  .concat(walk(path.join(ROOT, 'styles'), []))
  .concat(walk(path.join(ROOT, 'src'), []));
files = files.filter(function (f) { return /\.(html|css|js)$/.test(f); });

var ALLOWED_URLS = [
  'https://creativecommons.org/publicdomain/zero/1.0/legalcode',
  'https://incompetech.com/'
];

var checked = 0;
files.forEach(function (file) {
  var text = fs.readFileSync(file, 'utf8');
  checked++;
  var urls = text.match(/https?:\/\/[^\s"'<>)]+/g) || [];
  urls.forEach(function (url) {
    var clean = url.replace(/[.,;]+$/, '');
    if (ALLOWED_URLS.indexOf(clean) < 0) {
      fail(path.relative(ROOT, file) + ' contains external URL ' + clean);
    }
  });
  if (/fetch\s*\(/.test(text)) fail(path.relative(ROOT, file) + ' calls fetch()');
  if (/@import/i.test(text)) fail(path.relative(ROOT, file) + ' uses @import');
  if (/\/\/cdn\./i.test(text)) fail(path.relative(ROOT, file) + ' references a CDN');
  if (/src\s*=\s*["']https?:/i.test(text)) {
    fail(path.relative(ROOT, file) + ' loads an external script');
  }
});

console.log('ok   offline: ' + checked + ' files checked, no external loads');
