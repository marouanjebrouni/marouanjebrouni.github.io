/* Research note: language choice, open and close figures, reading position, download button */
(() => {
'use strict';
const D = document, H = D.documentElement, $$ = (s, r = D) => [...r.querySelectorAll(s)];
const cur = () => (H.dataset.lang === 'fr' ? 'fr' : 'en');
const art = () => D.querySelector(`.lg[data-pour="${cur()}"]`);
/* the FR and EN buttons of the page use the site's own language switch */
const pick = l => { const b = D.querySelector(`.prefs .lang button[data-l="${l}"]`); if (b) b.click(); else H.dataset.lang = l; sync(); };
$$('.choix button').forEach(b => b.addEventListener('click', () => pick(b.dataset.v)));
const T = {fr: 'Note de recherche : détecter la fusariose du maïs par drone · Marouan Jebrouni', en: 'Research note: detecting maize fusarium disease by drone · Marouan Jebrouni'};
function sync(){ $$('.choix button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === cur()))); D.title = T[cur()];
  const t = D.getElementById('telb'); if (t) t.setAttribute('aria-label', cur() === 'fr' ? 'Télécharger en PDF' : 'Download as PDF'); move(); }
D.addEventListener('mj:lang', sync);
/* figures and tables */
const label = lg => { const o = $$('.obj', lg), all = o.every(x => x.open), b = lg.querySelector('.tout'); b.querySelector('span').textContent = all ? b.dataset.ferme : b.dataset.ouvre; return all; };
$$('.lg').forEach(lg => { lg.querySelector('.tout').addEventListener('click', () => { const all = $$('.obj', lg).every(x => x.open); $$('.obj', lg).forEach(x => { x.open = !all; }); });
  $$('.obj', lg).forEach(o => o.addEventListener('toggle', () => label(lg))); });
function show(h){ const e = h && h.length > 1 && D.getElementById(decodeURIComponent(h.slice(1))); if (!e) return;
  const l = e.closest('.lg'); if (l && l.dataset.pour !== cur()) pick(l.dataset.pour); if (e.matches('.obj')) e.open = true; e.scrollIntoView({block: 'start'}); }
D.addEventListener('click', e => { const a = e.target.closest('.lg a[href^="#"]'); if (!a) return; e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); show(a.getAttribute('href')); });
addEventListener('popstate', () => show(location.hash));
/* contents list and download button follow the scroll */
const tele = D.getElementById('tele'), btn = D.getElementById('telb'), opt = D.getElementById('opt');
const close = () => { opt.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
btn.addEventListener('click', () => { const o = opt.hidden; opt.hidden = !o; btn.setAttribute('aria-expanded', String(o)); });
D.addEventListener('click', e => { if (!tele.contains(e.target)) close(); });
D.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); } });
function move(){ const a = art(); if (!a) return; const r = a.getBoundingClientRect(), y = -r.top + innerHeight * .5, p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight)));
  const on = scrollY > 420; tele.classList.toggle('vu', on); if (!on) close(); tele.style.setProperty('--p', (p * 100).toFixed(1));
  let k = null; const L = $$('.som a', a); L.forEach(x => { const t = D.getElementById(x.getAttribute('href').slice(1)); if (t && t.getBoundingClientRect().top - r.top < y) k = x; }); L.forEach(x => x.classList.toggle('on', x === k)); }
let w = false; const plan = () => { if (!w) { w = true; requestAnimationFrame(() => { w = false; move(); }); } };
addEventListener('scroll', plan, {passive: true}); addEventListener('resize', plan);
/* printing shows every figure and table */
let etat = null; addEventListener('beforeprint', () => { etat = $$('.obj').map(o => o.open); $$('.obj').forEach(o => { o.open = true; $$('img', o).forEach(i => { i.loading = 'eager'; }); }); });
addEventListener('afterprint', () => { if (etat) $$('.obj').forEach((o, i) => { o.open = etat[i]; }); });
sync(); if (location.hash) show(location.hash);
})();
