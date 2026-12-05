// The page must load nothing from outside itself: all scripts, styles and
// the favicon are relative. The only absolute URL allowed is the footer
// hyperlink to incompetech.com (navigation, not a load) and the CC0 legal
// link inside code comments. Comments are stripped before scanning so a
// URL mentioned in a comment does not count as a load.
'use strict';

var fs = require('fs');
var path = require('path');

var ROOT = path.join(__dirname, '..');
var FILES = ['index.html', 'style.css', 'js/core.js', 'js/audio.js', 'js/ui.js'];

var failures = 0;
function check(name, ok, extra) {
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (extra ? ' (' + extra + ')' : ''));
  if (!ok) failures++;
}

function stripComments(text, file) {
  if (/\.js$/.test(file)) return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (/\.css$/.test(file)) return text.replace(/\/\*[\s\S]*?\*\//g, '');
  return text.replace(/<!--[\s\S]*?-->/g, '');
}

FILES.forEach(function (rel) {
  var text = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'), rel);
  var bad = [];
  if (/src\s*=\s*["']https?:/.test(text)) bad.push('script/src to http(s)');
  if (/<link[^>]*href\s*=\s*["']https?:/.test(text)) bad.push('link href to http(s)');
  if (/@import/i.test(text)) bad.push('@import');
  if (/url\(\s*["']?https?:/.test(text)) bad.push('url(http(s))');
  if (/\bfetch\s*\(/.test(text)) bad.push('fetch(');
  if (/XMLHttpRequest/.test(text)) bad.push('XMLHttpRequest');
  if (/WebSocket/.test(text)) bad.push('WebSocket');
  check(rel + ' loads nothing external', bad.length === 0, bad.join(', '));
});

// Exactly one absolute hyperlink: the footer link to incompetech.com.
var html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
var links = html.match(/<a [^>]*href="https:[^"]*"/g) || [];
check('exactly one absolute hyperlink (footer link to incompetech.com)',
  links.length === 1 && /incompetech\.com/.test(links[0]), links.join(' | '));

if (failures > 0) { console.error(failures + ' check(s) failed'); process.exit(1); }
console.log('offline: all checks passed.');
