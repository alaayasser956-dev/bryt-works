// Project enquiries are delivered by Web3Forms. One access key per inbox.
// Get a key at https://web3forms.com: enter the inbox address and the key is emailed to it.
// These keys are public by design. Never put an email address in this file.
const FORM_KEYS = [
  '61b05faa-a18c-4c61-bc87-c5aa71e977a4', // inbox 1
  '', // inbox 2
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let still = false; // the pause button. The silent previews always start on their own

/* ---------- videos: load near the screen, play only on it ---------- */
const onScreen = new Set();
const syncVideo = v => {
  if (still) unswap(v);
  if (still || !onScreen.has(v)) return v.pause();
  if (!v.src) { v.muted = v.defaultMuted = true; v.src = v.dataset.src; }
  if (v.paused) v.play().then(() => unswap(v), e => { if (e.name === 'NotAllowedError' && onScreen.has(v)) swap(v); });
};
// a phone in low power mode refuses every video, so a moving picture of the same preview stands in
const standIn = new Map();
function swap(v) {
  if (standIn.has(v)) return;
  const m = new Image(); m.className = 'moving'; m.alt = ''; m.draggable = false;
  m.src = v.dataset.src.replace('assets/', 'assets/anim/').replace('.mp4', '.webp');
  standIn.set(v, m); v.after(m);
}
function unswap(v) { standIn.get(v)?.remove(); standIn.delete(v); }
// phones also stop videos when you leave the page; start them again on the way back
const wake = () => { if (!document.hidden) { onScreen.forEach(syncVideo); dispatchEvent(new Event('wake')); } };
document.addEventListener('visibilitychange', wake);
['pageshow', 'focus', 'touchend', 'click'].forEach(t => addEventListener(t, wake, { passive: true }));
const seen = new IntersectionObserver(es => es.forEach(e => {
  e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target);
  syncVideo(e.target);
}), { threshold: 0.15 });
$$('video[data-src]').forEach(v => seen.observe(v));

/* ---------- the wall ---------- */
const ring = $('.ring'), panels = $$('.panel'), n = panels.length;
const STEP = 37; // degrees between screens
let pos = reduced.matches ? 0 : -1.6, target = 0, drag = null, moved = 0, hover = false;
let ringSeen = true, last = 0, R = 0, current = -1, idle = 0;
const wrap = d => ((d + n / 2) % n + n) % n - n / 2;

function measure() {
  const w = panels[0].offsetWidth;
  R = (w / 2 + w * 0.02) / Math.tan(STEP / 2 * Math.PI / 180);
}
function draw() {
  panels.forEach((p, i) => {
    const d = wrap(i - pos);
    p.style.transform = `translateZ(${R}px) rotateY(${-d * STEP}deg) translateZ(${-R}px)`;
    p.style.opacity = Math.max(0, Math.min(1, (2.45 - Math.abs(d)) * 3));
    p.style.visibility = Math.abs(d) > 2.45 ? 'hidden' : '';
  });
  const c = ((Math.round(pos) % n) + n) % n;
  if (c !== current) {
    current = c;
    $('.ring-name').textContent = panels[c].dataset.name;
    $('.ring-note').textContent = panels[c].dataset.note;
  }
}
function tick(t) {
  const dt = Math.min(50, t - last || 16); last = t;
  if (ringSeen) {
    if (!still && !reduced.matches && !drag && !hover) {
      idle += dt;
      if (idle > 4200) { target = Math.round(target) + 1; idle = 0; }
    }
    const next = pos + (target - pos) * (1 - Math.exp(-dt / (drag ? 60 : 340)));
    if (Math.abs(next - pos) > 0.00005) { pos = next; draw(); }
  }
  requestAnimationFrame(tick);
}
const go = to => { target = to; idle = 0; if (reduced.matches) { pos = target; draw(); } };

