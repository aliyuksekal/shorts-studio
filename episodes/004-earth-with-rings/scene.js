// Episode 004 — What if Earth had rings like Saturn? (what if)
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;
  const D2R = Math.PI / 180;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 250, size: 84 });
  const hudSub = kit.hud(overlay, { y: 450, size: 54, color: '#ffd84a' });
  const hudLow = kit.hud(overlay, { y: 1440, size: 62, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.75)' });
  note.el.style.webkitTextStroke = '3px #000';

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  // ---------- ring texture (radial profile along u) ----------
  function ringTexture(seed, { gap = 0.62, tint = [236, 222, 196], outerFade = 0.12 } = {}) {
    return canvasTex(2048, 4, (g, w, h) => {
      const img = g.createImageData(w, h);
      for (let x = 0; x < w; x++) {
        const v = x / (w - 1);
        let a = 0.35 + 0.55 * kit.fbm(v * 40, 0.5, 4, seed) + 0.25 * Math.sin(v * 300) * kit.fbm(v * 9, 1.5, 2, seed + 3);
        a *= kit.clamp(v / 0.08) * kit.clamp((1 - v) / outerFade);
        if (Math.abs(v - gap) < 0.025) a *= 0.08;            // big gap (like the Cassini Division)
        if (v < 0.18) a *= 0.45;                              // faint inner ring
        if (Math.abs(v - 0.9) < 0.006) a *= 0.2;              // thin gap near the edge
        a = kit.clamp(a);
        const k = 0.8 + 0.3 * kit.fbm(v * 70, 3.3, 2, seed + 9);
        for (let y = 0; y < h; y++) {
          const i = (y * w + x) * 4;
          img.data[i] = Math.min(255, tint[0] * k); img.data[i + 1] = Math.min(255, tint[1] * k); img.data[i + 2] = Math.min(255, tint[2] * k);
          img.data[i + 3] = a * 255;
        }
      }
      g.putImageData(img, 0, 0);
    });
  }
  function ringGeo(rin, rout, seg = 256) {
    const g = new THREE.RingGeometry(rin, rout, seg, 6);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (r - rin) / (rout - rin), 0.5); }
    g.rotateX(-Math.PI / 2);
    return g;
  }
  const earthRingTex = ringTexture(5);
  const earthTex = kit.earthTexture(2048, 1024, 13);
  const cloudTex = kit.cloudTexture(1024, 512, 33);

  function label(scene, txt, color, size) { const s = kit.textSprite(txt, { size, color }); s.material.opacity = 0; scene.add(s); return s; }
  function vOff(cam, px) { cam.setViewOffset(1080, 1920, 0, px, 1080, 1920); }

  // =====================================================================
  // A) EARTH + RING IN SPACE (segments 0, 2, 5)
  // =====================================================================
  const sa = new THREE.Scene();
  sa.add(kit.starfield(6000, 3000, 41));
  const saSun = new THREE.DirectionalLight(0xfff3e2, 3.4); sa.add(saSun); sa.add(saSun.target);
  saSun.castShadow = true; saSun.shadow.mapSize.set(4096, 4096);
  Object.assign(saSun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
  saSun.shadow.bias = -0.0005; saSun.shadow.normalBias = 0.02;
  sa.add(new THREE.AmbientLight(0x3a4a66, 0.35));
  const RE = 10, RIN = 13, ROUT = 23;
  const tilt = new THREE.Group(); tilt.rotation.z = 23.4 * D2R; sa.add(tilt);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(RE, 128, 96), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.85 }));
  earth.castShadow = true; earth.receiveShadow = true; tilt.add(earth);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.008, 96, 72), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false }));
  clouds.receiveShadow = true; tilt.add(clouds);
  tilt.add(kit.atmosphere(RE * 1.035, 0x5fb0ff, 3.2, 1.3));
  const ringMat = new THREE.MeshLambertMaterial({ map: earthRingTex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.12, emissive: 0xffffff, emissiveMap: earthRingTex, emissiveIntensity: 0.35, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo(RIN, ROUT), ringMat); ring.castShadow = true; ring.receiveShadow = true; tilt.add(ring);
  // forming particles
  const NP = 5000; const pr = kit.rng(8); const pData = [];
  const pPos = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) pData.push([RIN + pr() * (ROUT - RIN), pr() * Math.PI * 2, (pr() - 0.5) * 12, 0.25 + pr() * 0.3]);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const parts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xfff0d8, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  tilt.add(parts);
  // Moon at true distance (60.3 Earth radii) + orbit line
  const DM = 603;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.73, 64, 48), new THREE.MeshStandardMaterial({ map: kit.rockyTexture(1024, 512, 7, [170, 168, 165]), roughness: 1 }));
  const moonAng = -1.2; moon.position.set(Math.cos(moonAng) * DM, 0, Math.sin(moonAng) * DM); sa.add(moon);
  const moonGlow = kit.glowSprite('#dfe6ff', 40); moonGlow.position.copy(moon.position); moonGlow.material.opacity = 0; sa.add(moonGlow);
  const orbitPts = []; for (let k = 0; k <= 360; k++) orbitPts.push(V(Math.cos(k * D2R) * DM, 0, Math.sin(k * D2R) * DM));
  const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(orbitPts), new THREE.LineDashedMaterial({ color: 0x9fc4ff, dashSize: 14, gapSize: 10, transparent: true, opacity: 0 }));
  orbit.computeLineDistances(); sa.add(orbit);
  const earthGlow = kit.glowSprite('#bfe0ff', 120); earthGlow.material.opacity = 0; sa.add(earthGlow);
  const lMoon = label(sa, 'MOON', '#dfe6ff', 34);
  const lMoonD = label(sa, '384,400 km away', '#9fc4ff', 24);
  const lRing = label(sa, 'RING', '#ffd84a', 34);
  // shadow-scene labels
  const lWinter = label(sa, 'WINTER', '#9fd0ff', 3.0);
  const lSummer = label(sa, 'SUMMER', '#ffcf7a', 3.0);
  const lShadow = label(sa, 'RING SHADOW', '#ffd84a', 2.4);
  const saCam = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.5, 6000); vOff(saCam, 140);

  function updateA(t, seg) {
    earth.rotation.y = t * 0.06; clouds.rotation.y = t * 0.075;
    // particles: settle from a thick cloud into the flat ring during segment 0
    const form = P(t, 0.2, E(0) + 0.3);
    const pos = pGeo.attributes.position;
    for (let i = 0; i < NP; i++) {
      const [r, a0, y0, w] = pData[i]; const a = a0 + t * w * 0.35;
      const rr = r * kit.lerp(1.9, 1, form);
      pos.setXYZ(i, Math.cos(a) * rr, y0 * (1 - form), Math.sin(a) * rr);
    }
    pos.needsUpdate = true;
    parts.material.opacity = seg === 0 ? kit.lerp(0.9, 0.25, P(t, E(0) - 0.6, E(0) + 0.3)) : 0.18;
    ringMat.opacity = seg === 0 ? P(t, 0.6, E(0) + 0.3) : 1;
    let lab = [lMoon, lMoonD, lRing, lWinter, lSummer, lShadow]; lab.forEach((l) => (l.material.opacity = 0));
    orbit.material.opacity = 0; moonGlow.material.opacity = 0; earthGlow.material.opacity = 0;
    if (seg === 0) {
      saSun.position.set(60, 22, 50); vOff(saCam, 140);
      const k = P(t, 0, E(0) + 0.3, (x) => x);
      const a = kit.lerp(0.75, 0.45, k), d = kit.lerp(118, 100, k), el = kit.lerp(0.5, 0.32, k);
      saCam.position.set(Math.sin(a) * d, d * el, Math.cos(a) * d); saCam.lookAt(0, 0, 0);
    } else if (seg === 2) {
      saSun.position.set(60, 22, 50);
      // pull back from Earth to reveal the Moon's orbit, all at true scale
      const k = P(t, T(2) + 0.5, E(2) - 0.4);
      const near = V(46, 36, 86), far = V(-140, 830, 364);
      saCam.position.lerpVectors(near, far, k);
      const look = V(0, 0, 0).lerp(V(Math.cos(moonAng) * DM * 0.4, 0, Math.sin(moonAng) * DM * 0.4), k);
      saCam.lookAt(look); vOff(saCam, kit.lerp(140, -125, k));
      const show = P(t, T(2) + 3.0, T(2) + 3.7);
      orbit.material.opacity = show * 0.8; moonGlow.material.opacity = show * 0.5; earthGlow.material.opacity = show * 0.35;
      lMoon.material.opacity = show; lMoonD.material.opacity = show; lRing.material.opacity = show;
      lMoon.position.copy(moon.position).add(V(0, 0, 55)); lMoonD.position.copy(moon.position).add(V(0, 0, 95));
      lRing.position.set(-75, 0, -20);
    } else {
      // seg 5: ring shadow on the winter hemisphere (north tilted away from the Sun)
      saSun.position.set(120, 0, 30); vOff(saCam, 140);
      const k = P(t, T(5), E(5) + 0.3, (x) => x);
      const a = kit.lerp(1.0, 1.2, k), d = kit.lerp(98, 90, k);
      saCam.position.set(Math.sin(a) * d, kit.lerp(16, 22, k), Math.cos(a) * d); saCam.lookAt(0, 0, 0);
      const s1 = P(t, T(5) + 0.8, T(5) + 1.5), s2 = P(t, T(5) + 1.6, T(5) + 2.3);
      lWinter.position.copy(tilt.localToWorld(V(0, 0, 0)).add(V(3.5, 13.8, 3))); lWinter.material.opacity = 0;
      lSummer.position.set(4, -13.2, 3); lSummer.material.opacity = 0;
      lShadow.position.set(7.5, 6.2, 9); lShadow.material.opacity = 0;
    }
    saSun.target.position.set(0, 0, 0);
    renderer.render(sa, saCam);
  }

  // =====================================================================
  // B) SATURN (segment 1)
  // =====================================================================
  const sb = new THREE.Scene();
  sb.add(kit.starfield(5000, 1500, 52));
  const sbSun = new THREE.DirectionalLight(0xfff0dc, 3.2); sbSun.position.set(50, 12, 40); sb.add(sbSun);
  sbSun.castShadow = true; sbSun.shadow.mapSize.set(4096, 4096);
  Object.assign(sbSun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 }); sbSun.shadow.bias = -0.0005;
  sb.add(new THREE.AmbientLight(0x404a5a, 0.35));
  const satTex = canvasTex(16, 1024, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const v = y / h; const b = kit.fbm(0.3, v * 26, 4, 17), c = Math.sin(v * 90) * 0.06;
      const k = 0.78 + b * 0.4 + c;
      const pole = Math.pow(Math.abs(v - 0.5) * 2, 6);
      const r = kit.lerp(226, 150, pole) * k, gg = kit.lerp(196, 160, pole) * k, bb = kit.lerp(146, 150, pole) * k;
      for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; img.data[i] = Math.min(255, r); img.data[i + 1] = Math.min(255, gg); img.data[i + 2] = Math.min(255, bb); img.data[i + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
  });
  const satG = new THREE.Group(); satG.rotation.z = -26.7 * D2R; sb.add(satG);
  const saturn = new THREE.Mesh(new THREE.SphereGeometry(10, 128, 96), new THREE.MeshStandardMaterial({ map: satTex, roughness: 0.9 }));
  saturn.scale.y = 0.9; saturn.castShadow = true; saturn.receiveShadow = true; satG.add(saturn);
  const sRingMat = new THREE.MeshLambertMaterial({ map: ringTexture(11, { gap: 0.62, tint: [222, 204, 172] }), transparent: true, side: THREE.DoubleSide, alphaTest: 0.1, emissive: 0x262018, emissiveIntensity: 0.5, depthWrite: false });
  const sRing = new THREE.Mesh(ringGeo(11.1, 22.7), sRingMat); sRing.receiveShadow = true; sRing.castShadow = true; satG.add(sRing);
  // span measurement (A-ring outer diameter)
  const spanMat = new THREE.LineBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0, depthTest: false });
  const span = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([V(-22.7, 0, 25), V(22.7, 0, 25), V(-22.7, 0, 23), V(-22.7, 0, 27), V(22.7, 0, 23), V(22.7, 0, 27), V(-22.7, 0, 25), V(-22.7, 0, 0.5), V(22.7, 0, 25), V(22.7, 0, 0.5)]), spanMat);
  span.renderOrder = 15; satG.add(span);
  const lSpan = kit.textSprite('≈ 270,000 km', { size: 3.4, color: '#ffd84a' }); lSpan.material.opacity = 0; lSpan.position.set(0, 0, 29.5); satG.add(lSpan);
  const sbCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.5, 4000); vOff(sbCam, 120);
  function updateB(t) {
    saturn.rotation.y = t * 0.12;
    const k = P(t, T(1), E(1) + 0.3, (x) => x);
    const edge = P(t, T(1) + 3.9, T(1) + 5.6);
    // camera in Saturn's frame: orbit, then drop into the ring plane
    const a = kit.lerp(0.25, -0.05, k), d = kit.lerp(102, 88, k);
    const el = kit.lerp(kit.lerp(0.62, 0.48, k), 0.0, edge);
    const local = V(Math.sin(a) * d * Math.cos(el), d * Math.sin(el), Math.cos(a) * d * Math.cos(el));
    sbCam.position.copy(satG.localToWorld(local));
    sbCam.up.set(0, 1, 0).applyQuaternion(satG.quaternion);
    sbCam.lookAt(0, 0, 0);
    const sp = W01(t, T(1) + 1.0, T(1) + 3.9, 0.4, 0.4);
    spanMat.opacity = sp; lSpan.material.opacity = sp;
    renderer.render(sb, sbCam);
    return edge;
  }

  // =====================================================================
  // C) STANDING ON A RINGED EARTH (segments 3, 4, 6) — true geometry
  // =====================================================================
  const sc = new THREE.Scene();
  const RG = 1000, GIN = 1300, GOUT = 2300;
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { up: { value: V(0, 1, 0) }, sunDir: { value: V(1, 0, 0) }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunK: { value: 1 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize((modelMatrix*vec4(position,1.0)).xyz - cameraPosition); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 up, sunDir, top, mid, bot; uniform float sunK; varying vec3 vD;
      void main(){ float h = dot(normalize(vD), up); vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h,0.0,1.0), 0.55)) : bot;
        float s = max(dot(normalize(vD), sunDir), 0.0); c += sunK * (vec3(1.0,0.85,0.6) * pow(s, 8.0) * 0.35 + vec3(1.0,0.95,0.85) * pow(s, 400.0) * 2.0);
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 64, 32), skyMat); sky.renderOrder = -10; sc.add(sky);
  const nightStars = kit.starfield(4000, 15000, 77); nightStars.material.size = 2.2; nightStars.material.fog = false; sc.add(nightStars);
  const gRingMat = new THREE.MeshBasicMaterial({ map: earthRingTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const gRing = new THREE.Mesh(ringGeo(GIN, GOUT, 720), gRingMat); sc.add(gRing);
  const local = new THREE.Group(); sc.add(local);
  const gSun = new THREE.DirectionalLight(0xffffff, 2); sc.add(gSun); sc.add(gSun.target);
  const gHemi = new THREE.HemisphereLight(0xbcd8ff, 0x3a3020, 0.8); sc.add(gHemi);
  sc.fog = new THREE.Fog(0x9cc4e8, 400, 5200);
  // terrain (local frame: x = east, y = up, z = south)
  const terr = new THREE.PlaneGeometry(9000, 9000, 260, 260); terr.rotateX(-Math.PI / 2);
  { const p = terr.attributes.position; const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
      const n = kit.fbm(x / 520 + 9, z / 520 + 3, 5, 61), m = kit.fbm(x / 60, z / 60, 3, 62);
      const far = kit.clamp((d - 260) / 1800);
      const h = (n - 0.42) * 260 * far * far + m * 4 - 4;
      p.setY(i, h);
      const rock = kit.clamp((h - 70) / 60);
      const g = 0.75 + m * 0.4;
      col.set([kit.lerp(0.20, 0.42, rock) * g, kit.lerp(0.32, 0.38, rock) * g, kit.lerp(0.16, 0.36, rock) * g], i * 3);
    }
    terr.setAttribute('color', new THREE.BufferAttribute(col, 3)); terr.computeVertexNormals(); }
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false });
  local.add(new THREE.Mesh(terr, terrMat));
  const flat = new THREE.Mesh(new THREE.CircleGeometry(60000, 64), new THREE.MeshStandardMaterial({ color: 0x2c3a26, roughness: 1 }));
  flat.rotation.x = -Math.PI / 2; flat.position.y = -6; local.add(flat);
  const scCam = new THREE.PerspectiveCamera(78, 1080 / 1920, 1, 60000);
  const tmpM = new THREE.Matrix4();
  function placeObserver(latDeg) {
    const p = latDeg * D2R;
    const U = V(Math.cos(p), Math.sin(p), 0), N = V(-Math.sin(p), Math.cos(p), 0), Ea = V(0, 0, -1), So = N.clone().negate();
    local.position.copy(U).multiplyScalar(RG);
    local.quaternion.setFromRotationMatrix(tmpM.makeBasis(Ea, U, So));
    local.updateMatrixWorld(true);
    return U;
  }
  const MODES = {
    dusk: { top: 0x10204a, mid: 0xf2a070, bot: 0x2a2a30, fog: 0xc89080, sun: 0xffc890, sunI: 1.6, hemi: 0.55, ring: 0xfff0dc, ringOp: 1.0, stars: 0.25, sunK: 1 },
    day: { top: 0x1f63c4, mid: 0xa9d2f2, bot: 0x40503a, fog: 0xa9d2f2, sun: 0xffffff, sunI: 2.4, hemi: 0.9, ring: 0xfff6e8, ringOp: 0.95, stars: 0, sunK: 0.6 },
    night: { top: 0x02040c, mid: 0x0d1830, bot: 0x05070c, fog: 0x0d1830, sun: 0xb8c8ff, sunI: 0.35, hemi: 0.25, ring: 0xd8e4ff, ringOp: 1.0, stars: 1, sunK: 0 },
  };
  const cA = new THREE.Color(), cB = new THREE.Color();
  function mixMode(a, b, k) {
    const m = (key) => cA.set(a[key]).lerp(cB.set(b[key]), k).clone();
    skyMat.uniforms.top.value.copy(m('top')); skyMat.uniforms.mid.value.copy(m('mid')); skyMat.uniforms.bot.value.copy(m('bot'));
    sc.fog.color.copy(m('fog')); gSun.color.copy(m('sun')); gRingMat.color.copy(m('ring'));
    gSun.intensity = kit.lerp(a.sunI, b.sunI, k); gHemi.intensity = kit.lerp(a.hemi, b.hemi, k);
    gRingMat.opacity = kit.lerp(a.ringOp, b.ringOp, k); nightStars.material.opacity = kit.lerp(a.stars, b.stars, k);
    skyMat.uniforms.sunK.value = kit.lerp(a.sunK, b.sunK, k);
  }
  function lookLocal(yawDeg, pitchDeg, eye = 6) {
    const y = yawDeg * D2R, p = pitchDeg * D2R;
    const dir = V(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
    scCam.position.copy(local.localToWorld(V(0, eye, 0)));
    const tgt = local.localToWorld(V(0, eye, 0).add(dir.multiplyScalar(100)));
    scCam.up.copy(skyMat.uniforms.up.value);
    scCam.lookAt(tgt);
  }
  function setSun(yawDeg, elevDeg) {
    const y = yawDeg * D2R, e = elevDeg * D2R;
    const d = local.localToWorld(V(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e))).sub(local.position).normalize();
    skyMat.uniforms.sunDir.value.copy(d);
    gSun.position.copy(local.position).add(d.clone().multiplyScalar(500)); gSun.target.position.copy(local.position);
  }
  function updateC(t, seg) {
    let U;
    if (seg === 3) {
      U = placeObserver(1.2); skyMat.uniforms.up.value.copy(U);
      mixMode(MODES.dusk, MODES.dusk, 0); setSun(-95, 4);
      const k = P(t, T(3), E(3) + 0.3);
      lookLocal(kit.lerp(86, 91, k), kit.lerp(8, 30, k));
    } else if (seg === 4) {
      U = placeObserver(38); skyMat.uniforms.up.value.copy(U);
      const n = P(t, T(4) + 2.6, E(4) + 0.2);
      mixMode(MODES.day, MODES.night, n); setSun(-150, kit.lerp(48, -8, n));
      const k = P(t, T(4), E(4) + 0.3);
      lookLocal(kit.lerp(-38, 38, k), kit.lerp(26, 30, k));
    } else {
      U = placeObserver(30); skyMat.uniforms.up.value.copy(U);
      mixMode(MODES.night, MODES.night, 0); setSun(160, -30);
      const k = P(t, T(6), E(6) + 0.3);
      lookLocal(kit.lerp(-14, 6, k), kit.lerp(16, 22, k));
    }
    sky.position.copy(scCam.position); nightStars.position.copy(scCam.position);
    renderer.render(sc, scCam);
  }

  // =====================================================================
  // D) ANCIENT EARTH: CRATERS + SHATTERED ASTEROID (segments 7–9)
  // =====================================================================
  const sd = new THREE.Scene();
  sd.add(kit.starfield(6000, 1500, 93));
  const sdSun = new THREE.DirectionalLight(0xffecd6, 3.0); sdSun.position.set(-40, 18, 45); sd.add(sdSun);
  sd.add(new THREE.AmbientLight(0x404c66, 0.5));
  const ancient = new THREE.Group(); sd.add(ancient);
  const oldTex = kit.earthTexture(2048, 1024, 71);
  const e2 = new THREE.Mesh(new THREE.SphereGeometry(RE, 128, 96), new THREE.MeshStandardMaterial({ map: oldTex, roughness: 0.85, color: 0xfff0dc }));
  ancient.add(e2);
  const e2now = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.002, 128, 96), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.85, transparent: true }));
  ancient.add(e2now);
  const e2c = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.01, 96, 72), new THREE.MeshStandardMaterial({ map: kit.cloudTexture(1024, 512, 74), transparent: true, depthWrite: false, opacity: 0.8 }));
  ancient.add(e2c);
  sd.add(kit.atmosphere(RE * 1.035, 0x6fb4ff, 3.2, 1.3));
  // equatorial band ±30°
  const bandMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const band = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.02, 128, 32, 0, Math.PI * 2, 60 * D2R, 60 * D2R), bandMat); sd.add(band);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0 });
  for (const s of [1, -1]) { const pts = []; const r = RE * 1.025 * Math.cos(30 * D2R), y = s * RE * 1.025 * Math.sin(30 * D2R); for (let k = 0; k <= 128; k++) pts.push(V(Math.cos(k / 128 * 6.2832) * r, y, Math.sin(k / 128 * 6.2832) * r)); sd.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), edgeMat)); }
  const l30n = label(sd, '30° N', '#ffd84a', 1.3), l30s = label(sd, '30° S', '#ffd84a', 1.3);
  l30n.position.set(-RE * 0.95, RE * 0.55, 3.5); l30s.position.set(-RE * 0.95, -RE * 0.55, 3.5);
  // 21 crater markers on the visible side (illustrative positions)
  const craters = []; const cr = kit.rng(466);
  for (let i = 0; i < 21; i++) {
    const lat = (cr() * 2 - 1) * 26 * D2R, lon = (-70 + cr() * 140) * D2R + Math.PI / 2;
    const p = V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).multiplyScalar(RE * 1.03);
    const g = kit.glowSprite('#ff5a2a', 1.6); g.position.copy(p); g.material.opacity = 0; ancient.add(g);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0 }));
    dot.position.copy(p.clone().multiplyScalar(1.0)); dot.lookAt(p.clone().multiplyScalar(2)); ancient.add(dot);
    craters.push([g, dot, i]);
  }
  // asteroid + debris
  const astGeo = new THREE.IcosahedronGeometry(1.4, 4);
  { const p = astGeo.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)); const n = 0.75 + kit.fbm(v.x * 1.3 + 4, v.y * 1.3 + v.z * 0.7, 4, 5) * 0.6; v.multiplyScalar(n); v.x *= 1.35; p.setXYZ(i, v.x, v.y, v.z); } astGeo.computeVertexNormals(); }
  const ast = new THREE.Mesh(astGeo, new THREE.MeshStandardMaterial({ color: 0x8a7e72, roughness: 1, flatShading: true })); sd.add(ast);
  const astTrail = kit.glowSprite('#ffb070', 6); sd.add(astTrail);
  const ND = 6000; const dr = kit.rng(31); const dData = [];
  for (let i = 0; i < ND; i++) dData.push([12.5 + dr() * 8.5, (dr() * 2 - 1), (dr() - 0.5) * 0.6, (dr() - 0.5) * 2.0, (dr() - 0.5) * 2.0]);
  const dPos = new Float32Array(ND * 3); const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const debris = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xffe2c0, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  sd.add(debris);
  const sdCam = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.5, 4000); vOff(sdCam, 140);
  const A0 = 0.55 * Math.PI; // break-up point (front side)
  function updateD(t, seg) {
    ancient.rotation.y = 0.15 + (t - T(7)) * 0.035;
    e2c.rotation.y = (t - T(7)) * 0.01;
    // seg 7: rewind (modern → ancient), camera glides in
    e2now.material.opacity = 1 - P(t, T(7) + 0.6, T(7) + 3.4);
    e2now.visible = e2now.material.opacity > 0.01;
    let cp, look = V(0, 0, 0);
    if (seg === 7) {
      const k = P(t, T(7), E(7) + 0.3, (x) => x);
      const a = kit.lerp(-0.9, -0.2, k), d = kit.lerp(95, 66, kit.easeOut(k));
      cp = V(Math.sin(a) * d, kit.lerp(26, 12, k), Math.cos(a) * d);
    } else if (seg === 8) {
      const k = P(t, T(8), E(8) + 0.3, (x) => x);
      cp = V(kit.lerp(-13, -6, k), kit.lerp(12, 7, k), kit.lerp(64, 58, k));
    } else {
      const k = P(t, T(9), T(9) + 3.2);
      cp = V(kit.lerp(-6, 0, k), kit.lerp(7, 24, k), kit.lerp(58, 72, k));
    }
    sdCam.position.copy(cp); sdCam.lookAt(look);
    // band + craters
    const bandK = seg === 8 ? P(t, T(8) + 0.2, T(8) + 1.0) : seg === 9 ? 1 - P(t, T(9), T(9) + 0.8) : 0;
    bandMat.opacity = bandK * 0.16; edgeMat.opacity = bandK * 0.9; l30n.material.opacity = l30s.material.opacity = bandK;
    let shown = 0;
    for (const [g, dot, i] of craters) {
      const ti = T(8) + 0.5 + i * ((E(8) - T(8) - 1.6) / 20);
      const on = seg >= 8 ? P(t, ti, ti + 0.25) : 0; if (on > 0.5) shown++;
      const fade = seg === 9 ? 1 - P(t, T(9) + 0.2, T(9) + 1.2) : 1;
      g.material.opacity = on * fade * (0.8 + 0.2 * Math.sin(t * 6 + i)); dot.material.opacity = on * fade;
      const pop = 1 + 1.5 * (1 - on) * on * 4; g.scale.set(1.6 * pop, 1.6 * pop, 1);
    }
    // asteroid approach + break-up (seg 9)
    const tb = T(9) + 1.3;
    if (seg === 9 && t < tb) {
      const k = P(t, T(9) - 0.2, tb, (x) => x * x);
      const p0 = V(48, 30, -30), p1 = V(Math.cos(A0) * 16.5, 0, Math.sin(A0) * 16.5);
      ast.position.lerpVectors(p0, p1, k); ast.visible = true; ast.rotation.set(t * 1.3, t * 0.7, 0);
      astTrail.position.copy(ast.position); astTrail.material.opacity = 0.5;
    } else { ast.visible = false; astTrail.material.opacity = 0; }
    if (seg === 9 && t >= tb) {
      const tau = t - tb; const pos = dGeo.attributes.position;
      const sp = P(t, tb, tb + 1.6), fl = P(t, tb, tb + 2.4);
      for (let i = 0; i < ND; i++) {
        const [r, dw, y0, ox, oz] = dData[i];
        const a = A0 + (0.9 + dw * 1.3) * tau;
        const rr = kit.lerp(16.5, r, sp);
        const x = Math.cos(a) * rr + ox * (1 - sp), z = Math.sin(a) * rr + oz * (1 - sp);
        pos.setXYZ(i, x, y0 * kit.lerp(3, 0.25, fl), z);
      }
      pos.needsUpdate = true; debris.material.opacity = 0.95;
    } else debris.material.opacity = 0;
    renderer.render(sd, sdCam);
    return shown;
  }

  // ---------- master update ----------
  return {
    update(t) {
      const seg = ctx.segAt(t);
      let edge = 0, shown = 0;
      if (seg === 0 || seg === 2 || seg === 5) updateA(t, seg);
      else if (seg === 1) edge = updateB(t);
      else if (seg === 3 || seg === 4 || seg === 6) updateC(t, seg);
      else shown = updateD(t, seg);

      let f = 0;
      for (const b of [1, 2, 3, 5, 6, 7]) { const tb = T(b) - 0.1; f = Math.max(f, 1 - Math.abs(t - tb) / 0.18); }
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      tag.set('<span class="tag">WHAT IF…</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      if (seg === 0) H('EARTH WITH<br>SATURN\'S RINGS?', 0.3, E(0) + 0.25);
      else if (seg === 1) H('SATURN\'S RINGS', T(1) + 0.3, E(1) + 0.2);
      else if (seg === 2) H('CLOSER THAN<br>THE MOON', T(2) + 0.6, E(2) + 0.2);
      else if (seg === 3) H('AT THE<br>EQUATOR', T(3) + 0.3, E(3) + 0.2);
      else if (seg === 4) H('FARTHER<br>NORTH', T(4) + 0.3, E(4) + 0.2);
      else if (seg === 5) H('RING<br>SHADOW', T(5) + 0.3, E(5) + 0.2);
      else if (seg === 6) H('GLOWING<br>NIGHTS', T(6) + 0.3, E(6) + 0.2);
      else if (seg === 7) H(`${Math.round(kit.lerp(0, 466, P(t, T(7) + 0.4, T(7) + 3.2)))} MILLION<br>YEARS AGO`, T(7) + 0.2, E(7) + 0.2);
      else if (seg === 8) H(`${shown} CRATERS`, T(8) + 0.3, E(8) + 0.2);
      else H(t < T(9) + 2.7 ? 'A SHATTERED<br>ASTEROID?' : 'FOLLOW FOR<br>MORE WHAT IFS', T(9) + 0.3, DUR + 1);

      if (seg === 1) hudSub.set(edge > 0.6 ? 'ONLY ≈ 10 m THICK IN PLACES' : 'MOSTLY WATER ICE', W01(t, T(1) + 0.6, E(1) + 0.2));
      else if (seg === 4) hudSub.set(t < T(4) + 2.8 ? 'DAY…' : '…AND NIGHT', W01(t, T(4) + 0.6, E(4) + 0.2));
      else if (seg === 5) hudSub.set('WINTER SIDE IN SHADOW', W01(t, T(5) + 0.9, E(5) + 0.2));
      else if (seg === 8) hudSub.set('ALL WITHIN 30° OF THE EQUATOR', W01(t, T(8) + 1.0, E(8) + 0.2));
      else hudSub.set(hudSub.el.__h || '', 0);
      hudLow.set(hudLow.el.__h || '', 0);

      let n = '';
      if (seg === 1) n = 'Illustration · Saturn ring proportions approximate';
      else if (seg === 2) n = 'Earth–Moon distance to scale · ring is hypothetical';
      else if (seg === 0 || seg === 5) n = 'Illustration · hypothetical ring';
      else if (seg <= 6) n = 'Illustration · sky geometry simulated';
      else if (seg === 7) n = 'Illustration · ancient continents not accurate';
      else n = 'Illustration · based on Tomkins et al. 2024 (EPSL)';
      note.set(n, 1);
    },
  };
}
