/* Language (English · Français · Español) and light / dark theme.
   English stays the source text of every page. Each page loads its translations from
   assets/i18n/<page>.js, which sets window.MJ_I18N = {fr: {key: html}, es: {...}, pat: {fr: [[regex, replacement]], es: [...]}}.
   A key is a short hash of a text block's English HTML, so a block edited in English simply falls back to English
   until its translation is updated. Loaded last on each page, after the scripts that build content. */
(() => {
'use strict';
const D = document, H = D.documentElement, SVGNS = 'http://www.w3.org/2000/svg';
const LANGS = ['en', 'fr', 'es'];
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
                set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const DICT = window.MJ_I18N || {};
let lang = LANGS.includes(H.dataset.lang) ? H.dataset.lang : 'en';

/* ---------- keys ---------- */
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const norm = s => s.replace(/\s+/g, ' ').trim();
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
const LETTER = /[A-Za-zÀ-ÿ]/;
/* a figure alone (1,941 · 1.26 M · 0.84): written the way each language writes numbers */
const N1 = String.raw`[−-]?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d+)(?:\s?(?:M|k|cm|m|km|km²|ha|nm|%|°))?`;
const NUM = new RegExp(String.raw`^\s*${N1}(?:\s*[·–/]\s*${N1})*\s*$`);
const isNum = s => NUM.test(s.replace(/&nbsp;| /g, ' '));
const tmp = D.createElement('textarea');
const toText = html => { tmp.innerHTML = html.replace(/<[^>]+>/g, ''); return tmp.value; };

/* ---------- what gets translated ---------- */
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'TEMPLATE', 'CODE', 'PRE', 'TEXTAREA', 'SELECT', 'OPTION']);
const BLOCK = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DETAILS', 'DIALOG', 'DD', 'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'FORM',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'SECTION', 'TABLE', 'TBODY', 'THEAD', 'TFOOT', 'TR', 'TD', 'TH', 'UL', 'SUMMARY']);
const COMPLEX = new Set(['IMG', 'PICTURE', 'CANVAS', 'VIDEO', 'AUDIO', 'IFRAME', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'LABEL', 'OBJECT']);
const ATTRS = ['alt', 'title', 'aria-label', 'placeholder', 'data-l'];
const off = el => !!(el.closest && el.closest('[data-noi18n],[translate="no"]'));
const hasData = el => { for (const a of el.attributes) if (a.name.startsWith('data-')) return true; return false; };
function isUnit(el){
  let own = false;
  for (const n of el.childNodes) if (n.nodeType === 3 && /\S/.test(n.nodeValue)) { own = true; break; }
  if (!own || !LETTER.test(el.textContent)) return false;
  for (const d of el.getElementsByTagName('*'))
    if (BLOCK.has(d.tagName) || COMPLEX.has(d.tagName) || d.namespaceURI === SVGNS || d.id || hasData(d)) return false;
  return true;
}
const T = new WeakMap();
const wanted = n => T.has(n) || LETTER.test(n.nodeValue) || isNum(n.nodeValue);
function scan(el, out){
  if (el.nodeType !== 1 || SKIP.has(el.tagName) || el.hasAttribute('data-noi18n') || el.getAttribute('translate') === 'no') return out;
  if (el.namespaceURI === SVGNS){ for (const n of el.childNodes) n.nodeType === 3 ? (wanted(n) && out.push(n)) : scan(n, out); return out; }
  if (isUnit(el)){ out.push(el); return out; }
  for (const n of el.childNodes){ if (n.nodeType === 3){ if (wanted(n)) out.push(n); } else scan(n, out); }
  return out;
}

