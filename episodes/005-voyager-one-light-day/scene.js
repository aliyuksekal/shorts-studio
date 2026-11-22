// Episode 005 — Voyager 1 is now one light-day from Earth (news hook)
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
  const D2R = Math.PI / 180;
  renderer.autoClear = false;

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 250, size: 84 });
  const hudSub = kit.hud(overlay, { y: 450, size: 50, color: '#7fe3ff' });
  const hudLow = kit.hud(overlay, { y: 1430, size: 76, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.75)' });
  note.el.style.webkitTextStroke = '3px #000';
  // progress bar (segment 7)
  const bar = document.createElement('div');
  Object.assign(bar.style, { position: 'absolute', left: '140px', top: '1470px', width: '800px', height: '150px', opacity: 0, fontFamily: 'Montserrat', fontWeight: 900, color: '#fff' });
  bar.innerHTML = `<div style="font-size:34px;-webkit-text-stroke:5px #000;paint-order:stroke fill;text-align:left;margin-bottom:14px">VOYAGER'S TRIP SO FAR: <span style="color:#ffd84a">0.06%</span></div>
    <div style="position:relative;height:46px;border-radius:23px;background:rgba(255,255,255,.12);border:4px solid #fff;overflow:hidden"><div id="barfill" style="position:absolute;left:0;top:0;bottom:0;width:0;background:#ffd84a"></div></div>
    <div style="display:flex;justify-content:space-between;font-size:28px;margin-top:10px;-webkit-text-stroke:4px #000;paint-order:stroke fill"><span>SUN</span><span>PROXIMA CENTAURI</span></div>`;
  overlay.appendChild(bar);
  const barFill = bar.querySelector('#barfill');

  function vOff(cam, px) { cam.setViewOffset(1080, 1920, 0, px, 1080, 1920); }
  function line2(points, color, width, opacity = 1, dashed = false) {
    const g = new LineGeometry(); g.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
    const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, dashed, dashSize: 1, gapSize: 1 });
    m.resolution.set(1080, 1920);
    const l = new Line2(g, m); l.computeLineDistances(); return l;
  }
  function circlePts(c, r, n = 256) { const a = []; for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2; a.push(V(c.x + Math.cos(q) * r, c.y, c.z + Math.sin(q) * r)); } return a; }
  function label(scene, txt, color, font) { const s = kit.textSprite(txt, { size: 1, color, font }); s.userData.asp = s.scale.x / s.scale.y; s.material.opacity = 0; scene.add(s); return s; }
  function sizeLabel(s, h) { s.scale.set(h * s.userData.asp, h, 1); }

  // Milky-Way style backdrop texture
  function skyTexture(seed) {
    const w = 1024, h = 512; const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = y / h, u = x / w;
      const band = Math.exp(-Math.pow((v - 0.5 - 0.06 * Math.sin(u * Math.PI * 2)) / 0.09, 2));
      const n = kit.fbm(u * 18, v * 9, 5, seed), d = kit.fbm(u * 40, v * 20, 3, seed + 5);
      const a = kit.clamp(band * (n * 1.3 - 0.25) - (d > 0.62 ? 0.25 * band : 0));
      const i = (y * w + x) * 4;
      img.data[i] = 150 + 80 * n; img.data[i + 1] = 140 + 60 * d; img.data[i + 2] = 200 + 50 * n; img.data[i + 3] = a * 120;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const skyTex = skyTexture(17);
  function backdrop(scene, r) {
    scene.add(kit.starfield(7000, r, 23));
    const mw = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 64, 32), new THREE.MeshBasicMaterial({ map: skyTex, transparent: true, side: THREE.BackSide, depthWrite: false }));
    mw.rotation.set(0.9, 0.3, 0.5); scene.add(mw);
  }

  // =====================================================================
  // A) VOYAGER PROBE CLOSE-UP (segments 0, 1, 6, 8) — units: metres
  // =====================================================================
  const sp = new THREE.Scene();
  backdrop(sp, 3000);
  const SUNDIR = V(0, 0.05, 1).normalize();
  const sunPos = SUNDIR.clone().multiplyScalar(2500);
  const sunStar = kit.glowSprite('#fff4d8', 190); sunStar.position.copy(sunPos); sp.add(sunStar);
  const sunCore = kit.glowSprite('#ffffff', 45); sunCore.position.copy(sunPos); sp.add(sunCore);
  const earthDot = kit.glowSprite('#7fb8ff', 26); earthDot.position.copy(sunPos).add(V(70, 22, 0)); sp.add(earthDot);
  const lEarthDot = label(sp, 'EARTH', '#9fd0ff', '900 120px Montserrat, sans-serif');
  lEarthDot.position.copy(earthDot.position).add(V(0, 55, 0)); sizeLabel(lEarthDot, 30);
  const sunL = new THREE.DirectionalLight(0xfff1dc, 3.2); sunL.position.copy(sunPos); sp.add(sunL);
  const fill = new THREE.DirectionalLight(0xc8d0ff, 0.8); fill.position.set(-10, 6, -12); sp.add(fill);
  sp.add(new THREE.AmbientLight(0x404a66, 0.5));

  const probe = new THREE.Group(); sp.add(probe);
  const mWhite = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
  const mGold = new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.45, metalness: 0.35, emissive: 0x2a1c05 });
  const mGrey = new THREE.MeshStandardMaterial({ color: 0xa4a6ad, roughness: 0.55, metalness: 0.3 });
  const mDark = new THREE.MeshStandardMaterial({ color: 0x3a3b42, roughness: 0.6, metalness: 0.2 });
  function rod(a, b, r, mat) {
    const len = a.distanceTo(b); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); probe.add(m); return m;
  }
  // bus
  const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.47, 10), mGold); bus.rotation.x = Math.PI / 2; probe.add(bus);
  // golden record
  const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 32), mGold); rec.rotation.z = Math.PI / 2; rec.position.set(0.95, 0, 0); probe.add(rec);
  // high-gain dish (3.7 m) opening towards +Z (towards Earth)
  const F = 1.35; const prof = []; for (let i = 0; i <= 24; i++) { const r = (i / 24) * 1.83; prof.push(new THREE.Vector2(r, (r * r) / (4 * F))); }
  const dishGeo = new THREE.LatheGeometry(prof, 72); dishGeo.rotateX(Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, mWhite); dish.position.set(0, 0, 0.32); probe.add(dish);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.83, 0.025, 8, 96), mGrey); rim.position.set(0, 0, 0.32 + (1.83 * 1.83) / (4 * F)); probe.add(rim);
  const focus = V(0, 0, 0.32 + F * 0.8);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; rod(V(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0.32 + (1.6 * 1.6) / (4 * F)), focus, 0.018, mGrey); }
  const sub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.08, 0.12, 24), mWhite); sub.rotation.x = Math.PI / 2; sub.position.copy(focus); probe.add(sub);
  // RTG boom with three generators
  const rA = V(0.9, -0.1, -0.15), rB = V(3.3, -0.55, -0.75); rod(rA, rB, 0.05, mGrey);
  for (let k = 0; k < 3; k++) {
    const p = rA.clone().lerp(rB, 0.45 + k * 0.22);
    const g = new THREE.Group(); g.position.copy(p); g.quaternion.setFromUnitVectors(V(0, 1, 0), rB.clone().sub(rA).normalize()); probe.add(g);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 16), mDark));
    for (let f = 0; f < 6; f++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.22), mDark); const a = f * Math.PI / 3; fin.position.set(Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27); fin.rotation.y = -a; g.add(fin); }
  }
  // science boom + scan platform
  const sA = V(-0.9, 0.1, -0.15), sB = V(-3.0, 0.45, -0.5); rod(sA, sB, 0.05, mGrey);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.5), mGold); plat.position.copy(sB); probe.add(plat);
  const cam1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 16), mWhite); cam1.rotation.x = Math.PI / 2; cam1.position.copy(sB).add(V(0.15, 0.35, 0.25)); probe.add(cam1);
  const cam2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 16), mWhite); cam2.rotation.x = Math.PI / 2; cam2.position.copy(sB).add(V(-0.15, 0.35, 0.2)); probe.add(cam2);
  rod(V(-1.2, 0.2, -0.2), V(-2.6, 1.6, -0.6), 0.03, mGrey);
  // 13 m magnetometer boom
  rod(V(-0.4, 0.4, -0.2), V(-3.2, 12.4, -2.5), 0.035, mGrey);
  // plasma wave antennas (10 m)
  rod(V(0.2, -0.3, -0.25), V(4.2, -8.6, -3.2), 0.012, mGrey);
  rod(V(-0.2, -0.3, -0.25), V(-4.6, -8.4, -3.0), 0.012, mGrey);
  const probeGlow = kit.glowSprite('#ffe6a8', 3); probeGlow.material.opacity = 0; sp.add(probeGlow);

  // trajectory back towards the Sun (segment 1)
  const trajPts = []; for (let i = 0; i <= 80; i++) { const k = i / 80; trajPts.push(V(Math.sin(k * 2.2) * 120 * k, 40 * k * k, 0).add(SUNDIR.clone().multiplyScalar(k * 2300))); }
  const traj = line2(trajPts, 0xffd84a, 4, 0, true); traj.material.dashSize = 20; traj.material.gapSize = 14; sp.add(traj);
  // speed streaks (segment 6)
  const NSTR = 900; const sr = kit.rng(5); const strData = [];
  const strPos = new Float32Array(NSTR * 6);
  for (let i = 0; i < NSTR; i++) strData.push([(sr() - 0.5) * 80, (sr() - 0.5) * 80, sr() * 160]);
  const strGeo = new THREE.BufferGeometry(); strGeo.setAttribute('position', new THREE.BufferAttribute(strPos, 3));
  const streaks = new THREE.LineSegments(strGeo, new THREE.LineBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.add(streaks);
  const spCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.05, 8000);

  function updateProbe(t, seg) {
    probe.rotation.set(0, 0, Math.sin(t * 0.15) * 0.03);
    traj.material.opacity = 0; streaks.material.opacity = 0; probeGlow.material.opacity = 0;
    lEarthDot.material.opacity = 0; earthDot.material.opacity = 0;
    const look = V(0, 0.6, 0);
    if (seg === 0) {
      const k = P(t, 0, E(0) + 0.3, (x) => x);
      spCam.position.set(kit.lerp(12.5, 9.5, k), kit.lerp(4.4, 3.0, k), kit.lerp(17, 13, k));
      spCam.lookAt(V(0, 1.2, 0)); vOff(spCam, 120);
    } else if (seg === 1) {
      const k = P(t, T(1), E(1) + 0.2);
      // swing behind the probe and pull way back, the Sun appears beyond the trajectory
      const a = kit.lerp(0.6, Math.PI + 0.35, P(t, T(1), T(1) + 2.0));
      const d = kit.lerp(10, 70, k);
      spCam.position.set(Math.sin(a) * d, kit.lerp(2.2, 18, k), Math.cos(a) * d);
      spCam.lookAt(look.clone().lerp(V(0, 30, 300), k * 0.9)); vOff(spCam, 120);
      traj.material.opacity = P(t, T(1) + 1.2, T(1) + 2.2) * 0.95;
      probeGlow.material.opacity = k * 0.9; probeGlow.scale.setScalar(kit.lerp(2, 9, k));
    } else if (seg === 6) {
      const k = P(t, T(6), E(6) + 0.2, (x) => x);
      spCam.position.set(kit.lerp(13, 10, k), kit.lerp(-0.5, 1.5, k), kit.lerp(7, 10, k));
      spCam.lookAt(V(0, 1.0, 0)); vOff(spCam, 140);
      streaks.material.opacity = 1;
      const pos = strGeo.attributes.position;
      for (let i = 0; i < NSTR; i++) {
        const [x, y, z0] = strData[i]; let z = ((z0 + t * 55) % 160) - 80;
        if (Math.hypot(x, y) < 6) { pos.setXYZ(i * 2, 0, 0, -999); pos.setXYZ(i * 2 + 1, 0, 0, -999); continue; }
        pos.setXYZ(i * 2, x, y, z); pos.setXYZ(i * 2 + 1, x, y, z - 5);
      }
      pos.needsUpdate = true;
    } else {
      // segment 8: from behind the probe, looking back at the Sun and the pale blue dot
      const k = P(t, T(8), DUR, (x) => x);
      spCam.position.set(kit.lerp(-2.6, -3.4, k), kit.lerp(-1.2, -1.8, k), kit.lerp(-14, -18, k));
      spCam.lookAt(V(0.2, 2.6, 10)); vOff(spCam, 150);
      earthDot.material.opacity = 1; lEarthDot.material.opacity = W01(t, T(8) + 0.8, DUR + 1);
    }
    renderer.clear(); renderer.render(sp, spCam);
  }

  // =====================================================================
  // B) LIGHT-TIME MAP (segments 2-5, 7) — units: million km, Earth at origin
  // =====================================================================
  const C = 0.299792458; // million km per second
  const sm = new THREE.Scene(), bg = new THREE.Scene();
  backdrop(bg, 400);
  const bgCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 1, 2000);
  const mCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.01, 1e6);
  sm.add(new THREE.AmbientLight(0xffffff, 0.35));
  const mSun = new THREE.PointLight(0xffffff, 3, 0, 0); sm.add(mSun);

  const SUN = V(-149.6, 0, 0);
  mSun.position.copy(SUN);
  const MOON = V(0.27, 0, -0.2735).normalize().multiplyScalar(0.3844);
  const azN = 75 * D2R; const NEP = V(Math.cos(azN), 0, -Math.sin(azN)).multiplyScalar(4475);
  // Voyager: 25.9 billion km away, well above the planets' plane
  const VDIR = V(Math.cos(35 * D2R) * Math.cos(160 * D2R), Math.sin(35 * D2R), -Math.cos(35 * D2R) * Math.sin(160 * D2R)).normalize();
  const VOY = VDIR.clone().multiplyScalar(25900);
  const PDIR = V(0.15, 0.25, -1).normalize();
  const LY = 9.4607e6; const PROX = PDIR.clone().multiplyScalar(4.24 * LY);
  const dist = { moon: MOON.length(), sun: SUN.length(), nep: NEP.length(), voy: 25900 };
  const tHit = { moon: dist.moon / C, sun: dist.sun / C, nep: dist.nep / C, voy: dist.voy / C };

  const earthM = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ map: kit.earthTexture(512, 256, 13), roughness: 0.8, emissive: 0x1a3a66, emissiveIntensity: 0.6 }));
  sm.add(earthM);
  const earthHalo = kit.glowSprite('#5fb0ff', 1); sm.add(earthHalo);
  const moonM = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshStandardMaterial({ map: kit.rockyTexture(256, 128, 7, [180, 178, 172]), roughness: 1, emissive: 0x333333 }));
  moonM.position.copy(MOON); sm.add(moonM);
  const sunGlow = kit.glowSprite('#ffd27a', 1); sunGlow.position.copy(SUN); sm.add(sunGlow);
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); sunM.position.copy(SUN); sm.add(sunM);
  const nepM = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshStandardMaterial({ color: 0x3d6fe0, roughness: 0.7, emissive: 0x15306a, emissiveIntensity: 0.8 }));
  nepM.position.copy(NEP); sm.add(nepM);
  const nepHalo = kit.glowSprite('#4f86ff', 1); nepHalo.position.copy(NEP); sm.add(nepHalo);
  const voyGlow = kit.glowSprite('#ffd84a', 1); voyGlow.position.copy(VOY); sm.add(voyGlow);
  const proxGlow = kit.glowSprite('#ff9a6a', 1); proxGlow.position.copy(PROX); sm.add(proxGlow);
  const hitFlash = { moon: kit.glowSprite('#ffffff', 1), sun: kit.glowSprite('#ffffff', 1), nep: kit.glowSprite('#ffffff', 1), voy: kit.glowSprite('#ffffff', 1) };
  hitFlash.moon.position.copy(MOON); hitFlash.sun.position.copy(SUN); hitFlash.nep.position.copy(NEP); hitFlash.voy.position.copy(VOY);
  Object.values(hitFlash).forEach((s) => sm.add(s));

  const moonOrbit = line2(circlePts(V(0, 0, 0), dist.moon), 0x9fb4d8, 2.5, 0.7); sm.add(moonOrbit);
  const earthOrbit = line2(circlePts(SUN, 149.6), 0x6fa8ff, 3, 0.8); sm.add(earthOrbit);
  const nepOrbit = line2(circlePts(SUN, NEP.distanceTo(SUN)), 0x5f7fff, 3, 0.8); sm.add(nepOrbit);
  const voyPath = line2([V(0, 0, 0), VOY], 0xffd84a, 3, 0, true); sm.add(voyPath);
  const proxPath = line2([SUN, PROX], 0xff9a6a, 3, 0, true); sm.add(proxPath);

  // expanding light shell
  const shell = kit.atmosphere(1, 0x8fe8ff, 2.2, 1.4); sm.add(shell);
  const shellFill = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: 0x3fc8ff, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending }));
  sm.add(shellFill);
  const shellRing = line2(circlePts(V(0, 0, 0), 1, 200), 0xbff4ff, 4, 0.9); sm.add(shellRing);
  // command / reply pulse
  const pulse = kit.glowSprite('#ffffff', 1); sm.add(pulse);
  const pulseCore = kit.glowSprite('#ffd84a', 1); sm.add(pulseCore);

  const F900 = '900 120px Montserrat, sans-serif';
  const L = {
    earth: label(sm, 'EARTH', '#9fd0ff', F900), moon: label(sm, 'MOON', '#e6e6e6', F900), sun: label(sm, 'SUN', '#ffd27a', F900),
    nep: label(sm, 'NEPTUNE', '#8fb0ff', F900), voy: label(sm, 'VOYAGER 1', '#ffd84a', F900), prox: label(sm, 'PROXIMA CENTAURI', '#ffb08a', F900),
    home: label(sm, 'SUN · EARTH · VOYAGER 1', '#ffd84a', F900),
  };
  const lt = { moon: label(sm, '1.3 s', '#ffffff', F900), sun: label(sm, '8 min 19 s', '#ffffff', F900), nep: label(sm, '≈ 4 h', '#ffffff', F900), voy: label(sm, '24 h', '#ffffff', F900) };

  // simulated light-travel time τ (seconds) for segments 2-4
  const lg = Math.log10;
  function tauAt(t, seg) {
    const lerpLog = (a, b, k) => Math.pow(10, kit.lerp(lg(a), lg(b), k));
    if (seg === 2) {
      const d = E(2) - T(2);
      if (t < T(2) + d * 0.32) return lerpLog(0.04, tHit.moon, P(t, T(2) + 0.1, T(2) + d * 0.32, kit.easeOut));
      return lerpLog(tHit.moon, tHit.sun, P(t, T(2) + d * 0.45, T(2) + d * 0.92));
    }
    if (seg === 3) return lerpLog(tHit.sun, tHit.nep, P(t, T(3) + 0.15, T(3) + (E(3) - T(3)) * 0.8));
    return lerpLog(tHit.nep, tHit.voy, P(t, T(4) + 0.15, T(4) + (E(4) - T(4)) * 0.72));
  }
  function fmtTau(s) {
    if (s < 10) return s.toFixed(1) + ' s';
    if (s < 60) return Math.round(s) + ' s';
    if (s < 3600) { const m = Math.floor(s / 60); return `${m} min ${String(Math.floor(s - m * 60)).padStart(2, '0')} s`; }
    const tm = Math.round(s / 60), h = Math.floor(tm / 60); return `${h} h ${String(tm - h * 60).padStart(2, '0')} min`;
  }

  let clockText = '';
  function updateMap(t, seg) {
    const camUp = V(0, 1, 0);
    let D, target = V(0, 0, 0), off = 150;
    let R = 0, showShell = false;
    for (const k in L) L[k].material.opacity = 0;
    for (const k in lt) lt[k].material.opacity = 0;
    for (const k in hitFlash) hitFlash[k].material.opacity = 0;
    pulse.material.opacity = 0; pulseCore.material.opacity = 0;
    voyPath.material.opacity = 0; proxPath.material.opacity = 0; proxGlow.material.opacity = 0;
    voyGlow.material.opacity = 0;
    clockText = '';

    if (seg >= 2 && seg <= 4) {
      const tau = tauAt(t, seg); R = tau * C; showShell = true;
      D = Math.max(1.35, R * (seg === 4 ? 5.6 : 5.0));
      const az = kit.lerp(-0.15, 0.55, P(t, T(2), E(4), (x) => x));
      const el = kit.lerp(32, 24, P(t, T(2), E(4))) * D2R;
      mCam.up.set(0, 1, 0);
      mCam.position.set(Math.cos(el) * Math.sin(az) * D, Math.sin(el) * D, Math.cos(el) * Math.cos(az) * D);
      // keep the target that is about to be hit in view
      mCam.lookAt(target);
      clockText = fmtTau(tau);
      for (const k of ['moon', 'sun', 'nep', 'voy']) {
        if (R >= dist[k] * 0.999) {
          const since = kit.clamp(lg(R / dist[k]) / 0.18);
          hitFlash[k].material.opacity = (1 - since) * 0.9;
          hitFlash[k].scale.setScalar(D * kit.lerp(0.05, 0.18, since));
          if (k === 'moon' && R > 40) continue;
          lt[k].material.opacity = 1;
        }
      }
      voyGlow.material.opacity = seg === 4 ? 1 : 0;
      voyPath.material.opacity = seg === 4 ? 0.0 : 0;
    } else if (seg === 5) {
      // whole trip to scale; command up, reply down
      const n = V(0, 1, 0).cross(VDIR).normalize();
      D = 145000; target = VOY.clone().multiplyScalar(0.5);
      mCam.up.copy(VDIR);
      mCam.position.copy(target).add(n.multiplyScalar(D)).add(V(0, D * 0.15, 0));
      mCam.lookAt(target); off = 150;
      voyGlow.material.opacity = 1; voyPath.material.opacity = 0.75;
      const mid = (T(5) + E(5)) / 2;
      const up = P(t, T(5) + 0.3, mid - 0.2, (x) => x), dn = P(t, mid + 0.1, E(5) - 0.2, (x) => x);
      const pp = t < mid ? VOY.clone().multiplyScalar(up) : VOY.clone().multiplyScalar(1 - dn);
      pulse.position.copy(pp); pulseCore.position.copy(pp);
      pulse.material.opacity = 0.9; pulseCore.material.opacity = 1;
      pulse.scale.setScalar(D * 0.06); pulseCore.scale.setScalar(D * 0.025);
      pulseCore.material.color.set(t < mid ? 0xffd84a : 0x7fe3ff);
      clockText = fmtTau((t < mid ? up : 1 + dn) * 86400);
    } else {
      // segment 7: zoom out to the nearest star
      const k = P(t, T(7) + 0.2, T(7) + 3.2);
      const D0 = 145000, D1 = 4.24 * LY * 5.6;
      D = Math.pow(10, kit.lerp(lg(D0), lg(D1), k));
      const w = (D - D0) / (D1 - D0);
      const dir = VDIR.clone().lerp(PDIR, kit.clamp(w * 3)).normalize();
      target = VOY.clone().multiplyScalar(0.5).lerp(PROX.clone().multiplyScalar(0.5), w);
      const n = V(0, 1, 0).cross(dir).normalize();
      mCam.up.copy(dir);
      mCam.position.copy(target).add(n.multiplyScalar(D)).add(V(0, D * 0.15, 0));
      mCam.lookAt(target); off = 190;
      voyGlow.material.opacity = 1;
      proxGlow.material.opacity = P(t, T(7) + 1.5, T(7) + 2.6); proxPath.material.opacity = proxGlow.material.opacity * 0.8;
      voyPath.material.opacity = 1 - P(t, T(7) + 0.8, T(7) + 1.8);
    }
    mCam.near = D * 0.002; mCam.far = D * 50; vOff(mCam, off);

    // icon sizes follow the zoom so everything stays visible (sizes not to scale)
    earthM.scale.setScalar(Math.max(0.006371, D * 0.011));
    earthHalo.scale.setScalar(D * 0.05); earthHalo.material.opacity = 0.6;
    moonM.scale.setScalar(Math.max(0.001737, D * 0.0055));
    sunM.scale.setScalar(Math.max(0.696, D * 0.012)); sunGlow.scale.setScalar(D * 0.12);
    nepM.scale.setScalar(Math.max(0.0246, D * 0.01)); nepHalo.scale.setScalar(D * 0.05);
    voyGlow.scale.setScalar(D * 0.05); proxGlow.scale.setScalar(D * 0.09);
    const big = D > 2e5;
    earthM.visible = moonM.visible = !big; nepM.visible = nepHalo.visible = !big;
    moonOrbit.material.opacity = 0.7 * kit.clamp(1 - (D - 3) / 30);
    earthOrbit.material.opacity = 0.8 * kit.clamp(1 - (D - 2e4) / 2e5);
    nepOrbit.material.opacity = 0.8 * kit.clamp(1 - (D - 2e5) / 6e5);

    shell.visible = shellFill.visible = shellRing.visible = showShell;
    if (showShell) { shell.scale.setScalar(R); shellFill.scale.setScalar(R); shellRing.scale.setScalar(R); }

    // labels
    const wUp = V(0, 1, 0).applyQuaternion(mCam.quaternion);
    const wRight = V(1, 0, 0).applyQuaternion(mCam.quaternion);
    const put = (lab, pos, h, dy = 0.07, dx = 0) => { sizeLabel(lab, D * h); lab.position.copy(pos).addScaledVector(wUp, D * dy).addScaledVector(wRight, D * dx); };
    if (seg >= 2 && seg <= 4) {
      if (D < 60) { L.earth.material.opacity = 1; put(L.earth, V(0, 0, 0), 0.032, -0.06); L.moon.material.opacity = 1; put(L.moon, MOON, 0.03); put(lt.moon, MOON, 0.034, -0.055); }
      if (D > 60 && D < 2e4) { L.sun.material.opacity = 1; put(L.sun, SUN, 0.032, 0.085, 0.04); put(lt.sun, SUN, 0.034, -0.08, 0.09); L.earth.material.opacity = 1; put(L.earth, V(0, 0, 0), 0.03, -0.06); }
      if (D > 2e3 && seg === 3) { L.nep.material.opacity = 1; put(L.nep, NEP, 0.032); put(lt.nep, NEP, 0.034, -0.065); }
      if (seg === 4) { L.voy.material.opacity = 1; put(L.voy, VOY, 0.032, 0.012, 0.15); put(lt.voy, VOY, 0.036, -0.03, 0.1); }
      if (D > 2e4) { lt.sun.material.opacity = 0; }
    } else if (seg === 5) {
      L.voy.material.opacity = 1; put(L.voy, VOY, 0.034, 0.06);
      L.earth.material.opacity = 1; put(L.earth, V(0, 0, 0), 0.032, -0.01, 0.17);
      L.nep.material.opacity = 0.9; put(L.nep, NEP, 0.022, 0.05);
    } else {
      const k = P(t, T(7) + 0.2, T(7) + 3.2);
      L.voy.material.opacity = 1 - P(t, T(7) + 0.6, T(7) + 1.4); put(L.voy, VOY, 0.034, 0.06);
      L.home.material.opacity = P(t, T(7) + 2.4, T(7) + 3.0); put(L.home, V(0, 0, 0), 0.026, -0.07);
      L.prox.material.opacity = P(t, T(7) + 1.8, T(7) + 2.6); put(L.prox, PROX, 0.03, -0.055);
      earthHalo.material.opacity = 0.6 * (1 - k);
    }

    bgCam.quaternion.copy(mCam.quaternion); bgCam.setViewOffset(1080, 1920, 0, off, 1080, 1920);
    renderer.clear(); renderer.render(bg, bgCam); renderer.clearDepth(); renderer.render(sm, mCam);
  }

  // ---------- master update ----------
  const cuts = [T(2), T(5), T(6), T(7), T(8)];
  return {
    update(t) {
      const seg = ctx.segAt(t);
      if (seg === 0 || seg === 1 || seg === 6 || seg === 8) updateProbe(t, seg);
      else updateMap(t, seg);

      let f = 0;
      for (const c of cuts) f = Math.max(f, 1 - Math.abs(t - (c - 0.05)) / 0.2);
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      tag.set('<span class="tag">SPACE NEWS</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      const Sb = (s, a, b) => hudSub.set(s, W01(t, a, b, 0.3, 0.3));
      if (seg === 0) { H('1 LIGHT-DAY<br>FROM EARTH', 0.3, E(0) + 0.25); Sb('A FIRST FOR ANY SPACECRAFT', 1.0, E(0) + 0.25); }
      else if (seg === 1) { H(`${kit.lerp(0, 25.9, P(t, T(1) + 0.2, T(1) + 3.4)).toFixed(1)} BILLION KM`, T(1) + 0.2, E(1) + 0.2); Sb('NOV 18, 2026 · VOYAGER 1', T(1) + 0.6, E(1) + 0.2); }
      else if (seg === 2) { const sun = t > T(2) + (E(2) - T(2)) * 0.42; H(sun ? 'LIGHT TO<br>THE SUN' : 'LIGHT TO<br>THE MOON', T(2) + 0.2, E(2) + 0.2); Sb('', 0, 0); }
      else if (seg === 3) { H('LIGHT TO<br>NEPTUNE', T(3) + 0.2, E(3) + 0.2); Sb('', 0, 0); }
      else if (seg === 4) { H('LIGHT TO<br>VOYAGER 1', T(4) + 0.2, E(4) + 0.2); Sb('', 0, 0); }
      else if (seg === 5) { const mid = (T(5) + E(5)) / 2; H(t < mid ? 'COMMAND<br>24 HOURS' : 'REPLY<br>24 MORE HOURS', T(5) + 0.2, E(5) + 0.2); Sb('', 0, 0); }
      else if (seg === 6) { H(`${kit.fmt(Math.round(kit.lerp(0, 61000, P(t, T(6) + 0.3, T(6) + 2.6)) / 100) * 100)} KM/H`, T(6) + 0.2, E(6) + 0.2); Sb('LAUNCHED 1977 · STILL GOING', T(6) + 0.6, E(6) + 0.2); }
      else if (seg === 7) { H('≈ 75,000<br>YEARS', T(7) + 0.3, E(7) + 0.2); Sb('TO THE NEAREST STAR', T(7) + 0.8, E(7) + 0.2); }
      else { H(t < T(8) + 2.6 ? '49 YEARS<br>IN SPACE' : 'FOLLOW FOR<br>MORE SCALE', T(8) + 0.3, DUR + 1); Sb('', 0, 0); }

      if (clockText && seg >= 2 && seg <= 5) hudLow.set(`<span style="font-size:34px;color:#fff">LIGHT TRAVEL TIME</span><br>${clockText}`, 1);
      else hudLow.set(hudLow.el.__h || '', 0);

      const bk = seg === 7 ? W01(t, T(7) + 1.0, E(7) + 0.2) : 0;
      bar.style.opacity = bk;
      barFill.style.width = (seg === 7 ? kit.lerp(0, 0.0646, P(t, T(7) + 1.4, T(7) + 2.6)) : 0) + '%';
      barFill.style.minWidth = seg === 7 && t > T(7) + 1.6 ? '3px' : '0';

      let n = '';
      if (seg === 0 || seg === 1 || seg === 6 || seg === 8) n = 'Illustration · simplified Voyager 1 model';
      if (seg === 1) n = 'Illustration · not to scale';
      if (seg >= 2 && seg <= 5) n = 'Distances to scale · object sizes enlarged';
      if (seg === 7) n = 'Distances to scale · Voyager is not heading to Proxima';
      note.set(n, 1);
    },
  };
}
