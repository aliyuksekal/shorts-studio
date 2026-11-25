// Episode 008 — Oldest quasar ever found: J1504+6252 "Dún Aonghasa" (news hook)
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;
  renderer.autoClear = false;

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 250, size: 82 });
  const hudSub = kit.hud(overlay, { y: 455, size: 44, color: '#ffb36b' });
  const hudLow = kit.hud(overlay, { y: 1440, size: 64, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.75)' });
  note.el.style.webkitTextStroke = '3px #000';

  const vOff = (cam, px) => cam.setViewOffset(1080, 1920, 0, px, 1080, 1920);
  const R = kit.rng(808);

  function label(scene, txt, color, h, font = '900 120px Montserrat, sans-serif') {
    const s = kit.textSprite(txt, { size: 1, color, font });
    const asp = s.scale.x / s.scale.y; s.scale.set(h * asp, h, 1); s.material.opacity = 0; scene.add(s); return s;
  }

  // ---------- procedural galaxy texture ----------
  function galaxyTex(seed, kind, tint) {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    const r = kit.rng(seed); const img = g.createImageData(n, n);
    const arms = 2 + Math.floor(r() * 2), wind = 2.5 + r() * 2, ell = kind === 'e' ? 0.55 + r() * 0.4 : 1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (x / n - 0.5) * 2, dy = ((y / n - 0.5) * 2) / ell; const rr = Math.hypot(dx, dy); const a = Math.atan2(dy, dx);
      let v = Math.exp(-rr * rr * 18) * 1.4;
      if (kind === 's') { const arm = Math.pow(0.5 + 0.5 * Math.cos(arms * (a - wind * Math.log(rr + 0.05))), 3); v += arm * Math.exp(-rr * 3.2) * (0.5 + 0.7 * kit.fbm(x / 18, y / 18, 3, seed)); }
      else v += Math.exp(-rr * 4) * 0.5;
      v *= kit.clamp((1 - rr) * 3);
      const i = (y * n + x) * 4; const core = Math.exp(-rr * rr * 30);
      img.data[i] = Math.min(255, (tint[0] + core * 80) * v); img.data[i + 1] = Math.min(255, (tint[1] + core * 60) * v); img.data[i + 2] = Math.min(255, (tint[2] + core * 40) * v); img.data[i + 3] = Math.min(255, 255 * v);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const tints = [[200, 210, 255], [255, 220, 170], [255, 190, 150], [180, 200, 255], [255, 240, 220]];
  const galTex = [];
  for (let k = 0; k < 10; k++) galTex.push(galaxyTex(100 + k, k % 3 === 0 ? 'e' : 's', tints[k % tints.length]));
  function galaxySprite(size, k, op = 0.9) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: galTex[k % galTex.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: op, rotation: R() * 6.28 }));
    s.scale.set(size, size * (0.45 + R() * 0.55), 1); return s;
  }

  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  // ---------- ring texture (photon ring) ----------
  function ringSprite(color, size, at = 0.78, width = 0.05) {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); const img = g.createImageData(n, n);
    const col = new THREE.Color(color);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const rr = Math.hypot(x / n - 0.5, y / n - 0.5) * 2; const v = Math.exp(-Math.pow((rr - at) / width, 2)) + 0.35 * Math.exp(-Math.pow((rr - at) / (width * 4), 2)) * (rr > at ? 1 : 0.2);
      const i = (y * n + x) * 4; img.data[i] = col.r * 255; img.data[i + 1] = col.g * 255; img.data[i + 2] = col.b * 255; img.data[i + 3] = Math.min(255, 255 * v);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1); return s;
  }

  // ---------- accretion disk texture ----------
  function diskTexture(seed) {
    const n = 768, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (x / n - 0.5) * 2, dy = (y / n - 0.5) * 2; const rr = Math.hypot(dx, dy); const a = Math.atan2(dy, dx);
      const q = (rr - 0.22) / 0.78; if (q < 0 || q > 1) continue;
      const sw = kit.fbm((a / 6.283 + 1) * 24 + rr * 26, rr * 14, 4, seed);
      const band = 0.6 + 0.6 * sw;
      const fall = Math.pow(1 - q, 1.6) * kit.clamp(q * 14);
      const v = fall * band;
      const i = (y * n + x) * 4;
      img.data[i] = 255 * Math.min(1, 0.9 + 0.2 * (1 - q)); img.data[i + 1] = 255 * kit.lerp(0.95, 0.38, Math.pow(q, 0.6)); img.data[i + 2] = 255 * kit.lerp(0.85, 0.12, Math.pow(q, 0.4)); img.data[i + 3] = Math.min(255, 255 * v * 1.2);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const diskTex = diskTexture(31);

  /** black hole + disk + photon ring; radius r */
  function blackHole(r, ringColor = '#ffcf8a', outer = 6) {
    const g = new THREE.Group();
    const hole = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    g.add(hole);
    const disk = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * outer, 128, 1), new THREE.MeshBasicMaterial({ map: diskTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    disk.rotation.x = -Math.PI / 2; const tilt = new THREE.Group(); tilt.add(disk); tilt.rotation.z = 0.12; g.add(tilt);
    const ring = ringSprite(ringColor, r * 2.75, 0.78, 0.04); g.add(ring);
    const glow = kit.glowSprite('#ffd9a8', r * 9); glow.material.opacity = 0.35; g.add(glow);
    g.userData = { hole, disk, ring, glow, tilt };
    return g;
  }

  // =====================================================================
  // A) DEEP FIELD + LIGHT JOURNEY (segment 0)
  // =====================================================================
  const sa = new THREE.Scene();
  sa.add(kit.starfield(3000, 900, 5));
  for (let i = 0; i < 420; i++) {
    const s = galaxySprite(2 + Math.pow(R(), 2.2) * 12, i, 0.55 + R() * 0.45);
    const z = -40 - R() * 700; s.position.set((R() - 0.5) * (80 + -z * 0.9), (R() - 0.5) * (130 + -z * 1.5), z); sa.add(s);
  }
  const QPOS = V(0, 14, -900);
  const qDot = kit.glowSprite('#ff9a5a', 22); qDot.position.copy(QPOS); sa.add(qDot);
  const qCore = kit.glowSprite('#ffffff', 6); qCore.position.copy(QPOS); sa.add(qCore);
  const trail = [];
  for (let i = 0; i < 46; i++) { const s = kit.glowSprite(i === 0 ? '#fff6e0' : '#ffb070', i === 0 ? 16 : 10 * (1 - i / 50)); s.material.opacity = i === 0 ? 1 : 0.6 * (1 - i / 46); sa.add(s); trail.push(s); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa060, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  sa.add(beam);
  const aCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.5, 3000); vOff(aCam, 120);

  function updateA(t) {
    const p = P(t, 0, E(0) + 0.4, (x) => x);
    aCam.position.set(Math.sin(p * 1.2) * 6, 10 + p * 4, 60 - p * 70);
    aCam.lookAt(QPOS.x * 0.3, 12, -300);
    const head = QPOS.clone().lerp(V(2.5, 9, aCam.position.z - 40), Math.pow(kit.clamp(p * 1.1), 0.55) * 0.97);
    trail.forEach((s, i) => { const k = Math.max(0, 1 - i * 0.012); s.position.copy(QPOS.clone().lerp(head, k)); });
    const mid = QPOS.clone().add(head).multiplyScalar(0.5); const len = QPOS.distanceTo(head);
    beam.position.copy(mid); beam.scale.set(1, len, 1); beam.quaternion.setFromUnitVectors(V(0, 1, 0), head.clone().sub(QPOS).normalize());
    qDot.scale.setScalar(22 + Math.sin(t * 6) * 2);
    renderer.clear(); renderer.render(sa, aCam);
  }

  // =====================================================================
  // B) THE QUASAR in its host galaxy (segments 1, 2, 3, 7, 8)
  // =====================================================================
  const sb = new THREE.Scene();
  sb.add(kit.starfield(4000, 1500, 13));
  for (let i = 0; i < 60; i++) { const s = galaxySprite(20 + R() * 60, i, 0.35); const d = 900 + R() * 400; const u = R() * 2 - 1, a = R() * 6.28, q = Math.sqrt(1 - u * u); s.position.set(Math.cos(a) * q * d, u * d, Math.sin(a) * q * d); sb.add(s); }
  // host galaxy particle disk (XZ plane)
  const NG = 26000; const gp = new Float32Array(NG * 3), gc = new Float32Array(NG * 3);
  for (let i = 0; i < NG; i++) {
    const arm = i % 3; const rr = 6 + Math.pow(R(), 0.7) * 150; const a = arm * 2.094 + Math.log(rr) * 2.2 + (R() - 0.5) * (0.9 - rr / 300);
    gp.set([Math.cos(a) * rr + (R() - 0.5) * 6, (R() - 0.5) * (8 - rr / 30), Math.sin(a) * rr + (R() - 0.5) * 6], i * 3);
    const hot = R() < 0.25; const fade = 1 - rr / 170;
    if (hot) gc.set([0.55 * fade, 0.7 * fade, 1.0 * fade], i * 3); else gc.set([1.0 * fade, 0.78 * fade, 0.55 * fade], i * 3);
  }
  const gGeo = new THREE.BufferGeometry(); gGeo.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gGeo.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  const gMat = new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, map: dotTex, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const host = new THREE.Points(gGeo, gMat); host.rotation.set(0.25, 0, 0.1); sb.add(host);
  // dust lanes = some dark-ish sprites skipped; glow of bulge
  const bulge = kit.glowSprite('#ffd2a0', 45); bulge.material.opacity = 0.35; sb.add(bulge);

  const bh = blackHole(1); sb.add(bh);
  bh.rotation.set(0.35, 0, -0.25);
  const flare = kit.glowSprite('#fff1d6', 20); sb.add(flare);
  // jets (along local Y of bh)
  const NJ = 2400; const jp = new Float32Array(NJ * 3), jSeed = []; for (let i = 0; i < NJ; i++) jSeed.push([R(), R() * 6.28, R(), i % 2 ? 1 : -1]);
  const jGeo = new THREE.BufferGeometry(); jGeo.setAttribute('position', new THREE.BufferAttribute(jp, 3));
  const jMat = new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, map: dotTex, color: 0x8fc8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const jets = new THREE.Points(jGeo, jMat); bh.add(jets);
  // infalling gas streams (segment 7)
  const NI = 1800; const ip = new Float32Array(NI * 3), iSeed = []; for (let i = 0; i < NI; i++) iSeed.push([R(), R() * 6.28, R()]);
  const iGeo = new THREE.BufferGeometry(); iGeo.setAttribute('position', new THREE.BufferAttribute(ip, 3));
  const iMat = new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, map: dotTex, color: 0xffb070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const infall = new THREE.Points(iGeo, iMat); bh.userData.tilt.add(infall);
  // labels

  const bCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.05, 5000); vOff(bCam, 140);

  function setJets(t, power) {
    for (let i = 0; i < NJ; i++) {
      const [a, ang, sp, sg] = jSeed[i]; const L = 70; const y = ((a * L + t * (18 + sp * 10)) % L);
      const rad = 0.15 + y * 0.03 + sp * y * 0.02;
      jp[i * 3] = Math.cos(ang + y * 0.2) * rad; jp[i * 3 + 1] = sg * (1.2 + y); jp[i * 3 + 2] = Math.sin(ang + y * 0.2) * rad;
    }
    jGeo.attributes.position.needsUpdate = true; jMat.opacity = 0.8 * power;
  }
  function setInfall(t, op) {
    for (let i = 0; i < NI; i++) {
      const [a, ang0, sp] = iSeed[i]; const life = ((a + t * (0.25 + sp * 0.15)) % 1); const rr = kit.lerp(14, 1.4, Math.pow(life, 0.7));
      const ang = ang0 + life * 9 + (i % 4) * 0.2; const arm = Math.floor(ang0 / 1.57);
      const aa = ang + arm * 0.0; jp; ip[i * 3] = Math.cos(aa) * rr; ip[i * 3 + 1] = (sp - 0.5) * 0.4 * (rr / 6); ip[i * 3 + 2] = Math.sin(aa) * rr;
    }
    iGeo.attributes.position.needsUpdate = true; iMat.opacity = op;
  }

  function updateB(t, seg) {
    const { disk, ring, glow } = bh.userData;
    disk.rotation.z = -t * 0.9;
    let camPos, look = V(0, 0, 0), flareK = 0, jetK = 1, infK = 0, lqK = 0;
    if (seg === 1) {
      const p = P(t, T(1) - 0.2, E(1) + 0.3);
      const a = 0.4 + p * 0.9; const d = kit.lerp(260, 26, p);
      camPos = V(Math.sin(a) * d, kit.lerp(150, 7, p), Math.cos(a) * d);
      flareK = Math.max(W01(t, T(1) + (E(1) - T(1)) * 0.5, E(1) + 0.4, 0.6, 0.6), 0);
      jetK = P(t, T(1) + 1, T(1) + 2.5);
    } else if (seg === 2) {
      const p = P(t, T(2), E(2) + 0.3, (x) => x); const a = 1.3 + p * 1.1; const d = kit.lerp(26, 20, p);
      camPos = V(Math.sin(a) * d, 9 - p * 2, Math.cos(a) * d); lqK = W01(t, T(2) + 0.6, E(2) + 0.3);
    } else if (seg === 3) {
      const p = P(t, T(3), E(3) + 0.3); const a = 2.4 + p * 0.7; const d = kit.lerp(16, 9, p);
      camPos = V(Math.sin(a) * d, kit.lerp(6, 3.2, p), Math.cos(a) * d);
    } else if (seg === 7) {
      const p = P(t, T(7), E(7) + 0.3, (x) => x); const a = -0.6 + p * 0.8; const d = kit.lerp(22, 15, p);
      camPos = V(Math.sin(a) * d, kit.lerp(9, 6, p), Math.cos(a) * d);
      infK = W01(t, T(7) + 0.2, E(7) + 0.6, 0.5, 0.5);
      const pulses = Math.pow(0.5 + 0.5 * Math.sin((t - T(7)) * 7), 6) * P(t, T(7) + (E(7) - T(7)) * 0.4, E(7) - 0.2, (x) => x);
      flareK = pulses * 0.8;
    } else {
      const p = P(t, T(8), DUR, kit.easeIn); const a = 0.2 + p * 0.6; const d = kit.lerp(18, 420, p);
      camPos = V(Math.sin(a) * d, kit.lerp(5, 210, p), Math.cos(a) * d);
      flareK = 0.3 + 0.7 * p;
    }
    bCam.position.copy(camPos); bCam.lookAt(look);
    setJets(t, jetK); setInfall(t, infK * 0.9);
    flare.scale.setScalar(kit.lerp(6, 26, flareK)); flare.material.opacity = 0.1 + flareK * 0.5;
    glow.material.opacity = 0.2 + 0.25 * flareK; ring.material.opacity = 1;
    host.rotation.y = t * 0.02;
    renderer.clear(); renderer.render(sb, bCam);
  }

  // =====================================================================
  // C) SIZE COMPARISON (segment 4) — event horizons to scale (radius ∝ mass)
  // =====================================================================
  const sc = new THREE.Scene();
  sc.add(kit.starfield(4000, 1200, 41));
  const small = blackHole(0.2, '#9fd0ff', 3); small.position.set(0, 16, 0); small.rotation.set(0.4, 0, 0.2); sc.add(small);
  const big = blackHole(18, '#ffcf8a', 2.6); big.position.set(0, -14, 0); big.rotation.set(0.3, 0, -0.15); sc.add(big);
  big.userData.glow.material.opacity = 0.15; small.userData.glow.material.opacity = 0.5;
  const markRing = ringSprite('#9fd0ff', 1, 0.8, 0.03); markRing.position.copy(small.position); sc.add(markRing);
  const cCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.02, 5000); vOff(cCam, 100);
  function updateC(t) {
    const p = P(t, T(4) + 0.6, E(4) - 0.2);
    const from = V(0.25, 16.1, 2.2), to = V(0, 4, 105);
    const k = Math.pow(p, 2.2);
    cCam.position.set(kit.lerp(from.x, to.x, k), kit.lerp(from.y, to.y, k), kit.lerp(from.z, to.z, k));
    cCam.lookAt(0, 16 - (cCam.position.z) * 0.1165, 0);
    small.userData.disk.rotation.z = -t * 1.2; big.userData.disk.rotation.z = -t * 0.5;
    const d = cCam.position.distanceTo(small.position);
    markRing.scale.setScalar(Math.max(1.2, d * 0.09)); markRing.material.opacity = P(t, T(4) + 1.5, T(4) + 2.5);
    renderer.clear(); renderer.render(sc, cCam);
  }

  // =====================================================================
  // D) COSMIC TIMELINE TOWER (segments 5, 6) — 10 units per billion years
  // =====================================================================
  const sd = new THREE.Scene();
  sd.add(kit.starfield(3500, 1500, 77));
  for (let i = 0; i < 90; i++) { const s = galaxySprite(4 + R() * 10, i, 0.5); const a = R() * 6.28, d = 30 + R() * 90; s.position.set(Math.cos(a) * d, R() * 150 - 5, Math.sin(a) * d - 20); sd.add(s); }
  const TOP = 138;
  function towerTex() {
    const c = document.createElement('canvas'); c.width = 16; c.height = 1024; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 1024, 0, 0);
    gr.addColorStop(0, '#fff3c0'); gr.addColorStop(0.03, '#ff9a40'); gr.addColorStop(0.08, '#b0306a'); gr.addColorStop(0.35, '#4a3aa8'); gr.addColorStop(0.75, '#2f7fd0'); gr.addColorStop(1, '#7fe3ff');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 1024);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, TOP, 32, 1), new THREE.MeshBasicMaterial({ map: towerTex() }));
  tower.position.y = TOP / 2; sd.add(tower);
  const towerGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, TOP, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x6aa0ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
  towerGlow.position.y = TOP / 2; sd.add(towerGlow);
  const bang = kit.glowSprite('#fff6d0', 40); bang.position.set(0, 0, 0); sd.add(bang);
  const lBang = label(sd, 'BIG BANG', '#ffffff', 4); lBang.position.set(0, -6, 0);
  const lNow = label(sd, 'TODAY · 13.8 BILLION YEARS', '#7fe3ff', 5); lNow.position.set(0, TOP + 6, 0);
  // billion-year ticks
  const ticks = [];
  for (let b = 1; b <= 13; b++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); m.rotation.x = Math.PI / 2; m.position.y = b * 10; sd.add(m);
    const l = label(sd, `${b} BN`, 'rgba(255,255,255,0.85)', 2.6); l.position.set(-6, b * 10, 0); ticks.push(l);
  }
  function marker(y, color) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 12, 64), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.y = y; sd.add(m);
    const g = kit.glowSprite('#' + new THREE.Color(color).getHexString(), 5); g.position.y = y; sd.add(g); return { m, g };
  }
  const mQ = marker(6.3, 0xff4f9a);
  const mJ = marker(6.7, 0x4fd8ff);
  const lQd = label(sd, 'NOV 2026 · 630M YEARS', '#ff7ab8', 1);
  const lJd = label(sd, 'JULY 2026 · 670M YEARS', '#7fe3ff', 1);
  const dCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.05, 5000); vOff(dCam, 200);
  function updateD(t, seg) {
    let pos, look;
    if (seg === 5) {
      const p = P(t, T(5) + 0.1, E(5) + 0.2);
      const k1 = P(t, T(5) + 0.1, T(5) + (E(5) - T(5)) * 0.85);
      pos = V(kit.lerp(60, 12, k1), kit.lerp(72, 8, k1), kit.lerp(165, 30, k1)); look = V(0, kit.lerp(70, 6.5, k1), 0);
      mQ.m.material.opacity = 0.4 + 0.6 * Math.abs(Math.sin(t * 4)); mJ.m.material.opacity = 0; mJ.g.material.opacity = 0;
      lQd.material.opacity = P(t, T(5) + (E(5) - T(5)) * 0.6, E(5));
      lJd.material.opacity = 0;
    } else {
      const p = P(t, T(6) - 0.1, T(6) + (E(6) - T(6)) * 0.6);
      pos = V(kit.lerp(12, 3.2, p), kit.lerp(8, 6.8, p), kit.lerp(30, 7.6, p)); look = V(0, 6.5, 0);
      mQ.m.material.opacity = 1; mJ.m.material.opacity = P(t, T(6) + 0.4, T(6) + 1.0); mJ.g.material.opacity = mJ.m.material.opacity;
      lQd.material.opacity = 1; lJd.material.opacity = mJ.m.material.opacity;
    }
    dCam.position.copy(pos); dCam.lookAt(look);
    const d = dCam.position.distanceTo(V(0, 6.5, 0));
    const h = d * 0.026; const off = d * 0.06;
    lQd.scale.set(lQd.scale.x / lQd.scale.y * h, h, 1); lJd.scale.set(lJd.scale.x / lJd.scale.y * h, h, 1);
    // place labels just in front of tower, offset in screen-space up/down
    const side = V(dCam.position.x, 0, dCam.position.z).normalize();
    lQd.position.set(side.x * 1.4, 6.3 - off * 0.55, side.z * 2.2);
    lJd.position.set(side.x * 1.4, 6.7 + off * 0.55, side.z * 2.2);
    if (seg === 5) lQd.position.y = 6.3 - off * 0.7;
    const tickOp = seg === 5 ? 1 - P(t, T(5) + 1.4, T(5) + 2.4) : 0; ticks.forEach((l) => (l.material.opacity = tickOp));
    lBang.material.opacity = seg === 5 ? 1 - P(t, T(5) + 2.0, T(5) + 3.0) : 0; lNow.material.opacity = seg === 5 ? 1 - P(t, T(5) + 1.0, T(5) + 2.0) : 0;
    bang.scale.setScalar(seg === 5 ? 40 : 12);
    renderer.clear(); renderer.render(sd, dCam);
  }

  // ---------- master update ----------
  const cuts = [T(1), T(4), T(5), T(7)];
  const sceneOf = (seg) => (seg === 0 ? 'A' : seg === 4 ? 'C' : seg === 5 || seg === 6 ? 'D' : 'B');
  const fmtMass = (m) => kit.fmt(Math.round(m / 1e6) * 1e6);
  return {
    update(t) {
      const seg = ctx.segAt(t);
      const sc0 = sceneOf(seg);
      if (sc0 === 'A') updateA(t); else if (sc0 === 'B') updateB(t, seg); else if (sc0 === 'C') updateC(t); else updateD(t, seg);

      let f = 0;
      for (const c of cuts) f = Math.max(f, 1 - Math.abs(t - (c - 0.05)) / 0.2);
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      tag.set('<span class="tag">SPACE NEWS</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      const Sb = (s, a, b) => hudSub.set(s, W01(t, a, b, 0.3, 0.3));
      const L = (s, a, b) => hudLow.set(s, W01(t, a, b, 0.3, 0.3));
      let low = false;
      if (seg === 0) {
        const yrs = kit.lerp(0, 13.1, P(t, 0.2, E(0) - 0.2, (x) => x));
        H(`${yrs.toFixed(1)} BILLION<br>YEARS`, 0.15, E(0) + 0.3); Sb('LIGHT TRAVEL TIME', 0.4, E(0) + 0.3);
      } else if (seg === 1) {
        H('QUASAR', T(1) + 0.2, E(1) + 0.2); Sb('A FEEDING SUPERMASSIVE BLACK HOLE', T(1) + 0.5, E(1) + 0.2);
      } else if (seg === 2) {
        H('OLDEST QUASAR<br>EVER FOUND', T(2) + 0.2, E(2) + 0.2); Sb('J1504+6252 · NICKNAMED “DÚN AONGHASA”', T(2) + 0.6, E(2) + 0.2);
      } else if (seg === 3) {
        const m = kit.lerp(0, 360e6, P(t, T(3) + 0.3, T(3) + 2.6, kit.easeOut));
        H(`${fmtMass(m)}<br><span style="font-size:60px">SUNS</span>`, T(3) + 0.2, E(3) + 0.2); Sb('FOUND BY EUCLID · WEIGHED BY WEBB', T(3) + 0.3, E(3) + 0.2);
      } else if (seg === 4) {
        H("MILKY WAY'S<br>BLACK HOLE", T(4) + 0.3, E(4) + 0.2); Sb('≈ 4 MILLION SUNS', T(4) + 0.6, E(4) + 0.2);
        hudLow.el.style.top = '1560px';
        L('≈ 90× HEAVIER<br><span style="font-size:40px;color:#fff">DÚN AONGHASA · 360 MILLION SUNS</span>', T(4) + (E(4) - T(4)) * 0.55, E(4) + 0.2); low = true;
      } else if (seg === 5) {
        H('630 MILLION YEARS<br>AFTER THE BIG BANG', T(5) + 0.2, E(5) + 0.2); Sb('UNDER 5% OF COSMIC HISTORY', T(5) + 1.0, E(5) + 0.2);
      } else if (seg === 6) {
        H('NEW RECORD', T(6) + 0.2, E(6) + 0.2); Sb('≈ 40 MILLION YEARS EARLIER THAN JULY', T(6) + 0.8, E(6) + 0.2);
      } else if (seg === 7) {
        const mid = T(7) + (E(7) - T(7)) * 0.42;
        H(t < mid ? 'SLOW EATER' : 'FAST GROWTH<br>SPURTS EARLIER', T(7) + 0.2, E(7) + 0.2); Sb('', 0, 0);
      } else {
        const late = t > T(8) + 2.4;
        H(late ? 'FOLLOW FOR<br>MORE SPACE NEWS' : 'SO BIG,<br>SO FAST?', T(8) + 0.2, DUR + 1); Sb(late ? '' : 'STILL A MYSTERY', T(8) + 0.5, T(8) + 2.4);
      }
      if (!low) hudLow.set(hudLow.el.__h || '', 0);

      let n = 'Illustration · artist’s impression';
      if (seg === 0) n = 'Illustration · not to scale';
      if (seg === 4) n = 'Event horizon sizes to scale · illustration';
      if (seg === 5 || seg === 6) n = 'Timeline to scale · 1 ring = 1 billion years';
      note.set(n, 1);
    },
  };
}
