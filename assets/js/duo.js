/* Projets : deux terrains cote a cote.
   A gauche, trois images partielles, une par projet institutionnel. Passer sur l'une d'elles retourne toutes les parcelles et
   montre son image entiere. Un clic sur le titre replie les terrains en bandeau et fait monter les projets, l'un apres l'autre.
   A droite, deux projets separes par une diagonale : les provinces du ble qui s'allument l'une apres l'autre a leur rendement de 2021,
   et le sol a prelever, ou chaque point blanc est un vrai echantillon ; la carte est krigee dans le navigateur. */
(() => {
const D = window.DUO, box = document.getElementById('duo'); if (!D || !box) return;
const $ = s => box.querySelector(s), $$ = s => [...box.querySelectorAll(s)], root = document.documentElement;
const cv = $('.dz'), ov = $('.dp'), ta = $('.dt.a'), tb = $('.dt.b'), cnt = $$('.dc'), lst = [...document.querySelectorAll('.dlist')], bars = $$('.dbar'), tit = $$('.dh button'), slv = $$('.dsl');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, lang = () => root.lang.slice(0, 2), TX = {en: 0, fr: 1, es: 2}, L = a => a[TX[lang()] || 0];
const T = {s: ['samples', 'prélèvements', 'muestras'], e: ['mean error', 'erreur moyenne', 'error medio'], pt: ['points', 'points', 'puntos'], full: ['this is my map', 'voilà ma carte', 'este es mi mapa'], ble: ['provinces', 'provinces', 'provincias']};
const nf = (v, d) => v.toLocaleString(lang() === 'en' ? 'en-GB' : lang() === 'es' ? 'es-ES' : 'fr-FR', {minimumFractionDigits: d, maximumFractionDigits: d});
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);

/* ---------- les parcelles. Image de chaque face : 0 photo partielle, 1 donnee partielle, 2 mais, 3 foncier, 4 arganier (images entieres) ---------- */
const N = D.n, P = Array.from({length: N}, (_, i) => ({x: D.p[i * 4], y: D.p[i * 4 + 1], z: D.p[i * 4 + 3], a: 0, b: 0, t: 0, want: 0, lift: 0, r: Math.random()}));
const par = new Float32Array((N + 1) * 8); P.forEach((p, i) => { par[i * 4 + 4] = p.x; par[i * 4 + 5] = p.y; par[i * 4 + 6] = D.p[i * 4 + 2]; });
let ordre = null; const montre = (code, x, y, t, v) => { if (ordre && ordre.code === code) return; ordre = {code, x, y, t, v: v || 2.1}; wake(); };

/* ---------- le sol : krigeage ordinaire, variogramme du projet (spherique, 884 m, pepite 3,29, palier 12,52) ---------- */
const S = D.sol, NC = S.nc, NR = S.nr, NG = NC * NR, mask = new Uint8Array(NG); { let i = 0, b = 0; S.m.forEach(n => { mask.fill(b, i, i + n); i += n; b ^= 1; }); }
const PT = S.pts.map(p => ({px: p[0], py: p[1], z: p[2], x: p[3], y: p[4], on: false, t0: 0, f: 0})), got = [];
const C0 = 12.52, C1 = 12.52 - 3.29, RG = 884, cov = h => h < RG ? C1 * (1 - 1.5 * h / RG + .5 * (h / RG) ** 3) : 0;
const gx = i => S.x0 + (i + .5) * 40, gy = j => S.y0 + (NR - j - .5) * 40;
const est = new Float32Array(NG), cvr = new Float32Array(NG), estA = new Float32Array(NG), cvA = new Float32Array(NG), grid = new Uint8Array(NG * 4);
let err = null, dirty = false, fresh = true;
function krige(){
  const n = got.length; dirty = false; fresh = true; cvr.fill(0); err = null; if (!n) return;
  /* systeme dual : C b = z - m, avec m la moyenne ponderee des moindres carres */
  const A = new Float64Array(n * n), one = new Float64Array(n).fill(1), z = Float64Array.from(got, p => p.z);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) A[i * n + j] = i === j ? C0 : cov(Math.hypot(got[i].x - got[j].x, got[i].y - got[j].y));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++){ let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]; A[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / A[j * n + j]; }
  const sol = b => { const x = Float64Array.from(b); for (let i = 0; i < n; i++){ let s = x[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * x[k]; x[i] = s / A[i * n + i]; } for (let i = n - 1; i >= 0; i--){ let s = x[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * x[k]; x[i] = s / A[i * n + i]; } return x; };
  const u = sol(one), w = sol(z); let a = 0, b = 0; for (let i = 0; i < n; i++){ a += w[i]; b += u[i]; } const m = a / b, g = w.map((v, i) => v - m * u[i]);
  const at = (x, y) => { let v = m, dm = 1e9; for (let i = 0; i < n; i++){ const h = Math.hypot(got[i].x - x, got[i].y - y); if (h < RG) v += g[i] * cov(h); if (h < dm) dm = h; } return [v, dm]; };
  for (let j = 0, q = 0; j < NR; j++) for (let i = 0; i < NC; i++, q++) if (mask[q]){ const r = at(gx(i), gy(j)); est[q] = r[0]; cvr[q] = clamp(1.25 - r[1] / 380, 0, 1); }
  let se = 0, ne = 0; PT.forEach(p => { if (!p.on){ se += Math.abs(at(p.x, p.y)[0] - p.z); ne++; } }); if (n > 2 && ne) err = se / ne;
}
const take = (p, t) => { p.on = true; p.t0 = t; got.push(p); dirty = true; }, drop = () => { const p = got.shift(); if (p){ p.on = false; dirty = true; } };
let shown = ''; const count = () => { const n = got.length, h = M.s === 1 && M.b === 0 ? `<b>56</b> ${L(T.ble)}, ${L(T.e)} <b>± ${nf(4.7, 1)}</b> q/ha` : `<b>${n}</b> / 153 ${L(T.s)}` + (n === 153 ? `, ${L(T.full)}` : err == null ? '' : `, ${L(T.e)} <b>± ${nf(err, 1)}</b> ${L(T.pt)}`); if (h !== shown){ shown = h; cnt.forEach(c => c.innerHTML = h); } };

/* ---------- la limite entre les deux : une corde qui vibre quand on la traverse ---------- */
const NS = 64, C = {p: 0, g: 0, y: new Float32Array(NS), v: new Float32Array(NS)}, seam = new Float32Array(NS), forme = i => 11 * Math.sin(i * 5.1 + .6) + 6 * Math.sin(i * 11.3 + 2);
const bord = p => { const f = clamp(p, 0, 1) * (NS - 1), i = Math.min(NS - 2, f | 0); return mix(seam[i], seam[i + 1], f - i); };

/* ---------- mise en page. H0 : hauteur entiere, HB : bandeau, H : hauteur du moment ---------- */
let W = 1, H = 1, H0 = 1, HB = 150, V = false, dpr = 1, k1 = 1, o1 = [0, 0], k2 = 1, o2 = [0, 0], mode = 0, pli = 0, recul = 0, zw = 1;
/* la diagonale interieure de droite : ble a gauche, sol a droite */
const BW = 1600, BH = 1273, J = {q: .5, g: .5, x: 0, s: 0, y: 0, w: 0, k: 1, o: [0, 0]}, dedans = y => J.x + J.s * (J.y - y);
const HI = .62, LO = .4, dim = () => V ? H : W;
/* images entieres : [largeur, hauteur, ce qu'il faut garder au centre] */
const IM = [[1400, 1033, .62, .5], [1500, 1036, .5, .5], [1600, 1000, .52, .5]], fit = new Float32Array(12);
function pose(){
  const a = ease(pli), s = clamp(C.p / (V ? H0 : W), LO, HI), b = ease(recul), gl_ = (H0 - H) * .5;
  if (!V){ k1 = Math.max(HI * W / D.w, H0 / D.h) * 1.06; o1 = [(s - HI) * W * .16 * (1 - a), -(k1 * D.h - H0) * .35 - gl_]; const ka = Math.max((1 - LO) * W + 30, 1) / S.w, kb = Math.max(ka, H0 / S.h), kc = H0 / 1640; k2 = mix(kb, kc, b); o2 = [mix(W - kb * S.w + (s - LO) * W * .16, W - kc * S.w + 34, b), mix(-(kb * S.h - H0) * .16, -kc * 78, b) - gl_]; if (a > 0){ const kd = Math.max(kb, W * .74 / S.w); k2 = mix(k2, kd, a); o2 = [mix(o2[0], W - kd * S.w, a), mix(o2[1], -(kd * S.h) * .3, a)]; k1 = mix(k1, Math.max(k1, W * .74 / D.w), a); } }
  else { k1 = Math.max(W / D.w, HI * H0 / D.h) * 1.04; o1 = [-(k1 * D.w - W) * .3, (s - HI) * H0 * .16 * (1 - a) - gl_ * .4]; const h = (1 - LO) * H0 + 20; k2 = Math.max(W / S.w, h / S.h); o2 = [-(k2 * S.w - W) * .5, mix(H0 - k2 * S.h + (s - LO) * H0 * .16, -(k2 * S.h) * .25, a)]; }
  const xl = V ? 0 : C.p, yt = V ? C.p : 0; J.x = xl + (W - xl) * J.q; J.y = (yt + H) / 2; J.s = V ? .3 : .24; const bw = V ? W * .82 : W * .5, bh = V ? (1 - LO) * H0 : H0; J.k = Math.max(bh / BH, bw / BW * 1.02) * (V ? 1.04 : 1.1); const ax = V ? .4 : .34, ay = .33, cxb = (xl + J.x) / 2, cyb = V ? yt + (H - yt) * .42 : H * .42; J.o = [clamp(cxb - ax * BW * J.k, W - W - BW * J.k + J.x + J.s * (H - yt) / 2 + 8, xl - 26), clamp(cyb - ay * BH * J.k, H - BH * J.k, yt)];
  const lw = V ? W : HI * W, lh = V ? HI * H0 : H0; IM.forEach(([w, h, x, y], i) => { const k = Math.max(lw / w, lh / h); fit[i * 4] = 1 / (k * w); fit[i * 4 + 1] = 1 / (k * h); fit[i * 4 + 2] = (k * w - lw) * x; fit[i * 4 + 3] = (k * h - lh) * y; });
}
const cote = (x, y) => (V ? y < bord(x / W) : x < bord(y / H)) ? 0 : 1;
const versA = (x, y) => [(x - o1[0]) / k1, (y - o1[1]) / k1], versB = (x, y) => [(x - o2[0]) / k2, (y - o2[1]) / k2];
const buts = () => { C.g = V ? (mode === 1 ? HB - 58 : mode === 2 ? 58 : H0 * (M.s === 0 ? HI : M.s === 1 ? LO : .52)) : W * (mode === 1 ? .72 : mode === 2 ? .28 : M.s === 0 ? HI : M.s === 1 ? LO : .52); J.g = mode ? .5 : M.b === 0 ? (V ? .68 : .74) : M.b === 1 ? (V ? .32 : .2) : .5; };

/* ---------- WebGL2 ---------- */
const gl = cv.getContext('webgl2', {alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance'}); if (!gl) box.classList.add('fixe');
const VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DArray; out vec4 O;
uniform vec2 R, S, o1, o2, fo; uniform float d, k1, k2, V, pl, rc, zw; uniform vec4 F[3]; uniform vec3 o3, jn; uniform float bl; uniform sampler2D W1, W2, W3; uniform sampler2D I, E, Q, G, K, Z, B2, M0, M1, M2; uniform sampler2DArray T;
const vec2 CA = vec2(${D.w}., ${D.h}.), CB = vec2(${S.w}., ${S.h}.); const vec3 NUIT = vec3(.028, .05, .058);
float seam(float t){ float f = clamp(t, 0., 1.) * ${NS - 1}.; int i = min(int(f), ${NS - 2}); return mix(texelFetch(Z, ivec2(i, 0), 0).r, texelFetch(Z, ivec2(i + 1, 0), 0).r, smoothstep(0., 1., fract(f))); }
int id(vec2 c){ if (c.x < 0. || c.y < 0. || c.x >= CA.x || c.y >= CA.y) return 0; return int(texelFetch(I, ivec2(c), 0).r * 255. + .5); }
vec3 image(float code, vec2 c){
  if (code < 1.5) return textureLod(T, vec3(clamp(c / CA, .001, .999), floor(code + .5)), max(0., -log2(k1 * d))).rgb;
  int l = int(code + .5) - 2; vec4 f = l == 0 ? F[0] : l == 1 ? F[1] : F[2]; vec2 q = clamp((c * k1 + o1 + f.zw) * f.xy, .001, .999); float o = max(0., log2(f.x * (l == 0 ? 1400. : l == 1 ? 1500. : 1600.) / d) - .35);
  return l == 0 ? textureLod(M0, q, o).rgb * 1.04 : l == 1 ? textureLod(M1, q, o).rgb * 1.14 : textureLod(M2, q, o).rgb * 1.24;
}
vec3 gauche(vec2 p){
  vec2 c = (p - o1) / k1; int i = id(c); if (i == 0) return NUIT;
  vec4 q = texelFetch(Q, ivec2(i, 0), 0), f = texelFetch(Q, ivec2(i, 1), 0); float th = q.w * 3.14159265, co = cos(th), si = sin(th), s = max(abs(co), .004);
  vec2 ax = vec2(cos(q.z), sin(q.z)), nn = vec2(-ax.y, ax.x), r = c - q.xy; float dn = dot(r, nn), da = dot(r, ax), pe = dn * si * sign(co) / 620., d0 = dn / max(s - pe, .004); vec2 c0 = q.xy + ax * da * (1. + d0 * si / 900.) + nn * d0;
  if (s < .03 || id(c0) != i) return NUIT * (.6 + .5 * s);
  vec2 m = texture(E, c0 / CA).gb * 255.; float e = min((m.x - 100.) / 40., m.y / 20. - mix(-1., 3.2, zw)), al = clamp(e * s * k1 * d + .5, 0., 1.); al = mix(1., al, mix(.3, 1., max(zw, smoothstep(.0, .06, 1. - s))));
  vec3 col3 = image(co > 0. ? f.x : f.y, c0); col3 *= 1. - .5 * (1. - s); col3 += vec3(1., .97, .9) * .3 * smoothstep(.12, .5, s) * (1. - smoothstep(.5, .93, s));
  return mix(NUIT, col3, al);
}
vec3 ble(vec2 p){
  vec2 q = clamp((p - o3.xy) / o3.z / vec2(${BW}., ${BH}.), .001, .999); float lo = max(0., -log2(o3.z * d) - .3), i = texture(W3, q).r; vec3 a = textureLod(W1, q, lo).rgb, b = textureLod(W2, q, lo).rgb;
  float r = i > .1 ? smoothstep(0., .07, bl - (i - .157) / .784) : smoothstep(.0, 1., bl); vec3 c = mix(a, b, r); if (i > .1) c += vec3(1., .86, .5) * .5 * r * (1. - r) * 2.; return c;
}
vec3 sol(vec2 p){
  vec2 c = (p - o2) / k2; vec3 col = texture(B2, clamp(c / CB, 0., 1.)).rgb; col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, .72) * .98;
  if (rc > 0.){ vec2 a = smoothstep(vec2(0.), vec2(520., 120.), c) * smoothstep(vec2(0.), vec2(230., 120.), CB - c); vec3 flou = textureLod(B2, p / S * vec2(1., .55) + vec2(0., .2), 5.4).rgb * .3; col = mix(col, mix(flou, col, a.x * a.y), rc); }
  vec2 g = (c - vec2(${S.ox}., ${S.oy}.)) / vec2(${S.cx.toFixed(4)}, ${S.cy.toFixed(4)}); if (g.x > 0. && g.y > 0. && g.x < ${NC}. && g.y < ${NR}.){
    vec4 m = texelFetch(G, ivec2(g), 0); if (m.b > .5){ float h = fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453), a = smoothstep(h * .75, h * .75 + .18, m.g), px = k2 * 15.7; vec2 f = abs(fract(g) - .5); float gr = 1. - .16 * smoothstep(.5 - 1.1 / px, .5, max(f.x, f.y)); col = mix(col, texture(K, vec2(m.r, .5)).rgb * gr, a * .95); } }
  return col;
}
vec3 droite(vec2 p){ float x = (p.x - (jn.x + jn.y * (jn.z - p.y))) / sqrt(1. + jn.y * jn.y); vec3 c = x < 0. ? ble(p) : sol(p); return mix(NUIT * .5, c, clamp((abs(x) - 2.6) * d + .5, 0., 1.)); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y) / d; if (p.y > S.y){ O = vec4(0.); return; }
  float u = V > .5 ? p.y : p.x, w = V > .5 ? p.x : p.y, L = V > .5 ? S.x : S.y, t = w / L, m = min(w, L - w), x = u - seam(t), rd = 26., cr = m < rd ? rd - sqrt(max(0., rd * rd - (rd - m) * (rd - m))) : 0., al = clamp((abs(x) - 6. - cr) * d + .5, 0., 1.); if (al <= 0.){ O = vec4(0.); return; }
  bool g = x < 0.; vec3 c = g ? gauche(p) : droite(p); float s0 = seam(t), bas = V > .5 && g ? s0 : S.y, v = smoothstep(bas - min(430., bas * .72), bas + 10., p.y); v = v * v * (3. - 2. * v);
  if (V < .5){ float h = g ? p.x / s0 : (p.x - s0) / (S.x - s0); v *= mix(1., 1. - .8 * smoothstep(.42, .95, h), g ? 1. - zw : rc); }
  c *= mix(mix(1., .1, v), V > .5 ? .5 : .62, pl); c *= g ? fo.x : fo.y; O = vec4(c * al, al);
}`;
let U = null, tex = {}, ready = 0;
if (gl) (() => {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)){ box.classList.add('fixe'); return; }
  gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const c = {}; U = n => c[n] === undefined ? c[n] = gl.getUniformLocation(pr, n) : c[n];
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  ['I', 'E', 'Q', 'G', 'K', 'Z', 'B2', 'M0', 'M1', 'M2', 'T', 'W1', 'W2', 'W3'].forEach((n, i) => { const cible = n === 'T' ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, near = 'IQGZW3'.includes(n), mip = n === 'T' || n === 'B2' || n[0] === 'M' || n === 'W1' || n === 'W2'; tex[n] = {t: gl.createTexture(), i}; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(cible, tex[n].t); gl.texParameteri(cible, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(cible, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(cible, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(cible, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.uniform1i(U(n), i); });
  const RP = ['#ffffe5', '#fff7bc', '#fee391', '#fec44f', '#fe9929', '#ec7014', '#cc4c02', '#993404', '#662506'].flatMap(h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)).concat(255));
  gl.activeTexture(gl.TEXTURE0 + tex.K.i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 9, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(RP));
})();
const load = () => { if (ready) return; if (!U){ ready = 2; wake(); return; } ready = 1; const im = f => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = 'assets/' + f; });
  Promise.all(['duo/parcelles-id.png', 'duo/sol.webp', 'duo/parcelles-a.webp', 'duo/parcelles-b.webp', 'maize/c26_cir.jpg', 'ciff/card.jpg', 'argan/zone_card_ndvi.jpg', 'duo/ble-a.webp', 'duo/ble-b.webp', 'duo/ble-id.png'].map(im)).then(r => { const up = (n, i) => { gl.activeTexture(gl.TEXTURE0 + tex[n].i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); };
    up('I', r[0]); up('E', r[0]); ['B2', 'M0', 'M1', 'M2'].forEach((n, i) => { up(n, r[i ? i + 3 : 1]); gl.generateMipmap(gl.TEXTURE_2D); }); ['W1', 'W2', 'W3'].forEach((n, i) => { up(n, r[i + 7]); if (i < 2) gl.generateMipmap(gl.TEXTURE_2D); }); gl.activeTexture(gl.TEXTURE0 + tex.T.i); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, D.w, D.h, 2); for (let k = 0; k < 2; k++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, D.w, D.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, r[k + 2]); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    ready = 2; box.classList.add('vif'); wake(); }).catch(() => { U = null; ready = 2; box.classList.add('fixe'); wake(); }); };

function size(){ box.style.height = ''; const r = box.getBoundingClientRect(); W = r.width; V = W < 760; box.classList.toggle('haut', V); H0 = box.getBoundingClientRect().height; H = mix(H0, HB, ease(pli)); if (pli > 0) box.style.height = H + 'px'; dpr = Math.min(devicePixelRatio || 1, W > 1500 ? 1.5 : 2); for (const c of [cv, ov]){ c.width = Math.round(W * dpr); c.height = Math.round(H0 * dpr); c.style.height = H0 + 'px'; } buts(); C.p = C.g; trace(); pose(); }
const trace = () => { const m = 1 - .55 * pli; for (let i = 0; i < NS; i++) seam[i] = C.p + forme(i / (NS - 1)) * m + C.y[i]; };

/* ---------- la souris ---------- */
const M = {in: false, x: 0, y: 0, px: 0, py: 0, s: -1, b: -1, z: -1, touch: false, last: -1e9}, RB = 46;
const zone = (x, y) => { const [a, b] = versA(x, y); let k = 0, m = 1e9; P.forEach(p => { const h = Math.hypot(p.x - a, p.y - b); if (h < m){ m = h; k = p.z; } }); return k; };
const preleve = (x, y, t) => { if (x < dedans(y)) return; const [a, b] = versB(x, y), r = RB / k2; PT.forEach(p => { if (!p.on && Math.hypot(p.px - a, p.py - b) < r) take(p, t + p.z % 1 * 60); }); };
const partiel = (x, y, t) => { if (M.z === -1) return; M.z = -1; delete box.dataset.z; const [a, b] = versA(x, y); montre(0, a, b, t); };
function bouge(e){ const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, t = performance.now(); if (!M.in){ M.in = true; M.px = x; M.py = y; } const dx = x - M.px, dy = y - M.py, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 34)), surMot = !!(e.target.closest && e.target.closest('button')), s = cote(x, y);
  M.touch = e.pointerType === 'touch'; M.last = t;
  if (s === 0){ const R2 = 96 / k1; for (let i = 1; i <= n; i++){ const [a, b] = versA(M.px + dx * i / n, M.py + dy * i / n); if (!calm) P.forEach(p => { const h = Math.hypot(p.x - a, p.y - b); if (h < R2) p.lift = Math.max(p.lift, 1 - h / R2 * .8); }); } } else for (let i = 1; i <= n; i++) preleve(M.px + dx * i / n, M.py + dy * i / n, t);
  /* la corde suit la souris de pres, puis se relache */
  const q = V ? x / W : y / H, u = V ? y : x, du = V ? dy : dx; if (!calm && Math.abs(u - bord(q)) < 60) for (let i = 0; i < NS; i++){ const g = Math.exp(-(((i / (NS - 1) - q) * (V ? W : H)) ** 2) / 9000); C.v[i] += du * g * 5.2; }
  if (mode === 0){ if (s !== M.s){ M.s = s; box.dataset.on = s ? 'b' : 'a'; if (s) partiel(x, y, t); } if (s === 0 && !surMot){ const z = zone(x, y); if (z !== M.z){ M.z = z; box.dataset.z = z; const [a, b] = versA(x, y); montre(2 + z, a, b, t); } } }
  else M.s = s;
  M.b = s === 1 ? (x < dedans(y) ? 0 : 1) : -1;
  M.x = M.px = x; M.y = M.py = y; buts(); wake(); }
box.addEventListener('pointermove', bouge); box.addEventListener('pointerdown', bouge);
const sort = () => { M.in = false; M.s = -1; M.b = -1; delete box.dataset.on; if (mode === 0) partiel(M.x, M.y, performance.now()); M.last = performance.now(); buts(); wake(); };
box.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') sort(); }); box.addEventListener('pointercancel', () => M.last = performance.now());

/* ---------- ouvrir, fermer ---------- */
const NOMS = ['', '#institutional', '#personal']; let range = 0;
const doux = y => scrollTo({top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth'});
function ouvre(m, vite, garde){ if (m === mode) return; const t = performance.now(), av = mode; mode = m; box.dataset.m = m; tit.forEach((b, i) => b.setAttribute('aria-expanded', String(m === i + 1))); clearTimeout(range);
  if (ordre){ const [a, b] = versA(M.x, M.y); M.z = -1; delete box.dataset.z; montre(0, a, b, t); }
  /* la liste choisie prend sa place tout de suite, le bandeau se replie et elle monte avec lui ; au retour elle part quand les terrains sont rouverts */
  if (m){ lst.forEach((l, i) => { l.classList.toggle('on', i === m - 1); l.classList.toggle('la', i === m - 1); }); } else { lst.forEach(l => l.classList.remove('la')); range = setTimeout(() => lst.forEach(l => l.classList.remove('on')), calm ? 0 : 1000); }
  buts(); if (!calm && !vite) for (let i = 0; i < NS; i++) C.v[i] += (m === 2 ? -1 : 1) * 260 * Math.sin(i / (NS - 1) * Math.PI);
  if (vite || calm){ pli = m ? 1 : 0; H = mix(H0, HB, pli); box.style.height = m ? H + 'px' : ''; C.p = C.g; trace(); pose(); }
  if (!garde) try { history.pushState(null, '', NOMS[m] || location.pathname + location.search); } catch (e) {}
  if (!vite){ (m ? bars[m - 1] : tit[av - 1]).focus({preventScroll: true}); const y = box.getBoundingClientRect().top + scrollY; if (m) doux(y - (V ? 84 : 96)); else { const h = innerHeight; doux(y - (H0 > h - 90 ? 84 : (h + 70 - H0) / 2)); } }
  M.last = t; wake(); }
tit.forEach((b, i) => b.addEventListener('click', () => ouvre(i + 1))); bars.forEach(b => b.addEventListener('click', () => ouvre(0))); slv.forEach((b, i) => b.addEventListener('click', () => ouvre(i + 1))); document.querySelectorAll('.dback').forEach(b => b.addEventListener('click', () => ouvre(0)));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && mode && !e.defaultPrevented && !document.querySelector('.overlay.open,.vmodal.open')) ouvre(0); }); addEventListener('popstate', () => { const m = NOMS.indexOf(location.hash); if (m > 0) ouvre(m, false, true); else if (mode) ouvre(0, false, true); });

/* ---------- sans souris : une tariere se promene a droite ---------- */
const gh = {x: 0, y: 0, c: null, t: 0, on: false};
function seul(t, dt){ if (calm || mode) return;
  if (!gh.c || gh.c.on){ let m = 1e9, k = null; const f = gh.on ? gh : {x: 1010, y: 330}; PT.forEach(p => { if (p.on || o2[0] + p.px * k2 < dedans(o2[1] + p.py * k2) + 12) return; const h = Math.hypot(p.px - f.x, p.py - f.y) * (.7 + ((p.x * 7 + got.length * 13) % 10) / 10) - p.py * .12; if (h > 60 && h < m){ m = h; k = p; } }); if (!gh.on){ gh.x = 1010; gh.y = 330; gh.on = true; } gh.c = k; }
  if (gh.c){ const dx = gh.c.px - gh.x, dy = gh.c.py - gh.y, h = Math.hypot(dx, dy), v = 250 * dt; if (h < 14){ take(gh.c, t); gh.c = null; } else { gh.x += dx / h * Math.min(v, h); gh.y += dy / h * Math.min(v, h); } }
  if (got.length > 46 && t > gh.t){ drop(); gh.t = t + 260; } }

/* ---------- chaque image ---------- */
let raf = 0, vu = false, t0 = 0; const lum = [1, 1], wake = () => { if (!raf && vu) { t0 = performance.now(); raf = requestAnimationFrame(tour); } };
function tour(t){ raf = 0; const dt = Math.min(.04, Math.max(0, (t - t0) / 1000) || .016); t0 = t; if (ready < 2){ raf = requestAnimationFrame(tour); return; }
  if (M.in && M.touch && t - M.last > 5000) sort();
  const rest = !M.in && t - M.last > 1500; if (rest) seul(t, dt); else gh.on = false;
  /* ouverture et limites */
  const av = calm ? 1 : dt / 1.05, p0 = pli; pli = clamp(pli + (mode ? av : -av), 0, 1); recul += ((mode === 0 && M.b === 1 && !V ? 1 : 0) - recul) * (calm ? 1 : 1 - Math.exp(-dt * 3.4)); if (recul < .001) recul = 0;
  if (pli !== p0){ H = mix(H0, HB, ease(pli)); box.style.height = pli ? H.toFixed(1) + 'px' : ''; }
  C.p += (C.g - C.p) * (calm ? 1 : 1 - Math.exp(-dt * (pli > 0 ? 4.4 : 5.2))); if (V) C.p = Math.min(C.p, H - 40); J.q += (J.g - J.q) * (calm ? 1 : 1 - Math.exp(-dt * 4.2));
  { const ph = (t / 1000) % 15, v = calm ? 1.2 : M.b === 0 || mode === 2 ? 1.2 : ph < 6.5 ? ph / 6.5 * 1.2 : ph < 11 ? 1.2 : (1 - (ph - 11) / 4) * 1.2; J.w += clamp(v - J.w, -dt * .8, dt * (M.b === 0 ? 1.1 : .5)); }
  for (let q = 0; q < 3; q++){ const h = dt / 3; for (let i = 0; i < NS; i++){ const a = C.y[Math.max(0, i - 1)], b = C.y[Math.min(NS - 1, i + 1)]; C.v[i] += ((a + b - 2 * C.y[i]) * 2600 - C.y[i] * 95 - C.v[i] * 3.6) * h; } for (let i = 0; i < NS; i++) C.y[i] = clamp(C.y[i] + C.v[i] * h, -70, 70); } trace(); pose();
  /* parcelles : la vague part de la souris, chaque parcelle se retourne vers l'image demandee */
  zw += ((mode === 0 && M.z < 0 ? 1 : 0) - zw) * Math.min(1, dt * 5); const ts = calm ? 40 : t / 1000;
  P.forEach((p, i) => { if (ordre && Math.hypot(p.x - ordre.x, p.y - ordre.y) < (t - ordre.t) * ordre.v) p.want = ordre.code; const nu = p.want === 0 && Math.sin(p.x * .0062 + ts * .21) + Math.sin(p.y * .0081 - ts * .17 + p.x * .0021) + Math.sin((p.x - p.y) * .0047 + ts * .11) + p.r * .5 - .25 > 1.12, des = nu ? 1 : p.want;
    if (p.t === 0 && des !== p.a){ p.b = des; p.t = 1e-4; } if (p.t > 0){ p.t += calm ? 1 : dt / (.62 + p.r * .16); if (p.t >= 1){ p.a = p.b; p.t = 0; } } p.lift *= Math.exp(-dt * 3.2); const o = i * 4 + 4, u = (N + 1) * 4 + o; par[o + 3] = ease(p.t) + (p.t === 0 ? p.lift * .1 : 0); par[u] = p.a; par[u + 1] = p.t > 0 ? p.b : p.a; });
  /* sol */
  if (dirty) krige(); let move = false; for (let q = 0; q < NG; q++) if (mask[q]){ const a = cvr[q] - cvA[q]; if (Math.abs(a) > .004){ cvA[q] += a * (calm ? 1 : Math.min(1, dt * 5.5)); move = true; } if (cvr[q] > 0){ if (cvA[q] < .03) estA[q] = est[q]; const b = est[q] - estA[q]; if (Math.abs(b) > .01){ estA[q] += b * (calm ? 1 : Math.min(1, dt * 7)); move = true; } } }
  const but = mode === 1 ? [1, .62] : mode === 2 ? [.62, 1] : M.s === 0 ? [1, .72] : M.s === 1 ? [.72, 1] : [.93, .93]; for (let i = 0; i < 2; i++) lum[i] += (but[i] - lum[i]) * (calm ? 1 : 1 - Math.exp(-dt * 4.5));
  if (U){
    if (move || fresh){ fresh = false; for (let q = 0; q < NG; q++){ grid[q * 4] = clamp((estA[q] - 2) / 13, 0, 1) * 255; grid[q * 4 + 1] = clamp(cvA[q], 0, 1) * 255; grid[q * 4 + 2] = mask[q] * 255; grid[q * 4 + 3] = 255; } gl.activeTexture(gl.TEXTURE0 + tex.G.i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NC, NR, 0, gl.RGBA, gl.UNSIGNED_BYTE, grid); }
    gl.activeTexture(gl.TEXTURE0 + tex.Q.i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N + 1, 2, 0, gl.RGBA, gl.FLOAT, par); gl.activeTexture(gl.TEXTURE0 + tex.Z.i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, NS, 1, 0, gl.RED, gl.FLOAT, seam);
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U('R'), cv.width, cv.height); gl.uniform2f(U('o1'), o1[0], o1[1]); gl.uniform2f(U('o2'), o2[0], o2[1]); gl.uniform3f(U('o3'), J.o[0], J.o[1], J.k); gl.uniform3f(U('jn'), J.x, J.s, J.y); gl.uniform1f(U('bl'), J.w); gl.uniform2f(U('S'), W, H); gl.uniform4fv(U('F[0]'), fit); gl.uniform1f(U('d'), dpr); gl.uniform1f(U('k1'), k1); gl.uniform1f(U('k2'), k2); gl.uniform1f(U('V'), V ? 1 : 0); gl.uniform1f(U('pl'), ease(pli)); gl.uniform1f(U('rc'), ease(recul)); gl.uniform1f(U('zw'), zw); gl.uniform2fv(U('fo'), lum); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  points(t); count(); textes();
  if (vu && !document.hidden && !(calm && !M.in && got.length && !dirty)) raf = requestAnimationFrame(tour); }
function textes(){ box.style.setProperty('--s', C.p.toFixed(1) + 'px'); if (V){ ta.style.transform = `translateY(${(C.p - ta.offsetHeight - 26).toFixed(1)}px)`; tb.style.transform = ''; } else { ta.style.transform = ''; tb.style.transform = `translateX(${(bord(.86) + 42).toFixed(1)}px)`; } }
const g2 = ov.getContext('2d');
function points(t){ g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, W, H0); if (pli === 1) return; g2.save(); g2.beginPath(); for (let i = 0; i < NS; i++){ const q = i / (NS - 1); V ? g2.lineTo(q * W, seam[i] + 9) : g2.lineTo(seam[i] + 9, q * H); } V ? (g2.lineTo(W, H), g2.lineTo(0, H)) : (g2.lineTo(W, H), g2.lineTo(W, 0)); g2.clip(); g2.beginPath(); g2.moveTo(dedans(0) + 6, 0); g2.lineTo(W, 0); g2.lineTo(W, H); g2.lineTo(dedans(H) + 6, H); g2.closePath(); g2.clip(); g2.globalAlpha = 1 - pli;
  const sc = V ? .8 : 1, tb0 = H - tb.offsetHeight - (V ? 40 : 56), tx1 = bord(.86) + 60 + tb.offsetWidth; g2.textAlign = 'center'; g2.font = '700 13px Outfit,sans-serif'; const lbl = [];
  PT.forEach(p => { const x = o2[0] + p.px * k2, y = o2[1] + p.py * k2; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return; p.f += ((p.on ? 1 : 0) - p.f) * .16; const a = (t - p.t0) / 1000, cache = V ? (y > tb0 ? .15 : .78) : y > tb0 && x < tx1 ? .14 : .78; g2.beginPath(); g2.arc(x, y, mix(2.3, 3.1, p.f) * sc, 0, 7); g2.fillStyle = p.on ? `rgba(255,255,255,${cache < .5 ? .5 : 1})` : `rgba(255,255,255,${cache})`; g2.fill(); if (p.f > .1){ g2.lineWidth = 1.4; g2.strokeStyle = `rgba(20,12,4,${.8 * p.f})`; g2.stroke(); }
    if (p.on && a >= 0 && a < 1.5){ if (a < .7){ g2.beginPath(); g2.arc(x, y, 4 + 26 * (1 - (1 - a / .7) ** 3), 0, 7); g2.lineWidth = 1.6; g2.strokeStyle = `rgba(255,255,255,${(1 - a / .7) * .9})`; g2.stroke(); } lbl.push([x, y - 10 - 9 * Math.min(1, a * 3), Math.min(1, a * 8, (1.5 - a) * 3), p.z]); } });
  lbl.slice(-9).forEach(([x, y, o, z]) => { g2.globalAlpha = Math.max(0, o) * (1 - pli); g2.lineWidth = 3.5; g2.strokeStyle = 'rgba(16,10,4,.85)'; g2.lineJoin = 'round'; g2.strokeText(nf(z, 1), x, y); g2.fillStyle = '#fff'; g2.fillText(nf(z, 1), x, y); }); g2.globalAlpha = 1;
  if (M.in && M.b === 1 && !M.touch && !mode){ g2.beginPath(); g2.arc(M.x, M.y, RB, 0, 7); g2.lineWidth = 1.6; g2.strokeStyle = 'rgba(255,255,255,.95)'; g2.stroke(); }
  g2.restore(); }
box.classList.add('pret'); box.dataset.m = 0; size(); if (calm) PT.forEach((p, i) => { if (i % 3 === 0) take(p, -1e6); });
new IntersectionObserver(e => { vu = e[0].isIntersecting; if (vu){ load(); M.last = Math.max(M.last, performance.now() - 1200); wake(); } }, {rootMargin: '250px 0px'}).observe(box);
document.addEventListener('visibilitychange', wake); document.addEventListener('mj:lang', () => { shown = ''; wake(); }); new ResizeObserver(() => { const r = box.getBoundingClientRect(); if (Math.abs(r.width - W) > .5){ size(); wake(); } }).observe(box); { let vh = innerHeight; addEventListener('resize', () => { if (!V && Math.abs(innerHeight - vh) > 2){ vh = innerHeight; size(); wake(); } }); }
{ const m = NOMS.indexOf(location.hash); if (m > 0){ ouvre(m, true, true); const n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; if (!n || n.type === 'navigate') addEventListener('load', () => scrollTo({top: box.getBoundingClientRect().top + scrollY - 96, behavior: 'auto'})); } }
})();
