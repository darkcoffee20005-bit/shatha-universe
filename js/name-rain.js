/**
 * Name rain: glowing letters fall like rain, then gather into short words
 * and finally a heart. Plays once per visit after midnight; tap to skip.
 * Words come from CELEBRATION.rain in js/data.js.
 */
import { $, prefersReducedMotion } from './utils.js';

const GLYPHS = [...'شذىاي2027✦♥حبگلب'];
const PINKS = ['#FF9EC4', '#FFC6E1', '#FF6FA9', '#CDB3FF'];
const DOTS = 900;

export function createNameRain(words) {
  const box = $('#name-rain');
  const canvas = $('canvas', box);
  const g = canvas.getContext?.('2d');
  let frame = 0;
  let finish = null;
  let leaving = 0;

  /** Where the dots must stand to spell `word` (or draw a heart). */
  function targetsFor(word, w, height) {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = height;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.fillStyle = '#fff';
    if (word === '♥') {
      const s = Math.min(w, height) * 0.021;
      o.beginPath();
      for (let a = 0; a <= Math.PI * 2; a += 0.05) {
        o.lineTo(w / 2 + 16 * Math.sin(a) ** 3 * s,
          height * 0.46 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s);
      }
      o.fill();
    } else {
      const font = (px) => `600 ${px}px "IBM Plex Sans Arabic", sans-serif`;
      o.font = font(100);
      const size = Math.min((100 * w * 0.82) / o.measureText(word).width, height * 0.34, 260);
      o.font = font(size);
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.fillText(word, w / 2, height * 0.45);
    }
    const data = o.getImageData(0, 0, w, height).data;
    const all = [];
    for (let y = 0; y < height; y += 3) {
      for (let x = 0; x < w; x += 3) if (data[(y * w + x) * 4 + 3] > 128) all.push([x, y]);
    }
    for (let i = all.length - 1; i > 0; i -= 1) {
      const j = (Math.random() * (i + 1)) | 0;
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  }

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(leaving);
    frame = 0;
    box.hidden = true;
    box.classList.remove('is-leaving');
    const done = finish;
    finish = null;
    done?.();
  }

  // Keep taps away from the fireworks underneath.
  box.addEventListener('pointerdown', (e) => e.stopPropagation());
  box.addEventListener('click', stop);

  async function play(list) {
    if (!g || !list.length || prefersReducedMotion()) return;
    stop();
    box.hidden = false;
    const played = new Promise((resolve) => { finish = resolve; });
    try { await document.fonts?.load('600 100px "IBM Plex Sans Arabic"', list.join('')); } catch { /* system font */ }
    if (!finish) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = height * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const COL = 20;
    const drops = Array.from({ length: Math.ceil(w / COL) * 3 }, () => ({ y: Math.random() * -height, v: 110 + Math.random() * 170 }));
    const dots = Array.from({ length: DOTS }, (_, i) => ({ x: Math.random() * w, y: -Math.random() * height, tx: 0, ty: 0, c: PINKS[i % PINKS.length] }));
    const shapes = list.map((word) => targetsFor(word, w, height));
    const hold = list.map((word) => (word === '♥' ? 2200 : [...word].length === 1 ? 800 : 1500));
    let step = -1;
    let next = 500;
    const start = performance.now();
    let last = start;

    const draw = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const time = now - start;
      if (time >= next) {
        step += 1;
        if (step >= list.length) { stop(); return; }
        if (step === list.length - 1) leaving = setTimeout(() => box.classList.add('is-leaving'), hold[step] - 500);
        next = time + hold[step];
        const points = shapes[step];
        dots.forEach((d, i) => { [d.tx, d.ty] = points[i % points.length] ?? [w / 2, height / 2]; });
      }

      g.globalAlpha = 1;
      g.fillStyle = 'rgba(8,11,29,0.13)';
      g.fillRect(0, 0, w, height);

      g.font = '15px "IBM Plex Sans Arabic", sans-serif';
      g.fillStyle = '#FF6FA9';
      g.globalAlpha = 0.42;
      drops.forEach((d, i) => {
        d.y += d.v * dt;
        if (d.y > height + 20) d.y = -20 - Math.random() * 160;
        g.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], (i % Math.ceil(w / COL)) * COL, d.y);
      });

      g.globalAlpha = 1;
      const pull = 1 - Math.exp(-dt * 8);
      const beat = list[step] === '♥' ? 1 + Math.max(0, Math.sin(time / 130)) * 0.05 : 1;
      for (const d of dots) {
        if (step < 0) d.y += 420 * dt;
        else {
          d.x += (w / 2 + (d.tx - w / 2) * beat - d.x) * pull;
          d.y += (height * 0.45 + (d.ty - height * 0.45) * beat - d.y) * pull;
        }
        g.fillStyle = d.c;
        g.fillRect(d.x - 1.3, d.y - 1.3, 2.6, 2.6);
      }
      frame = requestAnimationFrame(draw);
    };
    g.fillStyle = '#080B1D';
    g.fillRect(0, 0, w, height);
    frame = requestAnimationFrame(draw);
    await played;
  }

  return {
    /** `live`: she just watched the last ten seconds, so skip 3 2 1. */
    play: (live) => play(live ? words.filter((x) => !/^[0-9]$/.test(x)) : words),
    stop,
  };
}
