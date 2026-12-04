/* Maize fusarium page: layer viewers, capture grid, band explorer, registration slider, charts */
(() => {
const {$, $$, esc, REDUCE, reveal, addAnim, NDVI} = window.MJ;
const A = 'assets/maize/';
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

/* hero: cycle through layers */
const hl = $('#heroLayers');
if (hl && !REDUCE) { const imgs = $$('img', hl); let i = 0;
  setInterval(() => { imgs[i].style.opacity = 0; i = (i + 1) % imgs.length; imgs[i].style.opacity = 1; $('#heroCap').textContent = imgs[i].dataset.l; }, 3200); }

/* growth stages */
const ST = [['V6','6 leaves','#9bd36a'],['V10','10 leaves','#59b784'],['VT','tasselling','#c8871a'],['R1','silking','#b4532a']];
$('#stages').innerHTML = ST.map(([k, d, c], i) => `<div class="card" style="padding:.9rem;background:var(--night2);border-color:#22343a"><span class="mono-t" style="color:${c}">MISSION ${i + 1}</span><h3 style="font-size:1.6rem;margin:.2rem 0;color:#fff">${k}</h3><p>${d}</p></div>`).join('');

/* flight plan overlay: sweeping swath */
const pc = $('#planCv');
if (pc) addAnim(pc, (ctx, W, H, t) => { ctx.clearRect(0, 0, W, H); const p = REDUCE ? 0.5 : (t % 8) / 8;
  ctx.save(); ctx.translate(W * 0.5, H * 0.5); ctx.rotate(-0.68); const L = Math.hypot(W, H), y = -L / 2 + p * L;
  const g = ctx.createLinearGradient(0, y - 70, 0, y); g.addColorStop(0, 'rgba(201,242,94,0)'); g.addColorStop(1, 'rgba(201,242,94,.32)'); ctx.fillStyle = g; ctx.fillRect(-L, y - 70, 2 * L, 70);
  ctx.fillStyle = 'rgba(220,255,160,.9)'; ctx.fillRect(-L, y - 1, 2 * L, 2); ctx.restore(); });

/* 200-capture grid revealed in flight order */
const gc = $('#gridCv'); let gridImg = new Image(), gridKind = 'cir', gridStart = null;
function loadGrid(k){ gridKind = k; const im = new Image(); im.onload = () => { gridImg = im; gridStart = performance.now(); }; im.src = A + 'grid_' + k + '.jpg'; }
$$('#flight [data-g]').forEach(b => b.addEventListener('click', () => { $$('#flight [data-g]').forEach(x => x.setAttribute('aria-pressed', x === b)); loadGrid(b.dataset.g); }));
if (gc) { const a = addAnim(gc, (ctx, W, H) => { ctx.fillStyle = '#0d1a1f'; ctx.fillRect(0, 0, W, H); if (!gridImg.complete || !gridImg.naturalWidth) return;
    if (!a.started) return; const n = REDUCE ? 200 : Math.min(200, Math.floor((performance.now() - gridStart) / 22)); const tw = W / 20, th = H / 10, sw = gridImg.naturalWidth / 20, sh = gridImg.naturalHeight / 10;
    for (let i = 0; i < n; i++) { const c = i % 20, r = Math.floor(i / 20); ctx.drawImage(gridImg, c * sw, r * sh, sw, sh, c * tw + 1, r * th + 1, tw - 2, th - 2); }
    if (n < 200) { const c = n % 20, r = Math.floor(n / 20); ctx.strokeStyle = '#c9f25e'; ctx.lineWidth = 2; ctx.strokeRect(c * tw + 1, r * th + 1, tw - 2, th - 2); } });
  reveal(gc, () => { a.started = true; loadGrid(gridKind); }); }

/* spectrum + band explorer */
const BANDS = [['b1_blue','Blue','475 nm ± 32',475,32,'#2f6bff','soil bright, canopy dark'],['b2_green','Green','560 nm ± 27',560,27,'#2fbf5a','chlorophyll reflects green'],['b3_red','Red','668 nm ± 14',668,14,'#e5383b','chlorophyll absorbs red: canopy dark'],
  ['b5_rededge','Red edge','717 nm ± 12',717,12,'#b5179e','steep rise, early stress signal'],['b4_nir','NIR','842 nm ± 57',842,57,'#8d0801','canopy appears bright']];
const sp = $('#spectrum'); const pos = nm => (nm - 400) / 500 * 100;
sp.innerHTML = BANDS.map((b, i) => `<div class="bd" data-i="${i}" style="left:${pos(b[3] - b[4])}%;width:${pos(b[3] + b[4]) - pos(b[3] - b[4])}%"><b>${b[1]}</b></div>`).join('');
$('#bandx').innerHTML = BANDS.map((b, i) => `<button aria-pressed="${i === 4}" data-i="${i}"><img src="${A}c26_${b[0]}.jpg" alt="${b[1]} band" loading="lazy"><span><em style="font-style:normal"><i style="background:${b[5]}"></i>${b[1]}</em>${b[3]}</span></button>`).join('');
function setBand(i){ const b = BANDS[i]; $('#bandBig').src = A + 'c26_' + b[0] + '.jpg'; $('#bandBig').alt = b[1] + ' band of one capture'; $('#bandInfo').textContent = `${b[1].toUpperCase()} · ${b[2]} · ${b[6]}`;
  $$('#bandx button').forEach(x => x.setAttribute('aria-pressed', x.dataset.i == i)); $$('#spectrum .bd').forEach(x => x.classList.toggle('on', x.dataset.i == i)); }
$$('#bandx button').forEach(b => b.addEventListener('click', () => { setBand(+b.dataset.i); clearInterval(bandTimer); }));
let bandTimer = null, bi = 4; setBand(4);
reveal($('#bandx'), () => { if (!REDUCE) bandTimer = setInterval(() => { bi = (bi + 1) % 5; setBand(bi); }, 2600); });

/* registration slider */
const cmp = $('#cmp'); if (cmp) { const r = $('input', cmp); r.addEventListener('input', () => cmp.style.setProperty('--x', r.value + '%'));
  reveal(cmp, () => { if (REDUCE) return; let t0 = performance.now(); const step = now => { const k = Math.min(1, (now - t0) / 1600), v = 50 + 38 * Math.sin(k * Math.PI * 2) * (1 - k); r.value = v; cmp.style.setProperty('--x', v + '%'); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }); }

fetch(A + 'c26_meta.json').then(r => r.json()).then(m => {
  const names = {1: 'Blue', 3: 'Red', 4: 'NIR', 5: 'Red edge'};
  $('#shiftTbl').innerHTML = `<table style="color:#dfe8ea"><thead><tr><th style="color:#9fb0b5">Band</th><th class="n" style="color:#9fb0b5">Shift x (px)</th><th class="n" style="color:#9fb0b5">Shift y (px)</th><th class="n" style="color:#9fb0b5">ECC</th></tr></thead><tbody>` +
    [1, 3, 5, 4].map(k => `<tr><td style="border-color:#22343a">${names[k]}</td><td class="n" style="border-color:#22343a">${m.shifts_px[k][0].toFixed(1)}</td><td class="n" style="border-color:#22343a">${m.shifts_px[k][1].toFixed(1)}</td><td class="n" style="border-color:#22343a">${m.ecc[k].toFixed(2)}</td></tr>`).join('') + '</tbody></table>';
  drawHist(m);
}).catch(() => {});

/* layer viewer */
const LAYERS = [['rgb','True colour','c26_rgb.jpg','Red, green, blue composite'],['cir','Colour infrared','c26_cir.jpg','NIR shown as red: dense canopy glows'],['ndvi','NDVI','c26_ndvi.jpg','ramp'],['ndre','NDRE','c26_ndre.jpg','ramp'],
  ['gndvi','GNDVI','c26_gndvi.jpg','ramp'],['mask','Otsu mask','c26_mask.png','White: vegetation kept · black: soil removed'],['veg','Plants only','c26_rgb_masked.jpg','Pixels passed to the indices and the model']];
const lvS = $('#lvStage'), lvT = $('#lvTools'), lvL = $('#lvLegend');
lvS.innerHTML = LAYERS.map((l, i) => `<img src="${A + l[2]}" alt="${l[1]} layer" loading="lazy" style="opacity:${i ? 0 : 1}" data-k="${l[0]}">`).join('') + '<canvas data-anim="card" aria-hidden="true"></canvas>';
lvT.innerHTML = LAYERS.map((l, i) => `<button data-i="${i}" aria-pressed="${!i}">${l[1]}</button>`).join('');
const rampCss = 'linear-gradient(90deg,#a50026,#f46d43,#fee08b,#d9ef8b,#66bd63,#006837)';
function setLayer(i){ $$('img', lvS).forEach((im, j) => im.style.opacity = j === i ? 1 : 0); $$('button', lvT).forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  const l = LAYERS[i]; lvL.innerHTML = l[3] === 'ramp' ? `<span>${l[1]} low</span><span class="ramp" style="background:${rampCss}"></span><span>high</span><span style="margin-left:auto;opacity:.75">display stretched 2–98 %</span>` : `<span>${esc(l[3])}</span>`; }
$$('button', lvT).forEach(b => b.addEventListener('click', () => { setLayer(+b.dataset.i); clearInterval(lvTimer); }));
let lvTimer = null, li = 0; setLayer(0); window.MJ.addAnim($('canvas', lvS), (ctx, W, H, t, a) => {}, {});
reveal(lvS, () => { if (!REDUCE) lvTimer = setInterval(() => { li = (li + 1) % LAYERS.length; setLayer(li); }, 2800); });

/* NDVI histogram with Otsu threshold */
function drawHist(m){
  const s = $('#hist'); s.innerHTML = ''; const W = 520, H = 230, L = 40, R = 12, T = 14, B = 34, c = m.ndvi_hist.counts, e = m.ndvi_hist.edges, mx = Math.max(...c);
  const x = v => L + (v - e[0]) / (e[e.length - 1] - e[0]) * (W - L - R), y = v => H - B - v / mx * (H - T - B);
  svgEl('line', {x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: '#cfd6d8'}, s);
  c.forEach((v, i) => { const mid = (e[i] + e[i + 1]) / 2, r = svgEl('rect', {x: x(e[i]) + .4, width: Math.max(1, x(e[i + 1]) - x(e[i]) - .8), y: H - B, height: 0, fill: NDVI((mid + .2) / 1.1), rx: 1}, s);
    r.dataset.y = y(v); r.dataset.h = H - B - y(v); });
  const tx = x(m.otsu_ndvi); svgEl('line', {x1: tx, x2: tx, y1: T, y2: H - B, stroke: '#0a1114', 'stroke-dasharray': '4 4', 'stroke-width': 1.5}, s);
  const lab = svgEl('text', {x: tx + 6, y: T + 12, 'font-size': 12, fill: '#0a1114', 'font-weight': 600}, s); lab.textContent = `Otsu threshold = ${m.otsu_ndvi.toFixed(2)}`;
  const l2 = svgEl('text', {x: x(e[0]) + 4, y: T + 30, 'font-size': 11.5, fill: '#55626a'}, s); l2.textContent = 'soil';
  const l3 = svgEl('text', {x: W - R - 4, y: T + 30, 'font-size': 11.5, fill: '#55626a', 'text-anchor': 'end'}, s); l3.textContent = `vegetation, ${(m.vegetation_fraction * 100).toFixed(0)} % of pixels`;
  [-0.5, 0, 0.5].filter(v => v > e[0] && v < e[e.length - 1]).forEach(v => { const t = svgEl('text', {x: x(v), y: H - B + 16, 'font-size': 11, fill: '#55626a', 'text-anchor': 'middle'}, s); t.textContent = v.toFixed(1); });
  const ax = svgEl('text', {x: (W + L) / 2, y: H - 4, 'font-size': 11.5, fill: '#55626a', 'text-anchor': 'middle'}, s); ax.textContent = 'NDVI (from normalised digital numbers of this capture)';
  $('#histSub').textContent = `Capture shown on the left, ${(m.size[0] * m.size[1] / 1e6).toFixed(1)} M display pixels; the threshold is found automatically.`;
  reveal(s, () => $$('rect', s).forEach((r, i) => { r.style.transition = `all .6s ${i * 6}ms cubic-bezier(.2,.7,.2,1)`; requestAnimationFrame(() => { r.setAttribute('y', r.dataset.y); r.setAttribute('height', r.dataset.h); }); }));
  if (REDUCE) $$('rect', s).forEach(r => { r.setAttribute('y', r.dataset.y); r.setAttribute('height', r.dataset.h); });
}

/* indices chips */
const IDX = ['NDVI','NDVI_B','NDVI_G','NLI','NPCI','ARI2','GI','GRVI','MTVI1','CIVE','CI','CRIRE','CRIR','RDVI','SR','SIPI','EVI','GDVI','OSAVI','PPR','PSRI','VARI'];
const KEEP = new Set(['CI','CIVE','CRIRE','CRIR','GI','MTVI1','NPCI','OSAVI','PPR']);
$('#idxChips').innerHTML = IDX.map(k => `<span class="${KEEP.has(k) ? 'hot' : ''}">${k}</span>`).join('');

/* ground-truth steps */
const TS = [['S2','Flag suspect zones','Sentinel-2 indices (10 m) before each flight point to stressed areas.','#00a7e1'],['900','Delimit blocks','900 m² blocks, presumed healthy or potentially affected.','#59b784'],
  ['15','Sample plants','100 m² sub-blocks, ≈ 15 plants each on a grid, scored visually.','#c8871a'],['LAB','Confirm in the lab','Stem and root fragments: Fusarium isolated on PDA, spores checked under the microscope.','#b4532a']];
$('#truthSteps').innerHTML = TS.map(([ic, h, p, c], i) => `<div class="card"><span class="ic" style="background:${c};color:#fff">${ic}</span><span class="mono-t" style="color:var(--muted)">0${i + 1}</span><h3>${h}</h3><p>${p}</p></div>`).join('');

/* class balance */
(() => { const s = $('#balance'), D = [['V6',47.8],['V10',49.0],['VT',49.0],['R1',49.1]], W = 520, H = 200, L = 46, R = 10, bw = (W - L - R) / 4;
  D.forEach(([k, d], i) => { const x0 = L + i * bw + 10, w = bw - 20, top = 16, h = 130;
    const r1 = svgEl('rect', {x: x0, y: top, width: w, height: h * (100 - d) / 100, fill: '#59b784', rx: 3}, s), r2 = svgEl('rect', {x: x0, y: top + h * (100 - d) / 100 + 2, width: w, height: h * d / 100 - 2, fill: '#c8871a', rx: 3}, s);
    const t1 = svgEl('text', {x: x0 + w / 2, y: top + 22, 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 600}, s); t1.textContent = `${(100 - d).toFixed(1)} %`;
    const t2 = svgEl('text', {x: x0 + w / 2, y: top + h - 10, 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 600}, s); t2.textContent = `${d.toFixed(1)} %`;
    const t3 = svgEl('text', {x: x0 + w / 2, y: top + h + 22, 'text-anchor': 'middle', 'font-size': 13, fill: '#0a1114', 'font-weight': 600}, s); t3.textContent = k; });
  const n = svgEl('text', {x: 4, y: 90, 'font-size': 11, fill: '#55626a', transform: 'rotate(-90 12 90)'}, s); n.textContent = 'share of area';
})();

/* performance charts (values from the project report) */
const PERF = { // Set I, test set: [V6, V10, VT, R1]
  OA:        {BPNN: [.39,.59,.72,.81], RF: [.53,.62,.73,.83], SVM: [.48,.60,.71,.80], XGBoost: [.53,.53,.72,.81]},
  Recall:    {BPNN: [.32,.60,.71,.76], RF: [.38,.64,.72,.84], SVM: [.30,.59,.70,.75], XGBoost: [.37,.36,.71,.76]},
  Precision: {BPNN: [.64,.75,.79,.85], RF: [.52,.77,.75,.73], SVM: [.47,.90,.75,.84], XGBoost: [.52,.53,.79,.85]},
  F1:        {BPNN: [.43,.67,.75,.80], RF: [.44,.69,.73,.78], SVM: [.36,.71,.72,.80], XGBoost: [.43,.42,.75,.80]}};
const MC = {BPNN: '#f07167', RF: '#00bbb4', SVM: '#5b7c86', XGBoost: '#a5c8ff'}, STG = ['V6','V10','VT','R1'];
$('#metricSeg').innerHTML = Object.keys(PERF).map((k, i) => `<button data-m="${k}" aria-pressed="${!i}" style="background:${i ? 'transparent' : ''};color:${i ? '#cfe0e2' : ''};border-color:#2c4249">${k === 'OA' ? 'Overall accuracy' : k === 'F1' ? 'F1-score' : k}</button>`).join('');
$('#perfLeg').innerHTML = Object.keys(MC).map(k => `<span style="color:#cfe0e2"><i style="background:${MC[k]}"></i>${k}</span>`).join('');
function axes(s, W, H, L, B, T, ymax, dark){ const col = dark ? '#2c4249' : '#e1e6e8', tc = dark ? '#9fb0b5' : '#55626a';
  for (let v = 0; v <= ymax + 1e-9; v += 0.2) { const y = H - B - v / ymax * (H - B - T); svgEl('line', {x1: L, x2: W - 8, y1: y, y2: y, stroke: col}, s); const t = svgEl('text', {x: L - 6, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: tc}, s); t.textContent = v.toFixed(1); } }
function perf(metric){ const s = $('#perfChart'); s.innerHTML = ''; const W = 560, H = 300, L = 36, B = 30, T = 10, gw = (W - L - 8) / 4, models = Object.keys(MC), bw = (gw - 26) / models.length;
  axes(s, W, H, L, B, T, 1, true);
  STG.forEach((st, i) => { models.forEach((m, j) => { const v = PERF[metric][m][i], h = v * (H - B - T), x = L + i * gw + 13 + j * bw;
      const r = svgEl('rect', {x: x + 1, width: bw - 2, y: H - B, height: 0, fill: MC[m], rx: 2}, s); r.style.transition = `all .7s ${(i * 4 + j) * 35}ms cubic-bezier(.2,.7,.2,1)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { r.setAttribute('y', H - B - h); r.setAttribute('height', h); }));
      const tl = svgEl('title', {}, r); tl.textContent = `${m}, ${st}: ${v.toFixed(2)}`;
      if (m === 'RF') { const t = svgEl('text', {x: x + bw / 2, y: H - B - h - 5, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#fff', 'font-weight': 600}, s); t.textContent = v.toFixed(2); } });
    const t = svgEl('text', {x: L + i * gw + gw / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 13, fill: '#fff', 'font-weight': 600}, s); t.textContent = st; }); }
$$('#metricSeg button').forEach(b => b.addEventListener('click', () => { $$('#metricSeg button').forEach(x => { const on = x === b; x.setAttribute('aria-pressed', on); x.style.background = on ? '' : 'transparent'; x.style.color = on ? '' : '#cfe0e2'; }); perf(b.dataset.m); }));
reveal($('#perfChart'), () => perf('OA'));

/* significant features per stage */
reveal($('#sigChart'), () => { const s = $('#sigChart'), D = [1, 17, 20, 18], W = 520, H = 170, L = 50, R = 40;
  D.forEach((v, i) => { const y = 14 + i * 36, w = v / 27 * (W - L - R); const t = svgEl('text', {x: L - 10, y: y + 17, 'text-anchor': 'end', 'font-size': 13, fill: '#fff', 'font-weight': 600}, s); t.textContent = STG[i];
    svgEl('rect', {x: L, y, width: W - L - R, height: 24, fill: '#172a30', rx: 4}, s); const r = svgEl('rect', {x: L, y, width: 0, height: 24, fill: i === 2 ? '#c9f25e' : '#00bbb4', rx: 4}, s);
    r.style.transition = `width .9s ${i * 120}ms cubic-bezier(.2,.7,.2,1)`; requestAnimationFrame(() => requestAnimationFrame(() => r.setAttribute('width', w)));
    const n = svgEl('text', {x: L + w + 8, y: y + 17, 'font-size': 12.5, fill: '#cfe0e2'}, s); n.textContent = `${v} / 27`; }); });

/* RF Set I vs Set II vs CV (F1) */
reveal($('#rfChart'), () => { const s = $('#rfChart'), D = {I: [.44,.69,.73,.78], II: [.45,.71,.74,.82], CV: [.44,.70,.72,.81]}, C = {I: '#3c5a64', II: '#00bbb4', CV: '#c9f25e'}, W = 520, H = 190, L = 36, B = 26, T = 8, gw = (W - L - 8) / 4, bw = (gw - 30) / 3;
  axes(s, W, H, L, B, T, 1, true);
  STG.forEach((st, i) => { ['I','II','CV'].forEach((k, j) => { const v = D[k][i], h = v * (H - B - T), x = L + i * gw + 15 + j * bw;
      const r = svgEl('rect', {x: x + 1, width: bw - 2, y: H - B, height: 0, fill: C[k], rx: 2}, s); r.style.transition = `all .7s ${(i * 3 + j) * 50}ms cubic-bezier(.2,.7,.2,1)`;
      requestAnimationFrame(() => requestAnimationFrame(() => { r.setAttribute('y', H - B - h); r.setAttribute('height', h); }));
      const tl = svgEl('title', {}, r); tl.textContent = `${k === 'CV' ? 'Set II, 5-fold CV' : 'Set ' + k + ', test'} at ${st}: F1 ${v.toFixed(2)}`; });
    const t = svgEl('text', {x: L + i * gw + gw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 13, fill: '#fff', 'font-weight': 600}, s); t.textContent = st; }); });
})();
