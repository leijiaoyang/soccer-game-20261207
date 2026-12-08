// Every sound is synthesised with WebAudio: no audio files, nothing loaded
// over the network. A low crowd murmur runs under play; kicks thump, the
// whistle blows at kickoff and full time, and the crowd roars on a goal.
export function createAudio() {
  let ctx = null;
  let master = null;
  let murmur = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function noiseBuffer(seconds) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startMurmur() {
    if (!ctx || murmur) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    murmur = { src, gain };
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startMurmur();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    kick(power) {
      tone(140 + power * 60, 0.12, 'sine', 0.25 + power * 0.35, 55);
    },
    bounce() {
      tone(95, 0.07, 'sine', 0.12, 60);
    },
    click() {
      tone(660, 0.05, 'square', 0.08);
    },
    whistle(blasts) {
      if (!ensure()) return;
      for (let i = 0; i < blasts; i++) {
        const t = ctx.currentTime + i * 0.35;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2150, t + 0.09);
        osc.frequency.setValueAtTime(2350, t + 0.18);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
        g.gain.setValueAtTime(0.14, t + 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(g);
        g.connect(master);
        osc.start(t);
        osc.stop(t + 0.32);
      }
    },
    cheer() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2.2);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.06, t + 2.0);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t);
      src.stop(t + 2.2);
      tone(523, 0.5, 'triangle', 0.1, 784);
      tone(659, 0.5, 'triangle', 0.08, 988);
    },
  };
}
