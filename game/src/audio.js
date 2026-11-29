// Synthesised sound, no audio files: every effect is an oscillator and a
// noise burst through the Web Audio API, so the game loads nothing over the
// network. The bank stays silent until the first user gesture (the browser's
// autoplay rule) and never throws when audio is unavailable.

export function createSoundBank() {
  let context = null;
  let enabled = true;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.32;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (ctx === null || !enabled || master === null) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  function noise(duration, volume, lowpass) {
    const ctx = ensure();
    if (ctx === null || !enabled || master === null) return;
    try {
      const now = ctx.currentTime;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  return {
    unlock,
    setEnabled(value) { enabled = value; },
    isEnabled() { return enabled; },
    jab() { noise(0.07, 0.5, 2400); tone(190, 0.07, 'square', 0.16, 90); },
    kick() { noise(0.1, 0.65, 1600); tone(130, 0.11, 'square', 0.22, 55); },
    heavy() { noise(0.16, 0.8, 1100); tone(95, 0.18, 'sawtooth', 0.3, 40); },
    block() { tone(620, 0.06, 'triangle', 0.25, 480); noise(0.05, 0.3, 5200); },
    whiff() { noise(0.09, 0.25, 3000); },
    jump() { tone(280, 0.12, 'sine', 0.12, 520); },
    fireball() { noise(0.22, 0.5, 1800); tone(320, 0.22, 'sawtooth', 0.16, 90); },
    ko() { noise(0.5, 0.9, 700); tone(70, 0.5, 'sawtooth', 0.4, 28); },
    bell() { tone(880, 0.5, 'sine', 0.3); tone(1320, 0.4, 'sine', 0.18); },
    round() { tone(660, 0.18, 'square', 0.22); tone(990, 0.3, 'square', 0.22); },
  };
}
