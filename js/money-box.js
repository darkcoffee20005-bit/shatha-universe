/**
 * Money box: a small box at the end of the surprise. Opening it throws
 * banknotes everywhere, they pile up on the screen, then a short line shows.
 * Tapping the screen throws more. Texts come from CELEBRATION.moneyBox.
 */
import { $, h, prefersReducedMotion } from './utils.js';

const NOTES = [
  { value: '50,000', dark: '#2F6B4F', light: '#BFE3C8' },
  { value: '25,000', dark: '#9A3F63', light: '#F6C9D8' },
  { value: '100,000', dark: '#5A4596', light: '#D9CDF7' },
  { value: '10,000', dark: '#8A6420', light: '#F3DFA6' },
];
const W = 116;
const H = 54;

export function createMoneyBox(ctx, texts) {
  const box = $('#money-box');
  const block = $('#money-block');
  const overlay = $('#money-rain');
  if (!texts.text) { block.remove(); overlay.remove(); return { reset() {}, stop() {} }; }

  const canvas = $('canvas', overlay);
  const g = canvas.getContext?.('2d');
  const card = $('#money-card');
  const again = $('#money-again');
  const close = $('#money-close');
  const pile = document.createElement('canvas');
  const pg = pile.getContext?.('2d');
  let sprites = [];
  let bills = [];
  let heights = [];
  let lift = 1;
  let cap = 0; // how high the pile may grow, as a share of the screen
  let dpr = 1;
  let w = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let timer = 0;

  $('#money-hint').textContent = texts.hint;
  box.setAttribute('aria-label', texts.hint);
  $('#money-text').textContent = texts.text;
  if (texts.photo) {
    const img = h('img', { class: 'money-card__photo', src: texts.photo, alt: texts.photoAlt, decoding: 'async' });
    img.addEventListener('error', () => img.remove(), { once: true });
    card.prepend(img);
  }
  again.textContent = texts.again;
  close.textContent = texts.close;

  /** One banknote, drawn once and reused. */
  function drawNote({ value, dark, light }) {
    const c = document.createElement('canvas');
    c.width = W * dpr;
    c.height = H * dpr;
    const s = c.getContext('2d');
    s.scale(dpr, dpr);
    s.fillStyle = light;
    s.fillRect(0, 0, W, H);
    s.strokeStyle = dark;
    s.lineWidth = 1.2;
    s.strokeRect(3.5, 3.5, W - 7, H - 7);
    s.globalAlpha = 0.25;
    for (let r = 8; r < 46; r += 5) { s.beginPath(); s.arc(W / 2, H / 2, r, 0, Math.PI * 2); s.save(); s.clip(); s.stroke(); s.restore(); }
    s.globalAlpha = 1;
    s.fillStyle = dark;
    s.beginPath();
    s.arc(W / 2, H / 2, 15, 0, Math.PI * 2);
    s.fill();
    s.fillStyle = light;
    s.beginPath();
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      s.lineTo(W / 2 + 16 * Math.sin(a) ** 3 * 0.55, H / 2 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.55);
    }
    s.fill();
    s.fillStyle = dark;
    s.font = '600 10px "IBM Plex Sans Arabic", sans-serif';
    s.textBaseline = 'middle';
    s.textAlign = 'left';
    s.fillText(value, 7, 13);
    s.textAlign = 'right';
    s.fillText(value, W - 7, H - 12);
    s.font = '500 8px "IBM Plex Sans Arabic", sans-serif';
    s.fillText(ctx.config.herName, W - 8, 13);
    return c;
  }

  function setup() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    height = window.innerHeight;
    for (const c of [canvas, pile]) { c.width = w * dpr; c.height = height * dpr; }
    sprites = NOTES.map(drawNote);
    heights = new Array(Math.ceil(w / 24)).fill(0);
    bills = [];
  }

  const rand = (a, b) => a + Math.random() * (b - a);
  function note(x, y, vx, vy, wait = 0) {
    return { x, y, vx, vy, wait, turn: rand(0, 6.28), spin: rand(-2.5, 2.5), flip: rand(0, 6.28), flipV: rand(3, 8), size: rand(0.8, 1.15), sprite: sprites[(Math.random() * sprites.length) | 0] };
  }
  function burst(x, y, count, power) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(-Math.PI * 0.92, -Math.PI * 0.08);
      const speed = rand(0.35, 1) * power;
      bills.push(note(x, y, Math.cos(angle) * speed * 0.7, Math.sin(angle) * speed));
    }
  }

  function stamp(target, b, squash) {
    const cos = Math.cos(b.turn);
    const sin = Math.sin(b.turn);
    const k = dpr * b.size;
    target.setTransform(cos * k, sin * k, -sin * k * squash, cos * k * squash, b.x * dpr, b.y * dpr);
    target.drawImage(b.sprite, -W / 2, -H / 2, W, H);
  }

  /** Lay a note on the pile. The pile stops growing at `cap`. */
  function settle(b) {
    const col = Math.max(0, Math.min(heights.length - 1, (b.x / 24) | 0));
    b.turn = rand(-0.6, 0.6) + (Math.random() < 0.5 ? Math.PI : 0);
    b.y = height - heights[col] - rand(0, 16);
    stamp(pg, b, rand(0.6, 1));
    for (let i = Math.max(0, col - 2); i <= Math.min(heights.length - 1, col + 2); i += 1) {
      heights[i] = Math.min(heights[i] + lift, height * cap);
    }
  }

  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(pile, 0, 0);
    bills = bills.filter((b) => {
      if (b.wait > 0) { b.wait -= dt; return true; }
      b.vy += (580 - 2.2 * b.vy) * dt;
      b.vx -= 1.4 * b.vx * dt;
      b.flip += b.flipV * dt;
      b.turn += b.spin * dt;
      b.x += (b.vx + Math.sin(b.flip) * 45) * dt;
      b.y += b.vy * dt;
      if (b.x < 0 || b.x > w) { b.x = Math.max(0, Math.min(w, b.x)); b.vx *= -0.5; }
      const col = Math.max(0, Math.min(heights.length - 1, (b.x / 24) | 0));
      if (b.vy > 0 && b.y >= height - heights[col] - 8) { settle(b); return false; }
      const face = Math.cos(b.flip);
      stamp(g, b, Math.abs(face) < 0.12 ? 0.12 : face);
      return true;
    });
    frame = bills.length ? requestAnimationFrame(draw) : 0;
    if (!frame) { // nothing in the air: leave the pile on screen
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.drawImage(pile, 0, 0);
    }
  }
  const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); } };

  function showCard() {
    card.hidden = false;
    close.focus({ preventScroll: true });
    ctx.announce(texts.text);
  }

  /** `more`: keep the pile and throw new notes on top of it, higher each time. */
  function pour(more = false) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    card.hidden = true;
    overlay.hidden = false;
    document.documentElement.classList.add('is-money');
    if (more) cap = Math.min(cap + 0.18, 0.96);
    else { setup(); cap = 0.46; }
    const total = Math.round(Math.min(480, 130 + w * 0.36));
    lift = (height * (more ? 0.22 : 0.44) * w) / (total * 120);
    ctx.sound.chime(4);
    if (!g || prefersReducedMotion()) {
      if (g) {
        for (let i = 0; i < total; i += 1) settle(note(rand(0, w), 0, 0, 0));
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(pile, 0, 0);
      }
      showCard();
      return;
    }
    const from = box.getBoundingClientRect();
    const falling = Math.round(total * 0.7);
    if (more) burst(w / 2, height * 0.45, total - falling, 1500);
    else burst(from.left + from.width / 2, Math.min(from.top + from.height / 2, height - 20), total - falling, 2100);
    for (let i = 0; i < falling; i += 1) bills.push(note(rand(0, w), -40, rand(-40, 40), rand(60, 260), 0.7 + (i / falling) * 4.3));
    run();
    timer = setTimeout(showCard, 4600);
  }

  function stop() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    bills = [];
    overlay.hidden = true;
    card.hidden = true;
    document.documentElement.classList.remove('is-money');
  }

  box.addEventListener('click', () => {
    if (box.classList.contains('is-open')) { pour(); return; }
    box.classList.add('is-open');
    timer = setTimeout(() => pour(), prefersReducedMotion() ? 0 : 380);
  });
  again.addEventListener('click', () => pour(true));
  close.addEventListener('click', () => { stop(); box.focus({ preventScroll: true }); });
  overlay.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target.closest('button') || prefersReducedMotion() || bills.length > 500) return;
    burst(e.clientX, e.clientY, 12, 900);
    run();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !overlay.hidden) stop(); });

  return { stop, reset() { stop(); box.classList.remove('is-open'); } };
}
