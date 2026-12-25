/**
 * Birthday + New Year celebration.
 *
 * Before `target`: a live countdown, a cake whose candles she blows out, and
 * a locked gift. In the last ten seconds a big count fills the screen.
 * At `target` (or on any visit after it): fireworks, a headline, and the
 * gift opens onto a letter and twelve promises, one per month.
 *
 * Time comes from the website's own clock (the HTTP Date header) when it
 * can, so changing the phone's clock does not open the gift early.
 * `?preview=after` or `?preview=final` in the URL lets you see it ahead of time.
 */
import { $, $$, h, prefersReducedMotion } from './utils.js';
import { burst, burstFrom } from './fx.js';
import { createNameRain } from './name-rain.js';
import { createMoneyBox } from './money-box.js';
import { createPhotoHeart } from './photo-heart.js';

const TICK_MS = 250;
const FINAL_SECONDS = 10;
const SEEN_KEY = 'her-universe:celebration-seen:';

/* localStorage that never throws */
const memory = {
  get: (k) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { window.localStorage.setItem(k, v); } catch { /* not remembered */ } },
};

/* ── Clock: website time when available, phone time otherwise ───────── */
function createClock(target) {
  let offset = 0;
  const preview = new URLSearchParams(location.search).get('preview');
  if (preview === 'after') offset = target + 2000 - Date.now();
  else if (preview === 'final') offset = target - 13000 - Date.now();

  const ready = preview
    ? Promise.resolve()
    : fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store' })
        .then((res) => {
          const server = Date.parse(res.headers.get('date') ?? '');
          if (Number.isFinite(server)) offset = server - Date.now();
        })
        .catch(() => { /* offline or blocked: keep the phone's clock */ });

  return { now: () => Date.now() + offset, ready };
}

