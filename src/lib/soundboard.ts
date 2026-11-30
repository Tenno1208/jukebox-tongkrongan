export type SoundEffectType = 'airhorn' | 'badumtss' | 'cricket' | 'sad';

export function playSoundEffect(type: SoundEffectType) {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();
  const now = ctx.currentTime;

  if (type === 'airhorn') {
    // Suara klakson DJ Airhorn (3 kali ketukan khas)
    const offsets = [0, 0.16, 0.32];
    const durations = [0.12, 0.12, 0.55];
    const freqs = [466.16, 587.33, 698.46]; // Chord Bb Major

    offsets.forEach((offset, idx) => {
      freqs.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(
          freq * 0.96,
          now + offset + durations[idx]
        );

        gain.gain.setValueAtTime(0.14, now + offset);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          now + offset + durations[idx]
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + durations[idx]);
      });
    });
  } else if (type === 'badumtss') {
    // Ba-Dum (2 tom drum) + Tss (simbal noise)
    [0, 0.16].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 150 : 115, now + offset);
      osc.frequency.exponentialRampToValueAtTime(45, now + offset + 0.14);

      gain.gain.setValueAtTime(0.4, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });

    // Simbal Tss
    const bufferSize = ctx.sampleRate * 0.6;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5000;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now + 0.32);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now + 0.32);
  } else if (type === 'cricket') {
    // Suara jangkrik saat jokes garing
    [0, 0.45].forEach((burst) => {
      for (let i = 0; i < 4; i++) {
        const start = now + burst + i * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4300, start);

        gain.gain.setValueAtTime(0.15, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.04);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.045);
      }
    });
  } else if (type === 'sad') {
    // Sad Trombone (Womp womp womp womppp)
    const notes = [293.66, 277.18, 261.63, 246.94];
    notes.forEach((freq, i) => {
      const start = now + i * 0.35;
      const dur = i === 3 ? 0.9 : 0.3;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      if (i === 3) {
        osc.frequency.linearRampToValueAtTime(freq - 14, start + dur);
      }

      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    });
  }
}