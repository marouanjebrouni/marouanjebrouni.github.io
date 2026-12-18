/* Marouan Jebrouni · shared site script (header, menu, reveal, canvas animations, downloads) */
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mjT = s => (window.MJ_T ? window.MJ_T(s) : s);
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- helpers: seeded random, noise, colour ramps ---------- */
function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function h2(x, y){ let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y){ const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = t => t * t * (3 - 2 * t);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1), u = s(xf), v = s(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function ramp(stops){ const r = stops.map(hex); return (t, a = 1) => { t = Math.max(0, Math.min(1, t)) * (r.length - 1); const i = Math.min(r.length - 2, Math.floor(t)), f = t - i;
  return `rgba(${r[i].map((c, k) => Math.round(c + (r[i + 1][k] - c) * f)).join(',')},${a})`; }; }
const NDVI = ramp(['#a50026','#d73027','#f46d43','#fdae61','#fee08b','#d9ef8b','#a6d96a','#66bd63','#1a9850','#006837']);

/* ---------- animation manager: draws only visible canvases ---------- */
const anims = [];
const io = new IntersectionObserver(es => es.forEach(e => { const a = anims.find(a => a.c === e.target); if (a) a.vis = e.isIntersecting; }), {rootMargin: '80px'});
const ro = new ResizeObserver(es => es.forEach(e => { const a = anims.find(a => a.c === e.target); if (a) { size(a); if (REDUCE) a.draw(a.ctx, a.w, a.h, 14, a); } }));
function size(a){ const r = a.c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); a.w = r.width; a.h = r.height;
  a.c.width = Math.max(1, Math.round(r.width * d)); a.c.height = Math.max(1, Math.round(r.height * d)); a.ctx.setTransform(d, 0, 0, d, 0, 0); a.cache = null; }
function addAnim(c, draw, opts = {}){ if (!c || !draw) return; const a = Object.assign({c, ctx: c.getContext('2d'), draw, vis: false, w: 0, h: 0}, opts); anims.push(a); size(a); io.observe(c); ro.observe(c); if (REDUCE) draw(a.ctx, a.w, a.h, 14, a); return a; }
const T0 = performance.now();
function loop(now){ const t = (now - T0) / 1000; if (!document.hidden) for (const a of anims) if (a.vis && a.w > 0) a.draw(a.ctx, a.w, a.h, t, a); requestAnimationFrame(loop); }
if (!REDUCE) requestAnimationFrame(loop);

