/* Whistles - audio host. CC0.
   The worklet source is assembled from function text and loaded through a
   Blob or data: URL, so the page works from file:// as well as a server. */
function whistlesWorklet(core) {
  class WhistlesProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.e = new core.Engine(sampleRate, (Math.random() * 1e9) | 0);
      this.c = 0; this.ms = 0; this.nb = 0;
      this.viz = new Float32Array(core.VIZ_SIZE);
      this.port.onmessage = (ev) => {
        var m = ev.data, e = this.e;
        switch (m.t) {
          case 'p': e.setParam(m.k, m.v); break;
          case 'on': e.noteOn(m.n, m.v); break;
          case 'off': e.noteOff(m.n); break;
          case 'cc': e.control(m.v); break;
          case 'at': e.aftertouch(m.v); break;
          case 'bend': e.bend(m.v); break;
          case 'sus': e.sustain(m.v); break;
          case 'panic': e.panic(); break;
        }
      };
    }
    process(inputs, outputs) {
      var o = outputs[0];
      if (!o || !o.length) return true;
      var t0 = Date.now();
      this.e.process(o[0], o[1] || o[0], o[0].length);
      this.ms += Date.now() - t0;
      if (++this.nb >= 375) { this.e.load = this.ms / (1000 * this.nb * o[0].length / sampleRate); this.ms = 0; this.nb = 0; }
      if (++this.c >= 8) { this.c = 0; this.e.getViz(this.viz); this.port.postMessage(this.viz); }
      return true;
    }
  }
  registerProcessor('whistles', WhistlesProcessor);
}

var WhistlesAudio = (function () {
  var ctx = null, node = null, onViz = null, queue = [], G = null, room = { wet: 0.3, size: 0.4 }, irT = 0;
  function send(m) { if (node) node.port.postMessage(m); else queue.push(m); }
  // A small stone room: a few early reflections and a diffuse tail that
  // darkens as it decays. size 0..1 -> decay 0.4..3 s.
  function makeIR() {
    var sr = ctx.sampleRate, T = 0.4 + 2.6 * room.size * room.size, len = Math.floor(sr * (T * 1.2 + 0.05)), buf = ctx.createBuffer(2, len, sr);
    var seed = 99, R = function () { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c), lo = 0, i, t, n, ca, er, ii;
      for (i = 0; i < len; i++) {
        t = i / sr; n = R() * 2 - 1;
        ca = 1 - Math.exp(-2 * Math.PI * (9000 * Math.exp(-t * 2.2 / T) + 600) / sr);
        lo += (n - lo) * ca;
        d[i] = lo * Math.exp(-6.9 * t / T) * (1 - Math.exp(-t / 0.012)) * 0.5;
      }
      for (er = 0; er < 12; er++) {
        t = 0.004 + 0.05 * room.size * R() + 0.01 * R(); ii = Math.floor(t * sr);
        if (ii < len) d[ii] += (R() < 0.5 ? -1 : 1) * (0.25 + 0.5 * R()) * Math.exp(-t / 0.04);
      }
      var en = 0; for (i = 0; i < len; i++) en += d[i] * d[i];
      var g = 1 / Math.sqrt(en || 1); for (i = 0; i < len; i++) d[i] *= g;
    }
    return buf;
  }
  function applyRoom() {
    if (!G) return;
    var t = ctx.currentTime;
    G.dry.gain.setTargetAtTime(1 - 0.4 * room.wet, t, 0.02);
    G.wet.gain.setTargetAtTime(0.9 * room.wet, t, 0.02);
  }
  function setRoom(wet, size) {
    var rebuild = size !== room.size; room.wet = wet; room.size = size; applyRoom();
    if (rebuild && G) { clearTimeout(irT); irT = setTimeout(function () { G.cv.buffer = makeIR(); }, 150); }
  }
  function setVolume(v) { send({ t: 'p', k: 'vol', v: v }); }
  var meterBuf = null, specBuf = null;
  function level() {
    if (!G) return 0;
    if (!meterBuf) meterBuf = new Float32Array(G.an.fftSize);
    G.an.getFloatTimeDomainData(meterBuf);
    var pk = 0, i, v;
    for (i = 0; i < meterBuf.length; i++) { v = Math.abs(meterBuf[i]); if (v > pk) pk = v; }
    return pk;
  }
  function wave() { if (G && meterBuf) return meterBuf; return null; }
  function spectrum() {
    if (!G) return null;
    if (!specBuf) specBuf = new Float32Array(G.sp.frequencyBinCount);
    G.sp.getFloatFrequencyData(specBuf);
    return specBuf;
  }
  function start() {
    if (ctx) return ctx.resume();
    ctx = new AudioContext({ latencyHint: 'interactive' });
    var src = 'var core=(' + whistlesCore.toString() + ')();(' + whistlesWorklet.toString() + ')(core);';
    // file:// pages have an opaque origin and cannot load Blob URLs as worklet
    // modules, so use a data: URL there. The source is ASCII only.
    var url = location.protocol === 'file:' ? 'data:text/javascript;base64,' + btoa(src)
      : URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
    return ctx.audioWorklet.addModule(url).then(function () {
      node = new AudioWorkletNode(ctx, 'whistles', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      node.port.onmessage = function (e) { if (onViz) onViz(e.data); };
      var g = { dry: ctx.createGain(), wet: ctx.createGain(), cv: ctx.createConvolver(), sum: ctx.createGain(), comp: ctx.createDynamicsCompressor(),
        an: ctx.createAnalyser(), sp: ctx.createAnalyser() };
      g.cv.normalize = false;
      g.comp.threshold.value = -6; g.comp.knee.value = 6; g.comp.ratio.value = 8; g.comp.attack.value = 0.002; g.comp.release.value = 0.2;
      g.an.fftSize = 2048; g.sp.fftSize = 8192; g.sp.smoothingTimeConstant = 0.6; g.sp.minDecibels = -120; g.sp.maxDecibels = 0;
      node.connect(g.dry); node.connect(g.cv); g.cv.connect(g.wet);
      // level against the rest of the ensemble (Kevin's balance in Logic, 2026-11-16): -5.7 dB
      g.trim = ctx.createGain(); g.trim.gain.value = Math.pow(10, -5.7 / 20);
      g.dry.connect(g.sum); g.wet.connect(g.sum); g.sum.connect(g.comp); g.comp.connect(g.trim); g.trim.connect(g.an); g.an.connect(ctx.destination);
      node.connect(g.sp);
      G = g; g.cv.buffer = makeIR(); applyRoom();
      queue.forEach(function (m) { node.port.postMessage(m); });
      queue = [];
      return ctx.resume();
    });
  }
  return { start: start, send: send, onViz: function (f) { onViz = f; }, rate: function () { return ctx ? ctx.sampleRate : 48000; },
    setRoom: setRoom, setVolume: setVolume, level: level, wave: wave, spectrum: spectrum, started: function () { return !!G; } };
})();
