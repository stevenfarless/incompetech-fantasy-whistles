// AudioWorklet processor for the Whistles recreation.
// Wraps the original engine verbatim: the engine file
// (original-source/Whistles-SynthesisCore/whistles-core.js) is loaded into
// the worklet first via addModule, so SynthesisCoreWhistles is on the
// worklet global scope. This file adds no synthesis of its own: it forwards
// port messages to the engine, renders its output, and posts visualisation
// data (from Engine.prototype.getViz plus the engine's cents value) to the
// main thread at ~30 Hz. The audio-load figures are measured here, from the
// time process() actually takes; that measurement is a reconstruction (see
// documentation/DIFFERENCES.md).
class WhistlesProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.e = new SynthesisCoreWhistles.Engine(sampleRate);
    this.viz = new Float64Array(12);
    this.blocks = 0;
    this.loadAvg = 0;
    this.loadPeak = 0;
    this.port.onmessage = (m) => {
      var d = m.data, e = this.e;
      if (!d || !d.t) return;
      if (d.t === 'on') e.noteOn(d.n, d.v);
      else if (d.t === 'off') e.noteOff(d.n);
      else if (d.t === 'mod') e.mod(d.v);
      else if (d.t === 'bend') e.bend(d.v);
      else if (d.t === 'param') e.setParam(d.k, d.v);
      else if (d.t === 'control') e.control(d.v);
      else if (d.t === 'aftertouch') e.aftertouch(d.v);
      else if (d.t === 'sustain') e.sustain(!!d.on);
      else if (d.t === 'panic') e.panic();
    };
  }

  process(inputs, outputs) {
    var o = outputs[0];
    var t0 = (typeof performance !== 'undefined') ? performance.now() : 0;
    this.e.process(o[0], o[1], o[0].length);
    if (t0) {
      var blockMs = (o[0].length / sampleRate) * 1000;
      var load = (performance.now() - t0) / blockMs;
      this.loadAvg += 0.05 * (load - this.loadAvg);
      if (load > this.loadPeak) this.loadPeak = load;
    }
    if (++this.blocks >= 12) {
      this.blocks = 0;
      this.loadPeak *= 0.995;
      var v = this.e.getViz(this.viz);
      this.port.postMessage({
        t: 'viz',
        f: v[0],          // sounding frequency, Hz
        targetF: v[10],   // target frequency, Hz
        env: v[2],
        amp: v[3],
        breath: v[4],
        gate: v[5],
        note: v[6],       // sounding MIDI note, or last note
        load: v[7] || this.loadAvg,
        cc: v[8],
        held: v[9],
        bend: v[11],
        cents: this.e.cents || 0,
        loadAvg: this.loadAvg,
        loadPeak: this.loadPeak
      });
    }
    return true;
  }
}

registerProcessor('whistles', WhistlesProcessor);
