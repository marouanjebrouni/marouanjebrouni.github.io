/* Wind over a photograph of a field. The crop bends under the cursor and slowly stands up again.
   <canvas data-wind='{"src":"photo.webp"}'>: options
   horizon  part of the photo above the crop (0 to 1), left still
   focus    horizontal point kept in view on narrow screens (0 to 1)
   season   true: the crop turns from bare to green to ripe, set with field.season(0..1)
   drift    [x, y, w, h] small zone of sky that floats (a balloon) */
(() => {
'use strict';
const VS = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 u;uniform sampler2D ph,ma;uniform vec2 e,o,rs;uniform vec4 dr;uniform float t,hz,sn,fo;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
vec4 cub(float v){vec4 k=vec4(1.,2.,3.,4.)-v,s=k*k*k;float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x;return vec4(x,y,z,6.-x-y-z)/6.;}
vec2 ta(vec2 p){p=p*rs-.5;vec2 f=fract(p);p-=f;vec4 x=cub(f.x),y=cub(f.y),s=vec4(x.xz+x.yw,y.xz+y.yw),c=(p.xxyy+vec4(-.5,1.5,-.5,1.5)+vec4(x.yw,y.yw)/s)/rs.xxyy;float a=s.x/(s.x+s.y),b=s.z/(s.z+s.w);
  return mix(mix(texture2D(ma,c.yw).rg,texture2D(ma,c.xw).rg,a),mix(texture2D(ma,c.yz).rg,texture2D(ma,c.xz).rg,a),b);}
void main(){
  vec2 q=(u-.5)*e+o;float d=hz>0.?clamp((q.y-hz)/(1.-hz),0.,1.):clamp(q.y*.9+.1,0.,1.);
  float champ=hz>0.?smoothstep(.004,.03,q.y-hz):1.,prof=(hz>0.?smoothstep(0.,.55,d):mix(.4,1.,d))*champ;
  vec2 s=vec2((q.x-.5)/(.35+d),1./(.35+d));
  float g=n(vec2(s.x*2.2-t*.30,s.y*2.6+t*.10)),r=n(vec2(s.x*6.-t*.75,s.y*8.+t*.2)),v=(g*1.5+r*.55)-1.0;
  vec2 b=(ta(u)*255.-128.)/127.;float pl=min(1.,length(b));
  float fr=sin(t*2.6+q.x*60.+g*9.)*.0007*prof;
  vec2 dep=vec2(-.0062,.0016)*v*prof+vec2(fr,0.)-b*vec2(.030,.030*e.y/e.x*1.6)*prof;
  if(dr.z>0.){vec2 k=abs(q-dr.xy)/dr.zw;float w=(1.-smoothstep(.36,1.,k.x))*(1.-smoothstep(.40,1.,k.y));dep-=vec2(sin(t*.21)*.0085,sin(t*.33+1.)*.0060)*w;}
  vec3 c=texture2D(ph,q+dep).rgb;
  if(sn>=0.){
    float L=dot(c,vec3(.30,.59,.11)),terre=1.-smoothstep(.04,.34,sn),mur=smoothstep(.62,.90,sn-(n(q*vec2(9.,14.))-.5)*.14);
    vec3 vert=c*vec3(.84,1.06,.74)+vec3(-.01,.012,0.),brun=mix(vec3(.10,.075,.05),vec3(.78,.62,.47),smoothstep(0.,.72,L)),orr=mix(vec3(.13,.075,.02),vec3(1.,.80,.42),smoothstep(.0,.62,L));
    vec3 z=mix(mix(vert,brun,terre*.82),orr,mur*.92);c=mix(c,z,champ);
  }
  float cr=smoothstep(.05,.75,v);c*=1.+prof*(.15*cr-.06*(1.-cr));
  float li=dot(b,vec2(.55,-.75));c+=(c*.62+vec3(.05,.06,.02))*max(li,0.)*prof;c*=1.-(clamp(-li,0.,1.)*.34+pl*.07)*prof;
  gl_FragColor=vec4(c,1.);}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, MW = 112;
class Field {
  constructor(cv, opt){ this.cv = cv; this.o = opt; this.sn = opt.season ? .5 : -1; this.on = false; this.ready = false;
    new IntersectionObserver(es => { this.on = es[es.length - 1].isIntersecting; if (this.on) this.start(); }, {rootMargin: '300px 0px'}).observe(cv); }
  async start(){
    if (!this.ready){ this.ready = true; const im = new Image(); im.decoding = 'async'; im.src = this.o.src; try { await im.decode(); } catch (e) { return; } this.im = im; if (!this.init()) return; this.cv.classList.add('on'); this.ok = true; }
    if (this.ok && !this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); }
  init(){
    const gl = this.gl = this.cv.getContext('webgl', {antialias: false, alpha: false, powerPreference: 'high-performance'}); if (!gl) return false;
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false; gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const tex = u => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); };
    const max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); let src = this.im; if (src.naturalWidth > max || src.naturalHeight > max){ const c = document.createElement('canvas'), k = max / Math.max(src.naturalWidth, src.naturalHeight); c.width = src.naturalWidth * k; c.height = src.naturalHeight * k; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); src = c; }
    tex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); tex(1);
    this.u = Object.fromEntries(['ph', 'ma', 'e', 'o', 'rs', 'dr', 't', 'hz', 'sn', 'fo'].map(k => [k, gl.getUniformLocation(p, k)]));
    gl.uniform1i(this.u.ph, 0); gl.uniform1i(this.u.ma, 1); gl.uniform1f(this.u.hz, this.o.horizon || 0); gl.uniform4fv(this.u.dr, this.o.drift || [0, 0, 0, 0]);
    this.size(); new ResizeObserver(() => this.size()).observe(this.cv);
    const zone = this.cv.closest('section') || this.cv.parentElement;
    zone.addEventListener('pointermove', e => { const b = this.cv.getBoundingClientRect(); this.touch((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }, {passive: true});
    zone.addEventListener('pointerleave', () => { this.last = null; });
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; this.cv.classList.remove('on'); });
    return true; }
  size(){ const gl = this.gl, k = Math.min(1.5, window.devicePixelRatio || 1), w = Math.round(this.cv.clientWidth * k), h = Math.round(this.cv.clientHeight * k); if (!w || !h) return;
    this.cv.width = w; this.cv.height = h; gl.viewport(0, 0, w, h); const r = w / h, i = this.im.naturalWidth / this.im.naturalHeight, ex = (r > i ? 1 : r / i) * .975, ey = (r > i ? i / r : 1) * .975;
    const lim = (c, e) => Math.min(1 - .0125 - e / 2, Math.max(.0125 + e / 2, c)); gl.uniform2f(this.u.e, ex, ey); gl.uniform2f(this.u.o, lim(this.o.focus == null ? .5 : this.o.focus, ex), lim(this.o.focusY == null ? .5 : this.o.focusY, ey));
    this.mh = Math.max(16, Math.round(MW * h / w)); const n = MW * this.mh; this.b = new Float32Array(n * 4); this.px = new Uint8Array(n * 4).fill(128); this.up = true; gl.uniform2f(this.u.rs, MW, this.mh); this.last = null; if (this.ok && calm) this.draw(9000); }
  /* the crop leans the way the cursor goes; each cell of a light grid is a damped spring that brings it back up */
  touch(fx, fy){ if (calm || !this.ok) return; const x = fx * MW, y = fy * this.mh, o = this.last; this.last = {x, y}; if (!o) return; const dx = x - o.x, dy = y - o.y, L = Math.hypot(dx, dy); if (L < .05) return;
    const f = Math.min(1, L * .55), ux = dx / L * f, uy = dy / L * f, R = 6.2, x0 = Math.max(0, Math.floor(Math.min(x, o.x) - 2.4 * R)), x1 = Math.min(MW - 1, Math.ceil(Math.max(x, o.x) + 2.4 * R)), y0 = Math.max(0, Math.floor(Math.min(y, o.y) - 2.4 * R)), y1 = Math.min(this.mh - 1, Math.ceil(Math.max(y, o.y) + 2.4 * R)), b = this.b;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++){ const t = Math.max(0, Math.min(1, ((i + .5 - o.x) * dx + (j + .5 - o.y) * dy) / (L * L))), a = i + .5 - o.x - dx * t, c = j + .5 - o.y - dy * t, g = Math.exp(-(a * a + c * c) / (R * R)), k = (j * MW + i) * 4; b[k] += (ux - b[k] * f) * g * .75; b[k + 1] += (uy - b[k + 1] * f) * g * .75; }
    this.vif = true; clearTimeout(this.fin); this.fin = setTimeout(() => { this.last = null; }, 160); }
  spring(dt){ const b = this.b, p = this.px; let m = 0; const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; for (let k = 0; k < b.length; k += 4){ let x = b[k], y = b[k + 1], u = b[k + 2], v = b[k + 3]; if (x || y || u || v){ for (let q = 0; q < n; q++){ u += (-9 * x - 3.4 * u) * h; v += (-9 * y - 3.4 * v) * h; x += u * h; y += v * h; } const e = Math.abs(x) + Math.abs(y) + Math.abs(u) + Math.abs(v); if (e < .004) x = y = u = v = 0; else if (e > m) m = e; b[k] = x; b[k + 1] = y; b[k + 2] = u; b[k + 3] = v; } p[k] = 128 + Math.max(-1, Math.min(1, x)) * 127; p[k + 1] = 128 + Math.max(-1, Math.min(1, y)) * 127; } this.vif = m > 0; this.up = true; }
  season(v){ this.sn = Math.max(0, Math.min(1, v)); if (calm && this.ok) this.draw(9000); }
  draw(t){ const gl = this.gl, dt = Math.min(.05, Math.max(0, (t - (this.t0 || t)) / 1000)); this.t0 = t; if (this.vif) this.spring(dt);
    if (this.up){ gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MW, this.mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.px); this.up = false; } gl.uniform1f(this.u.t, (t / 1000) % 3600); gl.uniform1f(this.u.sn, this.sn); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  tick(t){ this.raf = 0; if (!this.on || !this.ok) return; if (!document.hidden){ if (this.before) this.before(t); this.draw(t); } if (!calm) this.raf = requestAnimationFrame(q => this.tick(q)); }
}
window.MJField = Field;
document.querySelectorAll('canvas[data-wind]').forEach(c => { let o = {}; try { o = JSON.parse(c.dataset.wind); } catch (e) {} c.field = new Field(c, o); });
})();
