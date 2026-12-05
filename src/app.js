// Fantasy Ensemble: Whistles — standalone recreation (v1.1).
// UI, MIDI, keyboard, wheels, expression pad, tools, persistence.
// The sound itself is the original engine, loaded verbatim into an
// AudioWorklet (see src/worklet-processor.js). This file adds no synthesis.
// No external loads: no CDN, no fonts, no images, no network calls.
(function () {
  'use strict';

  var S = window.WhistlesSettings;
  var ENGINE_PATH = 'original-source/Whistles-SynthesisCore/whistles-core.js';
  var WORKLET_PATH = 'src/worklet-processor.js';
  var STORAGE_KEY = 'whistles-v1';

  // Engine parameter ranges, from the engine README (PARAMS table).
  var RANGES = {
    type: [0, 6], breathSrc: [0, 1], floor: [0, 0.6], sens: [0, 2],
    skill: [0, 1], vib: [0, 1], vibRate: [3, 8], autoVib: [0, 1],
    legato: [0, 1], tongue: [0, 1], release: [0, 1], slop: [0, 1],
    noise: [0, 2], chiff: [0, 2], inc: [0, 2], bendRange: [1, 12],
    tuneA: [415, 466], vol: [0, 1], wet: [0, 1], size: [0, 1]
  };

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }

  // The 15 sliders: UI control <-> engine parameter.
  // ui: the number the slider shows; engine: the value sent to setParam.
  var SLIDERS = {
    wet:       { label: 'Room',       min: 0,   max: 100, step: 1,   def: 30,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: '' },
    size:      { label: 'Room size',  min: 0,   max: 2,   step: 0.1, def: 0.8, fmt: function (v) { return v.toFixed(1) + ' s'; }, toEngine: function (v) { return v / 2; },   fromEngine: function (v) { return v * 2; },   tip: '' },
    vol:       { label: 'Volume',     min: 0,   max: 100, step: 1,   def: 70,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: '' },
    sens:      { label: 'Breath drift', min: 0, max: 200, step: 1,   def: 100, fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'Blowing harder makes a duct flute go sharp, softer goes flat. 100% is as much as the real instrument' },
    skill:     { label: 'Keep in tune', min: 0, max: 100, step: 1,   def: 75,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'How much of that pitch rise the player corrects (with a lag of 160 ms)' },
    bendRange: { label: 'Bend range', min: 1,   max: 12,  step: 1,   def: 2,   fmt: function (v) { return v + ' st'; },      toEngine: function (v) { return v; },       fromEngine: function (v) { return v; },       tip: 'Pitch bend wheel range, in semitones. Bending is half-holing.' },
    tuneA:     { label: 'Tuning A',   min: 415, max: 466, step: 0.1, def: 440, fmt: function (v) { return v.toFixed(1) + ' Hz'; }, toEngine: function (v) { return v; },   fromEngine: function (v) { return v; },       tip: 'Concert pitch: the frequency of A4.' },
    tongue:    { label: 'Attack',     min: 0,   max: 100, step: 1,   def: 60,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'How sharply notes start, from a soft ‘doo’ to a hard ‘too’ (with velocity).' },
    chiff:     { label: 'Chiff',      min: 0,   max: 200, step: 1,   def: 100, fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'The burst of air as the tongue lets the note go.' },
    release:   { label: 'Release',    min: 0,   max: 100, step: 1,   def: 50,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'How notes end: 0% the tongue stops the air, 100% the breath fades away.' },
    vib:       { label: 'Depth',      min: 0,   max: 100, step: 1,   def: 15,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'Vibrato from the start of every note. Aftertouch adds to it.' },
    vibRate:   { label: 'Rate',       min: 3,   max: 8,   step: 0.1, def: 5.2, fmt: function (v) { return v.toFixed(1) + ' Hz'; }, toEngine: function (v) { return v; },   fromEngine: function (v) { return v; },       tip: '' },
    autoVib:   { label: 'Delayed',    min: 0,   max: 100, step: 1,   def: 50,  fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'Vibrato that fades in as a note is held, the way players add it to long notes.' },
    noise:     { label: 'Air',        min: 0,   max: 200, step: 1,   def: 100, fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'The breath noise.' },
    inc:       { label: 'Fingers',    min: 0,   max: 200, step: 1,   def: 100, fmt: function (v) { return v + '%'; },        toEngine: function (v) { return v / 100; }, fromEngine: function (v) { return v * 100; }, tip: 'Fingers tapping the holes, and the tongue clicking.' }
  };
  var SLIDER_ORDER = ['wet', 'size', 'vol', 'sens', 'skill', 'bendRange', 'tuneA',
    'tongue', 'chiff', 'release', 'vib', 'vibRate', 'autoVib', 'noise', 'inc'];

  // Computer-key map, from the labels on the on-screen keyboard.
  var KEYMAP = {
    KeyA: 72, KeyW: 73, KeyS: 74, KeyE: 75, KeyD: 76, KeyF: 77, KeyT: 78,
    KeyG: 79, KeyY: 80, KeyH: 81, KeyU: 82, KeyJ: 83, KeyK: 84, KeyO: 85,
    KeyL: 86, KeyP: 87, Semicolon: 88
  };

  // ---- state ------------------------------------------------------------
  var state = {
    settings: S.defaultSettings(),
    learn: {},            // engine param -> MIDI CC number
    controller: '',
    padVel: 102,          // 0..127, computer-key velocity
    padBreath: 0.5,       // 0..1, breath from the expression pad
    modWheel: 0.5,        // 0..1
    learnMode: false,
    waitingLearn: null,   // param currently waiting for a CC, or null
    started: false
  };

  var heldPointer = {};   // midi note -> count, pointer/mouse notes
  var heldKeys = {};      // code -> midi note, computer keys
  var heldMidi = {};      // midi note -> count, MIDI notes
  var pointerDown = false;

  // ---- audio graph ------------------------------------------------------
  var actx = null, workletNode = null, analyser = null;
  var dryGain = null, wetGain = null, convolver = null;
  var roomTimer = null;

  function send(msg) {
    if (workletNode) workletNode.port.postMessage(msg);
  }
  function sendParam(k) {
    send({ t: 'param', k: k, v: state.settings[k] });
  }
  function noteOn(note, vel) {
    send({ t: 'on', n: note, v: vel });
  }
  function noteOff(note) {
    send({ t: 'off', n: note });
  }

  function makeImpulse(seconds) {
    var sr = actx.sampleRate;
    var len = Math.max(1, Math.floor(seconds * sr));
    var buf = actx.createBuffer(2, len, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) {
        var t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2);
      }
    }
    return buf;
  }

  function rebuildRoom() {
    if (!actx || !convolver) return;
    // size param 0..1 maps to 0..2 s of decay.
    convolver.buffer = makeImpulse(state.settings.size * 2);
  }

  function scheduleRoomRebuild() {
    if (roomTimer) clearTimeout(roomTimer);
    roomTimer = setTimeout(rebuildRoom, 150);
  }

  function applyWet() {
    if (wetGain) wetGain.gain.value = state.settings.wet;
  }

  async function startAudio() {
    if (state.started) return;
    var errEl = document.getElementById('startError');
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      await actx.audioWorklet.addModule(ENGINE_PATH);
      await actx.audioWorklet.addModule(WORKLET_PATH);
      workletNode = new AudioWorkletNode(actx, 'whistles', {
        numberOfInputs: 0, outputChannelCount: [2]
      });
      dryGain = actx.createGain();
      wetGain = actx.createGain();
      convolver = actx.createConvolver();
      var comp = actx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 6;
      comp.ratio.value = 12;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      analyser = actx.createAnalyser();
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0.8;

      workletNode.connect(dryGain);
      dryGain.connect(analyser);
      dryGain.connect(comp);
      dryGain.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(comp);
      comp.connect(actx.destination);

      rebuildRoom();
      applyWet();
      workletNode.port.onmessage = onWorkletMessage;
      // Push every parameter into the engine.
      S.PARAM_ORDER.forEach(function (k) { sendParam(k); });
      // Breath starts at the pad position in Mod mode; in Velocity mode the
      // engine takes breath from velocity, so nothing to send.
      if (state.settings.breathSrc >= 0.5) send({ t: 'control', v: state.padBreath });
      await actx.resume();
      state.started = true;
      document.getElementById('startOverlay').classList.add('hidden');
      initMidi();
    } catch (err) {
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = 'Could not start audio. Serve this folder over http ' +
          '(for example: python3 -m http.server) and open it again. (' + err.message + ')';
      }
    }
  }

  // ---- visualisation ----------------------------------------------------
  var lastViz = null;
  var freqData = null, timeData = null;

  function onWorkletMessage(ev) {
    var d = ev.data;
    if (!d || d.t !== 'viz') return;
    lastViz = d;
    updateReadout(d);
    updateLoadLine(d);
  }

  function updateReadout(d) {
    var noteEl = document.getElementById('noteName');
    var centsEl = document.getElementById('centsOut');
    var hzEl = document.getElementById('hzOut');
    var dot = document.getElementById('centsDot');
    if (d.note > 0) noteEl.textContent = S.noteName(d.note);
    var sounding = d.gate > 0.02 || d.held > 0;
    noteEl.classList.toggle('sounding', sounding);
    dot.hidden = !sounding;
    if (sounding && d.f > 0) {
      var cents = Math.round(d.cents || 0);
      centsEl.textContent = (cents > 0 ? '+' : '') + cents + ' cents';
      hzEl.textContent = d.f.toFixed(1) + ' Hz';
      var pos = 50 + clamp(d.cents || 0, -50, 50);
      dot.style.left = pos + '%';
    } else {
      centsEl.textContent = '· cents';
      hzEl.textContent = '· Hz';
      dot.style.left = '50%';
    }
  }

  function updateLoadLine(d) {
    var el = document.getElementById('audioLoadLine');
    if (el) {
      el.textContent = 'Audio load: ' + Math.round(d.loadAvg * 100) + '% (peak ' +
        Math.round(d.loadPeak * 100) + '%)';
    }
  }

  function sizeCanvas(cv) {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return { w: w, h: h };
  }

  function drawGraphs() {
    requestAnimationFrame(drawGraphs);
    var spec = document.getElementById('spectrum');
    var wave = document.getElementById('waveform');
    if (!spec || !wave) return;
    var s = sizeCanvas(spec), w = sizeCanvas(wave);
    var sctx = spec.getContext('2d');
    var wctx = wave.getContext('2d');
    var tan = '#c9a36a';
    // Spectrum: log scale 100 Hz to 12 kHz, 6 faint gridlines.
    sctx.clearRect(0, 0, s.w, s.h);
    sctx.strokeStyle = 'rgba(201,163,106,0.18)';
    sctx.lineWidth = 1;
    [200, 500, 1000, 2000, 5000, 10000].forEach(function (f) {
      var x = (Math.log(f / 100) / Math.log(120)) * s.w;
      sctx.beginPath(); sctx.moveTo(x, 0); sctx.lineTo(x, s.h); sctx.stroke();
    });
    sctx.strokeStyle = tan;
    sctx.lineWidth = 1.5;
    sctx.beginPath();
    if (analyser) {
      if (!freqData) freqData = new Float32Array(analyser.frequencyBinCount);
      analyser.getFloatFrequencyData(freqData);
      var nyq = actx.sampleRate / 2;
      var minDb = -110, maxDb = 0;
      for (var x = 0; x <= s.w; x++) {
        var f = 100 * Math.pow(120, x / s.w);
        var bin = Math.min(freqData.length - 1, Math.floor(f / nyq * freqData.length));
        var db = Math.max(minDb, Math.min(maxDb, freqData[bin]));
        var y = s.h - ((db - minDb) / (maxDb - minDb)) * (s.h - 2) - 1;
        if (x === 0) sctx.moveTo(x, y); else sctx.lineTo(x, y);
      }
    } else {
      sctx.moveTo(0, s.h - 1); sctx.lineTo(s.w, s.h - 1);
    }
    sctx.stroke();
    // Waveform.
    wctx.clearRect(0, 0, w.w, w.h);
    wctx.strokeStyle = tan;
    wctx.lineWidth = 1.5;
    wctx.beginPath();
    if (analyser) {
      if (!timeData) timeData = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(timeData);
      // Zoom: draw only enough samples for ~7 cycles at the sounding
      // pitch, so the wave reads like the original's instead of a
      // dense band. fftSize stays 2048 for the spectrum.
      var f = (lastViz && lastViz.f > 0) ? lastViz.f : 523;
      var win = Math.max(64, Math.min(timeData.length,
        Math.round(7 * actx.sampleRate / f)));
      for (var i = 0; i < win; i++) {
        var px = (i / (win - 1)) * w.w;
        var py = (timeData[i] / 255) * (w.h - 2) + 1;
        if (i === 0) wctx.moveTo(px, py); else wctx.lineTo(px, py);
      }
    } else {
      wctx.moveTo(0, w.h / 2); wctx.lineTo(w.w, w.h / 2);
    }
    wctx.stroke();
  }

  // ---- toasts -------------------------------------------------------------
  var toastTimer = null;
  function toast(text) {
    var el = document.getElementById('toast');
    el.textContent = text;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2500);
  }

  // ---- persistence --------------------------------------------------------
  var saveTimer = null;
  function saveState() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          settings: state.settings,
          learn: state.learn,
          padVel: state.padVel,
          padBreath: state.padBreath,
          modWheel: state.modWheel
        }));
      } catch (e) { /* storage unavailable; play on without it */ }
    }, 200);
  }

  function loadState() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return; }
    if (!raw) return;
    try {
      var data = JSON.parse(raw);
      if (data.settings) {
        Object.keys(data.settings).forEach(function (k) {
          if (k in RANGES && typeof data.settings[k] === 'number') {
            state.settings[k] = clamp(data.settings[k], RANGES[k][0], RANGES[k][1]);
          }
        });
      }
      if (data.learn) {
        Object.keys(data.learn).forEach(function (k) {
          var cc = data.learn[k];
          if (k in SLIDERS && Number.isInteger(cc) && cc >= 0 && cc <= 127) state.learn[k] = cc;
        });
      }
      if (typeof data.padVel === 'number') state.padVel = clamp(Math.round(data.padVel), 0, 127);
      if (typeof data.padBreath === 'number') state.padBreath = clamp(data.padBreath, 0, 1);
      if (typeof data.modWheel === 'number') state.modWheel = clamp(data.modWheel, 0, 1);
    } catch (e) { /* corrupt saved state; keep defaults */ }
  }

  // ---- sliders ------------------------------------------------------------
  function sliderEl(param) { return document.getElementById('slider-' + param); }
  function valueEl(param) { return document.getElementById('value-' + param); }
  function learnEl(param) { return document.getElementById('learn-' + param); }

  function paintRange(input) {
    var min = parseFloat(input.min), max = parseFloat(input.max);
    var pct = ((parseFloat(input.value) - min) / (max - min)) * 100;
    input.style.background =
      'linear-gradient(to right, #c9a36a 0%, #c9a36a ' + pct + '%, #858585 ' + pct + '%, #858585 100%)';
  }

  function refreshSlider(param) {
    var def = SLIDERS[param];
    var ui = def.fromEngine(state.settings[param]);
    var input = sliderEl(param);
    if (input) { input.value = ui; paintRange(input); }
    var val = valueEl(param);
    if (val) val.textContent = def.fmt(+ui.toFixed(2));
  }

  function refreshAllSliders() {
    SLIDER_ORDER.forEach(refreshSlider);
    refreshDynamicsToggle();
    refreshLearnButtons();
  }

  function setSliderFromUI(param, uiValue, fromMidi) {
    var def = SLIDERS[param];
    var engineValue = clamp(def.toEngine(+uiValue), RANGES[param][0], RANGES[param][1]);
    state.settings[param] = engineValue;
    var input = sliderEl(param);
    if (input) { input.value = def.fromEngine(engineValue); paintRange(input); }
    var val = valueEl(param);
    if (val) val.textContent = def.fmt(+def.fromEngine(engineValue).toFixed(2));
    sendParam(param);
    if (param === 'wet') applyWet();
    if (param === 'size') scheduleRoomRebuild();
    saveState();
  }

  function resetSlider(param) {
    setSliderFromUI(param, SLIDERS[param].def, false);
  }

  function refreshDynamicsToggle() {
    var vel = document.getElementById('dynVelocity');
    var mod = document.getElementById('dynMod');
    if (!vel || !mod) return;
    var isMod = state.settings.breathSrc >= 0.5;
    vel.classList.toggle('selected', !isMod);
    mod.classList.toggle('selected', isMod);
  }

  function setBreathSrc(v) {
    state.settings.breathSrc = v;
    sendParam('breathSrc');
    refreshDynamicsToggle();
    saveState();
  }

  // Called when the mod wheel, expression pad, or CC1 moves the breath:
  // the engine switches breathSrc to 1, so mirror that in the UI.
  function mirrorBreathSrcToMod() {
    if (state.settings.breathSrc < 0.5) {
      state.settings.breathSrc = 1;
      refreshDynamicsToggle();
      saveState();
    }
  }

  // ---- instruments ----------------------------------------------------------
  // Small inline SVG glyphs approximating the originals' instrument icons.
  var INST_ICONS = [
    // Ocarina: rounded body with finger holes.
    '<svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true"><ellipse cx="11" cy="7.5" rx="8.5" ry="5" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="8" cy="6.5" r="1" fill="#e8dcc0"/><circle cx="12" cy="8.5" r="1" fill="#e8dcc0"/><circle cx="15.5" cy="6" r="1" fill="#e8dcc0"/></svg>',
    // Bass Ocarina: larger rounded body, more holes.
    '<svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true"><ellipse cx="11" cy="7" rx="9.5" ry="6" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="7" cy="5.5" r="1" fill="#e8dcc0"/><circle cx="11" cy="8.5" r="1" fill="#e8dcc0"/><circle cx="14.5" cy="5" r="1" fill="#e8dcc0"/><circle cx="16.5" cy="9" r="0.9" fill="#e8dcc0"/></svg>',
    // Tin Whistle in C: straight tube with holes.
    '<svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="5" width="22" height="4" rx="1" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="7" cy="7" r="1" fill="#e8dcc0"/><circle cx="11" cy="7" r="1" fill="#e8dcc0"/><circle cx="15" cy="7" r="1" fill="#e8dcc0"/><circle cx="19" cy="7" r="1" fill="#e8dcc0"/></svg>',
    // Tin Whistle in D: straight tube with holes.
    '<svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="5" width="22" height="4" rx="1" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="7" cy="7" r="1" fill="#e8dcc0"/><circle cx="11" cy="7" r="1" fill="#e8dcc0"/><circle cx="15" cy="7" r="1" fill="#e8dcc0"/><circle cx="19" cy="7" r="1" fill="#e8dcc0"/></svg>',
    // Conical Whistle in D: tapered tube with holes.
    '<svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><polygon points="1,5.5 23,4 23,10 1,8.5" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="7" cy="7" r="1" fill="#e8dcc0"/><circle cx="11" cy="7" r="1" fill="#e8dcc0"/><circle cx="15" cy="7" r="1" fill="#e8dcc0"/><circle cx="19" cy="7" r="1" fill="#e8dcc0"/></svg>',
    // Conic Tin Whistle in C: tapered tube with holes.
    '<svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><polygon points="1,5.5 23,4 23,10 1,8.5" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="7" cy="7" r="1" fill="#e8dcc0"/><circle cx="11" cy="7" r="1" fill="#e8dcc0"/><circle cx="15" cy="7" r="1" fill="#e8dcc0"/><circle cx="19" cy="7" r="1" fill="#e8dcc0"/></svg>',
    // Tenor Recorder: tube with mouthpiece block and holes.
    '<svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true"><rect x="1" y="5.5" width="4" height="3" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><rect x="5" y="5" width="18" height="4" rx="1" fill="none" stroke="#e8dcc0" stroke-width="1.3"/><circle cx="10" cy="7" r="1" fill="#e8dcc0"/><circle cx="14" cy="7" r="1" fill="#e8dcc0"/><circle cx="18" cy="7" r="1" fill="#e8dcc0"/></svg>'
  ];

  function selectInstrument(index, silent) {
    state.settings.type = index;
    sendParam('type');
    var list = document.getElementById('instrumentList');
    var btns = list.querySelectorAll('button');
    btns.forEach(function (b, i) { b.classList.toggle('selected', i === index); });
    var inst = S.INSTRUMENTS[index];
    document.getElementById('rangeLabel').textContent = inst.range;
    refreshKeyboardRange();
    if (!silent) saveState();
  }

  // ---- keyboard -------------------------------------------------------------
  var keyEls = {};   // midi note -> element
  var WHITE_LO = 57, WHITE_HI = 98; // A3..D7
  var OCTAVE_LABELS = { 60: 'C4', 72: 'C5', 84: 'C6', 96: 'C7' };

  function isBlack(note) { return [1, 3, 6, 8, 10].indexOf(note % 12) >= 0; }

  function buildKeyboard() {
    var kb = document.getElementById('keyboard');
    var whites = document.createElement('div');
    whites.className = 'whites';
    var blacks = document.createElement('div');
    blacks.className = 'blacks';
    var whiteIndex = 0;
    var whiteCount = 0;
    for (var n = WHITE_LO; n <= WHITE_HI; n++) if (!isBlack(n)) whiteCount++;
    for (var note = WHITE_LO; note <= WHITE_HI; note++) {
      var el = document.createElement('div');
      el.className = 'key ' + (isBlack(note) ? 'black' : 'white');
      el.dataset.note = note;
      var letter = keyLetterFor(note);
      if (letter) {
        var lab = document.createElement('span');
        lab.className = 'key-letter';
        lab.textContent = letter;
        el.appendChild(lab);
      }
      if (OCTAVE_LABELS[note]) {
        var oct = document.createElement('span');
        oct.className = 'key-octave';
        oct.textContent = OCTAVE_LABELS[note];
        el.appendChild(oct);
        el.classList.add('has-octave');
      }
      el.addEventListener('pointerdown', onKeyPointerDown);
      el.addEventListener('pointerenter', onKeyPointerEnter);
      keyEls[note] = el;
      if (isBlack(note)) {
        // Sit on the boundary after whiteIndex whites.
        el.style.left = (whiteIndex * (100 / whiteCount)) + '%';
        blacks.appendChild(el);
      } else {
        whites.appendChild(el);
        whiteIndex++;
      }
    }
    kb.appendChild(whites);
    kb.appendChild(blacks);
    refreshKeyboardRange();
  }

  function keyLetterFor(note) {
    var map = {};
    Object.keys(KEYMAP).forEach(function (code) { map[KEYMAP[code]] = code; });
    var code = map[note];
    if (!code) return '';
    if (code === 'Semicolon') return ';';
    return code.replace('Key', '');
  }

  function refreshKeyboardRange() {
    var inst = S.INSTRUMENTS[state.settings.type];
    Object.keys(keyEls).forEach(function (n) {
      var note = +n;
      keyEls[n].classList.toggle('out-of-range', note < inst.lo || note > inst.hi);
    });
  }

  function keyVelocityFromY(el, ev) {
    var r = el.getBoundingClientRect();
    var y = clamp((ev.clientY - r.top) / r.height, 0, 1);
    return 0.35 + 0.65 * y;
  }

  function pressKey(note, vel) {
    var inst = S.INSTRUMENTS[state.settings.type];
    if (note < inst.lo || note > inst.hi) return; // silent outside the range
    noteOn(note, vel);
    var el = keyEls[note];
    if (el) el.classList.add('held');
  }

  function releaseKey(note) {
    noteOff(note);
    var el = keyEls[note];
    if (el) el.classList.remove('held');
  }

  function onKeyPointerDown(ev) {
    ev.preventDefault();
    pointerDown = true;
    var note = +ev.currentTarget.dataset.note;
    heldPointer[note] = (heldPointer[note] || 0) + 1;
    pressKey(note, keyVelocityFromY(ev.currentTarget, ev));
  }

  function onKeyPointerEnter(ev) {
    if (!pointerDown) return;
    var note = +ev.currentTarget.dataset.note;
    if (heldPointer[note]) return;
    heldPointer[note] = 1;
    pressKey(note, keyVelocityFromY(ev.currentTarget, ev));
  }

  function endPointerNotes() {
    pointerDown = false;
    Object.keys(heldPointer).forEach(function (n) { releaseKey(+n); });
    heldPointer = {};
  }

  // ---- wheels ---------------------------------------------------------------
  function bindWheel(el, isPitch) {
    var dragging = false;
    function valueFromEvent(ev) {
      var r = el.getBoundingClientRect();
      var y = clamp((ev.clientY - r.top) / r.height, 0, 1);
      return isPitch ? (0.5 - y) * 2 : 1 - y;
    }
    function apply(v, fromUser) {
      var thumb = el.querySelector('.wheel-thumb');
      if (isPitch) {
        thumb.style.bottom = ((v + 1) / 2 * 100) + '%';
        send({ t: 'bend', v: v });
      } else {
        thumb.style.bottom = (v * 100) + '%';
        state.modWheel = v;
        if (fromUser) {
          send({ t: 'mod', v: v });
          mirrorBreathSrcToMod();
          state.padBreath = v;
          refreshPadDot();
          saveState();
        }
      }
    }
    el.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      dragging = true;
      el.setPointerCapture(ev.pointerId);
      el.classList.remove('spring');
      apply(valueFromEvent(ev), true);
    });
    el.addEventListener('pointermove', function (ev) {
      if (dragging) apply(valueFromEvent(ev), true);
    });
    el.addEventListener('pointerup', function () {
      dragging = false;
      if (isPitch) {
        el.classList.add('spring');
        apply(0, true);
      }
    });
    el.addEventListener('pointercancel', function () {
      dragging = false;
      if (isPitch) { el.classList.add('spring'); apply(0, true); }
    });
    return { apply: apply };
  }

  var pitchWheel, modWheel;

  // ---- expression pad ---------------------------------------------------------
  function refreshPadDot() {
    var dot = document.getElementById('exprDot');
    var pad = document.getElementById('exprPad');
    if (!dot || !pad) return;
    dot.style.left = (state.padVel / 127 * 100) + '%';
    dot.style.top = ((1 - state.padBreath) * 100) + '%';
    pad.title = 'Expression: computer keys velocity ' + state.padVel +
      ', breath ' + Math.round(state.padBreath * 100) + '%. ' +
      'Up and down is the breath (like the mod wheel), left and right the velocity of the computer keys.';
  }

  function bindPad() {
    var pad = document.getElementById('exprPad');
    var dragging = false;
    function apply(ev) {
      var r = pad.getBoundingClientRect();
      var x = clamp((ev.clientX - r.left) / r.width, 0, 1);
      var y = clamp((ev.clientY - r.top) / r.height, 0, 1);
      state.padVel = Math.round(x * 127);
      var breath = 1 - y;
      // Only the up/down movement is the breath (like the mod wheel):
      // moving left/right changes velocity alone and must not switch
      // the breath source.
      if (breath !== state.padBreath) {
        state.padBreath = breath;
        send({ t: 'mod', v: state.padBreath });
        mirrorBreathSrcToMod();
      }
      refreshPadDot();
      saveState();
    }
    pad.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      dragging = true;
      pad.setPointerCapture(ev.pointerId);
      apply(ev);
    });
    pad.addEventListener('pointermove', function (ev) { if (dragging) apply(ev); });
    pad.addEventListener('pointerup', function () { dragging = false; });
    pad.addEventListener('pointercancel', function () { dragging = false; });
    refreshPadDot();
  }

  // ---- MIDI -------------------------------------------------------------------
  var midiAccess = null;
  var midiInputs = [];

  function setMidiStatus(text) {
    var el = document.getElementById('midiStatusLine');
    if (el) el.textContent = text;
  }

  function updateMidiDot() {
    var dot = document.getElementById('midiDot');
    dot.classList.toggle('live', midiInputs.length > 0);
  }

  function refreshMidiInputs() {
    midiInputs = [];
    if (midiAccess) {
      midiAccess.inputs.forEach(function (input) {
        midiInputs.push(input);
        input.onmidimessage = onMidiMessage;
      });
    }
    state.controller = midiInputs.length ? (midiInputs[0].name || '') : '';
    setMidiStatus(midiInputs.length ?
      'MIDI: ' + midiInputs.length + ' device' + (midiInputs.length > 1 ? 's' : '') +
      ' connected' + (state.controller ? ' — ' + state.controller : '') :
      'MIDI: no device connected');
    updateMidiDot();
  }

  async function initMidi() {
    if (!navigator.requestMIDIAccess) {
      setMidiStatus('MIDI: not supported in this browser');
      return;
    }
    try {
      midiAccess = await navigator.requestMIDIAccess();
      midiAccess.onstatechange = refreshMidiInputs;
      refreshMidiInputs();
    } catch (e) {
      setMidiStatus('MIDI: access refused');
    }
  }

  function applyLearnedCC(cc, value) {
    // value 0..127 -> slider UI range, absolute.
    var done = false;
    Object.keys(state.learn).forEach(function (param) {
      if (state.learn[param] === cc) {
        var def = SLIDERS[param];
        var ui = def.min + (value / 127) * (def.max - def.min);
        setSliderFromUI(param, ui, true);
        done = true;
      }
    });
    return done;
  }

  function onMidiMessage(ev) {
    var data = ev.data;
    if (!data || data.length < 2) return;
    var status = data[0], d1 = data[1], d2 = data.length > 2 ? data[2] : 0;
    var type = status & 0xf0, channel = status & 0x0f;

    if (type === 0xb0) { // control change
      var cc = d1;
      if (state.waitingLearn) {
        var param = state.waitingLearn;
        state.waitingLearn = null;
        state.learn[param] = cc;
        refreshLearnButtons();
        saveState();
        return;
      }
      if (applyLearnedCC(cc, d2)) return;
      if (channel !== 0) return; // playback controls are channel 1
      if (cc === 1) {
        send({ t: 'mod', v: d2 / 127 });
        mirrorBreathSrcToMod();
        state.modWheel = d2 / 127;
        state.padBreath = d2 / 127;
        if (modWheel) modWheel.apply(state.modWheel, false);
        refreshPadDot();
      } else if (cc === 2 || cc === 11) {
        send({ t: 'control', v: d2 / 127 });
        state.padBreath = d2 / 127;
        refreshPadDot();
      } else if (cc === 64) {
        send({ t: 'sustain', on: d2 >= 64 });
      } else if (cc === 120 || cc === 123) {
        panic();
      }
      return;
    }

    if (channel !== 0) return; // notes, bend and aftertouch are channel 1
    if (type === 0x90) {
      // MIDI notes sound an octave up: transpose +12 into the engine.
      var note = d1 + 12;
      if (d2 > 0) {
        heldMidi[note] = (heldMidi[note] || 0) + 1;
        pressKey(note, d2 / 127);
      } else {
        releaseMidiNote(note);
      }
    } else if (type === 0x80) {
      releaseMidiNote(d1 + 12);
    } else if (type === 0xe0) {
      var bend = ((d1 | (d2 << 7)) - 8192) / 8192;
      send({ t: 'bend', v: bend });
      if (pitchWheel) pitchWheel.apply(bend, false);
    } else if (type === 0xd0) {
      send({ t: 'aftertouch', v: d1 / 127 });
    }
  }

  function releaseMidiNote(note) {
    if (heldMidi[note]) {
      delete heldMidi[note];
      releaseKey(note);
    }
  }

  // ---- MIDI Learn -------------------------------------------------------------
  function refreshLearnButtons() {
    SLIDER_ORDER.forEach(function (param) {
      var btn = learnEl(param);
      if (!btn) return;
      var learned = state.learn[param];
      if (state.waitingLearn === param) {
        btn.hidden = false;
        btn.textContent = '...';
        btn.classList.add('waiting');
      } else if (learned !== undefined) {
        btn.hidden = false;
        btn.textContent = String(learned);
        btn.classList.remove('waiting');
      } else {
        btn.hidden = !state.learnMode;
        btn.textContent = 'Learn';
        btn.classList.remove('waiting');
      }
    });
    var toggle = document.getElementById('midiLearnBtn');
    if (toggle) toggle.classList.toggle('active', state.learnMode);
  }

  function setLearnMode(on) {
    state.learnMode = on;
    if (!on) state.waitingLearn = null;
    refreshLearnButtons();
  }

  function bindLearnButtons() {
    SLIDER_ORDER.forEach(function (param) {
      var btn = learnEl(param);
      if (!btn) return;
      btn.addEventListener('click', function () {
        if (!state.learnMode) return; // learning only happens with MIDI Learn on
        if (state.waitingLearn === param) {
          state.waitingLearn = null; // second click cancels
        } else {
          state.waitingLearn = param;
          toast('Move a knob or fader for ' + SLIDERS[param].label);
        }
        refreshLearnButtons();
      });
      btn.addEventListener('contextmenu', function (ev) {
        ev.preventDefault();
        if (state.learn[param] !== undefined) {
          delete state.learn[param];
          refreshLearnButtons();
          saveState();
        }
      });
    });
  }

  // ---- tools --------------------------------------------------------------------
  function exportObject() {
    return S.buildExport(
      state.settings,
      S.INSTRUMENTS[state.settings.type].name,
      state.controller,
      state.learn
    );
  }

  function exportJSONString() {
    return S.exportJSON(
      state.settings,
      S.INSTRUMENTS[state.settings.type].name,
      state.controller,
      state.learn
    );
  }

  function copySettings() {
    var text = exportJSONString();
    function ok() { toast('Settings copied'); }
    function fail() { toast('Copy failed'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, function () { if (fallbackCopy(text)) ok(); else fail(); });
    } else if (fallbackCopy(text)) {
      ok();
    } else {
      fail();
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var copied = false;
    try { copied = document.execCommand('copy'); } catch (e) { copied = false; }
    document.body.removeChild(ta);
    return !!copied;
  }

  function exportLearnedMidi() {
    var blob = new Blob([exportJSONString()], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'whistles-midi-learn.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Learned MIDI exported');
  }

  function clearLearnedMidi() {
    state.learn = {};
    state.waitingLearn = null;
    refreshLearnButtons();
    saveState();
    toast('Learned MIDI cleared');
  }

  function revertDefaults() {
    state.settings = S.defaultSettings();
    S.PARAM_ORDER.forEach(function (k) { sendParam(k); });
    selectInstrument(0, true);
    refreshAllSliders();
    state.padVel = 102;
    state.padBreath = 0.5;
    state.modWheel = 0.5;
    refreshPadDot();
    if (modWheel) modWheel.apply(0.5, false);
    if (state.settings.breathSrc >= 0.5) send({ t: 'control', v: state.padBreath });
    applyWet();
    scheduleRoomRebuild();
    saveState();
    toast('Defaults restored');
  }

  function panic() {
    send({ t: 'panic' });
    Object.keys(heldPointer).forEach(function (n) { releaseKey(+n); });
    heldPointer = {};
    Object.keys(heldKeys).forEach(function (code) {
      var el = keyEls[heldKeys[code]];
      if (el) el.classList.remove('held');
    });
    heldKeys = {};
    Object.keys(heldMidi).forEach(function (n) { releaseKey(+n); });
    heldMidi = {};
  }

  // ---- help dialog ---------------------------------------------------------------
  function openHelp() {
    document.getElementById('helpDialog').hidden = false;
  }
  function closeHelp() {
    document.getElementById('helpDialog').hidden = true;
  }

  // ---- wire up ----------------------------------------------------------------------
  function init() {
    loadState();
    buildKeyboard();

    // Sliders.
    SLIDER_ORDER.forEach(function (param) {
      var def = SLIDERS[param];
      var input = sliderEl(param);
      if (!input) return;
      input.min = def.min;
      input.max = def.max;
      input.step = def.step;
      input.addEventListener('input', function () {
        setSliderFromUI(param, parseFloat(input.value), false);
      });
      input.addEventListener('dblclick', function () { resetSlider(param); });
      var label = document.querySelector('label[for="slider-' + param + '"]');
      if (label && def.tip) label.title = def.tip;
    });
    refreshAllSliders();

    // Dynamics toggle.
    var vel = document.getElementById('dynVelocity');
    var mod = document.getElementById('dynMod');
    if (vel) {
      vel.title = 'Where each note’s loudness comes from. See How to play.';
      vel.addEventListener('click', function () { setBreathSrc(0); });
    }
    if (mod) {
      mod.title = 'Where each note’s loudness comes from. See How to play.';
      mod.addEventListener('click', function () { setBreathSrc(1); });
    }

    // Instrument buttons.
    var list = document.getElementById('instrumentList');
    S.INSTRUMENTS.forEach(function (inst, i) {
      var b = document.createElement('button');
      b.type = 'button';
      var ic = document.createElement('span');
      ic.className = 'inst-icon';
      ic.innerHTML = INST_ICONS[i];
      b.appendChild(ic);
      var t = document.createElement('span');
      t.textContent = inst.name;
      b.appendChild(t);
      b.addEventListener('click', function () { selectInstrument(i, false); });
      list.appendChild(b);
    });
    selectInstrument(state.settings.type, true);

    // Wheels and pad.
    pitchWheel = bindWheel(document.getElementById('pitchWheel'), true);
    modWheel = bindWheel(document.getElementById('modWheel'), false);
    modWheel.apply(state.modWheel, false);
    bindPad();

    // Pointer notes end on release anywhere.
    document.addEventListener('pointerup', endPointerNotes);
    document.addEventListener('pointercancel', endPointerNotes);

    // Computer keyboard.
    document.addEventListener('keydown', function (ev) {
      if (ev.repeat) return;
      if (ev.key === 'Escape') {
        if (state.waitingLearn) {
          state.waitingLearn = null;
          refreshLearnButtons();
        } else if (!document.getElementById('helpDialog').hidden) {
          closeHelp();
        }
        return;
      }
      if (!document.getElementById('helpDialog').hidden) return;
      if (!document.getElementById('startOverlay').classList.contains('hidden')) return;
      var note = KEYMAP[ev.code];
      if (note === undefined || heldKeys[ev.code]) return;
      heldKeys[ev.code] = note;
      pressKey(note, state.padVel / 127);
    });
    document.addEventListener('keyup', function (ev) {
      var note = heldKeys[ev.code];
      if (note === undefined) return;
      delete heldKeys[ev.code];
      releaseKey(note);
    });

    // A note held when the window loses focus must not stick sounding.
    window.addEventListener('blur', function () {
      Object.keys(heldKeys).forEach(function (code) {
        releaseKey(heldKeys[code]);
        delete heldKeys[code];
      });
      endPointerNotes();
    });

    // Header.
    document.getElementById('midiLearnBtn').addEventListener('click', function () {
      setLearnMode(!state.learnMode);
    });
    document.getElementById('helpBtn').addEventListener('click', openHelp);
    document.getElementById('helpClose').addEventListener('click', closeHelp);
    document.getElementById('helpDialog').addEventListener('click', function (ev) {
      if (ev.target === ev.currentTarget) closeHelp();
    });

    // Tools (in the help dialog).
    document.getElementById('toolCopy').addEventListener('click', copySettings);
    document.getElementById('toolExport').addEventListener('click', exportLearnedMidi);
    document.getElementById('toolClearLearn').addEventListener('click', clearLearnedMidi);
    document.getElementById('toolDefaults').addEventListener('click', revertDefaults);
    document.getElementById('toolPanic').addEventListener('click', panic);

    // Start overlay: clicking Start, or anywhere on it, enters the instrument.
    var overlay = document.getElementById('startOverlay');
    overlay.addEventListener('click', function () { startAudio(); });
    document.getElementById('startBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      startAudio();
    });

    bindLearnButtons();
    setMidiStatus('MIDI: no device connected');
    drawGraphs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
