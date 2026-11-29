// WebAudio synth: every sound is built from oscillators and filtered noise, so the game
// ships no audio files. The context is created on the first user gesture (browsers block
// audio before one); every play call is safe before that and simply does nothing.

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let noiseBuffer = null;
  let muted = false;
  let musicOn = false;
  let musicTimer = 0;
  let nextNoteTime = 0;
  let stepIndex = 0;

  // A slow dusk groove: a bass line and a plucked answer, one bar of eight eighth-notes.
  const BASS = [110, 0, 110, 0, 130.81, 0, 98, 0];
  const PLUCK = [440, 0, 523.25, 659.25, 0, 523.25, 392, 0];
  const STEP_SECONDS = 0.21;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, volume, slideTo, when = 0) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, volume, filterFreq, slideTo, when = 0) {
    if (!context || muted || !noiseBuffer) return;
    const t0 = context.currentTime + when;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    filter.Q.value = 1.1;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + dur + 0.02);
  }

  function musicStep() {
    if (!context || muted || !musicOn) return;
    while (nextNoteTime < context.currentTime + 0.25) {
      const bass = BASS[stepIndex % BASS.length];
      const pluck = PLUCK[stepIndex % PLUCK.length];
      if (bass) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'triangle';
        osc.frequency.value = bass;
        gain.gain.setValueAtTime(0.5, nextNoteTime);
        gain.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + STEP_SECONDS * 0.95);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(nextNoteTime);
        osc.stop(nextNoteTime + STEP_SECONDS);
      }
      if (pluck) {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.value = pluck;
        gain.gain.setValueAtTime(0.22, nextNoteTime);
        gain.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + STEP_SECONDS * 0.8);
        osc.connect(gain);
        gain.connect(musicGain);
        osc.start(nextNoteTime);
        osc.stop(nextNoteTime + STEP_SECONDS);
      }
      nextNoteTime += STEP_SECONDS;
      stepIndex += 1;
    }
  }

  return {
    /** Call from any user gesture; unlocks audio and starts the music. */
    unlock() {
      if (!ensure()) return;
      if (!musicOn) {
        musicOn = true;
        nextNoteTime = context.currentTime + 0.05;
        stepIndex = 0;
        if (!musicTimer) musicTimer = window.setInterval(musicStep, 90);
      }
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.9;
    },
    isMuted() {
      return muted;
    },
    punch() { noise(0.09, 0.5, 900, 300); tone(180, 0.08, 'sine', 0.5, 70); },
    kick() { noise(0.14, 0.6, 500, 140); tone(120, 0.14, 'sine', 0.7, 45); },
    block() { tone(1250, 0.05, 'square', 0.16, 900); noise(0.05, 0.25, 3200, 2400); },
    whiff() { noise(0.08, 0.18, 1600, 500); },
    jump() { noise(0.16, 0.2, 700, 2400); },
    special() { tone(220, 0.3, 'sawtooth', 0.3, 880); noise(0.25, 0.3, 1200, 3600); },
    hit() { tone(90, 0.12, 'sine', 0.6, 50); },
    ko() { tone(70, 0.7, 'sine', 0.9, 28); noise(0.6, 0.7, 300, 60); },
    bell() { tone(1174, 0.5, 'sine', 0.35); tone(1760, 0.4, 'sine', 0.2, undefined, 0.02); },
    click() { tone(660, 0.06, 'sine', 0.25); },
    roundWin() { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.22, 'triangle', 0.3, undefined, i * 0.12)); },
  };
}
