/**
 * Today's letter — a personal note (e.g. an apology) that lives outside the
 * journey, so she sees it even if she already finished every world.
 *
 * • Opens by itself once per letter `id` (remembered in localStorage).
 * • Always reachable from the floating 💌 button on the entrance and galaxy.
 * • Ends with a question: "yes" celebrates; "no" is answered gently and the
 *   "yes" button grows a little each time — "no" always stays a real choice.
 */
import { $, h, prefersReducedMotion } from './utils.js';
import { openDialog, setupDialog } from './dialogs.js';
import { burstFrom } from './fx.js';

const HEARTS = ['#FFC6E1', '#FF9EC4', '#FFF3C4', '#FFFFFF', '#CDB3FF'];
const AUTO_OPEN_DELAY = 1100;

/* localStorage that never throws (private mode / blocked storage). */
const memory = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* not remembered — the letter may simply open again next visit */
    }
  },
};

export function createTodaysLetter(ctx) {
  const letter = ctx.config.todaysLetter;
  const button = $('#today-btn');
  if (!letter.enabled) {
    button.remove();
    return;
  }

  const dialog = $('#today-dialog');
  const ask = $('#today-ask');
  const yesBtn = $('#today-yes');
  const noBtn = $('#today-no');
  const noReply = $('#today-no-reply');
  const reply = $('#today-reply');
  const storageKey = `her-universe:todays-letter:${letter.id}`;
  let noCount = 0;

  setupDialog(dialog);
  button.textContent = letter.button;
  button.hidden = false;

  $('#today-title').textContent = letter.title;
  $('#today-body').replaceChildren(
    ...letter.paragraphs.map((p, i) => h('p', { class: 'reveal-line', style: { '--i': i }, text: p })),
  );
  $('#today-sign').textContent = ctx.config.signature ? `— ${ctx.config.signature}` : '';
  $('#today-question').textContent = letter.question;
  yesBtn.textContent = letter.yes;
  noBtn.textContent = letter.no;
  noBtn.hidden = !letter.no;
  reply.textContent = letter.yesReply;
  ask.hidden = !letter.question;

  function render() {
    const forgiven = memory.get(storageKey) === 'forgiven';
    ask.hidden = forgiven || !letter.question;
    reply.hidden = !forgiven;
    button.classList.toggle('is-done', forgiven);
  }

  function open() {
    noCount = 0;
    noReply.textContent = '';
    yesBtn.style.removeProperty('--grow');
    render();
    if (memory.get(storageKey) !== 'forgiven') memory.set(storageKey, 'seen');
    openDialog(dialog, button);
    dialog.querySelector('.dialog__inner').scrollTop = 0;
  }

  yesBtn.addEventListener('click', () => {
    memory.set(storageKey, 'forgiven');
    render();
    reply.classList.remove('is-showing');
    void reply.offsetWidth;
    reply.classList.add('is-showing');
    // A little celebration: two waves of hearts and stardust.
    burstFrom(reply, { count: 28, spread: 140, colors: HEARTS });
    if (!prefersReducedMotion()) setTimeout(() => burstFrom(reply, { count: 20, spread: 90, colors: HEARTS }), 380);
    ctx.sound.chime(2);
    ctx.announce(letter.yesReply);
    reply.focus?.({ preventScroll: true });
  });

  noBtn.addEventListener('click', () => {
    const replies = letter.noReplies;
    if (replies.length) {
      noReply.textContent = replies[noCount % replies.length];
      noReply.classList.remove('is-showing');
      void noReply.offsetWidth;
      noReply.classList.add('is-showing');
    }
    noCount += 1;
    // "Yes" grows a bit each time — gently, and never past a comfortable size.
    yesBtn.style.setProperty('--grow', String(Math.min(1 + noCount * 0.1, 1.5)));
  });

  button.addEventListener('click', open);

  // First visit since this letter was written: open it by itself.
  if (!memory.get(storageKey)) {
    setTimeout(() => {
      const view = document.body.dataset.view;
      if (!document.querySelector('dialog[open]') && (view === 'entrance' || view === 'galaxy')) open();
    }, AUTO_OPEN_DELAY);
  }
}
