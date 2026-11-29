// audio.js — tiny procedural sound effects (WebAudio, no audio files).
// Everything is synthesised at runtime, so the game loads nothing.

let ctx = null;
let muted = false;

function ac() {
  try {
    if (!ctx) ctx = new (window.AudioContext ?? window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function setMuted(m) {
  muted = m;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch {
    /* headless or blocked audio: silence is fine */
  }
}

function noise(dur, vol = 0.2, lowpass = 1200) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch {
    /* silence is fine */
  }
}

export const sfx = {
  place() {
    tone(520, 0.07, 'triangle', 0.1, 660);
  },
  snap() {
    tone(180, 0.09, 'square', 0.08, 120);
    noise(0.08, 0.08, 900);
  },
  break() {
    noise(0.16, 0.16, 700);
  },
  boom() {
    tone(90, 0.5, 'sine', 0.28, 35);
    noise(0.45, 0.3, 500);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 110);
    });
  },
  gust() {
    noise(0.5, 0.1, 2400);
  },
  splash() {
    noise(0.25, 0.1, 800);
  },
};
