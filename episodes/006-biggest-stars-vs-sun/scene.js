// Episode 006 — Biggest stars vs the Sun (scale)
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;
  renderer.autoClear = false;

  // ---------- data (radii in solar radii) ----------
  const STARS = [
    { name: 'SUN', r: 1, c1: '#fff1b8', c2: '#ff9a2a', freq: 7, bright: 1.25, glow: '#ffcf6a', bar: '1×' },
    { name: 'SIRIUS', r: 1.71, c1: '#ffffff', c2: '#9fc2ff', freq: 5, bright: 1.35, glow: '#bcd6ff', bar: '1.7×' },
    { name: 'ARCTURUS', r: 25.4, c1: '#ffd08a', c2: '#e2621c', freq: 4.5, bright: 1.15, glow: '#ffab55', bar: '25×' },
    { name: 'RIGEL', r: 79, c1: '#f4f8ff', c2: '#5d8dff', freq: 5, bright: 1.35, glow: '#8fb6ff', bar: '79×' },
    { name: 'BETELGEUSE', r: 764, c1: '#ffb070', c2: '#b8260e', freq: 2.2, bright: 1.1, glow: '#ff6a3a', bar: '≈760×' },
    { name: 'UY SCUTI', r: 1708, c1: '#ff9a62', c2: '#9c1d0c', freq: 2.4, bright: 1.05, glow: '#ff5530', bar: '≈1,700×' },
    { name: 'STEPHENSON 2-18', r: 2150, c1: '#ff8a55', c2: '#7d150a', freq: 2.0, bright: 1.0, glow: '#ff4a2a', bar: '2,000×+?' },
  ];
  // tangent line-up along +x, centres on y = 0
  let x = 0;
  STARS.forEach((s, i) => { if (i) { const p = STARS[i - 1]; x += p.r + s.r * 0.25 + 0.6 + s.r; } s.x = x; });
  const UY_NEW = 909;
  const w5 = (timeline.words || []).find((w) => w.start > S[5].start && w.text === 'In');
  const M5 = w5 ? w5.start - 0.15 : S[5].start + (S[5].end - S[5].start) * 0.45;

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 240, size: 92 });
  const hudSub = kit.hud(overlay, { y: 360, size: 52, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.75)' });
  note.el.style.webkitTextStroke = '3px #000';
  hudTop.el.style.lineHeight = '1.05';

  // linear size chart (radius), bottom area
  const chart = document.createElement('div');
  Object.assign(chart.style, { position: 'absolute', left: '90px', top: '1420px', width: '900px', fontFamily: 'Montserrat', fontWeight: 900, color: '#fff', opacity: 0 });
  chart.innerHTML = `<div style="font-size:26px;letter-spacing:2px;color:rgba(255,255,255,.7);margin-bottom:8px;-webkit-text-stroke:4px #000;paint-order:stroke fill">WIDTH VS THE SUN · LINEAR SCALE</div>` +
    STARS.map((s, i) => `<div class="row" style="display:flex;align-items:center;height:40px;opacity:0">
      <div style="width:310px;white-space:nowrap;font-size:26px;text-align:right;padding-right:14px;-webkit-text-stroke:4px #000;paint-order:stroke fill">${s.name}</div>
      <div class="bar" style="height:22px;border-radius:11px;background:${s.glow};box-shadow:0 0 14px ${s.glow};width:2px;min-width:3px"></div>
      <div class="val" style="font-size:27px;padding-left:12px;color:#ffd84a;-webkit-text-stroke:4px #000;paint-order:stroke fill">${s.bar}</div></div>`).join('');
  overlay.appendChild(chart);
  const rows = [...chart.querySelectorAll('.row')], bars = [...chart.querySelectorAll('.bar')], vals = [...chart.querySelectorAll('.val')];
  const BARW = 440 / 2150;

  // sun marker for the finale (DOM, projected)
  const mark = document.createElement('div');
  Object.assign(mark.style, { position: 'absolute', width: '0', height: '0', opacity: 0 });
  mark.innerHTML = `<div style="position:absolute;left:-34px;top:-34px;width:60px;height:60px;border:5px solid #ffd84a;border-radius:50%;box-shadow:0 0 18px #ffd84a"></div>
    <div style="position:absolute;left:-4px;top:40px;width:5px;height:150px;background:#ffd84a"></div>
    <div style="position:absolute;left:-24px;top:196px;width:420px;font-family:Montserrat;font-weight:900;font-size:40px;color:#ffd84a;text-align:left;-webkit-text-stroke:6px #000;paint-order:stroke fill">OUR SUN<br><span style="font-size:28px;color:#fff">smaller than 1 pixel here</span></div>`;
  overlay.appendChild(mark);

  // ---------- helpers ----------
  function line2(points, color, width, opacity = 1, dashed = false, depthTest = true) {
    const g = new LineGeometry(); g.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
    const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, depthTest, dashed, dashSize: 1, gapSize: 1 });
    m.resolution.set(1080, 1920);
    const l = new Line2(g, m); l.computeLineDistances(); return l;
  }
  function circlePts(r, n = 256, plane = 'xz') { const a = []; for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2; a.push(plane === 'xz' ? V(Math.cos(q) * r, 0, Math.sin(q) * r) : V(Math.cos(q) * r, Math.sin(q) * r, 0)); } return a; }
  function label(scene, txt, color, font = '900 120px Montserrat, sans-serif') { const s = kit.textSprite(txt, { size: 1, color, font }); s.userData.asp = s.scale.x / s.scale.y; s.material.opacity = 0; scene.add(s); return s; }
  function sizeLabel(s, h) { s.scale.set(h * s.userData.asp, h, 1); }

  const starVS = `varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main(){ vP = normalize(position); vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
  const starFS = `uniform vec3 c1; uniform vec3 c2; uniform float time; uniform float freq; uniform float seed; uniform float bright;
    varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)) + seed) * 43758.5453); }
    float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*n3(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; } return s; }
    void main(){
      float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
      vec3 p = vP * freq;
      float g = fbm(p + vec3(0.0, time*0.12, time*0.08));
      float cells = fbm(p*3.2 - vec3(time*0.18));
      float n = g*0.62 + cells*0.38;
      vec3 col = mix(c2, c1, smoothstep(0.28, 0.72, n));
      float limb = 0.28 + 0.72*pow(mu, 0.5);
      col *= limb * (0.85 + 0.55*smoothstep(0.55, 0.78, n));
      col = mix(c2*0.8, col, smoothstep(0.0, 0.25, mu));
      gl_FragColor = vec4(col*bright, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const uniformsList = [];
  function makeStar(s, seed) {
    const g = new THREE.Group();
    const u = { c1: { value: new THREE.Color(s.c1) }, c2: { value: new THREE.Color(s.c2) }, time: { value: 0 }, freq: { value: s.freq }, seed: { value: seed }, bright: { value: s.bright } };
    uniformsList.push(u);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: starVS, fragmentShader: starFS }));
    g.add(mesh);
    const atm = kit.atmosphere(1.03, new THREE.Color(s.glow).getHex(), 2.2, 1.4); g.add(atm);
    const glow = kit.glowSprite(s.glow, 3.4); glow.material.opacity = 0.75; g.add(glow);
    g.userData = { mesh, glow, u };
    return g;
  }

  // ---------- background ----------
  const bg = new THREE.Scene();
  bg.add(kit.starfield(6500, 500, 31));
  const neb = (() => {
    const w = 512, h = 256; const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const n = kit.fbm(xx / 40, y / 40, 5, 4), m = kit.fbm(xx / 25 + 9, y / 25, 4, 8);
      const a = kit.clamp((n - 0.48) * 2.4);
      const i = (y * w + xx) * 4; img.data[i] = 120 + 120 * m; img.data[i + 1] = 40 + 50 * n; img.data[i + 2] = 140 + 90 * (1 - m); img.data[i + 3] = a * 70;
    }
    g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const nebM = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 24), new THREE.MeshBasicMaterial({ map: neb, transparent: true, side: THREE.BackSide, depthWrite: false }));
  nebM.rotation.set(0.4, 1.2, 0.2); bg.add(nebM);
  const bgCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 1, 2000);

  // ---------- main scene ----------
  const sm = new THREE.Scene();
  const objs = STARS.map((s, i) => { const g = makeStar(s, 3.1 * i + 1.7); g.position.set(s.x, 0, 0); g.scale.setScalar(s.r); sm.add(g); return g; });
  const labels = STARS.map((s) => label(sm, s.name, '#ffffff'));
  // hook giant (segment 0 only)
  const hook = makeStar(STARS[6], 41.3); hook.scale.setScalar(2150); hook.position.set(0, 3051, -2579); sm.add(hook);

  // planetary orbits (solar radii; 1 AU = 215 R☉), centred on a star
  const AU = 215;
  const orbitGroup = new THREE.Group(); sm.add(orbitGroup);
  const ORB = [
    { n: 'MARS', r: 1.524 * AU, c: 0xff8a5c },
    { n: 'JUPITER', r: 5.2 * AU, c: 0xffd84a },
  ];
  ORB.forEach((o) => {
    o.line = line2(circlePts(o.r), o.c, 7, 0, true, false); o.line.material.dashSize = o.r * 0.06; o.line.material.gapSize = o.r * 0.035; orbitGroup.add(o.line);
    o.lab = label(sm, o.n + "'S ORBIT", '#' + o.c.toString(16).padStart(6, '0'));
  });
  // uncertainty ring for Stephenson 2-18
  const unc = line2(circlePts(1, 200, 'xy'), 0xffffff, 4, 0, true, true); unc.material.dashSize = 0.08; unc.material.gapSize = 0.06; sm.add(unc);
  const uncLab = label(sm, 'SIZE UNCERTAIN', '#ffffff');

  const cam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.01, 1000);

  // ---------- camera states ----------
  const FOCUS = [0, 0, 1, 2, 3, 4, 5, 5, 6, 6];
  function base(seg, t) {
    const i = FOCUS[seg];
    let R = STARS[i].r;
    if (seg === 7) R = kit.lerp(1708, 1250, P(t, T(7), E(7)));
    const tg = V(STARS[i].x - 0.33 * R, 0, 0);
    const lt = t - T(seg);
    let D = 9 * R * (1 + 0.04 * Math.min(lt, 6)), yaw = -0.18 + 0.012 * lt, pitch = 0.06, off = 200;
    if (seg === 5) {
      const k = P(t, M5, M5 + 2.2);
      D = kit.lerp(D, 7600, k); pitch = kit.lerp(0.06, 0.42, k); tg.x = kit.lerp(tg.x, STARS[4].x, k); off = kit.lerp(200, 140, k);
    }
    if (seg === 6 || seg === 7) { pitch = 0.36; tg.x = STARS[5].x; D = (seg === 6 ? 9.4 * 1708 * (1 + 0.02 * Math.min(lt, 4)) : kit.lerp(9.6 * 1708, 9 * 1250, P(t, T(7), E(7)))); off = 150; }
    if (seg === 8) { tg.x = STARS[6].x - 0.2 * R; D = 9.6 * R * (1 + 0.025 * Math.min(lt, 6)); }
    if (seg === 9) {
      const k = P(t, T(9) + 0.1, T(9) + 2.6);
      const cx = (STARS[0].x - 1 + STARS[6].x + STARS[6].r) / 2;
      tg.x = kit.lerp(tg.x, cx - 300, k); D = Math.exp(kit.lerp(Math.log(D), Math.log(37000), k)); yaw = kit.lerp(-0.18, 0, k); pitch = kit.lerp(0.06, 0.12, k); off = kit.lerp(200, 230, k);
    }
    return { tg, D, yaw, pitch, off };
  }
  function state(seg, t) {
    const b = base(seg, t);
    if (seg <= 1 || seg === 7 || seg === 9) return b;
    const TR = seg === 6 ? 2.0 : 1.7;
    const k = P(t, T(seg), T(seg) + TR);
    if (k >= 1) return b;
    const a = base(seg - 1, T(seg));
    const lD = kit.lerp(Math.log(a.D), Math.log(b.D), k);
    const D = Math.exp(lD);
    const w = kit.clamp((D - a.D) / (b.D - a.D || 1));
    return { tg: a.tg.clone().lerp(b.tg, w), D, yaw: kit.lerp(a.yaw, b.yaw, k), pitch: kit.lerp(a.pitch, b.pitch, k), off: kit.lerp(a.off, b.off, k) };
  }

  function placeCam(st) {
    const { tg, D, yaw, pitch } = st;
    cam.position.set(tg.x + D * Math.sin(yaw) * Math.cos(pitch), tg.y + D * Math.sin(pitch), tg.z + D * Math.cos(yaw) * Math.cos(pitch));
    cam.near = D * 0.004; cam.far = D * 60; cam.updateProjectionMatrix();
    cam.lookAt(tg);
    cam.setViewOffset(1080, 1920, 0, st.off, 1080, 1920);
  }

  function toScreen(p) { const v = p.clone().project(cam); return { x: (v.x * 0.5 + 0.5) * 1080, y: (-v.y * 0.5 + 0.5) * 1920, z: v.z }; }

  // ---------- update ----------
  const cuts = [T(1)];
  return {
    update(t) {
      const seg = ctx.segAt(t);
      uniformsList.forEach((u) => (u.time.value = t));

      // visibility + pop-in
      const appear = [T(1), T(2), T(3), T(4), T(5), T(6), T(8)];
      objs.forEach((o, i) => {
        let vis = seg >= 1 && t >= appear[i];
        if (seg === 0) vis = i === 0;
        o.visible = vis;
        let r = STARS[i].r;
        if (i === 5 && seg >= 7) r = kit.lerp(1708, UY_NEW, P(t, T(7) + 0.6, T(7) + 3.0));
        const pop = seg >= 1 && i > 0 ? kit.easeOut(kit.clamp((t - appear[i]) / 0.9)) : 1;
        o.scale.setScalar(r * Math.max(0.001, pop));
        o.userData.r = r;
      });
      hook.visible = seg === 0;

      // camera
      let st;
      if (seg === 0) {
        const k = P(t, 0, E(0) + 0.4, (q) => q);
        cam.position.set(kit.lerp(0.5, -0.2, k), 0, kit.lerp(8.8, 7.6, k));
        cam.near = 0.05; cam.far = 20000; cam.updateProjectionMatrix();
        cam.lookAt(V(0, 1.48, 0)); cam.clearViewOffset();
        hook.rotation.y = t * 0.01;
      } else { st = state(seg, t); placeCam(st); }

      // labels
      labels.forEach((l) => (l.material.opacity = 0));
      const D = st ? st.D : 8;
      const wUp = V(0, 1, 0).applyQuaternion(cam.quaternion);
      const putLab = (i, h, op) => {
        const l = labels[i]; const r = objs[i].userData.r;
        sizeLabel(l, D * h); l.material.opacity = op;
        l.position.set(STARS[i].x, 0, 0).addScaledVector(wUp, Math.max(r * 1.18, D * 0.03) + D * h * 0.6);
      };
      if (seg >= 1 && seg <= 8) {
        const f = FOCUS[seg];
        const inT = seg === 7 ? 1 : P(t, T(seg) + 0.5, T(seg) + 1.2);
        if (f > 0 && seg !== 6 && seg !== 7) putLab(f - 1, 0.024, inT * 0.9);
      }
      if (seg === 9) {
        const k = P(t, T(9) + 2.0, T(9) + 2.8);
        [5, 6].forEach((i) => putLab(i, 0.022, k));
      }

      // orbits
      let orbOp = 0;
      if (seg === 5) orbOp = P(t, M5, M5 + 1.0);
      if (seg === 6 || seg === 7) orbOp = 1;
      if (seg === 8) orbOp = 1 - P(t, T(8), T(8) + 0.6);
      orbitGroup.position.set(seg >= 6 ? STARS[5].x : STARS[4].x, 0, 0);
      const camRight = V(1, 0, 0).applyQuaternion(cam.quaternion);
      ORB.forEach((o, j) => {
        const show = seg === 5 || j === 1 ? 1 : 0.0;
        o.line.material.opacity = orbOp * show * 1;
        o.lab.material.opacity = orbOp * show;
        sizeLabel(o.lab, D * (j === 1 ? 0.024 : 0.021));
        const lp = j === 1 ? V(0, 0, o.r) : V(0, 0, o.r);
        o.lab.position.copy(orbitGroup.position).add(lp).addScaledVector(wUp, j === 1 ? -D * 0.035 : -D * 0.026);
      });

      // uncertainty ring
      const uk = seg === 8 ? P(t, T(8) + 2.0, T(8) + 3.0) : 0;
      unc.material.opacity = uk * 0.8; uncLab.material.opacity = uk;
      const ur = 2150 * (1.12 + 0.05 * Math.sin(t * 2.2));
      unc.position.set(STARS[6].x, 0, 0); unc.scale.setScalar(ur); unc.quaternion.copy(cam.quaternion);
      unc.material.dashSize = 0.08;
      sizeLabel(uncLab, D * 0.022); uncLab.position.set(STARS[6].x, 0, 0).addScaledVector(wUp, -ur - D * 0.03);

      // render
      bgCam.quaternion.copy(cam.quaternion);
      if (seg === 0) bgCam.clearViewOffset(); else bgCam.setViewOffset(1080, 1920, 0, st.off, 1080, 1920);
      renderer.clear(); renderer.render(bg, bgCam); renderer.clearDepth(); renderer.render(sm, cam);

      // fader
      let f = 0;
      for (const c of cuts) f = Math.max(f, 1 - Math.abs(t - (c - 0.05)) / 0.22);
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      // ---------- HUD ----------
      tag.set('<span class="tag">SCALE</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      const Sb = (s, a, b) => hudSub.set(s, W01(t, a, b, 0.3, 0.3));
      const mid5 = M5;
      if (seg === 0) { H('HOW BIG CAN<br>A STAR GET?', 0.3, E(0) + 0.25); Sb('', 0, 0); }
      else if (seg === 1) { H('THE SUN', T(1) + 0.2, E(1) + 0.2); Sb('1.4 MILLION KM WIDE', T(1) + 0.6, E(1) + 0.2); }
      else if (seg === 2) { H('SIRIUS', T(2) + 0.2, E(2) + 0.2); Sb(`${kit.lerp(1, 1.7, P(t, T(2) + 0.3, T(2) + 1.6)).toFixed(1)}× WIDER`, T(2) + 0.4, E(2) + 0.2); }
      else if (seg === 3) { H('ARCTURUS', T(3) + 0.2, E(3) + 0.2); Sb(`≈${Math.round(kit.lerp(2, 25, P(t, T(3) + 0.3, T(3) + 1.8)))}× · ORANGE GIANT`, T(3) + 0.4, E(3) + 0.2); }
      else if (seg === 4) { H('RIGEL', T(4) + 0.2, E(4) + 0.2); Sb(`≈${Math.round(kit.lerp(25, 79, P(t, T(4) + 0.3, T(4) + 1.8)))}× · BLUE SUPERGIANT`, T(4) + 0.4, E(4) + 0.2); }
      else if (seg === 5) {
        if (t < mid5) { H('BETELGEUSE', T(5) + 0.2, mid5 + 0.15); Sb(`≈${Math.round(kit.lerp(79, 760, P(t, T(5) + 0.3, T(5) + 2.0)) / 10) * 10}× WIDER`, T(5) + 0.4, mid5 + 0.15); }
        else { H("IN THE SUN'S<br>PLACE", mid5 + 0.1, E(5) + 0.2); Sb('', 0, 0); }
      }
      else if (seg === 6) { H('UY SCUTI', T(6) + 0.2, E(6) + 0.2); Sb(`≈${kit.fmt(Math.round(kit.lerp(760, 1700, P(t, T(6) + 0.4, T(6) + 2.2)) / 10) * 10)}× · 2013 ESTIMATE`, T(6) + 0.5, E(6) + 0.2); }
      else if (seg === 7) { H('UY SCUTI', T(7) - 0.2, E(7) + 0.2); Sb(`≈${kit.fmt(Math.round(kit.lerp(1700, 900, P(t, T(7) + 0.6, T(7) + 3.0)) / 10) * 10)}× · NEWER GAIA DISTANCE`, T(7) - 0.2, E(7) + 0.2); }
      else if (seg === 8) { H('STEPHENSON<br>2-18', T(8) + 0.2, E(8) + 0.2); Sb('2,000×+ ? · STILL UNCERTAIN', T(8) + 0.6, E(8) + 0.2); }
      else { const fol = t > T(9) + 2.9; H(fol ? 'FOLLOW FOR<br>MORE SCALE' : 'OUR SUN =<br>A SPECK', fol ? T(9) + 2.9 : T(9) + 0.2, DUR + 1); Sb('', 0, 0); }
      hudTop.el.style.top = (seg === 8 || seg === 9 || seg === 0 || (seg === 5 && t >= mid5) ? 200 : 240) + 'px';
      hudSub.el.style.top = (seg === 8 ? 400 : 360) + 'px';

      // chart
      chart.style.opacity = seg >= 1 ? W01(t, T(1) + 0.6, DUR + 5, 0.5, 0.5) : 0;
      rows.forEach((r, i) => {
        const a = i === 0 ? T(1) + 0.8 : appear[i] + 0.4;
        r.style.opacity = P(t, a, a + 0.4);
        let rr = STARS[i].r * P(t, a, a + 1.0);
        if (i === 5 && seg >= 7) rr = objs[5].userData.r;
        bars[i].style.width = Math.max(3, rr * BARW) + 'px';
        r.style.background = (seg >= 1 && seg <= 8 && FOCUS[seg] === i) ? 'rgba(255,216,74,.16)' : 'transparent';
      });
      if (seg >= 7) vals[5].innerHTML = t < T(7) + 0.6 ? '≈1,700×' : `≈${kit.fmt(Math.round(objs[5].userData.r / 10) * 10 >= 1700 ? 1700 : Math.round(kit.lerp(1700, 900, P(t, T(7) + 0.6, T(7) + 3.0)) / 10) * 10)}× <span style="color:#fff;font-size:20px">(was 1,700×)</span>`;
      else vals[5].innerHTML = '≈1,700×';

      // sun marker
      if (seg === 9) {
        const p = toScreen(V(0, 0, 0));
        mark.style.left = p.x + 'px'; mark.style.top = p.y + 'px';
        mark.style.opacity = P(t, T(9) + 1.6, T(9) + 2.3);
      } else mark.style.opacity = 0;

      let n = 'Star sizes to scale · surfaces illustrated';
      if (seg === 0) n = 'Illustration';
      if (seg === 5 && t > mid5) n = 'Sizes & orbits to scale';
      if (seg === 6 || seg === 7) n = "Jupiter's orbit drawn around UY Scuti for scale";
      if (seg === 8) n = 'Estimate depends on an uncertain distance';
      note.set(n, 1);
    },
  };
}