ring.addEventListener('pointerdown', e => {
  if (e.button) return;
  drag = { x: e.clientX, from: target, id: e.pointerId, v: 0, lx: e.clientX }; moved = 0;
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  moved = Math.max(moved, Math.abs(dx));
  if (moved > 6) ring.classList.add('drag');
  drag.v = e.clientX - drag.lx; drag.lx = e.clientX;
  target = drag.from - dx / (panels[0].offsetWidth * 0.95);
});
const drop = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const flick = Math.abs(drag.v) > 5 ? -Math.sign(drag.v) * 0.35 : 0;
  const to = moved > 6 ? Math.round(target + flick) : Math.round(drag.from);
  drag = null; ring.classList.remove('drag'); go(to);
};
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
ring.addEventListener('dragstart', e => e.preventDefault());
ring.addEventListener('pointerenter', e => { hover = e.pointerType === 'mouse'; });
ring.addEventListener('pointerleave', () => { hover = false; idle = 0; });
$$('[data-step]').forEach(b => b.addEventListener('click', () => go(Math.round(target) + +b.dataset.step)));
new IntersectionObserver(([e]) => { ringSeen = e.isIntersecting; }).observe(ring);
addEventListener('resize', () => { measure(); draw(); });
measure(); draw(); requestAnimationFrame(tick);

/* ---------- pause everything ---------- */
const motion = $('.motion');
function setStill(v) {
  still = v; idle = 0;
  motion.classList.toggle('still', v);
  motion.setAttribute('aria-label', v ? 'Play all motion' : 'Pause all motion');
  $$('video').forEach(syncVideo);
  document.documentElement.classList.toggle('still-all', v);
}
motion.addEventListener('click', () => setStill(!still));
setStill(still);

/* ---------- try a site inside the page ---------- */
$$('.try').forEach(btn => {
  btn.hidden = false;
  const frame = $('.frame', btn.closest('.work')), shot = $('.shot', frame);
  btn.addEventListener('click', () => {
    const open = $('iframe', frame);
    $$('.frame.live').forEach(f => { if (f !== frame) $('.try', f.closest('.work')).click(); });
    if (open) open.remove();
    else {
      const f = document.createElement('iframe');
      f.src = frame.dataset.live;
      f.title = frame.dataset.title + ', live website';
      // mid-size frames show the desktop layout, scaled down
      const w = frame.clientWidth;
      if (w > 480 && w < 1100) {
        const k = w / 1200;
        f.style.cssText = `width:1200px;max-width:none;height:${frame.clientHeight / k}px;transform:scale(${k});transform-origin:0 0`;
      }
      frame.append(f);
    }
    frame.classList.toggle('live', !open);
    shot.inert = !open;
    btn.setAttribute('aria-pressed', String(!open));
    btn.textContent = open ? 'Try it here' : 'Back to preview';
    btn.setAttribute('aria-label', (open ? 'Try it here: ' : 'Back to preview: ') + frame.dataset.title);
  });
});

