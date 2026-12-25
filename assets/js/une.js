/* Sanabil panel. One slow season on a photo taken from above: the field is outlined, the wind passes, the crop turns gold, then green again. */
(() => {
'use strict';
const s = document.querySelector('.une-s'); if (!s) return;
const f = s.querySelector('.une-f'), cv = f.querySelector('canvas'), im = f.querySelectorAll('img'), pl = f.querySelector('polyline'), grain = s.querySelector('.une-m i'), pts = [...f.querySelectorAll('circle')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const A = 2000 / 1253, B = [[.2359, 1], [.6773, .3354], [.7266, .3261], [.8762, .4401], [.923, .5006], [1, .547]], COIN = [1, 2, 3, 4];   // the real edge of the field on the photo
const LEN = B.map((p, i) => i ? Math.hypot((p[0] - B[i - 1][0]) * A, p[1] - B[i - 1][1]) : 0).map((_, i, a) => a.slice(0, i + 1).reduce((x, y) => x + y, 0)), TOT = LEN[LEN.length - 1];
const VS = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 u;uniform sampler2D ve,mu;uniform vec2 c,z;uniform float t,s1,s2;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 q=c+(u-.5)*z,a=vec2(q.x*${A.toFixed(4)},q.y),w=vec2(a.x*.84+a.y*.54,a.y*.84-a.x*.54);
  float g=n(vec2(w.x*5.2-t*.34,w.y*2.6+t*.03)),r=n(vec2(w.x*13.-t*.72,w.y*7.+t*.05)),v=g*1.35+r*.5-.92;
  vec2 k=q+vec2(-.0021,-.0017)*v+vec2(sin(t*1.5+w.x*70.+g*8.),0.)*.00035;
  vec3 col=texture2D(ve,k).rgb;vec4 o=texture2D(mu,k);
  float d=distance(a,vec2(.70*${A.toFixed(4)},.33))/1.02+(n(a*7.)-.5)*.20+(n(a*23.)-.5)*.07;
  float m=o.a*smoothstep(0.,.34,s1-d)*(1.-smoothstep(0.,.34,s2-d));
  col=mix(col,o.rgb*1.06,m);
  col*=1.+.20*smoothstep(-.05,.75,v)-.075*(1.-smoothstep(-.45,.1,v));
  gl_FragColor=vec4(col,1.);}`;

/* the panel opens as it comes into view */
const ouvre = () => { if (calm) return; const b = s.getBoundingClientRect(), H = innerHeight, k = Math.min(1, Math.max(0, (H - b.top) / (H * .62))), e = 1 - Math.pow(1 - k, 2.2), x = (1 - e) * Math.min(b.width * .2, 190), y = (1 - e) * 46, d = innerWidth > 980 ? 0 : x;
  s.style.clipPath = e >= 1 ? '' : `inset(${y.toFixed(1)}px ${d.toFixed(1)}px 0 ${x.toFixed(1)}px round var(--R) var(--r1))`; };
addEventListener('scroll', ouvre, {passive: true}); addEventListener('resize', ouvre); ouvre();

let W = 1, H = 1, qual = 1, gl, U, ok = false, vu = false, raf = 0, last = 0, T = 0, zoom = 0, lent = 0, nb = 0;
const doux = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function taille(){ W = f.clientWidth; H = f.clientHeight; f.querySelector('svg').setAttribute('viewBox', `0 0 ${W} ${H}`); if (!gl) return; const k = Math.min(devicePixelRatio || 1, 1.5, 2000 / W) * qual; cv.width = Math.round(W * k); cv.height = Math.round(H * k); gl.viewport(0, 0, cv.width, cv.height); }
function vue(t){ const p = W / H, tel = p < .9, k = (tel ? 1.68 : 1.09) + .045 * Math.sin(t * .11 - 1.2) + zoom * .035, e = (p > A ? [1, A / p] : [p / A, 1]).map(x => x / k), b = s.getBoundingClientRect(), par = Math.min(1, Math.max(-1, (b.top + b.height / 2 - innerHeight / 2) / innerHeight));
  const x = (tel ? .70 : p < 1.25 ? .455 : p < 1.7 ? .49 : .52) + (tel ? .010 : .016) * Math.sin(t * .083), y = (tel ? .312 : .53) + (tel ? .006 : .014) * Math.cos(t * .097) + par * (tel ? .015 : .035), lim = (v, m) => Math.min(1 - m / 2, Math.max(m / 2, v)); return {e, c: [lim(x, e[0]), lim(y, e[1])]}; }
function trait(v, a, o){ const P = B.map(q => [((q[0] - v.c[0]) / v.e[0] + .5) * W, ((q[1] - v.c[1]) / v.e[1] + .5) * H]); pl.setAttribute('points', P.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')); pl.style.strokeDashoffset = (1 - a).toFixed(4); pl.style.opacity = o.toFixed(3);
  COIN.forEach((i, j) => { pts[j].setAttribute('cx', P[i][0].toFixed(1)); pts[j].setAttribute('cy', P[i][1].toFixed(1)); pts[j].style.opacity = a * TOT >= LEN[i] ? o.toFixed(3) : 0; }); }

/* one cycle, in seconds: outline 0-5, ripening 5-18, gold 18-23, new season 23-28 */
const CYCLE = 28;
function image(now){ raf = 0; if (!vu) return; const dt = Math.min(.1, (now - last) / 1000); last = now; T += dt; zoom += ((s.matches(':hover') ? 1 : 0) - zoom) * Math.min(1, dt * 1.1);
  const c = T % CYCLE, v = vue(T), mur = doux((c - 5) / 13), fin = doux((c - 23) / 4.6);
  trait(v, doux((c - .5) / 4.5), 1 - doux((c - 23) / 1.6)); grain.style.transform = `translateX(${(mur * 100).toFixed(3)}%)`; grain.style.opacity = c > 23 ? (c < 25.4 ? 1 - doux((c - 23) / 1.4) : doux((c - 26) / 1.6)) : 1; if (c > 25.4) grain.style.transform = 'none';
  gl.uniform2f(U.c, v.c[0], v.c[1]); gl.uniform2f(U.z, v.e[0], v.e[1]); gl.uniform1f(U.t, T); gl.uniform1f(U.s1, mur * 1.62); gl.uniform1f(U.s2, fin * 1.62); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (T > 1.5 && nb < 60 && qual > .5) { nb++; lent += dt; if (nb === 60) { if (lent / 60 > .034) { qual *= .7; taille(); } nb = lent = 0; if (T > 8) nb = 60; } }   // slower machine: lighter image, same movement
  raf = requestAnimationFrame(image); }
function lancer(){ if (ok && vu && !raf) { last = performance.now(); raf = requestAnimationFrame(image); } }
function fixe(){ const v = vue(0); trait({e: [1, 1].map((_, i) => (W / H > A ? [1, A * H / W] : [W / H / A, 1])[i]), c: [0, 0].map((_, i) => { const e = (W / H > A ? [1, A * H / W] : [W / H / A, 1])[i], o = (W / H < .9 ? [.70, .50] : [.58, .45])[i]; return o * (1 - e) + e / 2; })}, 1, 1); grain.style.transform = 'translateX(100%)'; }
async function preparer(){
  taille(); new ResizeObserver(() => { taille(); if (!ok) fixe(); }).observe(f);
  if (calm) return fixe();
  try { await Promise.all([...im].map(i => i.decode())); } catch (e) { return fixe(); }
  gl = cv.getContext('webgl', {antialias: false, alpha: false}); if (!gl) return fixe();
  const sh = (k, x) => { const o = gl.createShader(k); gl.shaderSource(o, x); gl.compileShader(o); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; return fixe(); } gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  im.forEach((i, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([x, y]) => gl.texParameteri(gl.TEXTURE_2D, x, y)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); });
  U = Object.fromEntries(['ve', 'mu', 'c', 'z', 't', 's1', 's2'].map(k => [k, gl.getUniformLocation(p, k)])); gl.uniform1i(U.ve, 0); gl.uniform1i(U.mu, 1);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; f.classList.remove('on'); cancelAnimationFrame(raf); raf = 0; fixe(); });
  ok = true; taille(); f.classList.add('on'); lancer(); }
new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); preparer(); } }, {rootMargin: '900px 0px'}).observe(s);
new IntersectionObserver(e => { vu = e[e.length - 1].isIntersecting; lancer(); }, {threshold: .12}).observe(s);
})();
