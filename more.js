// The sentence, the motion picker, the page on every screen, Skedjual, the name finder and the process.
{
const calm = () => reduced.matches || still;
const fit = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- the sentence fills in word by word as it is scrolled (idea: Scroll word reveal, motion.dev on 21st.dev) ---------- */
const say = $('.say');
[...say.childNodes].forEach(n => {
  if (n.nodeType !== 3) return;
  const f = document.createDocumentFragment();
  n.textContent.split(/(\s+)/).forEach(w => {
    if (!w.trim()) return f.append(w ? ' ' : '');
    const s = document.createElement('span'); s.className = 'word'; s.textContent = w; f.append(s);
  });
  n.replaceWith(f);
});
const bits = $$('.word, .slot', say);
function readSay() {
  const r = say.getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < -200) return;
  const p = reduced.matches ? 1 : fit((innerHeight * .86 - r.top) / (r.height + innerHeight * .28));
  bits.forEach((b, i) => b.classList.toggle('lit', p * bits.length > i));
}

/* ---------- how much motion ---------- */
const page = $('.lvl-page'), go = $('.lvl-go');
$$('[name=lvl]').forEach(r => r.addEventListener('change', () => {
  page.dataset.mode = r.value; page.classList.remove('play'); void page.offsetWidth;
  if (+r.value) page.classList.add('play');
}));
go.addEventListener('click', () => {
  // the choice is carried into the form
  const want = $('[name=lvl]:checked').dataset.style;
  if ($('[name=need]:checked')?.value !== 'Website redesign') { const n = $('[name=need][value="New website"]'); n.checked = true; n.dispatchEvent(new Event('change', { bubbles: true })); }
  const s = $(`[name=style][value="${want}"]`); s.checked = true; s.dispatchEvent(new Event('change', { bubbles: true }));
});

