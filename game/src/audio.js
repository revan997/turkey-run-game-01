// Sound, synthesized with WebAudio only: no audio files, no network. The AudioContext is
// created (and resumed) only from a user gesture, through unlock(); every sound is a no-op
// until then, so the game stays silent on a page that was never touched.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  /** A banjo-ish pluck loop, quiet and pentatonic, one short note per step. */
  const MUSIC_NOTES = [262, 330, 392, 494, 392, 330, 294, 392, 330, 262, 220, 262];
  const MUSIC_STEP_MS = 210;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass === undefined) return false;
    context = new AudioContextClass();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    return true;
  }

  function tone(frequency, duration, type, volume, delay, slideTo) {
    if (context === null || master === null) return;
    const start = context.currentTime + (delay || 0);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function thud() {
    if (context === null || master === null) return;
    const start = context.currentTime;
    const length = Math.floor(context.sampleRate * 0.18);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.6, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  function pluckNote() {
    if (context === null) return;
    const frequency = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
    musicStep += 1;
    tone(frequency, 0.22, 'triangle', 0.07, 0);
    tone(frequency * 2, 0.1, 'sine', 0.03, 0);
  }

  function startMusic() {
    if (musicTimer !== null || !ensure()) return;
    musicTimer = window.setInterval(pluckNote, MUSIC_STEP_MS);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    /** Call from a key or pointer gesture: builds the context and resumes it. */
    unlock() {
      ensure();
    },
    /** Three quick gobbles when the run starts. */
    gobble() {
      if (!ensure()) return;
      for (let index = 0; index < 3; index += 1) {
        tone(520, 0.07, 'square', 0.12, index * 0.11);
        tone(380, 0.09, 'square', 0.12, index * 0.11 + 0.07);
      }
    },
    /** A springy boing for a jump. */
    jump() {
      if (!ensure()) return;
      tone(280, 0.16, 'sine', 0.18, 0, 640);
    },
    /** A bright two-note ding for a corn cob. */
    corn() {
      if (!ensure()) return;
      tone(880, 0.09, 'sine', 0.16, 0);
      tone(1318, 0.14, 'sine', 0.16, 0.07);
    },
    /** A low thud for taking a hit. */
    hit() {
      if (!ensure()) return;
      thud();
      tone(120, 0.2, 'sawtooth', 0.14, 0, 70);
    },
    /** A falling sting for getting caught. */
    caught() {
      if (!ensure()) return;
      tone(392, 0.22, 'sawtooth', 0.14, 0);
      tone(311, 0.22, 'sawtooth', 0.14, 0.2);
      tone(233, 0.5, 'sawtooth', 0.14, 0.4);
    },
    /** A rising fanfare for escaping. */
    escaped() {
      if (!ensure()) return;
      const notes = [523, 659, 784, 1047];
      for (let index = 0; index < notes.length; index += 1) {
        tone(notes[index], 0.22, 'triangle', 0.18, index * 0.14);
      }
      tone(1319, 0.5, 'triangle', 0.18, 0.56);
    },
    /** A short chime when the stage changes. */
    stage() {
      if (!ensure()) return;
      tone(659, 0.12, 'triangle', 0.14, 0);
      tone(988, 0.2, 'triangle', 0.14, 0.1);
    },
    /** Flip the mute; returns the new muted state. */
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    muted() {
      return muted;
    },
    startMusic,
    stopMusic,
  };
}