/* ---------- applying a language ---------- */
const U = new WeakMap(), A = new WeakMap();
const table = () => (lang === 'en' ? null : DICT[lang] || null);
const RX = {};
const group = (i, sep) => i.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
function localNum(s){
  return s.replace(/\d[\d,]*(?:\.\d+)?/g, m => { let [i, d] = m.split('.'); i = i.replace(/,/g, '');
    i = lang === 'fr' ? group(i, '&nbsp;') : (i.length > 4 ? group(i, '.') : i); return d ? i + ',' + d : i; });
}
function viaPattern(s){
  if (isNum(s)) return localNum(s);
  const list = (DICT.pat || {})[lang] || []; let out = s, hit = false;
  for (let i = 0; i < list.length; i++){ const r = RX[lang + i] || (RX[lang + i] = new RegExp(list[i][0], 'g')); r.lastIndex = 0;
    if (r.test(out)){ r.lastIndex = 0; out = out.replace(r, list[i][1]); hit = true; } }
  return hit ? out : null;
}
/* a script may put back a text it read while translated (a button label after "Copied"): map it to its English */
const fresh = (rec, cur, key) => { const hist = rec && rec.hist.size < 200 ? rec.hist : new Map(), en = hist.get(cur) || cur; return {en, key: key(en), hist}; };
function doUnit(el){
  let rec = U.get(el); const cur = el.innerHTML;
  if (!rec || (cur !== rec.shown)) { rec = fresh(rec, cur, s => hash(norm(s))); U.set(el, rec); }
  const tb = table(); let html = rec.en;
  if (tb){ const t = tb[rec.key]; if (t != null) html = t; else { const p = viaPattern(norm(rec.en)); if (p != null) html = p; } }
  if (el.innerHTML !== html) el.innerHTML = html;
  rec.shown = el.innerHTML; rec.hist.set(rec.shown, rec.en);
}
function doText(n){
  let rec = T.get(n); const cur = n.nodeValue;
  if (!rec || cur !== rec.shown){ rec = fresh(rec, cur, s => hash(esc(norm(s)))); T.set(n, rec); }
  const tb = table(); let v = rec.en;
  if (tb){ let t = tb[rec.key]; if (t == null) t = viaPattern(esc(norm(rec.en)));
    if (t != null){ const lead = rec.en.match(/^\s*/)[0], trail = rec.en.match(/\s*$/)[0]; v = lead + toText(t) + trail; } }
  if (n.nodeValue !== v) n.nodeValue = v;
  rec.shown = n.nodeValue; rec.hist.set(rec.shown, rec.en);
}
function doAttrs(root){
  const els = root.querySelectorAll ? [root, ...root.querySelectorAll(ATTRS.map(a => `[${a}]`).join(','))] : [];
  for (const el of els){
    if (!el.getAttribute || off(el)) continue;
    let rec = A.get(el); if (!rec){ rec = {}; A.set(el, rec); }
    for (const a of ATTRS){
      const cur = el.getAttribute(a); if (cur == null || !LETTER.test(cur)) continue;
      if (!rec[a] || cur !== rec[a].shown) rec[a] = {en: cur, key: hash(esc(norm(cur)))};
      const tb = table(); let v = rec[a].en;
      if (tb){ let t = tb[rec[a].key]; if (t == null) t = viaPattern(esc(norm(v))); if (t != null) v = toText(t); }
      if (cur !== v) el.setAttribute(a, v);
      rec[a].shown = el.getAttribute(a);
    }
  }
}
let TITLE = null, DESC = null;
function doHead(){
  const m = D.querySelector('meta[name="description"]');
  if (TITLE == null){ TITLE = D.title; DESC = m ? m.content : ''; }
  const tb = table(); const tr = s => { if (!tb) return s; const t = tb[hash(esc(norm(s)))]; return t == null ? s : toText(t); };
  D.title = tr(TITLE); if (m) m.content = tr(DESC);
}
let busy = false, mo = null;
function translate(root){
  busy = true; if (mo) mo.disconnect();
  try { for (const x of scan(root, [])) x.nodeType === 3 ? doText(x) : doUnit(x); doAttrs(root); }
  finally { if (mo){ mo.takeRecords(); watch(); } busy = false; }
}
function watch(){ mo.observe(D.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS}); }
let pend = new Set(), sched = false;
function onMut(list){
  if (busy || lang === 'en') return;
  for (const m of list){
    let t = m.type === 'characterData' ? m.target.parentNode : m.target;
    if (t && t.nodeType === 1 && !off(t)) pend.add(t);
  }
  if (!sched && pend.size){ sched = true; requestAnimationFrame(() => { sched = false; const s = pend; pend = new Set();
    for (const el of s){ if (!el.isConnected) continue; let u = el; while (u && u !== D.body && !U.has(u)) u = u.parentElement;
      translate(u && u !== D.body && isUnitLike(u) ? u : el); } }); }
}
const isUnitLike = el => U.has(el);

function setLang(l, save){
  if (!LANGS.includes(l)) l = 'en';
  lang = l; H.lang = l; H.dataset.lang = l; if (save) store.set('mj-lang', l);
  translate(D.body); doHead(); syncUI();
  D.dispatchEvent(new CustomEvent('mj:lang', {detail: l}));
}

/* ---------- theme ---------- */
const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function setTheme(t, save){
  H.dataset.theme = t; if (save) store.set('mj-theme', t);
  syncUI();
}
if (mq && mq.addEventListener) mq.addEventListener('change', e => { if (!store.get('mj-theme')) setTheme(e.matches ? 'dark' : 'light'); });