const phone = matchMedia('(max-width: 760px)').matches;
const barsOf = r => { const b = $$('button', r), l = $$('i', r); return { b, on: -1, set(fs, cur) { fs.forEach((f, i) => l[i].style.setProperty('--f', f.toFixed(4))); if (cur === this.on) return; this.on = cur; b.forEach((x, i) => i === cur ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current')); } }; };

/* ---------- one page on every screen: pull the edge ---------- */
const fit3 = $('.fit'), grip = $('.fit-grip'), TALL = [[360, 740], [720, 830], [1040, 650]];
let vw = 1040, vwTo = 1040, nudge = 0, fitBusy = false, pull = null;
const tallAt = w => { const [a, b] = w < 720 ? [TALL[0], TALL[1]] : [TALL[1], TALL[2]]; return a[1] + (b[1] - a[1]) * (w - a[0]) / (b[0] - a[0]); };
const scaleAt = w => Math.min((fit3.clientWidth - (phone ? 0 : 60)) / w, fit3.clientHeight / tallAt(w), 1.15);
function layFit() {
  fit3.style.setProperty('--pw', vw.toFixed(1) + 'px'); fit3.style.setProperty('--ph', tallAt(vw).toFixed(1) + 'px'); fit3.style.setProperty('--s', scaleAt(vw).toFixed(4));
  grip.setAttribute('aria-valuenow', Math.round(vw)); dispatchEvent(new Event('fit'));
  const near = [1040, 720, 360].reduce((a, b) => Math.abs(b - vwTo) < Math.abs(a - vwTo) ? b : a); $(`[name=fit][value="${near}"]`).checked = true;
}
function moveFit() {
  vw += (vwTo - vw) * (calm() ? 1 : pull ? .5 : .13); if (Math.abs(vwTo - vw) < .4) vw = vwTo;
  layFit(); if (vw !== vwTo) requestAnimationFrame(moveFit); else fitBusy = false;
}
const goFit = w => { vwTo = fit(w, 360, 1040); if (!fitBusy) { fitBusy = true; requestAnimationFrame(moveFit); } };
$$('[name=fit]').forEach(r => r.addEventListener('change', () => { nudge = 9; goFit(+r.value); }));
grip.addEventListener('pointerdown', e => { if (e.button) return; grip.setPointerCapture(e.pointerId); pull = true; nudge = 9; });
grip.addEventListener('pointermove', e => {
  if (!pull) return; const r = fit3.getBoundingClientRect(), want = 2 * (e.clientX - r.left - r.width / 2);
  let a = 360, b = 1040; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; m * scaleAt(m) < want ? a = m : b = m; } goFit((a + b) / 2);
});
['pointerup', 'pointercancel'].forEach(n => grip.addEventListener(n, () => { pull = null; }));
grip.addEventListener('keydown', e => {
  const d = { ArrowLeft: -40, ArrowDown: -40, ArrowRight: 40, ArrowUp: 40, Home: -999, End: 999 }[e.key]; if (d) { e.preventDefault(); nudge = 9; goFit(vwTo + d); }
});
// it shows once by itself that the edge moves
new IntersectionObserver(([e], o) => { if (!e.isIntersecting || calm()) return; o.disconnect(); setTimeout(() => { if (nudge) return; goFit(700); setTimeout(() => { if (!nudge) goFit(1040); }, 1500); }, 500); }, { threshold: .7 }).observe(fit3);
new ResizeObserver(layFit).observe(fit3); layFit();

/* ---------- Skedjual: scroll plays its landing page, then you go through it ---------- */
const sk = $('.sk'), film = $('.sk-film'), inside = $('.sk-in'), dash = $('.sk-in video'), skBars = barsOf($('.sk-tabs')), says = $$('.sk-say span');
const MARKS = phone ? [0, 3.33, 6.5] : [0, 3.17, 6.92, 10.25], END = phone ? 8.83 : 12.87, COUNT = 40;
// where the dashboard sits in the last frame of the landing page: left, top, width, height
const SEAT = phone ? [.061, .596, .878, .383] : [.1535, .1744, .693, .693];
const shots = []; let shown = -1, open = 0, asked = false;
film.width = phone ? 640 : 1280; film.height = phone ? 1024 : 800; const pen = film.getContext('2d');
sk.style.setProperty('--sky', phone ? '60%' : '56.8%');
function fetchShots() {
  if (asked) return; asked = true; const src = phone ? 'assets/dash-m.mp4' : 'assets/dash.mp4', plain = () => { dash.src = src; playDash(); };
  // the whole clip is fetched first, so the tabs can jump on any server
  dash.poster = src.replace('mp4', 'jpg'); dash.preload = 'auto';
  fetch(src).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { dash.addEventListener('error', plain, { once: true }); dash.src = URL.createObjectURL(b); playDash(); }).catch(plain);
  // every eighth picture first, so there is something to show at once
  [8, 4, 2, 1].forEach((n, k) => { for (let i = 0; i < COUNT; i += n) { if (k && i % (n * 2) === 0) continue; const m = new Image(); m.onload = () => { shots[i] = m; shown = -1; sled(); }; m.src = `assets/sk/${phone ? 'm' : 'd'}${String(i).padStart(2, '0')}.webp`; } });
}
const pinSk = () => { sk.classList.toggle('run-on', !reduced.matches && innerHeight >= 540); if (!sk.classList.contains('run-on')) inside.style.cssText = ''; shown = -1; sled(); };
function sled() {
  const r = sk.getBoundingClientRect(); if (r.top > innerHeight * 2.5 || r.bottom < -innerHeight) return;
  if (!sk.classList.contains('run-on')) { if (r.top < innerHeight * 1.2) { open = 1; fetchShots(); } return playDash(); }
  fetchShots(); const p = fit(-(r.top - 54) / (r.height - innerHeight + 54));
  const want = Math.round(fit(p / .46) * (COUNT - 1)); let i = want; while (i >= 0 && !shots[i]) i--;
  if (i >= 0 && i !== shown) { shown = i; pen.drawImage(shots[i], 0, 0, film.width, film.height); }
  const u = fit((p - .5) / .2), o = u * u * (3 - 2 * u), w = SEAT[2] + (1 - SEAT[2]) * o, box = $('.sk-screen').style;
  box.setProperty('--o', phone ? (o * .3).toFixed(4) : (o * (1 / SEAT[2] - 1) / .45).toFixed(4));
  inside.style.visibility = u > 0 ? 'visible' : 'hidden'; inside.style.opacity = fit(u * (phone ? 5 : 7));
  inside.style.transform = `translate(${(SEAT[0] * (1 - o) * 100).toFixed(3)}%, ${(SEAT[1] * (1 - o) * 100).toFixed(3)}%) scale(${w.toFixed(4)})`;
  inside.style.clipPath = phone ? `inset(0 0 ${((1 - SEAT[3] / SEAT[2]) * (1 - o) * 100).toFixed(2)}% round ${(14 * (1 - o)).toFixed(1)}px)` : '';
  const now = u > .9; if (now !== !!open) { open = now ? 1 : 0; sk.classList.toggle('open', now); says.forEach((x, k) => x.classList.toggle('on', k === open)); if (now) dash.currentTime = 0; }
  playDash();
}
function playDash() {
  const r = sk.getBoundingClientRect(), go = open && dash.src && !still && r.bottom > innerHeight * .3 && r.top < (sk.classList.contains('run-on') ? 0 : innerHeight * .6);
  if (go && dash.paused) { dash.play().catch(() => {}); requestAnimationFrame(fillDash); } else if (!go && !dash.paused) dash.pause();
}
function fillDash() {
  const t = dash.currentTime; skBars.set(MARKS.map((m, i) => fit((t - m) / ((MARKS[i + 1] ?? END) - m))), MARKS.findLastIndex(m => t >= m - .02));
  if (!dash.paused) requestAnimationFrame(fillDash);
}
skBars.b.forEach((b, i) => b.addEventListener('click', () => { dash.currentTime = MARKS[i] + .02; dash.addEventListener('seeked', fillDash, { once: true }); }));
$('.motion').addEventListener('click', playDash); addEventListener('wake', playDash);

/* ---------- say what matters, get the name for it ---------- */
const KIND = { show: 'web', launch: 'web', edit: 'full', sell: 'full', accounts: 'full', book: 'soft', day: 'soft', sheets: 'soft' };
const NAMES = {
  '': ['Tick a box or two', 'Or skip this and tell us in your own words.'],
  web: ['A 3D website', 'The product is modelled in 3D and people scroll through its story.'],
  full: ['A full website', 'Pages, a backend and a CMS, so you run it without calling us.'],
  soft: ['A software system', 'One place for the daily work, built around how your team already does it.'],
  webfull: ['A full website with a 3D scene', 'The scene brings people in. The pages and the CMS do the rest of the job.'],
  websoft: ['A 3D website with a system behind it', 'People meet the product in front, and your team runs the day from the back.'],
  fullsoft: ['A full website with a system behind it', 'What customers do on the site lands in the dashboard your team works in.'],
  webfullsoft: ['All three, built as one', 'The scene, the pages and the system share one design and one set of data.'],
};
const out = $('.pick-out'), wants = $$('[name=want]');
function name() {
  const on = wants.filter(w => w.checked).map(w => w.value), kinds = ['web', 'full', 'soft'].filter(k => on.some(w => KIND[w] === k)), [a, b] = NAMES[kinds.join('')];
  out.dataset.kind = kinds.length > 1 ? 'mix' : kinds[0] || 'none'; $('.pick-name').textContent = a; $('.pick-line').textContent = b;
  $$('.pick-things i').forEach(i => i.classList.toggle('off', !kinds.includes(i.dataset.kind))); return { on, kinds };
}
wants.forEach(w => w.addEventListener('change', name)); name();
const tick = (n, v) => { const x = $(`[name=${n}][value="${v}"]`); if (x && !x.checked) { x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); } };
$('.pick-go').addEventListener('click', () => {
  const { on, kinds } = name(); if (!kinds.length) return;
  const soft = kinds.length === 1 && kinds[0] === 'soft';
  if (soft) tick('need', 'Software system'); else if ($('[name=need]:checked')?.value !== 'Website redesign') tick('need', 'New website');
  if (kinds.includes('web')) tick('style', 'Full 3D animated');
  on.forEach(w => { const s = { sell: 'Sell online', edit: 'Let us edit content', accounts: 'Customer accounts', book: 'Take bookings' }[w]; if (s && !soft) tick('site_needs', s); if (soft && w === 'book') tick('system_needs', 'Bookings'); });
});

/* ---------- the process: four lines fill while the lamp goes from a drawing to switched on ---------- */
const run = $('.run'), runBars = barsOf($('.run-bars')), mock = $('.mock'), txt = $$('.run-text li');
const pin = () => { document.documentElement.classList.toggle('pinned', !reduced.matches && innerHeight >= 540); pinSk(); };
window.build = { p: 0 };
runBars.b.forEach((b, i) => b.addEventListener('click', () => {
  const r = run.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * (i + .5) / 4 });
}));
function steps4() {
  const r = run.getBoundingClientRect();
  if (r.top > innerHeight || r.bottom < 0 || !document.documentElement.classList.contains('pinned')) return;
  const p = fit(-r.top / (r.height - innerHeight)) * 4, c = Math.min(3, Math.floor(p));
  window.build.p = fit(p - .5, 0, 3); runBars.set([0, 1, 2, 3].map(i => fit(p - i)), c);
  if (+mock.dataset.step !== c || !txt[c].classList.contains('on')) { mock.dataset.step = c; txt.forEach((t, i) => t.classList.toggle('on', i === c)); }
}

/* ---------- phone menu, footer name ---------- */
$$('.menu a').forEach(a => a.addEventListener('click', () => $('#menu').hidePopover()));
$('.foot-mark span').innerHTML = [...'BRYT WORKS'].map((c, i) => c === ' ' ? ' ' : `<span class="ch" style="--i:${i}">${c}</span>`).join('');

new IntersectionObserver(([e], o) => { if (e.isIntersecting) { e.target.classList.add('in'); o.disconnect(); } }).observe($('.foot-mark'));

const scrolled = () => { readSay(); sled(); steps4(); };
pin(); addEventListener('resize', pin); reduced.addEventListener('change', pin);
addEventListener('scroll', scrolled, { passive: true }); addEventListener('resize', scrolled); addEventListener('load', scrolled); scrolled();
}