/* ---------- hero: multispectral pixel scan over the real photo + detection boxes ---------- */
function heroScan(img){
  const IW = img.naturalWidth || 1280, IH = img.naturalHeight || 1079;
  const sc = document.createElement('canvas'), SW = Math.round(IW / 8), SH = Math.round(IH / 8); sc.width = SW; sc.height = SH;
  const sx = sc.getContext('2d', {willReadFrequently: true}); sx.drawImage(img, 0, 0, SW, SH); let px = null;
  try { px = sx.getImageData(0, 0, SW, SH).data; } catch (e) { px = null; }
  // boxes in image pixels (photo 1280×1079)
  const BOX = [{x0: 168, y0: 578, x1: 785, y1: 1048, t: 'UAV · DJI Matrice 300 RTK', s: 'Altum-PT · 5 bands + thermal', c: '#00bbb4'},
               {x0: 812, y0: 38, x1: 1068, y1: 868, t: 'Operator · M. Jebrouni', s: 'remote pilot · agronomist', c: '#c9f25e'}];
  const HORIZON = 285;
  return function draw(ctx, W, H, t){
    ctx.clearRect(0, 0, W, H);
    const s = Math.max(W / IW, H / IH) * (REDUCE ? 1 : 1 + 0.06 * (0.5 - 0.5 * Math.cos(Math.PI * ((t % 60) / 30)))), ox = (W - IW * s) * 0.68, oy = (H - IH * s) * 0.62;
    const tp = (x, y) => [ox + x * s, oy + y * s];
    // pixel scan
    const cell = Math.max(10, Math.round(W / 64)), per = 9, p = REDUCE ? 0.62 : (t % per) / per;
    const x = W * (-0.1 + 1.25 * p), band = Math.max(160, W * 0.32), [, hy] = tp(0, HORIZON), y0 = Math.max(0, Math.ceil(hy / cell) * cell);
    for (let cx = Math.floor((x - band) / cell) * cell; cx < x; cx += cell) {
      const f = 1 - (x - cx) / band; if (f <= 0 || cx < 0) continue;
      for (let cy = y0; cy < H; cy += cell) {
        const ix = Math.floor(((cx + cell / 2 - ox) / s) / 8), iy = Math.floor(((cy + cell / 2 - oy) / s) / 8);
        let v;
        if (px && ix >= 0 && iy >= 0 && ix < SW && iy < SH) { const k = (iy * SW + ix) * 4, R = px[k], G = px[k + 1], B = px[k + 2], S = R + G + B + 1; v = ((2 * G - R - B) / S + 0.08) / 0.42; }
        else v = vnoise(cx / cell * 0.2, cy / cell * 0.2);
        ctx.fillStyle = NDVI(v, 0.62 * f * f); ctx.fillRect(cx + 1, cy + 1, cell - 2, cell - 2);
      }
    }
    if (x > 0 && x < W) {
      const g = ctx.createLinearGradient(x - 80, 0, x, 0); g.addColorStop(0, 'rgba(0,187,180,0)'); g.addColorStop(1, 'rgba(0,187,180,.35)');
      ctx.fillStyle = g; ctx.fillRect(x - 80, y0, 80, H - y0); ctx.fillStyle = 'rgba(150,255,245,.9)'; ctx.fillRect(x - 1, y0, 2, H - y0);
      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace'; ctx.fillStyle = 'rgba(200,255,250,.95)'; ctx.fillText('MS SCAN · NDVI', x + 8, y0 + 16);
    }
    // detection boxes
    BOX.forEach((b, i) => {
      const [a0, b0] = tp(b.x0, b.y0), [a1, b1] = tp(b.x1, b.y1); if (a1 < 0 || a0 > W) return;
      const L = Math.min(26, (a1 - a0) * 0.2), br = REDUCE ? 1 : 0.75 + 0.25 * Math.sin(t * 2 + i * 2);
      ctx.strokeStyle = b.c; ctx.globalAlpha = br; ctx.lineWidth = 2;
      ctx.beginPath();
      [[a0, b0, 1, 1], [a1, b0, -1, 1], [a0, b1, 1, -1], [a1, b1, -1, -1]].forEach(([X, Y, dx, dy]) => { ctx.moveTo(X + dx * L, Y); ctx.lineTo(X, Y); ctx.lineTo(X, Y + dy * L); });
      ctx.stroke(); ctx.globalAlpha = 0.35 * br; ctx.setLineDash([4, 6]); ctx.lineWidth = 1; ctx.strokeRect(a0, b0, a1 - a0, b1 - b0); ctx.setLineDash([]); ctx.globalAlpha = 1;
      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace'; const sw = ctx.measureText(mjT(b.s)).width; ctx.font = '600 12px Outfit, system-ui, sans-serif'; const tw = Math.max(ctx.measureText(mjT(b.t)).width, sw) + 18;
      const inside = b0 - 40 < 8, lx = Math.min(Math.max(inside ? a0 + 8 : a0, 6), W - tw - 6), ly = inside ? b0 + 8 : b0 - 40;
      ctx.fillStyle = 'rgba(10,17,20,.78)'; ctx.fillRect(lx, ly, tw, 34); ctx.fillStyle = b.c; ctx.fillRect(lx, ly, 3, 34);
      ctx.fillStyle = '#fff'; ctx.fillText(mjT(b.t), lx + 9, ly + 14); ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace'; ctx.fillStyle = '#b9c9cc'; ctx.fillText(mjT(b.s), lx + 9, ly + 28);
    });
    // reticle drifting over the crop rows
    if (!REDUCE) { const [rx, ry] = tp(420 + 220 * Math.sin(t * 0.21), 380 + 40 * Math.sin(t * 0.37)); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(rx, ry, 14, 0, 6.283); ctx.moveTo(rx - 22, ry); ctx.lineTo(rx - 8, ry); ctx.moveTo(rx + 8, ry); ctx.lineTo(rx + 22, ry); ctx.moveTo(rx, ry - 22); ctx.lineTo(rx, ry - 8); ctx.moveTo(rx, ry + 8); ctx.lineTo(rx, ry + 22); ctx.stroke(); }
  };
}