/* ---------- controls ---------- */
const UI = {
  en: {lang: 'Language', dark: 'Switch to dark mode', light: 'Switch to light mode', yt: 'Watch on YouTube'},
  fr: {lang: 'Langue', dark: 'Passer en mode sombre', light: 'Passer en mode clair', yt: 'Regarder sur YouTube'},
  es: {lang: 'Idioma', dark: 'Cambiar al modo oscuro', light: 'Cambiar al modo claro', yt: 'Ver en YouTube'}
};
const SUN_MOON = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><mask id="${id}"><rect x="-4" y="-4" width="32" height="32" fill="#fff"/><circle class="cut" cx="24" cy="4" r="7" fill="#000"/></mask>`
  + `<g mask="url(#${id})"><circle class="core" cx="12" cy="12" r="5" fill="currentColor"/></g><g class="rays" stroke="currentColor" stroke-width="2" stroke-linecap="round">`
  + '<path d="M12 1.6v2.2M12 20.2v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M1.6 12h2.2M20.2 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></g></svg>';
const groups = [];
function makeControls(){
  const g = D.createElement('div'); g.className = 'prefs'; g.setAttribute('data-noi18n', '');
  g.innerHTML = `<div class="lang" role="group"><span class="pill" aria-hidden="true"></span>${LANGS.map(l => `<button type="button" data-l="${l}" lang="${l}">${l.toUpperCase()}</button>`).join('')}</div>`
    + `<button type="button" class="theme" data-t>${SUN_MOON('mjmoon' + groups.length)}</button>`;
  g.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.l, true)));
  g.querySelector('.theme').addEventListener('click', () => setTheme(H.dataset.theme === 'dark' ? 'light' : 'dark', true));
  groups.push(g); return g;
}
function syncUI(){
  const ui = UI[lang] || UI.en, dark = H.dataset.theme === 'dark';
  for (const g of groups){
    const lg = g.querySelector('.lang'); lg.setAttribute('aria-label', ui.lang); lg.style.setProperty('--i', LANGS.indexOf(lang));
    lg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === lang)));
    const th = g.querySelector('.theme'); th.setAttribute('aria-label', dark ? ui.light : ui.dark); th.title = dark ? ui.light : ui.dark;
  }
  D.querySelectorAll('[data-ui]').forEach(e => { const k = e.dataset.ui; if (ui[k]) e.textContent = ui[k]; });
}
const hdr = D.querySelector('.hdr .wrap');
if (hdr){ const soc = hdr.querySelector('.soc'), btn = hdr.querySelector('.menu-btn'); hdr.insertBefore(makeControls(), soc || btn || null); }
const ov = D.getElementById('overlay');
if (ov){ const f = D.createElement('div'); f.className = 'ovprefs'; f.appendChild(makeControls()); ov.appendChild(f); }

/* video modal: pause the local copy when the YouTube link opens */
D.querySelectorAll('.ytbtn').forEach(a => a.addEventListener('click', () => { const v = D.getElementById('vplayer'); if (v) v.pause(); }));

/* ---------- start ---------- */
mo = new MutationObserver(onMut);
const start = () => { setLang(lang, false); watch(); H.classList.remove('i18n-wait'); };
if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
H.classList.add('prefs-ready');

/* for text drawn on canvases: the current language's version of an English string */
window.MJ_T = s => { const tb = table(); if (!tb) return s; const k = esc(norm(s)); let t = tb[hash(k)]; if (t == null) t = viaPattern(k); return t == null ? s : toText(t); };

/* used only to list the texts to translate */
window.MJ_I18N_COLLECT = root => {
  const out = [], seen = new Set(), add = (k, v, kind) => { if (!seen.has(k)){ seen.add(k); out.push({k, v, kind}); } };
  for (const x of scan(root || D.body, [])){
    if (x.nodeType === 3){ const v = esc(norm(x.nodeValue)); add(hash(v), v, 'text'); }
    else { const v = norm(x.innerHTML); add(hash(v), v, 'html'); }
  }
  (root || D.body).querySelectorAll(ATTRS.map(a => `[${a}]`).join(',')).forEach(el => { if (off(el)) return;
    for (const a of ATTRS){ const c = el.getAttribute(a); if (c && LETTER.test(c)){ const v = esc(norm(c)); add(hash(v), v, 'attr'); } } });
  const m = D.querySelector('meta[name="description"]');
  for (const s of [D.title, m ? m.content : '']) if (s){ const v = esc(norm(s)); add(hash(v), v, 'head'); }
  return out;
};
})();
