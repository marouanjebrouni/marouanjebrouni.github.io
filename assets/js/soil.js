/* Soil organic matter case study: files, code, interactive kriging map, satellite terrain explorer */
(() => {
const {$, $$, esc, ramp, copyText, fetchAny} = window.MJ;
const base = 'downloads/soil-om-mapping/';
const FILES = [['README.md','Project overview'],['requirements.txt','Library versions'],['code/soil_om_mapping.py','Full pipeline (Python)'],['gee/study_area_sentinel2.js','Study-area imagery (Earth Engine)'],
  ['data/meuse.txt','Raw data, 155 points'],['data/meuse_som_153.csv','The 153 points used'],['results/cv_metrics.csv','RMSE, R², bias, MAE per method'],['results/cv_predictions.csv','The 765 validation predictions'],
  ['results/som_kriging_grid.csv','40 m grid: SOM and standard deviation'],['results/results.json','Every number in this case study'],['gis/som_ordinary_kriging.asc','GIS grid, predicted SOM'],
  ['gis/som_kriging_sd.asc','GIS grid, kriging SD'],['figures/fig0_study_area.png','Study area on Sentinel-2'],['figures/fig1_data.png','Figure 1'],['figures/fig2_variograms.png','Figure 2'],['figures/fig3_validation.png','Figure 3'],
  ['figures/fig4_robustness.png','Figure 4'],['figures/fig5_maps.png','Figure 5']];
$('#files').innerHTML = FILES.map(([f, d]) => `<a href="${base + f}" download="${f.split('/').pop()}" data-dl>${esc(f.split('/').pop())}<small>${esc(d)}</small></a>`).join('');
$$('a[href$="soil_om_mapping_project.zip"]').forEach(a => { a.dataset.zipfiles = JSON.stringify(FILES.map(f => f[0])); a.dataset.base = base; a.dataset.root = 'soil_om_mapping'; });
let pyText = '';
fetchAny(base + 'code/soil_om_mapping.py').then(r => r.text()).then(t => { pyText = t; $('#py').textContent = t; }).catch(() => { $('#py').textContent = 'The script is included in the project .zip.'; });
$('#copyCmd').addEventListener('click', e => copyText($('#cmd').textContent, e.currentTarget));
$('#copyPy').addEventListener('click', e => copyText(pyText, e.currentTarget));

/* interactive kriging map */
const YLORBR = ['#ffffe5','#fff7bc','#fee391','#fec44f','#fe9929','#ec7014','#cc4c02','#993404','#662506'];
const PUBU = ['#fff7fb','#ece7f2','#d0d1e6','#a6bddb','#74a9cf','#3690c0','#0570b0','#045a8d','#023858'];
const L = {mo: {name: 'Predicted SOM (%)', stops: YLORBR, lo: 0, hi: 16, ticks: ['0','4','8','12','16']}, sd: {name: 'Kriging SD (%)', stops: PUBU, lo: 2.0, hi: 3.3, ticks: ['2.0','2.4','2.8','3.2']}};
const col = {mo: ramp(YLORBR), sd: ramp(PUBU)}, st = {layer: 'mo', pts: true, G: null, P: null, geo: null, hover: null};
const cv = $('#mapcv'), box = cv.parentElement, ctx = cv.getContext('2d');
const csv = t => { const r = t.trim().split(/\r?\n/), h = r[0].split(','); return r.slice(1).map(l => { const v = l.split(','), o = {}; h.forEach((k, i) => o[k] = parseFloat(v[i])); return o; }); };
function legend(){ const l = L[st.layer]; $('#lgName').textContent = l.name; $('#lgRamp').style.background = `linear-gradient(90deg,${l.stops.join(',')})`; $('#lgTicks').innerHTML = l.ticks.map(t => `<span>${t}</span>`).join(''); }
const toPx = (x, y) => { const g = st.G, q = st.geo; return [q.ox + (x - g.x0 + 20) * q.s, q.oy + (g.y0 - 20 + q.ey - y) * q.s]; };
const fromPx = (px, py) => { const g = st.G, q = st.geo; return [(px - q.ox) / q.s + g.x0 - 20, g.y0 - 20 + q.ey - (py - q.oy) / q.s]; };
function draw(){
  const W = box.clientWidth, H = box.clientHeight, d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H);
  if (!st.G) return; const g = st.G, ex = g.nx * 40, ey = g.ny * 40, s = Math.min((W - 20) / ex, (H - 20) / ey), ox = (W - ex * s) / 2, oy = (H - ey * s) / 2, c = 40 * s;
  st.geo = {s, ox, oy, ex, ey}; const l = L[st.layer];
  for (const q of g.cells) { ctx.fillStyle = col[st.layer](((st.layer === 'mo' ? q.som_pred_pct : q.sd_pct) - l.lo) / (l.hi - l.lo)); ctx.fillRect(ox + q.i * c, oy + (g.ny - 1 - q.j) * c, c + 0.6, c + 0.6); }
  if (st.pts) { ctx.fillStyle = '#111'; for (const p of st.P) { const [px, py] = toPx(p.x, p.y); ctx.beginPath(); ctx.arc(px, py, 2, 0, 6.283); ctx.fill(); } }
  if (st.hover) { const [px, py] = toPx(st.hover.x, st.hover.y); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.strokeRect(px - c / 2 - 1, py - c / 2 - 1, c + 2, c + 2); }
  const km = 1000 * s, bx = W - 14 - km, by = H - 14; ctx.fillStyle = '#111'; ctx.fillRect(bx, by - 3, km, 3); ctx.font = '13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('1 km', bx + km / 2, by - 8);
  ctx.textAlign = 'left'; ctx.fillText('N ↑', 10, 20);
}
function move(e){
  if (!st.G || !st.geo) return; const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, [x, y] = fromPx(px, py);
  let near = null, best = 9; if (st.pts) for (const p of st.P) { const [qx, qy] = toPx(p.x, p.y), dd = Math.hypot(qx - px, qy - py); if (dd < best) { best = dd; near = p; } }
  const cell = st.G.idx.get(`${Math.round((x - st.G.x0) / 40)},${Math.round((y - st.G.y0) / 40)}`); st.hover = cell || null; draw();
  if (!cell && !near) { $('#readout').textContent = 'Outside the mapped area (more than 250 m from a sample).'; return; }
  let t = ''; if (cell) { const lo = Math.max(0, cell.som_pred_pct - 1.645 * cell.sd_pct), hi = cell.som_pred_pct + 1.645 * cell.sd_pct;
    t = `Cell ${Math.round(cell.x)}, ${Math.round(cell.y)}: predicted SOM ${cell.som_pred_pct.toFixed(1)} % · SD ${cell.sd_pct.toFixed(2)} % · 90 % interval ${lo.toFixed(1)} to ${hi.toFixed(1)} %`; }
  if (near) t += `${t ? '\n' : ''}Sample n° ${near.id}: measured SOM ${near.som_pct.toFixed(1)} %, ${Math.round(near.dist_m)} m from the river`;
  $('#readout').textContent = t;
}
cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
cv.addEventListener('pointerleave', () => { st.hover = null; draw(); $('#readout').textContent = 'Hover or tap the map to read a cell or a sample.'; });
const setL = l => { st.layer = l; $('#mMo').setAttribute('aria-pressed', l === 'mo'); $('#mSd').setAttribute('aria-pressed', l === 'sd'); legend(); draw(); };
$('#mMo').addEventListener('click', () => setL('mo')); $('#mSd').addEventListener('click', () => setL('sd'));
$('#mPt').addEventListener('click', () => { st.pts = !st.pts; $('#mPt').setAttribute('aria-pressed', st.pts); draw(); });
new ResizeObserver(draw).observe(box); legend();
Promise.all([fetchAny(base + 'results/som_kriging_grid.csv').then(r => r.text()), fetchAny(base + 'data/meuse_som_153.csv').then(r => r.text())])
  .then(([gt, pt]) => { const cells = csv(gt); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of cells) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const idx = new Map(); for (const q of cells) { q.i = Math.round((q.x - x0) / 40); q.j = Math.round((q.y - y0) / 40); idx.set(`${q.i},${q.j}`, q); }
    st.G = {cells, x0, y0, nx: Math.round((x1 - x0) / 40) + 1, ny: Math.round((y1 - y0) / 40) + 1, idx}; st.P = csv(pt);
    $('#readout').textContent = 'Hover or tap the map to read a cell or a sample.'; draw(); })
  .catch(() => { $('#readout').textContent = 'The grid could not be loaded; Figure 5 below shows the same map.'; });

