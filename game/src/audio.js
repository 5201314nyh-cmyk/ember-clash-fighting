// All sound is synthesised with WebAudio — no audio files, no network.
// A tiny synth: short envelopes over oscillators and filtered noise.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx !== null) return ctx;
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (AC === undefined) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const now = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, ac.currentTime);
    if (slideTo !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), ac.currentTime + dur);
    filter.Q.value = 0.9;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      const ac = ensure();
      if (ac !== null && ac.state === 'suspended') ac.resume();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    jab() {
      noise(0.07, 0.5, 900, 300);
      tone(180, 0.08, 'sine', 0.4, 70);
    },
    heavy() {
      noise(0.14, 0.7, 500, 120);
      tone(120, 0.16, 'sine', 0.6, 45);
    },
    block() {
      tone(1400, 0.06, 'square', 0.16, 900);
      noise(0.05, 0.25, 2600, 1800);
    },
    jump() {
      noise(0.12, 0.18, 700, 1800);
    },
    special() {
      tone(520, 0.22, 'sawtooth', 0.28, 1400);
      noise(0.2, 0.3, 1600, 3200);
    },
    hit() {
      tone(90, 0.12, 'sine', 0.55, 40);
    },
    ko() {
      tone(70, 0.7, 'sine', 0.8, 30);
      noise(0.5, 0.5, 300, 60);
      tone(55, 0.8, 'triangle', 0.5, 28);
    },
    bell() {
      tone(1180, 0.5, 'sine', 0.35);
      tone(1760, 0.4, 'sine', 0.18);
    },
    ui() {
      tone(660, 0.07, 'sine', 0.25, 880);
    },
  };
}
