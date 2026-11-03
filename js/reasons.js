/**
 * Planet of "Why I love you".
 * One big glowing heart: each tap answers "ليش تحبني؟" with a reason she
 * hasn't seen yet (random order, no repeats until all are seen). A small
 * constellation of dots lights up as reasons are discovered.
 */
import { $, fill, h, prefersReducedMotion } from './utils.js';
import { burstFrom } from './fx.js';
import { showCompletion } from './ui.js';

const HEART_COLORS = ['#FFC6E1', '#FF9EC4', '#FFF3C4', '#FFFFFF'];

export function createReasons(ctx) {
  const { store, t, num, config } = ctx;
  const reasons = config.reasons;
  const ids = reasons.map((_, i) => `reason-${i + 1}`);
  const askBtn = $('#reasons-ask');
  const askLabel = $('#reasons-ask-label');
  const card = $('#reason-card');
  const label = $('#reason-label');
  const text = $('#reason-text');
  const sky = $('#reasons-sky');
  const progress = $('#reasons-progress');
  const completion = $('#reasons-complete');
  let lastIndex = -1;

  const dots = ids.map(() => {
    const dot = h('li', { class: 'reasons__dot' });
    sky.append(dot);
    return dot;
  });

  /** Next reason: a random unseen one; once all are seen, any but the last shown. */
  function pickIndex() {
    const seen = new Set(store.get().seenReasons);
    const unseen = ids.map((id, i) => (seen.has(id) ? -1 : i)).filter((i) => i >= 0);
    const pool = unseen.length ? unseen : ids.map((_, i) => i).filter((i) => i !== lastIndex || ids.length === 1);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function ask() {
    if (!reasons.length) return;
    const index = pickIndex();
    lastIndex = index;

    label.textContent = fill(t('reasonLabel'), { n: num(index + 1), total: num(reasons.length) });
    text.textContent = reasons[index];
    card.hidden = false;
    // Restart the reveal animation for every new reason.
    card.classList.remove('is-showing');
    void card.offsetWidth;
    card.classList.add('is-showing');

    askBtn.classList.remove('is-beat');
    void askBtn.offsetWidth;
    askBtn.classList.add('is-beat');

    const isNew = store.addToList('seenReasons', ids[index]);
    burstFrom(askBtn.querySelector('.reasons__heart-icon'), {
      count: isNew ? 14 : 8,
      spread: 80,
      colors: HEART_COLORS,
    });
    ctx.sound.chime(index);
    render();
    if (!prefersReducedMotion()) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function render() {
    const seen = new Set(store.get().seenReasons);
    const count = ids.filter((id) => seen.has(id)).length;
    dots.forEach((dot, i) => dot.classList.toggle('is-lit', seen.has(ids[i])));
    askLabel.textContent = t(count ? 'reasonsAgain' : 'reasonsAsk');
    progress.textContent = fill(t('reasonsProgress'), { n: num(count), total: num(reasons.length) });

    if (count >= config.reasonsToComplete) {
      if (store.complete('reasons')) ctx.celebrate('reasons');
      const message = count === reasons.length ? t('reasonsAll') : fill(t('reasonsComplete'), { n: num(count) });
      showCompletion(completion, message, t('backToGalaxy'));
    } else {
      completion.hidden = true;
    }
  }

  askBtn.addEventListener('click', ask);

  return {
    mount() {
      card.hidden = true;
      card.classList.remove('is-showing');
      render();
    },
    unmount() {},
  };
}
