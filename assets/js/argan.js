/* SIG-ARGANE page: sources, IDW explainer, Sentinel-2 flow, dataset composition, modelling chain */
(() => {
const {$, $$, REDUCE, reveal} = window.MJ;
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };

/* data sources */
const SRC = [['REC','Field records','Fruit weighed tree by tree on sample trees of the monitoring plots; cleaned, checked and averaged per plot.','#2f6b4a'],
  ['1 HA','One-hectare grid','Seven grids aligned on the Sentinel-2 tiles, 1.26 M cells with 14 thematic attributes.','#c8871a'],
  ['IDW','Weather stations','Monthly series from six national weather stations: rainfall, temperature, humidity.','#2e509e'],
  ['S2','Sentinel-2 L2A','84 images, spring and summer, seven tiles; ten vegetation indices per pixel.','#1a9850'],
  ['DB','Earlier compilations','Yield and satellite variables from earlier campaigns, harmonised with the new extraction.','#b4532a']];
$('#srcCards').innerHTML = SRC.map(([ic, h, p, c], i) => `<div class="card rv ${['','d1','d2'][i % 3]}"><span class="ic" style="background:${c};color:#fff;font-size:.72rem">${ic}</span><h3>${h}</h3><p>${p}</p></div>`).join('');
$$('#srcCards .rv').forEach(e => reveal(e));

/* IDW explainer */
const ST = [['Station 1', 12, -150, -70], ['Station 2', 18, 150, -95], ['Station 3', 25, 175, 90], ['Station 4', 30, -165, 120], ['Station 5', 40, 25, 160], ['Station 6', 60, -10, -160]];
const svg = $('#idwSvg'), cx = 280, cy = 190;
function idw(p){ svg.innerHTML = ''; const inv = ST.map(s => 1 / Math.pow(s[1], p)), S = inv.reduce((a, b) => a + b, 0), w = inv.map(v => v / S);
  ST.forEach((s, i) => { const x = cx + s[2], y = cy + s[3];
    const ln = el('line', {x1: cx, y1: cy, x2: x, y2: y, stroke: '#b4532a', 'stroke-width': (1 + 16 * w[i]).toFixed(2), 'stroke-linecap': 'round', opacity: (.35 + .65 * w[i]).toFixed(2)}, svg); ln.style.transition = 'stroke-width .4s, opacity .4s';
    el('path', {d: `M${x} ${y - 14} l11 19 h-22 z`, fill: '#b4532a'}, svg);
    el('text', {x, y: y + (s[3] < 0 ? -22 : 24), 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600, fill: '#0a1114'}, svg, s[0]);
    el('text', {x, y: y + (s[3] < 0 ? -8 : 38), 'text-anchor': 'middle', 'font-size': 12, fill: '#55626a'}, svg, `d = ${s[1]} km · w = ${w[i].toFixed(3)}`); });
  el('circle', {cx, cy, r: 16, fill: '#2f6b4a', stroke: '#fff', 'stroke-width': 3}, svg); el('text', {x: cx, y: cy + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#fff'}, svg, 'P');
  $('#idwPv').textContent = `p = ${p}`; $('#idwTop').textContent = `nearest station carries ${(w[0] * 100).toFixed(0)} % of the weight`; }
$('#idwP').addEventListener('input', e => idw(+e.target.value)); idw(3);

/* Sentinel-2 flow */
const FL = [['1','L2A products','.SAFE per tile, season and year, checked'],['2','8 bands','B02–B04, B08 at 10 m; B05–B07, B8A resampled from 20 m'],['3','Stack','one multiband image at 10 m'],
  ['4','10 indices','computed pixel by pixel with Orfeo ToolBox'],['5','Zonal statistics','6 statistics over the 100 pixels of each 1-ha cell'],['6','Plot mean','cells of the plot\'s trees averaged: 60 values per period']];
$('#s2flow').innerHTML = FL.map(([n, h, p], i) => `${i ? '<span class="ar" aria-hidden="true">→</span>' : ''}<div class="fx"><em${i === 5 ? ' style="background:var(--rust)"' : ''}>${n}</em><b>${h}</b><span>${p}</span></div>`).join('');
const IDX = [['NDVI','vigour, density'],['TNDVI','NDVI less prone to saturation'],['SAVI','vigour corrected for bare soil'],['MSAVI','for sparse canopies'],['LAI_LO','leaf area (log, from NDVI)'],['LAI_LI','leaf area (linear, red + NIR)'],
  ['SeLI','leaf area from the red edge'],['TCARI2','chlorophyll absorption, red edge'],['GNDVI','chlorophyll, photosynthesis'],['MTCI','chlorophyll (MERIS-type)']];
$('#s2idx').innerHTML = IDX.map(([k, d]) => `<span title="${d}">${k}</span>`).join('');
const PER = [['Spring, year N-1','#a6d96a'],['Summer, year N-1','#fdae61'],['Spring, harvest year N','#1a9850']];
$('#periods').innerHTML = `<div style="display:grid;grid-template-columns:repeat(18,1fr);gap:2px;font:500 .66rem var(--fm);color:var(--muted);text-align:center">${'JFMAMJJASONDJFMAMJ'.split('').map(m => `<span>${m}</span>`).join('')}</div>
  <div style="position:relative;height:3.2rem;margin-top:.3rem;background:repeating-linear-gradient(90deg,#f2f4f4 0 calc(100%/18 - 2px),#fff calc(100%/18 - 2px) calc(100%/18))">
  <span style="position:absolute;left:calc(100%/18*2);width:calc(100%/18*3);top:.3rem;height:1.1rem;background:${PER[0][1]};border-radius:3px"></span>
  <span style="position:absolute;left:calc(100%/18*5);width:calc(100%/18*3);top:.3rem;height:1.1rem;background:${PER[1][1]};border-radius:3px"></span>
  <span style="position:absolute;left:calc(100%/18*14);width:calc(100%/18*3);top:1.7rem;height:1.1rem;background:${PER[2][1]};border-radius:3px"></span>
  <span style="position:absolute;left:calc(100%/18*12);top:0;bottom:0;border-left:2px dashed #0a1114"></span></div>
  <div class="legend">${PER.map(([k, c]) => `<span><i style="background:${c}"></i>${k}</span>`).join('')}<span>┆ start of harvest year</span></div>`;

/* dataset composition */
const COLS = [['Identifiers, target, traceability', 8, '#5b6b70'], ['Thematic', 14, '#8a6036'], ['Weather N-1', 85, '#7fa7dc'], ['Weather N', 35, '#2e509e'], ['Sentinel-2, year N-1', 120, '#97c98a'], ['Sentinel-2, spring N', 60, '#2c7a3f']];
$('#cols').innerHTML = COLS.map(([k, n, c]) => `<div style="flex-grow:${REDUCE ? n : 0.001};flex-basis:0;background:${c}" data-n="${n}" title="${k}: ${n} columns">${n >= 14 ? n : ''}</div>`).join('');
$('#colsL').innerHTML = COLS.map(([k, n, c]) => `<span><i style="background:${c}"></i>${k} · ${n}</span>`).join('') + '<span style="margin-left:auto;color:#fff">322 columns · 1,941 observations</span>';
reveal($('#colsBox'), () => $$('#cols div').forEach((d, i) => setTimeout(() => d.style.flexGrow = d.dataset.n, i * 160)));

/* modelling chain */
const PH = [['1','Control & preparation',[['01','Audit','checks the inputs, changes nothing'],['02','Preparation','encoding, Sentinel-2 zeros → missing'],['03','Variables','six starting sets, leakage check']]],
  ['2','Exploration',[['04','PCA','two factor analyses','side'],['05','RF importance','six forests, top 20','side']]],
  ['3','Selection & validation',[['06','Boruta','variables of the two models','pivot'],['07','Iterations','100 / 250 random splits'],['08','Retained seed','validation and plots']]],
  ['4','Production',[['09','Final models','trained on all the data'],['10','Prediction','new campaigns','side']]],
  ['5','Evaluation & synthesis',[['11','Complementary validation','unseen plots, unseen years','side'],['12','Synthesis','comparison table of the steps']]]];
$('#phases').innerHTML = PH.map(([n, h, steps]) => `<div class="phase"><b><small>PHASE ${n}</small>${h}</b><div class="boxes">${steps.map(([k, t, d, cls]) => `<div class="sbox ${cls || ''}"><i>${k}</i><b>${t}</b><span>${d}</span></div>`).join('')}</div></div>`).join('')
  + `<div class="legend" style="color:#9fb0b5"><span><i style="border:1px solid #2c4249;background:#0d1a1f"></i>step run by the main command</span><span><i style="border:1px dashed #2c4249;background:#0d1a1f"></i>run separately, or with no effect on the models</span><span><i style="border:1px solid var(--rust);background:#0d1a1f"></i>pivot step: fixes the variables</span></div>`;
reveal($('#phases'), () => $$('#phases .sbox').forEach((b, i) => setTimeout(() => b.classList.add('on'), REDUCE ? 0 : i * 140)));
if (REDUCE) $$('#phases .sbox').forEach(b => b.classList.add('on'));

/* weather maps: five quantities, auto-cycling */
(() => { const box = $('#wxsw'); if (!box) return; const bs = [...box.querySelectorAll('.tabs button')], img = $('#wxImg');
  bs.forEach(b => { const p = new Image(); p.src = `assets/argan/wx_${b.dataset.k}.jpg`; });
  let cur = 0, timer = null, user = false;
  const show = i => { cur = i; const b = bs[i]; bs.forEach(x => x.classList.toggle('on', x === b)); img.style.opacity = 0;
    setTimeout(() => { img.src = `assets/argan/wx_${b.dataset.k}.jpg`; img.alt = b.dataset.l + ' interpolated over the argan forest'; $('#wxL').textContent = b.dataset.l; $('#wxU').textContent = b.dataset.u; $('#wxG').style.background = `linear-gradient(90deg,${b.dataset.g})`; img.style.opacity = 1; }, REDUCE ? 0 : 260); };
  bs.forEach((b, i) => b.addEventListener('click', () => { user = true; clearInterval(timer); show(i); }));
  if (!REDUCE) reveal(box, () => { timer = setInterval(() => { if (!user && !document.hidden) show((cur + 1) % bs.length); }, 3200); });
})();
})();
