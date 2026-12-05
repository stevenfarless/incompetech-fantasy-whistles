/* Whistles - interface. CC0. */
(function () {
  'use strict';
  var VERSION = '1.1';
  var IN_DAW = !!(window.__JUCE__ && window.__JUCE__.initialisationData && (window.__JUCE__.initialisationData.inDaw || [])[0]);   // set by the plugin editor in AU/VST3; false on the web and in the standalone app
  var core = whistlesCore(), A = WhistlesAudio, P = {}, $ = function (id) { return document.getElementById(id); };
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function noteName(n) { n = Math.round(n); return NAMES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); }
  var STORE = 'ocarina-settings-v1';

  // slider groups: [param, label, formatter]
  var pct = function (v) { return Math.round(v * 100) + '%'; };
  var GROUPS = {
    gTune: [['sens', 'Breath drift', pct, 'Blowing harder makes a duct flute go sharp, softer goes flat. 100% is as much as the real instrument; 0% keeps the pitch steady whatever the breath.'],
      ['skill', 'Keep in tune', pct, 'How much the player fixes that by ear, shading holes as they blow harder or softer. 0%: none, the pitch drifts with the breath; 100%: almost all of it.'],
      ['bendRange', 'Bend range', function (v) { return Math.round(v) + ' st'; }, 'Pitch bend wheel range, in semitones. Bending is half-holing.'],
      ['tuneA', 'Tuning A', function (v) { return v.toFixed(1) + ' Hz'; }, 'Concert pitch: the frequency of A4.']],
    gArt: [['tongue', 'Attack', pct, 'How sharply notes start, from a soft "doo" to a hard "too" (with velocity).'], ['chiff', 'Chiff', pct, 'The burst of air as the tongue lets the note go.'], ['release', 'Release', pct, 'How notes end: 0% the tongue stops the air, 100% the breath fades away.']],
    gVib: [['vib', 'Depth', pct, 'Vibrato from the start of every note. Aftertouch adds to it.'], ['vibRate', 'Rate', function (v) { return v.toFixed(1) + ' Hz'; }], ['autoVib', 'Delayed', pct, 'Vibrato that fades in as a note is held, the way players add it to long notes.']],
    gSound: [['noise', 'Air', pct, 'The breath noise.'], ['inc', 'Fingers', pct, 'Fingers tapping the holes, and the tongue clicking.']],
    gOut: [['wet', 'Room', pct], ['size', 'Room size', function (v) { return (0.4 + 2.6 * v * v).toFixed(1) + ' s'; }], ['vol', 'Volume', pct]]
  };
  var sliders = {};
  // MIDI Learn: slider -> { ch, cc } (channel 1 to 16). Kevin's exported mappings can be baked in here as the starting point.
  var DEFAULT_LEARN = {};
  var LEARN_STORE = 'whistles-midi-learn-v1', learnMap = {}, learning = null;
  // fromHost: the value came from the plugin (session recall, automation), so do not send it back
  function setP(k, v, quiet, fromHost) {
    var spec = core.PARAMS[k]; if (spec) v = Math.min(spec[1], Math.max(spec[0], +v));
    P[k] = v;
    if (fromHost) {}
    else if (k === 'wet' || k === 'size') A.setRoom(P.wet, P.size);
    else if (k === 'vol') A.setVolume(v);
    else A.send({ t: 'p', k: k, v: v });
    if (sliders[k]) { sliders[k].input.value = v; sliders[k].val.textContent = sliders[k].fmt(v); }
    if (k === 'type') { buildKeys(); markButtons('types', Math.round(v)); octave = core.TYPES[Math.round(v)].lo < 66 ? 60 : 72; labelKeys(); }
    if (k === 'breathSrc') {
      markButtons('srcs', Math.round(v));
    }
    if (!quiet) save();
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(P)); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }

  function buildSliders() {
    Object.keys(GROUPS).forEach(function (gid) {
      var box = $(gid);
      GROUPS[gid].forEach(function (s) {
        var k = s[0], spec = core.PARAMS[k], row = document.createElement('label'), name = document.createElement('span'), input = document.createElement('input'), val = document.createElement('b');
        row.className = 'row'; name.textContent = s[1]; if (s[3]) row.title = s[3];
        input.type = 'range'; input.min = spec[0]; input.max = spec[1]; input.step = (spec[1] - spec[0]) / 400; input.value = spec[2];
        input.addEventListener('input', function () { setP(k, +input.value); });
        input.addEventListener('dblclick', function () { setP(k, spec[2]); });
        row.appendChild(name); row.appendChild(input); row.appendChild(val);
        var lb = document.createElement('button'); lb.type = 'button'; lb.className = 'learn';
        lb.addEventListener('click', function (ev) { ev.preventDefault(); learnStart(k); });
        lb.addEventListener('contextmenu', function (ev) { ev.preventDefault(); if (learnMap[k]) { delete learnMap[k]; learnSave(); learnShow(); flash(s[1] + ': MIDI cleared'); } });
        if (!A.native) row.appendChild(lb);
        box.appendChild(row);
        sliders[k] = { input: input, val: val, fmt: s[2], learn: lb, label: s[1] };
      });
    });
  }
  function buttons(id, labels, param) {
    var box = $(id);
    labels.forEach(function (l, i) {
      var b = document.createElement('button'); b.textContent = l; b.dataset.v = i;
      b.addEventListener('click', function () { setP(param, i); });
      box.appendChild(b);
    });
  }
  // instrument icons, by type: alto ocarina, bass ocarina, tube whistle, tube whistle, conical seamed whistle (D and C), recorder
  var HOLES = '<circle cx="17" cy="12" r="1.3"/><circle cx="21.5" cy="12" r="1.3"/><circle cx="26" cy="12" r="1.3"/><circle cx="30.5" cy="12" r="1.3"/>';
  var ICONS = [
    '<path d="M4 10.5h6M4 14h6M4 10.5v3.5" fill="none"/><ellipse cx="22" cy="12.3" rx="12" ry="7.5" fill="none"/><g stroke="none"><circle cx="18" cy="9.5" r="1.3"/><circle cx="22.5" cy="8.6" r="1.3"/><circle cx="27" cy="9.5" r="1.3"/><circle cx="21" cy="15" r="1.3"/></g>',
    '<path d="M2 10h6M2 14h6M2 10v4" fill="none"/><ellipse cx="22" cy="12" rx="14.5" ry="10" fill="none"/><g stroke="none"><circle cx="17" cy="8.5" r="1.5"/><circle cx="22" cy="7.4" r="1.5"/><circle cx="27" cy="8.5" r="1.5"/><circle cx="20" cy="16" r="1.5"/><circle cx="25.5" cy="16" r="1.5"/></g>',
    '<rect x="3" y="8.8" width="34" height="6.4" rx="1" fill="none"/><path d="M3 8.8h8v6.4H3z" stroke="none" opacity="0.5"/><rect x="11.5" y="10.4" width="2.2" height="1.8" stroke="none"/><g stroke="none">' + HOLES + '</g>',
    '<rect x="3" y="8.8" width="34" height="6.4" rx="1" fill="none"/><path d="M3 8.8h8v6.4H3z" stroke="none" opacity="0.5"/><rect x="11.5" y="10.4" width="2.2" height="1.8" stroke="none"/><g stroke="none">' + HOLES + '</g>',
    '<path d="M3 8.2L37 9.8v4.4L3 15.8z" fill="none"/><path d="M3 8.2l8 .4v6.8l-8 .4z" stroke="none" opacity="0.5"/><path d="M11 12L37 12" fill="none" stroke-dasharray="1.5 1.5" opacity="0.6"/><rect x="11.5" y="10.2" width="2.2" height="1.8" stroke="none"/><g stroke="none">' + HOLES + '</g>'];
  ICONS.push(ICONS[4]);
  ICONS.push('<path d="M2 10.2Q2 9 4 9H31L38 7.6V16.4L31 15H4Q2 15 2 13.8z" fill="none"/><path d="M2 10.2Q2 9 4 9H8V15H4Q2 15 2 13.8z" stroke="none" opacity="0.5"/><rect x="9" y="10.3" width="2.4" height="1.8" stroke="none"/><g stroke="none"><circle cx="15" cy="12" r="1.1"/><circle cx="18.5" cy="12" r="1.1"/><circle cx="22" cy="12" r="1.1"/><circle cx="25.5" cy="12" r="1.1"/><circle cx="28.5" cy="12" r="0.9"/></g>');
  function typeButtons() {
    var box = $('types');
    core.TYPES.forEach(function (T, i) {
      var b = document.createElement('button'); b.dataset.v = i; b.className = 'inst';
      b.innerHTML = '<svg viewBox="0 0 40 24" fill="currentColor" stroke="currentColor" stroke-width="1.4">' + (ICONS[i] || ICONS[2]) + '</svg><span>' + T.name + '</span>';
      b.addEventListener('click', function () { setP('type', i); });
      box.appendChild(b);
    });
  }
  function markButtons(id, v) { Array.prototype.forEach.call($(id).children, function (b) { b.classList.toggle('on', +b.dataset.v === v); }); }

  // ---------- MIDI Learn ----------
  function learnLoad() {
    var m = null;
    try { m = JSON.parse(localStorage.getItem(LEARN_STORE) || 'null'); } catch (e) {}
    learnMap = {};
    var src = m || DEFAULT_LEARN;
    Object.keys(src).forEach(function (k) { if (sliders[k] && src[k] && src[k].cc >= 0) learnMap[k] = { ch: src[k].ch | 0, cc: src[k].cc | 0 }; });
  }
  function learnSave() { try { localStorage.setItem(LEARN_STORE, JSON.stringify(learnMap)); } catch (e) {} }
  function learnShow() {
    Object.keys(sliders).forEach(function (k) {
      var b = sliders[k].learn, m = learnMap[k];
      b.classList.toggle('learning', learning === k); b.classList.toggle('on', !!m && learning !== k);
      b.textContent = learning === k ? '...' : m ? 'CC' + m.cc : 'Learn';
      b.title = learning === k ? 'Move a knob or fader on your MIDI controller (click again to cancel)'
        : m ? 'CC ' + m.cc + ', channel ' + m.ch + '. Click to learn again, right-click to clear.' : 'MIDI Learn: click, then move a knob or fader';
    });
  }
  function learnStart(k) { learning = learning === k ? null : k; learnShow(); if (learning) flash('Move a knob or fader for ' + sliders[k].label); }
  // a controller change: learn it, or drive its slider. True if a learned slider took it.
  function learnCC(ch, num, val) {
    if (learning) {
      var k = learning;
      Object.keys(learnMap).forEach(function (q) { if (learnMap[q].ch === ch && learnMap[q].cc === num) delete learnMap[q]; });
      learnMap[k] = { ch: ch, cc: num }; learning = null; learnSave(); learnShow();
      flash(sliders[k].label + ': CC ' + num + ', channel ' + ch);
      return true;
    }
    var hit = false;
    Object.keys(learnMap).forEach(function (k) {
      var m = learnMap[k]; if (m.ch !== ch || m.cc !== num) return;
      var spec = core.PARAMS[k]; setP(k, spec[0] + (spec[1] - spec[0]) * val / 127); hit = true;
    });
    return hit;
  }
  function download(name, text) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function exportLearn() {
    var out = { what: 'Whistles MIDI Learn and settings', version: VERSION, instrument: core.TYPES[Math.round(P.type)].name, controller: midiNames.join(', '),
      learn: {}, settings: {} };
    Object.keys(sliders).forEach(function (k) {
      if (learnMap[k]) out.learn[k] = { slider: sliders[k].label, ch: learnMap[k].ch, cc: learnMap[k].cc };
    });
    Object.keys(core.PARAMS).forEach(function (k) { out.settings[k] = Math.round(P[k] * 10000) / 10000; });
    var txt = JSON.stringify(out, null, 2);
    download('whistles-midi-learn.json', txt); flash('Learned MIDI exported');
  }

  // ---------- notes ----------
  var down = {};
  function on(n, v) { if (down[n]) A.send({ t: 'off', n: n }); down[n] = true; A.send({ t: 'on', n: n, v: v }); keyLight(n, true); }
  function off(n) { if (!down[n]) return; down[n] = false; A.send({ t: 'off', n: n }); keyLight(n, false); }
  function cc(v) {
    if (P.breathSrc < 0.5) { setP('breathSrc', 1); flash('Breath now follows the controller'); }
    A.send({ t: 'cc', v: v }); ccIn = v;
  }
  var ccIn = 0.5;   // the engine starts with the wheel in the middle

  // ---------- on-screen keys ----------
  var keyEls = {};
  // the whole span of every instrument, always; the current instrument's range is lit, the rest dimmed and silent
  var KLO = Math.min.apply(null, core.TYPES.map(function (t) { return t.lo; })), KHI = Math.max.apply(null, core.TYPES.map(function (t) { return t.hi; }));
  while (NAMES[KLO % 12].length > 1) KLO--;
  while (NAMES[KHI % 12].length > 1) KHI++;
  function buildKeys() {
    var box = $('keys'), n, k, white = 0;
    if (!box.children.length) {
      for (n = KLO; n <= KHI; n++) if (NAMES[n % 12].length === 1) white++;
      var wpc = 100 / white, wi = 0;
      for (n = KLO; n <= KHI; n++) {
        k = document.createElement('div');
        var black = NAMES[n % 12].length > 1;
        k.className = 'key' + (black ? ' black' : '');
        if (black) k.style.left = (wi * wpc - wpc * 0.3) + '%';
        else { k.style.left = (wi * wpc) + '%'; wi++; }
        k.style.width = (black ? wpc * 0.6 : wpc) + '%';
        if (!black && n % 12 === 0) k.innerHTML = '<i>' + noteName(n) + '</i>';
        k.dataset.n = n; box.appendChild(k); keyEls[n] = k;
      }
    }
    var T = core.TYPES[Math.round(P.type)];
    for (n = KLO; n <= KHI; n++) keyEls[n].classList.toggle('out', n < T.lo || n > T.hi);
    $('range').textContent = noteName(T.lo) + ' to ' + noteName(T.hi);
  }
  // computer key letters on the on-screen keys, following the octave (Z / X)
  function labelKeys() {
    Object.keys(keyEls).forEach(function (n) {
      var el = keyEls[n], b = el.querySelector('b.kc'), i = +n - octave;
      if (!b) { b = document.createElement('b'); b.className = 'kc'; el.appendChild(b); }
      b.textContent = !IN_DAW && i >= 0 && i < KEYMAP.length ? KEYMAP[i].toUpperCase() : '';
    });
  }
  function keyLight(n, v) { if (keyEls[n]) keyEls[n].classList.toggle('down', v); }
  var mouseNote = -1, mouseDown = false;
  function keyAt(ev) {
    var el = document.elementFromPoint(ev.clientX, ev.clientY);
    if (el && !(el.dataset && el.dataset.n) && el.parentNode) el = el.parentNode;
    return el && el.dataset && el.dataset.n && !el.classList.contains('out') ? +el.dataset.n : -1;
  }
  function velAt(ev, el) { var r = el.getBoundingClientRect(); return Math.max(0.15, Math.min(1, (ev.clientY - r.top) / r.height)); }
  $('keys').addEventListener('pointerdown', function (ev) {
    var n = keyAt(ev); if (n < 0) return;
    ensureStart(); mouseDown = true; $('keys').setPointerCapture(ev.pointerId);
    mouseNote = n; on(n, velAt(ev, $('keys')));
  });
  $('keys').addEventListener('pointermove', function (ev) {
    if (!mouseDown) return;
    var n = keyAt(ev); if (n < 0 || n === mouseNote) return;
    var old = mouseNote; mouseNote = n; on(n, velAt(ev, $('keys'))); off(old);       // slur: new note first, then lift the old one
  });
  function mouseUp() { if (!mouseDown) return; mouseDown = false; off(mouseNote); mouseNote = -1; }
  $('keys').addEventListener('pointerup', mouseUp);
  $('keys').addEventListener('pointercancel', mouseUp);

  // ---------- breath pad ----------
  // y: breath (like the mod wheel). x: velocity of notes played on the computer keys.
  // ---------- wheels: mod (the breath in Mod mode) and pitch bend, shown and draggable ----------
  var bendDrag = false;
  function wheelShow(el, v) { el.firstChild.style.top = (Math.max(0, Math.min(1, 1 - v)) * 88) + '%'; }
  function wheelAt(el, ev) { var r = el.getBoundingClientRect(); return Math.max(0, Math.min(1, 1 - (ev.clientY - r.top - 0.06 * r.height) / (0.88 * r.height))); }
  (function () {
    var m = $('wMod'), b = $('wPitch'), mDown = false;
    m.addEventListener('pointerdown', function (ev) { ensureStart(); mDown = true; m.setPointerCapture(ev.pointerId); cc(wheelAt(m, ev)); wheelShow(m, wheelAt(m, ev)); });
    m.addEventListener('pointermove', function (ev) { if (mDown) { cc(wheelAt(m, ev)); wheelShow(m, wheelAt(m, ev)); } });
    m.addEventListener('pointerup', function () { mDown = false; });
    function bendTo(ev) { var v = wheelAt(b, ev); A.send({ t: 'bend', v: v * 2 - 1 }); wheelShow(b, v); }
    b.addEventListener('pointerdown', function (ev) { ensureStart(); bendDrag = true; b.setPointerCapture(ev.pointerId); bendTo(ev); });
    b.addEventListener('pointermove', function (ev) { if (bendDrag) bendTo(ev); });
    function bendUp() { if (!bendDrag) return; bendDrag = false; A.send({ t: 'bend', v: 0 }); wheelShow(b, 0.5); }
    b.addEventListener('pointerup', bendUp); b.addEventListener('pointercancel', bendUp);
    wheelShow(m, 0.5); wheelShow(b, 0.5);
  })();

  var pad = $('pad'), padDown = false, kbVel = 0.8, padY = 0.5;
  try { var kv = parseFloat(localStorage.getItem('ocarina-kbvel')); if (kv > 0 && kv <= 1) kbVel = kv; } catch (e) {}
  function padShow() {
    $('padDot').style.left = (kbVel * 100) + '%'; $('padDot').style.top = ((1 - padY) * 100) + '%';
    $('pad').title = 'Expression: computer keys velocity ' + Math.round(kbVel * 127) + ', breath ' + Math.round(padY * 100) + '%. Up and down is the breath (like the mod wheel), left and right the velocity of the computer keys.';
  }
  function padSet(ev) {
    var r = pad.getBoundingClientRect();
    padY = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
    kbVel = Math.max(1 / 127, Math.min(1, (ev.clientX - r.left) / r.width));
    try { localStorage.setItem('ocarina-kbvel', kbVel); } catch (e) {}
    cc(padY); padShow();
  }
  padShow();
  pad.addEventListener('pointerdown', function (ev) { ensureStart(); padDown = true; pad.setPointerCapture(ev.pointerId); padSet(ev); });
  pad.addEventListener('pointermove', function (ev) { if (padDown) padSet(ev); });
  pad.addEventListener('pointerup', function () { padDown = false; });

  // ---------- computer keys ----------
  var KEYMAP = 'awsedftgyhujkolp;', octave = 72, kdown = {};
  window.addEventListener('keydown', function (ev) {
    if (ev.target.tagName === 'INPUT' && ev.target.type !== 'range') return;
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var key = ev.key.toLowerCase();
    if (IN_DAW) { if (key === 'escape') $('help').hidden = true; return; }
    if (key === 'z') { octave = Math.max(48, octave - 12); labelKeys(); return; }
    if (key === 'x') { octave = Math.min(96, octave + 12); labelKeys(); return; }
    if (key === 'escape') { $('help').hidden = true; if (learning) { learning = null; learnShow(); } return; }
    var i = KEYMAP.indexOf(key);
    if (i < 0 || kdown[key] || ev.repeat) return;
    ensureStart(); kdown[key] = octave + i; on(octave + i, ev.shiftKey ? kbVel * 0.5 : kbVel);
    ev.preventDefault();
  });
  window.addEventListener('keyup', function (ev) {
    var key = ev.key.toLowerCase();
    if (kdown[key] !== undefined && kdown[key] !== false) { off(kdown[key]); kdown[key] = false; }
  });

  // ---------- MIDI ----------
  var midiNames = [];
  function onMidi(ev) {
    var d = ev.data, s = d[0] & 0xf0;
    if (d[0] >= 0xf0) return;   // clock, active sensing, sysex: the Launchkey sends these all the time; they must not start the audio
    ensureStart(true);
    // MIDI notes sound an octave up: the instruments sit an octave lower on the keyboard
    if (s === 0x90 && d[2] > 0) on(d[1] + 12, d[2] / 127);
    else if (s === 0x80 || (s === 0x90 && d[2] === 0)) off(d[1] + 12);
    else if (s === 0xb0) {
      if (learnCC((d[0] & 0x0f) + 1, d[1], d[2])) return;
      if (d[1] === 1 || d[1] === 2 || d[1] === 11) cc(d[2] / 127);
      else if (d[1] === 64) A.send({ t: 'sus', v: d[2] >= 64 });
      else if (d[1] === 120 || d[1] === 123) panic();
    }
    else if (s === 0xe0) A.send({ t: 'bend', v: ((d[2] << 7 | d[1]) - 8192) / 8192 });
    else if (s === 0xd0) A.send({ t: 'at', v: d[1] / 127 });
    else if (s === 0xa0) A.send({ t: 'at', v: d[2] / 127 });
  }
  function initMidi() {
    if (A.native) { $('midi').textContent = 'from the host'; midiNames = ['from the host']; $('midiDot').classList.add('on'); return; }
    if (!navigator.requestMIDIAccess) { $('midi').textContent = 'not available in this browser'; return; }
    navigator.requestMIDIAccess().then(function (acc) {
      function scan() {
        midiNames = [];
        acc.inputs.forEach(function (inp) { inp.onmidimessage = onMidi; midiNames.push(inp.name); });
        $('midi').textContent = midiNames.length ? midiNames.join(', ') : 'none connected';
        $('midiPill').title = $('midi').textContent;
        $('midiDot').classList.toggle('on', midiNames.length > 0);
      }
      acc.onstatechange = scan; scan();
    }, function () { $('midi').textContent = 'access refused'; });
  }
  function panic() { A.send({ t: 'panic' }); Object.keys(down).forEach(function (n) { down[n] = false; keyLight(+n, false); }); }
  $('panic').addEventListener('click', panic);

  // ---------- start ----------
  // Chrome only lets audio start from a click or key press. A start from MIDI may hang until one comes,
  // so a click, key or touch always tries again; MIDI only starts it if nothing is under way.
  var started = false, starting = false;
  function ensureStart(fromMidi) {
    if (started || (starting && fromMidi)) return;
    starting = true;
    A.start().then(function () { started = true; starting = false; $('splash').hidden = true; },
      function (err) { starting = false; $('start').textContent = 'Audio failed: ' + err; });
  }
  $('start').addEventListener('click', function () { ensureStart(); });
  $('helpBtn').addEventListener('click', function () { $('help').hidden = false; });
  $('helpClose').addEventListener('click', function () { $('help').hidden = true; });
  $('help').addEventListener('click', function (ev) { if (ev.target === $('help')) $('help').hidden = true; });

  // ---------- display ----------
  var viz = null, loadPeak = 0;
  A.onViz(function (v) { viz = v; loadPeak = Math.max(loadPeak * 0.999, v[7]); });
  var spec = $('spec'), sctx = spec.getContext('2d'), scope = $('scope'), wctx = scope.getContext('2d'), tun = $('tuner'), tctx = tun.getContext('2d');
  function fit(c) { var r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; if (c.width !== Math.round(r.width * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); } return d; }
  var centsS = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (viz) {
      wheelShow($('wMod'), viz[8]); if (!bendDrag) wheelShow($('wPitch'), (viz[11] + 1) / 2);
      if (!$('help').hidden) $('load').textContent = Math.round(viz[7] * 100) + '% (peak ' + Math.round(loadPeak * 100) + '%)';
      var target = viz[10], f = viz[0], c = 1200 * Math.log(f / target) / Math.LN2, sounding = viz[3] > 0.01;
      if (isFinite(c)) centsS += (c - centsS) * 0.25;
      $('note').textContent = noteName(viz[6]); $('note').classList.toggle('idle', !sounding);
      $('hz').textContent = sounding ? f.toFixed(1) : '\u00b7';
      $('cents').textContent = sounding ? (Math.round(centsS) > 0 ? '+' : '') + Math.round(centsS) : '\u00b7';
      // tuner bar: -50 .. +50 cents
      var d = fit(tun), w = tun.width, h = tun.height;
      tctx.clearRect(0, 0, w, h);
      tctx.fillStyle = '#3a2f22'; tctx.fillRect(0, h * 0.45, w, h * 0.1);
      for (var t = -50; t <= 50; t += 10) { var x = w / 2 + t / 100 * w * 0.96; tctx.fillStyle = t === 0 ? '#e8c27a' : '#6b5a44'; tctx.fillRect(x - d, h * (t === 0 ? 0.15 : 0.3), 2 * d, h * (t === 0 ? 0.7 : 0.4)); }
      if (sounding) { var cx = w / 2 + Math.max(-50, Math.min(50, centsS)) / 100 * w * 0.96; tctx.fillStyle = Math.abs(centsS) < 5 ? '#9fd28a' : '#f0a060'; tctx.beginPath(); tctx.arc(cx, h / 2, h * 0.28, 0, 7); tctx.fill(); }
    }
    // spectrum, log frequency 100 Hz .. 12 kHz
    var sp = A.spectrum();
    if (sp) {
      var dd = fit(spec), W = spec.width, H = spec.height, sr = A.rate(), bin = sr / 2 / sp.length, i;
      sctx.clearRect(0, 0, W, H);
      sctx.strokeStyle = '#3a2f22'; sctx.lineWidth = dd;
      [200, 500, 1000, 2000, 5000, 10000].forEach(function (fq) { var x = W * Math.log(fq / 100) / Math.log(120); sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, H); sctx.stroke(); });
      sctx.beginPath(); sctx.strokeStyle = '#e8c27a'; sctx.lineWidth = 1.5 * dd;
      for (i = 1; i < sp.length; i++) {
        var fq = i * bin; if (fq < 100) continue; if (fq > 12000) break;
        var x = W * Math.log(fq / 100) / Math.log(120), y = H * (1 - (sp[i] + 110) / 110);
        if (fq < 100 + bin) sctx.moveTo(x, y); else sctx.lineTo(x, y);
      }
      sctx.stroke();
    }
    A.level();   // fills the waveform buffer
    var wv = A.wave();
    if (wv) {
      var d2 = fit(scope), W2 = scope.width, H2 = scope.height, st = 0, j;
      for (j = 1; j < wv.length / 2; j++) if (wv[j - 1] < 0 && wv[j] >= 0) { st = j; break; }
      wctx.clearRect(0, 0, W2, H2); wctx.beginPath(); wctx.strokeStyle = '#c9a36a'; wctx.lineWidth = 1.5 * d2;
      for (j = 0; j < 700 && st + j < wv.length; j++) { var xx = j / 700 * W2, yy = H2 / 2 - wv[st + j] * H2 * 1.2; if (j) wctx.lineTo(xx, yy); else wctx.moveTo(xx, yy); }
      wctx.stroke();
    }
  }

  var flashT = 0;
  function flash(msg) { $('flash').textContent = msg; $('flash').classList.add('show'); clearTimeout(flashT); flashT = setTimeout(function () { $('flash').classList.remove('show'); }, 1800); }

  // ---------- copy settings (for feedback) ----------
  $('copy').addEventListener('click', function () {
    var lines = ['Whistles ' + VERSION + ' | ' + core.TYPES[Math.round(P.type)].name + ' | breath from ' + (P.breathSrc < 0.5 ? 'velocity' : 'controller')];
    Object.keys(GROUPS).forEach(function (g) { lines.push(GROUPS[g].map(function (s) { return s[1].toLowerCase() + ' ' + s[2](P[s[0]]); }).join(' | ')); });
    lines.push('MIDI ' + (midiNames.length ? midiNames.join(', ') : 'none') + ' | ' + A.rate() + ' Hz | load peak ' + Math.round(loadPeak * 100) + '%');
    lines.push('Notes: ');
    var txt = lines.join('\n');
    (A.copyText ? A.copyText(txt) : navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { flash('Settings copied'); }, function () { window.prompt('Copy these settings', txt); });
  });
  $('exportLearn').addEventListener('click', exportLearn);
  $('learnBtn').addEventListener('click', function () { var on = !document.body.classList.contains('learnmode'); document.body.classList.toggle('learnmode', on); $('learnBtn').classList.toggle('on', on); if (!on && learning) { learning = null; learnShow(); } });
  $('clearLearn').addEventListener('click', function () { learnMap = {}; learning = null; learnSave(); learnShow(); flash('Learned MIDI cleared'); });
  if (A.native) { $('exportLearn').hidden = true; $('clearLearn').hidden = true; $('learnBtn').hidden = true; }
  $('reset').addEventListener('click', function () { Object.keys(core.PARAMS).forEach(function (k) { setP(k, core.PARAMS[k][2], true); }); save(); flash('Defaults restored'); });

  // ---------- init ----------
  buildSliders(); learnLoad(); learnShow();
  typeButtons(); $('ver').textContent = VERSION;
  buttons('srcs', ['Velocity', 'Mod'], 'breathSrc');
  // inside the plugin the settings come from the plugin, not from this browser's storage
  var saved = A.native ? {} : load();
  Object.keys(core.PARAMS).forEach(function (k) { setP(k, saved[k] !== undefined ? saved[k] : core.PARAMS[k][2], true, A.native); });
  setP('legato', 1, true);
  setP('floor', core.PARAMS.floor[2], true);   // breath with the wheel down: fixed at its default (no slider)   // overlapping notes always slur (the Tongued mode is gone)
  initMidi();
  if (A.native) {
    // inside the plugin: the plugin holds the settings (saved with the song)
    A.onState(function (p) { Object.keys(p).forEach(function (k) { if (k in core.PARAMS) setP(k, p[k], true, true); }); });
    $('splash').hidden = true; ensureStart();
  }
  requestAnimationFrame(frame);
})();
