// Where project enquiries go. Fill in one or both.
const CONTACT = {
  whatsapp: '', // digits only with country code, e.g. '201001234567'
  email: 'alaayasser956@gmail.com',
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let still = reduced.matches;

/* ---------- videos: load near the screen, play only on it ---------- */
const onScreen = new Set();
const syncVideo = v => {
  if (still || !onScreen.has(v)) return v.pause();
  if (!v.src) v.src = v.dataset.src;
  v.play().catch(() => {});
};
const seen = new IntersectionObserver(es => es.forEach(e => {
  e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target);
  syncVideo(e.target);
}), { threshold: 0.15 });
$$('video').forEach(v => seen.observe(v));

/* ---------- the wall ---------- */
const ring = $('.ring'), panels = $$('.panel'), n = panels.length;
const STEP = 37; // degrees between screens
let pos = still ? 0 : -1.6, target = 0, drag = null, moved = 0, hover = false, focus = false;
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
    if (!still && !drag && !hover && !focus) {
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
ring.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } moved = 0; }, true);
ring.addEventListener('dragstart', e => e.preventDefault());
ring.addEventListener('pointerenter', e => { hover = e.pointerType === 'mouse'; });
ring.addEventListener('pointerleave', () => { hover = false; idle = 0; });
panels.forEach((p, i) => p.addEventListener('focusin', () => {
  if (!p.firstElementChild.matches(':focus-visible')) return;
  focus = true; ring.scrollLeft = 0; go(target + wrap(i - target));
}));
ring.addEventListener('focusout', () => { focus = false; idle = 0; });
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

/* ---------- cms demo ---------- */
const bind = (from, to, fmt = v => v) => $(from).addEventListener('input', e => { $(to).textContent = fmt(e.target.value); });
bind('#c-name', '#o-name');
bind('#c-line', '#o-line');
bind('#c-price', '#o-price', v => v === '' ? '' : '$' + Math.max(0, +v).toLocaleString('en-US'));
$('#c-stock').addEventListener('change', e => { $('#o-stock').textContent = e.target.checked ? 'In stock' : 'Sold out'; });
$$('[name=finish]').forEach(r => r.addEventListener('change', () => {
  $$('.cms-img img').forEach(i => i.classList.toggle('on', i.dataset.f === r.value));
  $('.cms-page').classList.toggle('pink', r.value !== 'tomato');
}));

/* ---------- contact ---------- */
const ask = $('.ask'), status = $('.status');
ask.addEventListener('submit', e => {
  e.preventDefault();
  const fields = [ask.elements.name, ask.elements.message];
  fields.forEach(f => f.setAttribute('aria-invalid', String(!f.value.trim())));
  const bad = fields.find(f => !f.value.trim());
  if (bad) {
    status.textContent = bad.name === 'name' ? 'Add your name first.' : 'Add a line about your project first.';
    return bad.focus();
  }
  const need = ask.elements.need.value;
  const text = `Hi BRYT WORKS, I'm ${fields[0].value.trim()} and I need a ${need.replace(/^[FS]/, c => c.toLowerCase())}.\n\n${fields[1].value.trim()}`;
  if (CONTACT.whatsapp) {
    window.open(`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    status.textContent = 'WhatsApp opens with your message ready to send.';
  } else if (CONTACT.email) {
    location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent('New project: ' + need)}&body=${encodeURIComponent(text)}`;
    status.textContent = 'Your email app should open with the message ready to send. If it does not, use the address on this page.';
  } else {
    status.textContent = 'Messages are not connected yet. Please check back soon.';
  }
});
