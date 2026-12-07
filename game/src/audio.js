// All sound is synthesized with WebAudio: short bleeps and filtered noise, no audio files.
// The context is created on the first user gesture, so browsers never block it.
export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, slideTo) {
    if (!ensure() || !context) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + dur);
      gain.gain.setValueAtTime(0.6, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + dur);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  function noise(dur, filterFreq) {
    if (!ensure() || !context) return;
    try {
      const length = Math.floor(context.sampleRate * dur);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = context.createGain();
      gain.gain.value = 0.9;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
    } catch {
      // See above.
    }
  }

  return {
    /** A soft boot tap when the ball is kicked. */
    kick(power) {
      tone(140 + power * 120, 0.09, 'sine', 60);
      noise(0.06, 900);
    },
    /** A short tick for a pass. */
    pass() {
      tone(520, 0.06, 'triangle', 380);
    },
    /** The referee's whistle: two blasts, or one long one for full time. */
    whistle(long) {
      tone(2350, long ? 0.9 : 0.28, 'square');
      if (!long) setTimeout(() => tone(2350, 0.28, 'square'), 320);
    },
    /** The crowd roars: a swell of noise, then a happy little arpeggio. */
    cheer() {
      noise(1.4, 700);
      setTimeout(() => tone(523, 0.18, 'triangle'), 120);
      setTimeout(() => tone(659, 0.18, 'triangle'), 280);
      setTimeout(() => tone(784, 0.3, 'triangle'), 440);
    },
    /** A dull thud when the ball hits a post. */
    post() {
      tone(220, 0.16, 'square', 110);
    },
  };
}