/* ---------- headings rise word by word ---------- */
$$('h1, h2:not(.plain)').forEach(h => {
  let i = 0;
  h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="w"><span style="--i:${i++}">${w}</span></span>`).join(' ');
});
const risen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); risen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.hero-text, .head, .work-row, .basics, .run-pin').forEach(x => risen.observe(x));

/* ---------- the menu marks where you are ---------- */
const links = $$('.nav nav a');
const here = new IntersectionObserver(es => es.forEach(e => {
  const a = links.find(l => l.hash === '#' + e.target.id);
  if (a) e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
}), { rootMargin: '-45% 0px -54% 0px' });
$$('.sec, .run').forEach(s => here.observe(s));

/* ---------- cms demo ---------- */
const bind = (from, to, fmt = v => v) => $(from).addEventListener('input', e => { $(to).textContent = fmt(e.target.value); });
bind('#c-name', '#o-name');
bind('#c-line', '#o-line');
bind('#c-tall', '#o-tall', v => v + ' cm tall');
bind('#c-price', '#o-price', v => v === '' ? '' : '$' + Math.max(0, +v).toLocaleString('en-US'));
$('#c-stock').addEventListener('change', e => { $('#o-stock').textContent = e.target.checked ? 'In stock' : 'Sold out'; });
$$('[name=finish]').forEach(r => r.addEventListener('change', () => {
  $$('.cms-img img').forEach(i => i.classList.toggle('on', i.dataset.f === r.value));
  $('.cms-page').classList.toggle('pink', r.value !== 'tomato');
}));

/* ---------- project form ---------- */
const ask = $('.ask'), status = $('.status'), steps = $$('.step', ask);
const next = $('.next', ask), back = $('.back', ask);
let at = 0;

function showStep(i, focus) {
  at = i;
  steps.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('moved', k === i && !!focus); });
  back.hidden = i === 0;
  next.textContent = i === steps.length - 1 ? 'Send' : 'Next';
  $('.count').textContent = `Step ${i + 1} of ${steps.length}`;
  status.textContent = '';
  if (focus) {
    $('h3', steps[i]).focus({ preventScroll: true });
    if (ask.getBoundingClientRect().top < 60) ask.scrollIntoView();
  }
}

ask.addEventListener('input', e => { status.textContent = ''; e.target.removeAttribute('aria-invalid'); });

// questions follow the first answer
ask.addEventListener('change', e => {
  if (e.target.name !== 'need') return;
  const soft = e.target.value === 'Software system';
  $$('[data-for]', ask).forEach(el => {
    const f = el.dataset.for;
    el.hidden = f === 'software' ? !soft : f === 'web' ? soft : e.target.value !== 'Website redesign';
  });
});

const val = n => ask.elements[n].value.trim();
const checks = [
  () => !val('need') ? ['need', 'Pick what you need first.'] : !val('business') && ['business', 'Tell us what your business does.'],
  () => val('need') !== 'Software system' && !val('style') && ['style', 'Pick how it should move. Not sure is fine.'],
  () => !val('timing') && ['timing', 'Pick a rough time.'],
  () => !val('name') ? ['name', 'Add your name.'] : !/^\S+@\S+\.\S+$/.test(val('email')) && ['email', 'Add an email address we can reply to.'],
];
function valid(i) {
  $$('[aria-invalid]', ask).forEach(x => x.removeAttribute('aria-invalid'));
  const bad = checks[i]();
  status.textContent = bad ? bad[1] : '';
  if (!bad) return true;
  const el = ask.elements[bad[0]], first = el instanceof RadioNodeList ? el[0] : el;
  if (first === el) el.setAttribute('aria-invalid', 'true');
  first.focus();
  return false;
}

const LABELS = {
  need: 'Needs', current_site: 'Current website', business: 'Business', style: 'Movement', site_needs: 'Website should',
  system_needs: 'System should handle', users: 'Used by', content: 'Already has', timing: 'Timing', budget: 'Budget (USD)',
  message: 'Notes', name: 'Name', email: 'email', phone: 'Phone or WhatsApp',
};
function answers() {
  const out = {};
  Object.entries(LABELS).forEach(([n, label]) => {
    const els = $$(`[name="${n}"]`, ask).filter(el => !el.closest('[data-for][hidden]'));
    const v = els.filter(el => !/radio|checkbox/.test(el.type) || el.checked).map(el => el.value.trim()).filter(Boolean).join(', ');
    if (v) out[label] = v;
  });
  return out;
}
const send = async (key, data) => {
  const r = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ access_key: key, ...data }),
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json();
  if (!r.ok || !j.success) throw new Error(j.message || r.status);
};

back.addEventListener('click', () => showStep(at - 1, true));
ask.addEventListener('submit', async e => {
  e.preventDefault();
  if (next.getAttribute('aria-busy') === 'true' || !valid(at)) return;
  if (at < steps.length - 1) return showStep(at + 1, true);
  const keys = FORM_KEYS.filter(Boolean);
  if (!keys.length) { status.textContent = 'This form is not connected yet, so nothing was sent. Please check back soon.'; return; }
  const data = { subject: `New project: ${val('need')}, ${val('name')}`, from_name: 'BRYT WORKS website', ...answers(), botcheck: ask.elements.botcheck.checked };
  next.setAttribute('aria-busy', 'true'); back.disabled = true;
  next.textContent = 'Sending'; status.textContent = '';
  const results = await Promise.allSettled(keys.map(k => send(k, data)));
  next.removeAttribute('aria-busy'); back.disabled = false;
  next.textContent = 'Send';
  // one delivered copy is enough for the visitor
  if (results.some(r => r.status === 'fulfilled')) {
    $('.done-mail').textContent = val('email');
    ask.hidden = true;
    const done = $('.done'); done.hidden = false; done.focus({ preventScroll: true });
    $('#contact').scrollIntoView();
  } else status.textContent = 'That did not send. Your answers are still here, so please try again in a minute.';
});
showStep(0);
