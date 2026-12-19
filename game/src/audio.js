// audio.js — procedural WebAudio: engine, wind, chimes, warnings. No audio files.
export class FlightAudio {
  constructor() { this.ctx = null; this.muted = false; this.stallBeepAt = 0; }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(this.engineFilter); this.oscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();

    // Wind: looped noise through a bandpass, loudness follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const wind = ctx.createBufferSource(); wind.buffer = buffer; wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    wind.connect(this.windFilter); this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master); wind.start();
  }

  update(s, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const power = flying && s.fuel > 0 ? s.throttle : 0;
    const rpm = 52 + power * 118 + s.speed * 0.25;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + power * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.035 + power * 0.075, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + s.speed * 13, t, 0.15);
    this.windGain.gain.setTargetAtTime(this.muted || !flying ? 0 : Math.min(0.11, s.speed * 0.0013), t, 0.2);
    if (flying && s.stalled && t > this.stallBeepAt) {
      this.stallBeepAt = t + 0.55;
      this.tone(880, 0.11, 'square', 0.045);
    }
  }

  tone(freq, dur, type = 'sine', gain = 0.09, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master); osc.start(t); osc.stop(t + dur + 0.02);
  }

  noiseBurst(dur, gain, freq) {
    if (!this.ctx || this.muted) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + dur);
  }

  ring() { [784, 988, 1319].forEach((f, i) => this.tone(f, 0.32, 'sine', 0.085, i * 0.07)); }
  clip() { this.tone(220, 0.18, 'triangle', 0.09); this.noiseBurst(0.15, 0.06, 900); }
  bounce() { this.noiseBurst(0.22, 0.14, 500); this.tone(140, 0.2, 'sine', 0.1); }
  landed() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.09, i * 0.13)); }
  crashed() { this.noiseBurst(0.9, 0.32, 320); this.tone(58, 0.9, 'sine', 0.2); }
  click() { this.tone(660, 0.07, 'triangle', 0.05); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