/* ---------- pillar 1: soil profile with crops, roots and organic matter ---------- */
function drawSoil(ctx, W, H, t, a){
  if (!a.cache) { const R = rng(7), n = Math.max(6, Math.round(W / 34)); a.cache = {
      plants: Array.from({length: n}, (_, i) => ({x: (i + 0.5) * W / n + (R() - 0.5) * 8, h: 46 + R() * 36, ph: R() * 6, roots: Array.from({length: 3}, () => ({dx: (R() - 0.5) * 50, len: 0.18 + R() * 0.22, ph: R()}))})),
      dots: Array.from({length: Math.round(W * H / 1700)}, () => ({x: R() * W, y: R(), r: 0.8 + R() * 2.2, s: 0.2 + R() * 0.8, ph: R() * 6})) }; }
  const G = H * 0.26, bands = [[G, H * 0.42, '#4a2f1c'], [H * 0.42, H * 0.6, '#6b4527'], [H * 0.6, H, '#8a6036']];
  const sky = ctx.createLinearGradient(0, 0, 0, G); sky.addColorStop(0, '#0a1114'); sky.addColorStop(1, '#16343a'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, G);
  bands.forEach(([y1, y2, c], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y1 + (i ? Math.sin(x / 70 + i * 2) * 5 : 0)); ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); });
  for (const d of a.cache.dots) { const yy = G + 6 + ((d.y + t * 0.004 * d.s) % 1) * (H * 0.36); ctx.fillStyle = `rgba(255,196,110,${0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 + d.ph))})`;
    ctx.beginPath(); ctx.arc(d.x, yy, d.r, 0, 6.283); ctx.fill(); }
  ctx.lineCap = 'round';
  for (const p of a.cache.plants) {
    for (const r of p.roots) { const grow = ((t * 0.07 + r.ph) % 1), L = H * r.len * Math.min(1, grow * 1.6); ctx.strokeStyle = `rgba(240,214,170,${0.55 * (1 - grow * 0.6)})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(p.x, G); ctx.quadraticCurveTo(p.x + r.dx * 0.3, G + L * 0.5, p.x + r.dx, G + L); ctx.stroke(); }
    const sway = Math.sin(t * 1.4 + p.ph) * 0.07, tx = p.x + Math.sin(sway) * p.h, ty = G - Math.cos(sway) * p.h;
    ctx.strokeStyle = '#59b784'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(p.x, G); ctx.quadraticCurveTo(p.x, G - p.h * 0.6, tx, ty); ctx.stroke();
    ctx.fillStyle = '#7fd19e'; for (let k = 1; k <= 3; k++) { const yy = G - p.h * k / 4, xx = p.x + (tx - p.x) * k / 4, dir = k % 2 ? 1 : -1;
      ctx.beginPath(); ctx.ellipse(xx + dir * 9, yy - 2 + Math.sin(t * 1.4 + p.ph + k) * 1.5, 10, 3.2, dir * -0.5 + sway, 0, 6.283); ctx.fill(); }
  }
  ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = '500 12px Outfit, sans-serif';
  ctx.fillText(mjT('A horizon · organic matter'), 14, H * 0.42 - 10); ctx.fillText(mjT('B horizon'), 14, H * 0.6 - 10);
}
/* ---------- pillar 2: satellite scanning a mosaic of parcels ---------- */
function drawSat(ctx, W, H, t, a){
  if (!a.cache) { const R = rng(11), parcels = []; let x = -20; const cols = ['#2e509e','#00a7e1','#59b784','#c8871a','#00bbb4','#8f6bd1'];
    while (x < W + 20) { const w = 40 + R() * 70; let y = H * 0.2; while (y < H) { const h = 26 + R() * 60; parcels.push({x, y, w: w - 3, h: h - 3, c: cols[Math.floor(R() * cols.length)], lit: -9}); y += h; } x += w; }
    a.cache = {parcels}; }
  ctx.fillStyle = '#0d1a1f'; ctx.fillRect(0, 0, W, H);
  const per = 7, p = (t % per) / per, sx = -60 + p * (W + 120), sy = H * 0.1 + Math.sin(p * Math.PI) * -10 + 14;
  for (const q of a.cache.parcels) { if (Math.abs(q.x + q.w / 2 - sx) < 46) q.lit = t; const age = t - q.lit, k = age < 0 ? 0 : Math.max(0, 1 - age / 3.2);
    ctx.fillStyle = '#16282e'; ctx.fillRect(q.x, q.y, q.w, q.h);
    if (k > 0) { ctx.globalAlpha = 0.2 + 0.65 * k; ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, q.w, q.h); ctx.globalAlpha = 1; } }
  ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1; for (let gx = 0; gx < W; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, H * 0.2); ctx.lineTo(gx, H); ctx.stroke(); }
  const beam = ctx.createLinearGradient(0, sy, 0, H); beam.addColorStop(0, 'rgba(0,167,225,.35)'); beam.addColorStop(1, 'rgba(0,167,225,.04)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(sx - 4, sy + 6); ctx.lineTo(sx + 4, sy + 6); ctx.lineTo(sx + 46, H); ctx.lineTo(sx - 46, H); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(sx, sy); ctx.fillStyle = '#d9e4e6'; ctx.fillRect(-7, -6, 14, 12); ctx.fillStyle = '#2e509e';
  ctx.fillRect(-30, -4, 20, 8); ctx.fillRect(10, -4, 20, 8); ctx.strokeStyle = '#d9e4e6'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(0, H * 0.12); ctx.quadraticCurveTo(W / 2, H * 0.02, W, H * 0.12); ctx.stroke(); ctx.setLineDash([]);
}
/* ---------- pillar 3: neural network with pulses + a growing time series ---------- */
function drawNet(ctx, W, H, t, a){
  if (!a.cache) { const L = [4, 6, 6, 3], nodes = L.map((n, i) => Array.from({length: n}, (_, j) => ({x: W * (0.14 + i * 0.24), y: H * (0.07 + (j + 0.5) * 0.36 / n)})));
    const R = rng(5), edges = []; for (let i = 0; i < L.length - 1; i++) for (const a1 of nodes[i]) for (const b1 of nodes[i + 1]) edges.push([a1, b1, R()]);
    a.cache = {nodes, edges}; }
  ctx.fillStyle = '#0d1a1f'; ctx.fillRect(0, 0, W, H);
  const {nodes, edges} = a.cache;
  ctx.lineWidth = 1; for (const [p, q] of edges) { ctx.strokeStyle = 'rgba(0,187,180,.13)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
  for (const [p, q, ph] of edges) { const k = ((t * 0.45 + ph * 3) % 3); if (k > 1) continue; const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k;
    ctx.fillStyle = 'rgba(120,255,245,.9)'; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.283); ctx.fill(); }
  nodes.flat().forEach((n, i) => { const glow = 0.5 + 0.5 * Math.sin(t * 2 + i); ctx.fillStyle = `rgba(0,167,225,${0.35 + 0.5 * glow})`; ctx.beginPath(); ctx.arc(n.x, n.y, 5.5, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke(); });
  const y0 = H * 0.5, y1 = H * 0.62, x0 = W * 0.08, x1 = W * 0.92, cyc = (t % 9) / 9, f = u => Math.exp(-(((u - 0.5) / 0.2) ** 2));
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = '#59b784'; ctx.lineWidth = 2; ctx.beginPath(); const end = Math.min(1, cyc * 1.25);
  for (let u = 0; u <= end; u += 0.01) { const yy = y1 - (y1 - y0) * (f(u) * 0.95 + 0.05 * Math.sin(u * 40)); u ? ctx.lineTo(x0 + u * (x1 - x0), yy) : ctx.moveTo(x0, yy); } ctx.stroke();
}
/* ---------- contact: drifting topographic contours ---------- */
function drawTopo(ctx, W, H, t){
  ctx.fillStyle = '#0a1114'; ctx.fillRect(0, 0, W, H);
  const s = 16, nx = Math.ceil(W / s) + 1, ny = Math.ceil(H / s) + 1, F = new Float32Array(nx * ny);
  const C = [[0.2, 0.3], [0.7, 0.6], [0.45, 0.85], [0.9, 0.2], [0.1, 0.8]].map(([cx, cy], i) => [W * (cx + 0.06 * Math.sin(t * 0.07 + i)), H * (cy + 0.08 * Math.cos(t * 0.05 + i * 2))]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * s, y = j * s; let v = 0; C.forEach(([cx, cy], k) => { v += (k % 2 ? 0.8 : 1) * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * (W * 0.16) ** 2)); }); F[j * nx + i] = v; }
  const levels = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2]; ctx.lineWidth = 1;
  levels.forEach((L, li) => { ctx.strokeStyle = li % 3 === 0 ? 'rgba(0,187,180,.32)' : 'rgba(0,167,225,.14)'; ctx.beginPath();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = F[j * nx + i], b = F[j * nx + i + 1], c = F[(j + 1) * nx + i + 1], d = F[(j + 1) * nx + i], x = i * s, y = j * s, pts = [];
      if ((a < L) !== (b < L)) pts.push([x + s * (L - a) / (b - a), y]); if ((b < L) !== (c < L)) pts.push([x + s, y + s * (L - b) / (c - b)]);
      if ((c < L) !== (d < L)) pts.push([x + s * (L - d) / (c - d), y + s]); if ((d < L) !== (a < L)) pts.push([x, y + s * (L - a) / (d - a)]);
      if (pts.length >= 2) { ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); if (pts.length === 4) { ctx.moveTo(pts[2][0], pts[2][1]); ctx.lineTo(pts[3][0], pts[3][1]); } } }
    ctx.stroke(); });
}
/* ---------- card overlay: thin scan line + grid pixels over a project image ---------- */
function drawCardScan(ctx, W, H, t, a){
  ctx.clearRect(0, 0, W, H); const per = 6 + (a.seed || 0), p = ((t + (a.seed || 0) * 1.7) % per) / per, y = H * p;
  const g = ctx.createLinearGradient(0, y - 60, 0, y); g.addColorStop(0, 'rgba(0,187,180,0)'); g.addColorStop(1, 'rgba(0,187,180,.28)'); ctx.fillStyle = g; ctx.fillRect(0, y - 60, W, 60);
  ctx.fillStyle = 'rgba(160,255,245,.85)'; ctx.fillRect(0, y - 1, W, 1.5);
  const c = 18; for (let x = 0; x < W; x += c) { const v = vnoise(x / 60 + (a.seed || 0), t * 0.3); if (v > 0.72) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.strokeRect(x + 2, y - c - 2, c - 4, c - 4); } }
}
const ANIM = {soil: drawSoil, sat: drawSat, net: drawNet, topo: drawTopo, card: drawCardScan};

/* ---------- header, menu, reveal, counters, copy ---------- */
const hdr = $('#hdr'), ov = $('#overlay');
const onScroll = () => hdr && hdr.classList.toggle('solid', window.scrollY > 30 || document.body.dataset.solid === '1');
addEventListener('scroll', onScroll, {passive: true}); onScroll();
if ($('#menuBtn')) {
  $('#menuBtn').addEventListener('click', () => { ov.classList.add('open'); $('#menuBtn').setAttribute('aria-expanded', 'true'); });
  const closeMenu = () => { ov.classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); };
  $('#menuClose').addEventListener('click', closeMenu); ov.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
}
const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); if (e.target._onIn) e.target._onIn(); } }), {threshold: 0.12});
function reveal(el, fn){ if (fn) el._onIn = fn; rio.observe(el); }
$$('.rv').forEach(el => reveal(el));
function countUp(el){ const end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, dur = 1400, t0 = performance.now(), fmt = v => v.toLocaleString(({fr: 'fr-FR', es: 'es-ES'})[document.documentElement.lang] || 'en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec}).replace(/\u202f/g, '\u00a0');
  el._fmt = () => { el.textContent = fmt(end); };
  if (REDUCE) { el.textContent = fmt(end); return; }
  const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(end * e); if (k < 1) requestAnimationFrame(step); else el._run = false; }; el._run = true; requestAnimationFrame(step); }
$$('[data-count]').forEach(el => { el.textContent = '0'; reveal(el, () => countUp(el)); });
/* numbers follow the page language (1,941 · 1 941 · 1941; 0.84 · 0,84) */
document.addEventListener('mj:lang', () => $$('[data-count]').forEach(el => { if (el._fmt && !el._run) el._fmt(); }));
function copyText(text, btn, msgEl, okMsg){
  const done = () => { if (msgEl) msgEl.textContent = okMsg; else { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = o, 1500); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(() => { if (msgEl) msgEl.textContent = 'Copy not allowed here: select the text instead.'; });
  else if (msgEl) msgEl.textContent = 'Copy not allowed here: select the text instead.';
}
const ce = $('#copyEmail'); if (ce) ce.addEventListener('click', e => copyText('marouanjebrouni839@gmail.com', e.currentTarget, $('#copyMsg'), 'Address copied to your clipboard.'));

/* canvases declared in HTML */
$$('canvas[data-anim]').forEach((c, i) => addAnim(c, ANIM[c.dataset.anim], {seed: i}));
/* ---------- hero: slideshow revealed through a rotating transparent "M" / "J" monogram (pixel-scan filter on the portrait slide) ---------- */
function heroShow(cv){
  // order asked for: portrait, canopy, drone over a green field, fertiliser, maize rows, river canopy
  const SL = [{src: 'assets/img/hero_me.jpg', fx: .5, fy: 0, mfx: .74, scan: true, hold: 2.6}, {src: 'assets/img/hero_canopy.jpg', fx: .5, fy: .5}, {src: 'assets/img/hero_drone.jpg', fx: .2, fy: .6, mfx: .2},
    {src: 'assets/img/hero_npk.jpg', fx: .5, fy: .5, mfx: .45}, {src: 'assets/img/hero_maize.jpg', fx: .5, fy: .5}, {src: 'assets/img/hero_river.jpg', fx: .5, fy: .5}];
  SL.forEach(s => { s.img = new Image(); s.img.decoding = 'async'; s.img.src = s.src; });
  const ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
  const rs = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
  rs(); window.addEventListener('resize', rs);
  const HOLD = 1.25, FLIP = .42; let cur = 0, nf = 0, t0 = performance.now() / 1000;
  // the letter alternates at every flip, M then J, so the visitor reads the monogram MJ
  const LET = ['M', 'J'];
  const holdOf = i => SL[i].hold || HOLD;
  // cover, no zoom: the whole width of each photo stays visible on wide screens
  function cover(c, it){ const im = it.img; if (!im.naturalWidth) return null; const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s, fx = W < H && it.mfx != null ? it.mfx : it.fx, x = (W - iw) * fx, y = (H - ih) * it.fy; c.drawImage(im, x, y, iw, ih); return {s, x, y}; }
  let sx = null;
  function scan(c, it, g, p){ const im = it.img; if (!im.naturalWidth || REDUCE) return; if (!sx) { const q = document.createElement('canvas'); q.width = Math.round(im.naturalWidth / 10); q.height = Math.round(im.naturalHeight / 10); const qx = q.getContext('2d', {willReadFrequently: true}); qx.drawImage(im, 0, 0, q.width, q.height); try { sx = {w: q.width, h: q.height, d: qx.getImageData(0, 0, q.width, q.height).data}; } catch (e) { sx = {w: 0}; } }
    if (!sx.w) return; const cell = Math.max(12, Math.round(W / 70)), x = W * (-0.1 + 1.25 * p), band = Math.max(180, W * .3), y0 = H * .3;
    for (let cx = Math.floor((x - band) / cell) * cell; cx < x; cx += cell) { const f = 1 - (x - cx) / band; if (f <= 0 || cx < 0) continue;
      for (let cy = Math.floor(y0 / cell) * cell; cy < H; cy += cell) { const ix = Math.floor(((cx + cell / 2 - g.x) / g.s) / 10), iy = Math.floor(((cy + cell / 2 - g.y) / g.s) / 10); if (ix < 0 || iy < 0 || ix >= sx.w || iy >= sx.h) continue;
        const k = (iy * sx.w + ix) * 4, R = sx.d[k], G = sx.d[k + 1], B = sx.d[k + 2], S = R + G + B + 1, v = ((2 * G - R - B) / S + .08) / .42; c.fillStyle = NDVI(v, .5 * f * f); c.fillRect(cx + 1, cy + 1, cell - 2, cell - 2); } }
    if (x > 0 && x < W) { c.fillStyle = 'rgba(200,255,245,.75)'; c.fillRect(x - 1, y0, 2, H - y0); } }
  // the letter: a solid tinted-glass M or J that flips like a coin; the photo and the letter change when it is edge-on
  const lay = document.createElement('canvas'), lx = lay.getContext('2d');
  function draw(now){ const T = now / 1000; let el = T - t0; const hold = holdOf(cur);
    if (el > hold + FLIP) { cur = (cur + 1) % SL.length; nf++; t0 = T; el = 0; }
    const p = REDUCE ? 0 : Math.max(0, Math.min(1, (el - hold) / FLIP)), th = p * Math.PI, shown = p < .5 ? cur : (cur + 1) % SL.length, ch = LET[(p < .5 ? nf : nf + 1) % 2];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#05090b'; ctx.fillRect(0, 0, W, H);
    const g = cover(ctx, SL[shown]); if (g && SL[shown].scan && shown === cur) scan(ctx, SL[shown], g, Math.min(1, el / (hold + FLIP)));
    const js = Math.min(H * .8, W * .78), jx = W / 2, jy = H * .52;
    if (lay.width !== cv.width || lay.height !== cv.height) { lay.width = cv.width; lay.height = cv.height; }
    lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, lay.width, lay.height); lx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the J is a window: the same photo seen through it, turned and slightly darker (no colour of its own)
    lx.save(); lx.translate(jx, jy); const sxv = Math.max(.02, Math.abs(Math.cos(th))), sk = .22 * Math.sin(th), pu = 1 + .06 * Math.sin(th); lx.transform(sxv, sk * .35, 0, pu, 0, 0);
    lx.font = `800 ${js}px Outfit, sans-serif`; lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.fillStyle = '#fff'; lx.fillText(ch, 0, 0); lx.restore();
    lx.save(); lx.globalCompositeOperation = 'source-in'; lx.translate(jx, jy); lx.rotate(.42 + .5 * th + .02 * Math.sin(T * .6)); lx.scale(1.22, 1.22); lx.translate(-jx, -jy);
    lx.filter = 'brightness(.8) contrast(1.06) saturate(1.05)'; cover(lx, SL[shown]); lx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lay, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!REDUCE) requestAnimationFrame(draw); }
  const start = () => requestAnimationFrame(draw); (document.fonts && document.fonts.load) ? document.fonts.load('800 100px Outfit').then(start, start) : start();
  if (REDUCE) SL[0].img.addEventListener('load', () => requestAnimationFrame(draw), {once: true});
}
const hcv = $('#heroCv'); if (hcv) heroShow(hcv);
const pv = $('#playVid'), vm = $('#vmodal'), vp = $('#vplayer');
if (pv && vm && vp) { const close = () => { vm.classList.remove('open'); vp.pause(); }; pv.addEventListener('click', () => { vm.classList.add('open'); vp.currentTime = 0; vp.play().catch(() => {}); }); $('#vclose').addEventListener('click', close); vm.addEventListener('click', e => { if (e.target === vm) close(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); }

/* lazy videos: play only when visible */
const vio = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { if (v.dataset.auto === '1' && !REDUCE) v.play().catch(() => {}); } else if (!v.paused && v.dataset.auto === '1') v.pause(); }), {threshold: 0.25});
$$('video[data-auto]').forEach(v => vio.observe(v));

/* section nav highlight (project pages) */
const links = $$('.pnavbar a, .toc a'); if (links.length) {
  const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const sio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { links.forEach(l => l.classList.remove('on')); const a = map.get(e.target.id); if (a) { $$(`a[href="#${e.target.id}"]`).forEach(x => x.classList.add('on')); const bar = a.closest('.pnavbar .wrap'); if (bar) bar.scrollTo({left: a.offsetLeft - 40, behavior: 'smooth'}); } } }), {rootMargin: '-45% 0px -50% 0px'});
  map.forEach((a, id) => { const s = document.getElementById(id); if (s) sio.observe(s); });
}

/* downloads inside the claude.ai preview (normal links everywhere else) */
let DL = null;
try { const u = window.claude && window.claude.use ? window.claude.use('downloads') : null; if (u && u.then) u.then(d => { DL = d; }).catch(() => {}); } catch (e) {}
async function fetchAny(path){ for (const u of [path, path + '.txt']) { try { const r = await fetch(u); if (r.ok) return r; } catch (e) {} } throw new Error('missing ' + path); }
function loadJSZip(){ return window.JSZip ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }); }
document.addEventListener('click', async e => {
  const a = e.target.closest('a[data-dl]'); if (!a) return;
  const zipList = a.dataset.zipfiles ? JSON.parse(a.dataset.zipfiles) : null, msg = $(a.dataset.msg || '#dlmsg'), say = t => { if (msg) msg.textContent = t; };
  const name = a.getAttribute('download') || a.getAttribute('href').split('/').pop();
  if (!DL) { // normal web: if a zip is missing on this host, build it client-side
    if (!zipList) return; e.preventDefault();
    try { const r = await fetch(a.href, {method: 'HEAD'}); if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) { location.href = a.href; return; } } catch (err) {}
    say('Preparing the archive…'); await loadJSZip(); const z = new JSZip(), base = a.dataset.base;
    for (const f of zipList) z.file(a.dataset.root + '/' + f, await (await fetchAny(base + f)).blob());
    const blob = await z.generateAsync({type: 'blob'}), u = URL.createObjectURL(blob), t = document.createElement('a'); t.href = u; t.download = name; document.body.appendChild(t); t.click(); t.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); say(`${name} downloaded.`); return;
  }
  e.preventDefault();
  try { say(`Preparing ${name}…`); let data;
    if (zipList) { try { const r = await fetch(a.href); if (r.ok) data = await r.blob(); } catch (err) {}
      if (!data) { await loadJSZip(); const z = new JSZip(); for (const f of zipList) z.file(a.dataset.root + '/' + f, await (await fetchAny(a.dataset.base + f)).blob()); data = await z.generateAsync({type: 'blob'}); } }
    else data = await (await fetchAny(a.getAttribute('href'))).blob();
    await DL.save({filename: name, data}); say(`${name} saved.`); }
  catch (err) { const c = err && err.code; say(c === 'declined' ? 'Download cancelled.' : c === 'rate_limited' ? 'A download prompt is already open; try again in a moment.' : 'Download not available in this view.'); }
});

window.MJ = {$, $$, esc, REDUCE, rng, vnoise, ramp, NDVI, addAnim, reveal, copyText, fetchAny};
})();
