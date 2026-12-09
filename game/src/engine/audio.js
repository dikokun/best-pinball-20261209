// The machine's sound: a small synth, generated in the browser, with no audio files.

/** Create the sound engine. `muted` can be flipped at runtime. */
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noiseBuffer = null;

  /** Make sure the audio context exists, and is running. */
  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.55;
    // One gentle compressor, so a bumper storm never clips.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master.connect(comp);
    comp.connect(ctx.destination);
    // A second of white noise, reused by every percussive voice.
    const length = Math.floor(ctx.sampleRate * 1);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /** A tone with an exponential decay: the basis of every metallic voice. */
  function tone(freq, { start = 0, length = 0.18, gain = 0.2, type = 'triangle', bend = 0, detune = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (bend) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * bend), t0 + length);
    osc.detune.value = detune;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(env);
    env.connect(master);
    osc.start(t0);
    osc.stop(t0 + length + 0.02);
  }

  /** A burst of filtered noise: the knock and clatter under the tones. */
  function noise({ start = 0, length = 0.12, gain = 0.2, freq = 1800, q = 1.2, type = 'bandpass' } = {}) {
    if (!ctx || !noiseBuffer) return;
    const t0 = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(t0);
    src.stop(t0 + length + 0.02);
  }

  /** Play the voice named `name`; `power` (0..1) scales it, so a soft hit is a soft noise. */
  function play(name, power = 1) {
    if (muted) return;
    if (!ensure()) return;
    const p = Math.max(0.15, Math.min(1.4, power));
    switch (name) {
      case 'flipper':
        noise({ length: 0.05, gain: 0.1 * p, freq: 2600, q: 2.4 });
        tone(180, { length: 0.07, gain: 0.09 * p, type: 'square', bend: 0.7 });
        break;
      case 'bumper':
        tone(520, { length: 0.14, gain: 0.14 * p, type: 'square', bend: 1.6 });
        tone(780, { length: 0.1, gain: 0.08 * p, type: 'triangle', bend: 1.4, detune: 8 });
        noise({ length: 0.06, gain: 0.09 * p, freq: 3200, q: 1.6 });
        break;
      case 'sling':
        noise({ length: 0.07, gain: 0.1 * p, freq: 1400, q: 1.1 });
        tone(300, { length: 0.08, gain: 0.07 * p, type: 'sawtooth', bend: 0.8 });
        break;
      case 'target':
        tone(660, { length: 0.1, gain: 0.11 * p, type: 'square', bend: 0.55 });
        noise({ length: 0.09, gain: 0.07 * p, freq: 2200 });
        break;
      case 'standup':
        tone(880, { length: 0.12, gain: 0.1 * p, type: 'triangle', bend: 1.25 });
        tone(1320, { length: 0.09, gain: 0.05 * p, type: 'sine', detune: 6 });
        break;
      case 'ramp':
        // A rising arpeggio: the sound of a shot going somewhere.
        tone(440, { length: 0.1, gain: 0.1 * p, type: 'triangle' });
        tone(660, { start: 0.07, length: 0.1, gain: 0.09 * p, type: 'triangle' });
        tone(880, { start: 0.14, length: 0.16, gain: 0.08 * p, type: 'triangle' });
        break;
      case 'saucer':
        tone(240, { length: 0.3, gain: 0.13 * p, type: 'sawtooth', bend: 3.2 });
        noise({ length: 0.26, gain: 0.06 * p, freq: 900, q: 0.8 });
        break;
      case 'launch':
        noise({ length: 0.24, gain: 0.12 * p, freq: 700, q: 0.7, type: 'lowpass' });
        tone(140, { length: 0.22, gain: 0.1 * p, type: 'sawtooth', bend: 2.4 });
        break;
      case 'drain':
        tone(200, { length: 0.5, gain: 0.14 * p, type: 'sine', bend: 0.32 });
        noise({ length: 0.4, gain: 0.06 * p, freq: 400, q: 0.6, type: 'lowpass' });
        break;
      case 'jackpot':
        // A short fanfare that resolves upward, so the biggest shot sounds like it.
        [523, 659, 784, 1046].forEach((f, i) => {
          tone(f, { start: i * 0.085, length: 0.22, gain: 0.13 * p, type: 'square' });
          tone(f * 2, { start: i * 0.085, length: 0.16, gain: 0.05 * p, type: 'triangle' });
        });
        noise({ start: 0.3, length: 0.4, gain: 0.05 * p, freq: 4000, q: 1.2 });
        break;
      case 'start':
        [392, 523, 659].forEach((f, i) => tone(f, { start: i * 0.11, length: 0.3, gain: 0.12 * p, type: 'triangle' }));
        break;
      case 'over':
        [523, 440, 349, 262].forEach((f, i) => tone(f, { start: i * 0.16, length: 0.4, gain: 0.13 * p, type: 'triangle' }));
        break;
      default:
        break;
    }
  }

  return {
    play,
    /** Start the context on a user gesture, which the browser requires. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = Boolean(value);
      if (master) master.gain.value = muted ? 0 : 0.55;
    },
    toggle() {
      this.setMuted(!muted);
      return muted;
    },
  };
}
