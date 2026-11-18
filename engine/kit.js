// Shared helpers for episode scenes.
import * as THREE from 'three';

// ---------- math / timing ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
/** 0..1 progress of t between a and b (eased) */
export const prog = (t, a, b, ease = easeInOut) => ease(clamp((t - a) / Math.max(1e-6, b - a)));
/** fade in at a..a+fi, fade out at b-fo..b */
export const window01 = (t, a, b, fi = 0.4, fo = 0.4) => clamp(Math.min((t - a) / fi, (b - t) / fo));

export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ---------- captions ----------
export function buildCaptionChunks(words, maxWords = 3) {
  const chunks = [];
  let cur = [];
  const flush = () => { if (cur.length) { chunks.push(cur); cur = []; } };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = words[i - 1];
    if (cur.length && prev && w.start - prev.end > 0.35) flush();
    cur.push(w);
    if (cur.length >= maxWords || /[.,!?;:]$/.test(w.text)) flush();
  }
  flush();
  return chunks.map((ws, i) => {
    const next = chunks[i + 1];
    const last = ws[ws.length - 1];
    let end = last.end + 0.25;
    if (next) end = Math.min(Math.max(end, next[0].start - 0.001), next[0].start);
    return { start: ws[0].start, end, words: ws.map((w) => ({ ...w, text: w.text.replace(/[,;:]$/, '') })) };
  });
}

// ---------- noise ----------
function hash(x, y, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 982451653); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 5, s = 1) { let f = 0, amp = 0.5, fr = 1; for (let i = 0; i < oct; i++) { f += amp * vnoise(x * fr, y * fr, s + i); amp *= 0.5; fr *= 2; } return f; }
/** Seamless-in-x spherical noise: sample on a cylinder */
function sphNoise(u, v, scale, oct, seed) {
  const a = u * Math.PI * 2;
  const r = scale / (2 * Math.PI);
  return (fbm(Math.cos(a) * r + 50, v * scale * 0.5 + Math.sin(a) * r * 0.37, oct, seed) + fbm(Math.sin(a) * r + 90, v * scale * 0.5, oct, seed + 7)) * 0.5;
}

// ---------- procedural planet textures ----------
export function earthTexture(w = 1024, h = 512, seed = 3) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = y / h; const lat = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = sphNoise(u, v, 9, 6, seed);
      const d = sphNoise(u, v, 30, 3, seed + 11);
      let r, gg, b;
      const land = n > 0.52;
      if (lat > 0.86 || (lat > 0.78 && n > 0.45)) { r = 235; gg = 242; b = 250; }
      else if (land) {
        const dry = clamp((0.35 - Math.abs(lat - 0.3)) * 3) * d;
        const hgt = clamp((n - 0.52) * 6);
        r = lerp(46, 170, dry) + hgt * 40; gg = lerp(110, 140, dry) + hgt * 20; b = lerp(48, 80, dry) + hgt * 10;
      } else {
        const depth = clamp((0.52 - n) * 4);
        r = lerp(30, 8, depth); gg = lerp(110, 40, depth); b = lerp(170, 110, depth);
      }
      const i = (y * w + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function cloudTexture(w = 1024, h = 512, seed = 21) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = sphNoise(x / w, y / h, 14, 6, seed);
    const a = clamp((n - 0.5) * 4) * 230;
    const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function rockyTexture(w = 1024, h = 512, seed = 5, base = [150, 148, 145]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = sphNoise(x / w, y / h, 10, 6, seed);
    const m = sphNoise(x / w, y / h, 4, 3, seed + 3);
    const k = 0.55 + n * 0.6 - (m > 0.55 ? 0.25 : 0);
    const i = (y * w + x) * 4; img.data[i] = base[0] * k; img.data[i + 1] = base[1] * k; img.data[i + 2] = base[2] * k; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // craters
  const r = rng(seed);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = h * (0.1 + 0.8 * r()), rad = Math.pow(r(), 3) * 26 + 2;
    const grd = g.createRadialGradient(x - rad * 0.25, y - rad * 0.25, rad * 0.1, x, y, rad);
    grd.addColorStop(0, 'rgba(0,0,0,0.28)'); grd.addColorStop(0.8, 'rgba(0,0,0,0.12)'); grd.addColorStop(0.92, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, rad, rad, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- objects ----------
export function starfield(count = 4000, radius = 400, seed = 9) {
  const r = rng(seed); const pos = new Float32Array(count * 3); const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(a) * s * radius, u * radius, Math.sin(a) * s * radius], i * 3);
    const b = 0.4 + r() * 0.6, tint = r();
    col.set([b * (tint > 0.8 ? 1 : 0.85), b * 0.9, b * (tint < 0.2 ? 0.7 : 1)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false });
  return new THREE.Points(geo, mat);
}

export function atmosphere(radius, color = 0x4fa8ff, power = 3.0, intensity = 1.2) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, p: { value: power }, k: { value: intensity } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 c; uniform float p; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), p); gl_FragColor = vec4(c*k, f); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), mat);
}

export function glowSprite(color = '#ffffff', size = 1, inner = 0.0) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, inner * 128, 128, 128, 128);
  grd.addColorStop(0, color); grd.addColorStop(0.25, color + 'aa'); grd.addColorStop(1, color + '00');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); return s;
}

/** Canvas-text sprite; returns sprite with .setText(str) */
export function textSprite(text, { size = 1, color = '#ffffff', stroke = '#000000', font = '900 120px Montserrat, sans-serif', bg = null, pad = 30 } = {}) {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false });
  const s = new THREE.Sprite(mat); s.renderOrder = 10;
  s.setText = (str) => {
    g.font = font; const m = g.measureText(str); const w = Math.ceil(m.width + pad * 2), h = 170;
    c.width = w; c.height = h; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bg) { g.fillStyle = bg; const r = 40; g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill(); }
    if (stroke) { g.lineWidth = 18; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(str, w / 2, h / 2 + 6); }
    g.fillStyle = color; g.fillText(str, w / 2, h / 2 + 6);
    t.needsUpdate = true; s.scale.set(size * w / h, size, 1);
  };
  s.setText(text); return s;
}

/** Simple HUD element in the DOM overlay (absolute px coords in 1080x1920) */
export function hud(overlay, { x = 540, y = 300, size = 70, color = '#fff', align = 'center' } = {}) {
  const el = document.createElement('div'); el.className = 'hud';
  Object.assign(el.style, { left: (align === 'center' ? x - 500 : x) + 'px', top: y + 'px', width: '1000px', textAlign: align, fontSize: size + 'px', color, opacity: 0 });
  overlay.appendChild(el);
  return { el, set(html, op = 1) { if (el.__h !== html) { el.innerHTML = html; el.__h = html; } el.style.opacity = op; } };
}

export function fmt(n, d = 0) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }); }
