// Project enquiries are delivered by Web3Forms. One access key per inbox.
// Get a key at https://web3forms.com: enter the inbox address and the key is emailed to it.
// These keys are public by design. Never put an email address in this file.
const FORM_KEYS = [
  '61b05faa-a18c-4c61-bc87-c5aa71e977a4', // inbox 1
  '', // inbox 2
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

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
    if (innerWidth < 760 || ask.getBoundingClientRect().top < 60) ask.scrollIntoView();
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