/* ── Fireworks on a canvas (only runs while there are sparks) ──────── */
function createFireworks(canvas) {
  const ctx = canvas.getContext?.('2d');
  const COLORS = ['#FFF3C4', '#FFC6E1', '#CDB3FF', '#FF9EC4', '#A9C8FF', '#FFFFFF'];
  const MAX_SPARKS = 420;
  let sparks = [];
  let rockets = [];
  let frame = 0;
  let width = 0;
  let height = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function explode(x, y) {
    const color = COLORS[(Math.random() * COLORS.length) | 0];
    const count = Math.min(56, MAX_SPARKS - sparks.length);
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 1.6 + Math.random() * 2.6;
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color: Math.random() < 0.25 ? '#FFFFFF' : color });
    }
  }

  function step() {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    rockets = rockets.filter((r) => {
      r.t += 1 / 36;
      const p = Math.min(r.t, 1);
      const x = r.x0 + (r.x - r.x0) * p;
      const y = r.y0 + (r.y - r.y0) * (1 - (1 - p) ** 2);
      ctx.fillStyle = '#FFF3C4';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
      if (p >= 1) { explode(r.x, r.y); return false; }
      return true;
    });

    sparks = sparks.filter((s) => {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.035; // gravity
      s.vx *= 0.985;
      s.vy *= 0.985;
      s.life -= 0.012;
      if (s.life <= 0) return false;
      ctx.globalAlpha = Math.max(s.life, 0);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;

    if (sparks.length || rockets.length) frame = requestAnimationFrame(step);
    else { ctx.clearRect(0, 0, width, height); frame = 0; }
  }

  return {
    resize,
    /** Launch a rocket from the bottom to (x, y) in viewport coordinates. */
    launch(x, y) {
      if (!ctx || prefersReducedMotion()) { burst(x, y, { count: 14, spread: 70 }); return; }
      rockets.push({ x0: x + (Math.random() - 0.5) * 80, y0: height + 10, x, y, t: 0 });
      if (!frame) frame = requestAnimationFrame(step);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      sparks = [];
      rockets = [];
      ctx?.clearRect(0, 0, width, height);
    },
  };
}

export function createCelebration(ctx) {
  const c = ctx.config.celebration;
  const floatBtn = $('#celebrate-btn');
  if (!c.enabled) {
    floatBtn.remove();
    return { enabled: false, isAfter: () => false, shouldAutoOpen: () => false, mount() {}, unmount() {} };
  }

  const section = $('#view-celebration');
  const clock = createClock(c.target);
  const fireworks = createFireworks($('#fireworks'));
  const rain = createNameRain(c.rain);
  let rainPlayed = false; // once per page load
  const finalCount = $('#final-count');
  const gift = $('#gift');
  const giftHint = $('#gift-hint');
  const surprise = $('#surprise');
  const wishDone = $('#wish-done');
  const values = Object.fromEntries($$('[data-unit]', section).map((el) => [el.dataset.unit, el]));
  let timer = 0;
  let unlocked = false;
  let showTimers = [];

  const isAfter = () => clock.now() >= c.target;

  /* ── Static text ─────────────────────────────────────── */
  $('#celebration-year').textContent = c.year;
  $('#celebration-title').textContent = c.title;
  $('#celebration-subtitle').textContent = c.subtitle;
  for (const unit of Object.keys(c.units)) $(`[data-label="${unit}"]`, section).textContent = c.units[unit];
  $('#celebration-headline-text').textContent = c.headline;
  $('#celebration-subheadline').textContent = c.subheadline;
  $('#candles-hint').textContent = c.candlesHint;
  wishDone.textContent = c.wishDone;
  $('#surprise-title').textContent = c.letterTitle;
  $('#surprise-body').replaceChildren(...c.letter.map((p, i) => h('p', { class: 'reveal-line', style: { '--i': i }, text: p })));
  $('#surprise-sign').textContent = ctx.config.signature ? `— ${ctx.config.signature}` : '';
  $('#promises-title').textContent = c.promisesTitle;

  /* Optional photo: shown if configured, removed if the file is missing. */
  const photoBox = $('#surprise-photo');
  if (c.photo) {
    // Not lazy: it sits inside the hidden surprise, where lazy images never load.
    const img = h('img', { src: c.photo, alt: c.photoAlt, decoding: 'async' });
    photoBox.hidden = false;
    img.addEventListener('error', () => photoBox.remove(), { once: true });
    photoBox.append(img);
    if (c.photoCaption) photoBox.append(h('figcaption', { text: c.photoCaption }));
  }

  /* The memory photos gathered into one heart. */
  const heartPhotos = ctx.config.memories.map((m) => m.image).filter(Boolean);
  $('#photo-heart-title').textContent = c.heartTitle;
  $('#photo-heart').setAttribute('aria-label', c.heartTitle);
  if (c.heartTitle && heartPhotos.length) createPhotoHeart($('#photo-heart'), heartPhotos);
  else { $('#photo-heart').remove(); $('#photo-heart-title').remove(); }

  const moneyBox = createMoneyBox(ctx, c.moneyBox);

  /* A new star appears in her galaxy after midnight. */
  const newStar = h(
    'button',
    { class: 'newborn-star', type: 'button', hidden: true },
    h('span', { class: 'newborn-star__icon', 'aria-hidden': 'true' }),
    h('span', { class: 'newborn-star__text' }, h('strong', { text: c.starName }), h('small', { text: c.starNote })),
  );
  newStar.addEventListener('click', () => ctx.navigate('celebration'));
  $('.galaxy__header')?.append(newStar);
  $('#promises-hint').textContent = c.promisesHint;
  $('#sky-hint').textContent = c.skyHint;

  /* ── Candles ─────────────────────────────────────────── */
  const candlesBox = $('#candles');
  const candles = Array.from({ length: c.candles }, (_, i) => {
    const candle = h(
      'button',
      { class: 'candle', type: 'button', 'aria-label': `🕯️ ${i + 1}`, style: { '--i': i } },
      h('span', { class: 'candle__flame', 'aria-hidden': 'true' }),
      h('span', { class: 'candle__stick', 'aria-hidden': 'true' }),
    );
    candle.addEventListener('click', () => blowOut(candle));
    candlesBox.append(candle);
    return candle;
  });

  function blowOut(candle) {
    if (candle.classList.contains('is-out')) return;
    candle.classList.add('is-out');
    candle.setAttribute('aria-pressed', 'true');
    ctx.sound.chime(candles.indexOf(candle));
    if (candles.every((x) => x.classList.contains('is-out'))) {
      wishDone.hidden = false;
      burstFrom($('#cake'), { count: 26, spread: 120 });
      ctx.announce(c.wishDone);
    }
  }

  function resetCandles() {
    candles.forEach((x) => { x.classList.remove('is-out'); x.setAttribute('aria-pressed', 'false'); });
    wishDone.hidden = true;
  }

  /* ── Promises ────────────────────────────────────────── */
  $('#promises').replaceChildren(
    ...c.promises.map((p, i) => {
      const textId = `promise-${i}`;
      const btn = h(
        'button',
        { class: 'promise', type: 'button', 'aria-expanded': 'false', 'aria-controls': textId, style: { '--i': i } },
        h('span', { class: 'promise__front' }, h('span', { class: 'promise__num', text: ctx.num(i + 1) }), h('span', { class: 'promise__month', text: p.month })),
        h('span', { class: 'promise__back', id: textId, text: p.text }),
      );
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        if (open) { burstFrom(btn, { count: 8, spread: 40 }); ctx.sound.chime(i); }
      });
      return h('li', {}, btn);
    }),
  );

  /* ── Gift ────────────────────────────────────────────── */
  gift.addEventListener('click', () => {
    if (!unlocked) {
      gift.classList.remove('is-shaking');
      void gift.offsetWidth;
      gift.classList.add('is-shaking');
      giftHint.textContent = c.giftLockedTap;
      return;
    }
    if (gift.classList.contains('is-open')) return;
    gift.classList.add('is-open');
    gift.setAttribute('aria-expanded', 'true');
    burstFrom(gift, { count: 30, spread: 130 });
    celebrateSky(5);
    const t = setTimeout(() => {
      surprise.hidden = false;
      giftHint.textContent = '';
      surprise.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }, prefersReducedMotion() ? 0 : 700);
    showTimers.push(t);
  });

  /* ── Fireworks: tap anywhere on the sky ─────────────── */
  section.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .surprise__letter, .promise')) return;
    fireworks.launch(e.clientX, e.clientY);
  });

  function celebrateSky(count) {
    for (let i = 0; i < count; i += 1) {
      const t = setTimeout(() => {
        fireworks.launch(window.innerWidth * (0.15 + Math.random() * 0.7), window.innerHeight * (0.12 + Math.random() * 0.35));
      }, i * 420);
      showTimers.push(t);
    }
  }

  /* ── Phases ──────────────────────────────────────────── */
  function showAfter(live) {
    unlocked = true;
    section.classList.add('is-after');
    $('#countdown').hidden = true;
    $('#celebration-subtitle').hidden = true;
    finalCount.hidden = true;
    renderButton();
    $('#celebration-headline').hidden = false;
    gift.classList.add('is-unlocked');
    gift.setAttribute('aria-label', c.giftOpen);
    giftHint.textContent = gift.classList.contains('is-open') ? '' : c.giftOpen;
    memory.set(SEEN_KEY + 'after', '1');
    const sky = () => { if (document.body.dataset.view === 'celebration' && unlocked) celebrateSky(live ? 12 : 6); };
    if (rainPlayed) sky();
    else { rainPlayed = true; rain.play(live).then(sky); }
    if (live) ctx.announce(`${c.headline} — ${c.subheadline}`);
  }

  function showBefore() {
    unlocked = false;
    section.classList.remove('is-after');
    $('#countdown').hidden = false;
    $('#celebration-subtitle').hidden = false;
    $('#celebration-headline').hidden = true;
    gift.classList.remove('is-unlocked', 'is-open');
    gift.setAttribute('aria-label', c.giftLocked);
    giftHint.textContent = c.giftLocked;
    surprise.hidden = true;
    memory.set(SEEN_KEY + 'before', '1');
  }

  function tick() {
    const left = c.target - clock.now();
    if (left <= 0) {
      if (!unlocked) showAfter(true);
      return;
    }
    const total = Math.ceil(left / 1000);
    const parts = {
      days: Math.floor(total / 86400),
      hours: Math.floor((total % 86400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60,
    };
    for (const [unit, el] of Object.entries(values)) {
      const text = ctx.num(String(parts[unit]).padStart(2, '0'));
      if (el.textContent !== text) el.textContent = text;
    }
    // The last ten seconds take over the screen.
    if (total <= FINAL_SECONDS) {
      finalCount.hidden = false;
      const text = ctx.num(total);
      if (finalCount.textContent !== text) {
        finalCount.textContent = text;
        finalCount.classList.remove('is-pulse');
        void finalCount.offsetWidth;
        finalCount.classList.add('is-pulse');
      }
    } else {
      finalCount.hidden = true;
    }
  }

  /* ── Floating button on the entrance and galaxy ─────── */
  function renderButton() {
    floatBtn.textContent = isAfter() ? c.buttonAfter : c.buttonBefore;
    floatBtn.classList.toggle('is-after', isAfter());
    newStar.hidden = !isAfter() || !c.starName;
  }
  floatBtn.hidden = false;
  floatBtn.addEventListener('click', () => ctx.navigate('celebration'));
  renderButton();
  clock.ready.then(renderButton);
  setInterval(renderButton, 30000);
  window.addEventListener('resize', fireworks.resize);

  return {
    enabled: true,
    isAfter,
    ready: clock.ready,
    /** Open by itself once per phase: once during the countdown, once after midnight. */
    shouldAutoOpen() {
      const now = clock.now();
      const days = (c.target - now) / 86400000;
      if (now >= c.target) return days > -30 && !memory.get(SEEN_KEY + 'after');
      return days <= 14 && !memory.get(SEEN_KEY + 'before');
    },
    mount() {
      fireworks.resize();
      resetCandles();
      moneyBox.reset();
      gift.classList.remove('is-open', 'is-shaking');
      surprise.hidden = true;
      if (isAfter()) showAfter(false);
      else showBefore();
      tick();
      timer = setInterval(tick, TICK_MS);
      // If the website's clock arrives after mounting, re-check the phase.
      clock.ready.then(() => {
        if (document.body.dataset.view !== 'celebration') return;
        if (isAfter() && !unlocked) showAfter(false);
        tick();
      });
    },
    unmount() {
      clearInterval(timer);
      timer = 0;
      showTimers.forEach(clearTimeout);
      showTimers = [];
      unlocked = false;
      rain.stop();
      moneyBox.stop();
      fireworks.stop();
      finalCount.hidden = true;
    },
  };
}
