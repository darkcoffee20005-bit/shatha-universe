/**
 * Photo heart: the memory photos fly in and build a heart that sways in 3D.
 * Drag it sideways to turn it. Uses every photo found in MEMORIES.
 */
import { h, prefersReducedMotion } from './utils.js';

const SHAPE = [
  '.XX...XX.',
  'XXXX.XXXX',
  'XXXXXXXXX',
  'XXXXXXXXX',
  '.XXXXXXX.',
  '..XXXXX..',
  '...XXX...',
  '....X....',
];
const COLS = SHAPE[0].length;
const ROWS = SHAPE.length;

export function createPhotoHeart(box, photos) {
  const stage = h('div', { class: 'photo-heart__stage' });
  let n = 0;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const x = ((c + 0.5) / COLS - 0.5) * 2.45;
      const y = 1.2 - ((r + 0.5) / ROWS) * 2.25;
      if (SHAPE[r][c] !== 'X') continue;
      const tile = h('span', {
        class: 'photo-heart__tile',
        style: {
          '--x': c - (COLS - 1) / 2,
          '--y': r - (ROWS - 1) / 2,
          '--z': `${Math.round(Math.max(0, 1.2 - x * x - y * y) * 38)}px`,
          '--fx': `${Math.round((Math.random() - 0.5) * 900)}px`,
          '--fy': `${Math.round((Math.random() - 0.5) * 900)}px`,
          '--d': `${(Math.random() * 0.9).toFixed(2)}s`,
        },
      });
      const img = h('img', { src: photos[(n * 2 + r) % photos.length], alt: '', decoding: 'async', draggable: 'false' });
      img.addEventListener('error', () => tile.remove(), { once: true });
      tile.append(img);
      stage.append(tile);
      n += 1;
    }
  }
  box.replaceChildren(stage);

  let drag = null;
  box.addEventListener('pointerdown', (e) => { e.stopPropagation(); drag = e.clientX; box.classList.add('is-dragging'); });
  window.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    stage.style.setProperty('--turn', `${Math.max(-65, Math.min(65, (e.clientX - drag) * 0.5))}deg`);
  });
  const release = () => { drag = null; box.classList.remove('is-dragging'); stage.style.setProperty('--turn', '0deg'); };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  const show = () => box.classList.add('is-built');
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) show();
  else {
    new IntersectionObserver((entries) => entries.forEach((e) => box.classList.toggle('is-built', e.isIntersecting)), { threshold: 0.25 }).observe(box);
  }
}
