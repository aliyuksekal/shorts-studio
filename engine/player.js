import * as THREE from 'three';
import * as kit from '/engine/kit.js';

const params = new URLSearchParams(location.search);
const ep = params.get('ep');
const FPS = Number(params.get('fps') || 30);
const W = 1080, H = 1920;

const timeline = await (await fetch(`/${ep}/build/timeline.json`)).json();
const sceneMod = await import(`/${ep}/scene.js`);

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

// ---------- captions ----------
const capEl = document.getElementById('caption');
const titleEl = document.getElementById('title');
const chunks = kit.buildCaptionChunks(timeline.words || [], 3);
let lastCapKey = '';
function drawCaption(t) {
  let c = null;
  for (const ch of chunks) { if (t >= ch.start - 0.02 && t < ch.end) { c = ch; break; } }
  if (!c) { if (lastCapKey) { capEl.innerHTML = ''; lastCapKey = ''; } return; }
  let active = 0;
  c.words.forEach((w, i) => { if (t >= w.start - 0.02) active = i; });
  const key = c.start + ':' + active;
  if (key === lastCapKey) return;
  lastCapKey = key;
  capEl.innerHTML = c.words.map((w, i) => `<span class="w${i === active ? ' on' : ''}">${kit.escapeHtml(w.text)}</span>`).join(' ');
}

const ctx = {
  THREE, kit, renderer, W, H, FPS, timeline,
  overlay: document.getElementById('overlay'),
  title: titleEl,
  seg: (i) => timeline.segments[i],
  segAt: (t) => { let k = 0; timeline.segments.forEach((s, i) => { if (t >= s.start) k = i; }); return k; },
};

ctx.fader = document.getElementById('fader');
await document.fonts.load('104px Anton');
await document.fonts.load('900 60px Montserrat');
await document.fonts.load('800 60px Montserrat');
const scene = await sceneMod.default(ctx);

window.__duration = timeline.duration;
window.__renderFrame = (frame) => {
  const t = frame / FPS;
  scene.update(t, 1 / FPS);
  drawCaption(t);
  return true;
};
window.__ready = true;