/* satellite terrain explorer */
const tw = $('#terrain'); if (tw) {
  const svg = $('#tPts'), ov = $('#tOv'), tip = $('#tTip'), img = $('#tImg'), C = ramp(YLORBR); let mode = 'sat';
  fetch('assets/soil/soil_points.json').then(r => r.json()).then(d => {
    const iw = 1374, ih = 1796; svg.setAttribute('viewBox', `0 0 ${iw} ${ih}`); svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = d.points.map(p => `<circle cx="${(p.fx * iw).toFixed(1)}" cy="${(p.fy * ih).toFixed(1)}" r="11" fill="${C((p.som - d.vmin) / (d.vmax - d.vmin))}" stroke="#fff" stroke-width="3" data-s="${p.som}" data-d="${p.dist}" data-f="${p.flood}" data-i="${p.id}" style="cursor:pointer;transition:r .15s"/>`).join('');
    svg.style.opacity = 0;
    svg.addEventListener('pointermove', e => { const c = e.target.closest('circle'); if (!c) { tip.style.opacity = 0; return; } const r = tw.querySelector('.stage').getBoundingClientRect();
      tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.style.opacity = 1;
      tip.innerHTML = `<b>Sample ${c.dataset.i}</b> · organic matter ${(+c.dataset.s).toFixed(1)} %<br>${c.dataset.d} m from the river · flood class ${c.dataset.f}`; });
    svg.addEventListener('pointerleave', () => tip.style.opacity = 0);
  });
  const set = m => { mode = m; ['tSat','tSmp','tMap'].forEach(id => $('#' + id).setAttribute('aria-pressed', ({tSat: 'sat', tSmp: 'smp', tMap: 'map'})[id] === m));
    svg.style.opacity = m === 'smp' ? 1 : 0; svg.style.pointerEvents = m === 'smp' ? 'auto' : 'none'; ov.style.opacity = m === 'map' ? $('#tOp').value / 100 : 0; };
  $('#tSat').addEventListener('click', () => set('sat')); $('#tSmp').addEventListener('click', () => set('smp')); $('#tMap').addEventListener('click', () => set('map'));
  $('#tOp').addEventListener('input', () => { if (mode === 'map') ov.style.opacity = $('#tOp').value / 100; });
  svg.style.transition = 'opacity .4s';
  window.MJ.reveal(tw, () => { if (window.MJ.REDUCE) return; setTimeout(() => set('smp'), 900); setTimeout(() => set('map'), 3600); });
}
})();
