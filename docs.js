{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* copy buttons */
document.addEventListener('click', async e => {
  const b = e.target.closest('.copy'); if (!b) return;
  const code = b.closest('.codeblock').querySelector('code').textContent;
  try { await navigator.clipboard.writeText(code); b.textContent = 'Copied'; b.classList.add('done'); }
  catch { b.textContent = 'Select it'; }
  setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('done'); }, 1600);
});

/* scroll spy: open the current document in the sidebar, mark the current section */
const groups = $$('#toc > li');
const subLinks = $$('#toc ul a');
const heads = $$('.doc h1, .doc h2');
let current = '';
const spy = () => {
  let id = heads[0]?.id;
  for (const h of heads) { if (h.getBoundingClientRect().top < 220) id = h.id; else break; }
  if (id === current) return;
  current = id;
  const doc = document.getElementById(id)?.closest('.doc')?.dataset.doc;
  groups.forEach(g => g.classList.toggle('open', g.dataset.doc === doc));
  subLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
  const on = $('#toc ul a.on');
  if (on && !$('#toc').classList.contains('searching')) {
    const side = $('#side'), r = on.getBoundingClientRect(), sr = side.getBoundingClientRect();
    if (r.top < sr.top + 60 || r.bottom > sr.bottom - 20) side.scrollTop += r.top - sr.top - sr.height / 2;
  }
};

/* reading progress */
const bar = $('#progress');
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    spy();
  });
}, { passive: true });
spy();
if (location.hash) document.fonts.ready.then(() => document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: "instant" }));

/* search: match section titles and the text under them */
const index = subLinks.map(a => {
  const h = document.getElementById(a.getAttribute('href').slice(1));
  let text = h.textContent, n = h.nextElementSibling;
  while (n && !/^H[12]$/.test(n.tagName)) { text += ' ' + n.textContent; n = n.nextElementSibling; }
  return { a, label: a.textContent, text: text.toLowerCase() };
});
const q = $('#q'), toc = $('#toc'), nores = $('#nores');
q.addEventListener('input', () => {
  const v = q.value.trim().toLowerCase();
  toc.classList.toggle('searching', !!v);
  let hits = 0;
  index.forEach(({ a, label, text }) => {
    const hit = !v || text.includes(v);
    a.parentElement.classList.toggle('hide', !hit);
    a.innerHTML = '';
    const i = v ? label.toLowerCase().indexOf(v) : -1;
    if (i >= 0) { a.append(label.slice(0, i)); const m = document.createElement('mark'); m.textContent = label.slice(i, i + v.length); a.append(m, label.slice(i + v.length)); }
    else a.textContent = label;
    if (hit) hits++;
  });
  groups.forEach(g => g.classList.toggle('hide', !!v && !$$('ul li', g).some(li => !li.classList.contains('hide')) && !g.textContent.toLowerCase().includes(v)));
  nores.hidden = hits > 0 || !v;
});

/* mobile contents drawer */
const side = $('#side'), menu = $('#menuBtn');
const setMenu = open => { side.classList.toggle('show', open); document.body.classList.toggle('menu-open', open); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Contents'; };
menu.addEventListener('click', () => setMenu(!side.classList.contains('show')));
side.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') setMenu(false);
  if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); }
});
}
