// Episode 001 — What if the Moon was 2x closer?
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;

  // ---------- shared assets ----------
  const earthTex = kit.earthTexture(2048, 1024, 7);
  const cloudTex = kit.cloudTexture(1024, 512, 21);
  const moonTex = kit.rockyTexture(1024, 512, 5, [182, 178, 172]);

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 300, size: 84 });
  const hudSub = kit.hud(overlay, { y: 410, size: 52, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1830, size: 30, color: 'rgba(255,255,255,.7)' });

  // ========== SPACE SCENE ==========
  const space = new THREE.Scene();
  const stars = kit.starfield(6000, 500, 3); space.add(stars);
  const sunL = new THREE.DirectionalLight(0xfff4e6, 3.4); sunL.position.set(-12, 2, 7); space.add(sunL);
  space.add(new THREE.AmbientLight(0x334466, 0.22));
  const sunGlow = kit.glowSprite('#fff1c8', 40); sunGlow.position.set(-160, 26, 95); space.add(sunGlow);

  const earthTilt = new THREE.Group(); earthTilt.rotation.z = THREE.MathUtils.degToRad(23.4); space.add(earthTilt);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 120), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.75, metalness: 0.0 }));
  earthTilt.add(earth);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 128, 96), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false, roughness: 1 }));
  earthTilt.add(clouds);
  const atm = kit.atmosphere(1.07, 0x5fb4ff, 2.6, 1.3); space.add(atm);

  // tidal water shell (stretched toward/away from the Moon along +Y)
  const water = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshStandardMaterial({ color: 0x5fd0ff, transparent: true, opacity: 0.0, roughness: 0.15, metalness: 0.1, emissive: 0x1a7acc, emissiveIntensity: 0.9, depthWrite: false }));
  space.add(water);

  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.273, 96, 72), new THREE.MeshStandardMaterial({ map: moonTex, roughness: 0.95 }));
  space.add(moon);

  // distance line + label
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
  const lineMat = new THREE.LineDashedMaterial({ color: 0xffd84a, dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0 });
  const line = new THREE.Line(lineGeo, lineMat); space.add(line);
  const distLabel = kit.textSprite('384,400 km', { size: 0.45, color: '#ffd84a' }); space.add(distLabel);

  // orbit ring
  const ringPts = []; for (let i = 0; i <= 256; i++) { const a = i / 256 * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); }
  const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.02, gapSize: 0.015, transparent: true, opacity: 0 }));
  ring.computeLineDistances(); space.add(ring);

  const cam = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.05, 2000);
  const D_TODAY = 8, D_HALF = 4; // display units (not to scale)

  // camera keyframes for the space scene: [time, pos, target]
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const camKeys = [
    [T(0) - 0.4, V(3, 3, 17), V(0, 5, 0)],
    [E(0), V(1.5, 4.2, 20.4), V(0, 4.4, 0)],
    [T(1) + 0.6, V(0.8, 4.4, 20.4), V(0, 4.4, 0)],
    [E(1) + 0.3, V(0.5, 2.2, 13), V(0, 2.2, 0)],
    [T(4), V(0.3, 1.6, 8.8), V(0, 1.6, 0)],
    [E(4), V(1.2, 1.6, 8.2), V(0, 1.6, 0)],
    [T(6), V(0, 0, 20), V(0, 0, 0)],
    [E(6), V(0, -1.5, 19.5), V(0, 0, 0)],
    [T(8), V(4, 1.2, 11.5), V(0, 2.6, 0)],
    [timeline.duration, V(2.2, 1.6, 10.5), V(0, 2.6, 0)],
  ];
  const tmpP = new THREE.Vector3(), tmpT = new THREE.Vector3();
  function camAt(t) {
    let i = 0; while (i < camKeys.length - 2 && t > camKeys[i + 1][0]) i++;
    const [t0, p0, q0] = camKeys[i], [t1, p1, q1] = camKeys[i + 1];
    const k = kit.easeInOut(kit.clamp((t - t0) / (t1 - t0)));
    tmpP.lerpVectors(p0, p1, k); tmpT.lerpVectors(q0, q1, k);
    cam.position.copy(tmpP); cam.lookAt(tmpT);
  }

  function updateSpace(t, seg) {
    earth.rotation.y = 0.9 + t * 0.12; clouds.rotation.y = 0.9 + t * 0.135;
    stars.rotation.y = t * 0.004;
    // moon distance
    let d = D_TODAY;
    if (seg >= 1) d = kit.lerp(D_TODAY, D_HALF, P(t, T(1) + (E(1) - T(1)) * 0.55, E(1) + 0.2));
    if (seg >= 2) d = D_HALF;
    let ang = Math.PI / 2 + 0.05;
    if (seg === 6) ang = Math.PI / 2 + (t - T(6)) * 2.1; // fast orbit
    if (seg >= 7) ang = Math.PI / 2 + 0.05 + (t - T(8)) * 0.05;
    moon.position.set(Math.cos(ang) * d, Math.sin(ang) * d, 0);
    moon.rotation.y = -ang;

    // distance line
    const showLine = seg === 1 ? W01(t, T(1) + 0.3, E(1) + 0.2, 0.4, 0.3) : 0;
    lineGeo.setFromPoints([V(0, 0, 0).addScaledVector(moon.position.clone().normalize(), 1.15), moon.position.clone().addScaledVector(moon.position.clone().normalize(), -0.4)]);
    line.computeLineDistances(); lineMat.opacity = showLine;
    const km = kit.lerp(384400, 192200, P(t, T(1) + (E(1) - T(1)) * 0.55, E(1) + 0.2));
    distLabel.setText(`${kit.fmt(Math.round(km / 100) * 100)} km`);
    distLabel.position.copy(moon.position).multiplyScalar(0.5).add(V(-1.5, 0, 0));
    distLabel.material.opacity = showLine; distLabel.scale.multiplyScalar(1);

    // tides
    const tideOn = seg === 4 ? W01(t, T(4), E(4) + 0.3, 0.5, 0.3) : 0;
    const bulge = kit.lerp(0.04, 0.36, P(t, T(4) + (E(4) - T(4)) * 0.45, E(4) - 0.3));
    water.scale.set(1.0 - bulge * 0.2, 1.0 + bulge, 1.0 - bulge * 0.2);
    water.material.opacity = tideOn * 0.5;
    clouds.material.opacity = 1 - tideOn * 0.7;

    // orbit ring
    ring.scale.setScalar(D_HALF); ring.material.opacity = seg === 6 ? W01(t, T(6), E(6) + 0.3, 0.4, 0.3) * 0.6 : 0;
    camAt(t);
    renderer.render(space, cam);
  }

  // ========== SKY SCENE (view from the ground) ==========
  const sky = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(0x02040c) }, hor: { value: new THREE.Color(0x0d1a36) }, k: { value: 1 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform float k; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.6))*k, 1.0); }`,
  });
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), skyMat));
  const skyStars = kit.starfield(3000, 800, 11); skyStars.material.size = 2.0; sky.add(skyStars);
  // hills
  const hillGeo = new THREE.PlaneGeometry(1600, 900, 220, 120); hillGeo.rotateX(-Math.PI / 2);
  { const p = hillGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const far = kit.clamp((-z - 60) / 300); p.setY(i, (kit.fbm(x * 0.008 + 3, z * 0.008, 5, 4) - 0.35) * (30 + far * 140) - 6); } hillGeo.computeVertexNormals(); }
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x1b2533, roughness: 1 });
  const hills = new THREE.Mesh(hillGeo, hillMat); hills.position.z = -300; sky.add(hills);
  // trees (simple cones) for scale
  const treeGeo = new THREE.ConeGeometry(1.6, 7, 7); const treeMat = new THREE.MeshStandardMaterial({ color: 0x0c1218, roughness: 1 });
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, 140); { const r = kit.rng(4); const m = new THREE.Matrix4(); for (let i = 0; i < 140; i++) { const x = (r() - 0.5) * 160, z = -20 - r() * 70; const s = 0.7 + r() * 0.8; m.compose(V(x, -6 + 3.5 * s + (kit.fbm(x * 0.008 + 3, (z - 300) * 0.008, 5, 4) - 0.35) * 30, z), new THREE.Quaternion(), V(s, s, s)); trees.setMatrixAt(i, m); } } sky.add(trees);
  const moonLight = new THREE.DirectionalLight(0xcfdcff, 0.5); moonLight.position.set(0, 60, -100); sky.add(moonLight);
  const hemi = new THREE.HemisphereLight(0x223355, 0x05070a, 0.25); sky.add(hemi);
  const skyMoon = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 72), new THREE.MeshBasicMaterial({ map: moonTex, color: 0xffffff, toneMapped: false }));
  skyMoon.position.set(0, 70, -260); skyMoon.rotation.y = -Math.PI / 2; sky.add(skyMoon);
  const skyMoonGlow = kit.glowSprite('#cfe0ff', 60); skyMoonGlow.position.copy(skyMoon.position).add(V(0, 0, -5)); sky.add(skyMoonGlow);
  // ghost ring of today's size
  const ghost = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.0, 128), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  ghost.position.copy(skyMoon.position).add(V(-34, -2, 10)); sky.add(ghost);
  const lblToday = kit.textSprite('TODAY', { size: 4.2, color: '#ffd84a' }); sky.add(lblToday);
  const lblClose = kit.textSprite('2× CLOSER', { size: 4.2, color: '#ffffff' }); sky.add(lblClose);
  const skyCam = new THREE.PerspectiveCamera(55, 1080 / 1920, 0.5, 3000);
  const R_TODAY = 9;

  function updateSky(t, seg) {
    const grow = P(t, T(2) + (E(2) - T(2)) * 0.25, T(2) + (E(2) - T(2)) * 0.75);
    const r = R_TODAY * (1 + grow);
    skyMoon.scale.setScalar(r);
    skyMoon.position.x = kit.lerp(0, 12, grow);
    skyMoonGlow.scale.setScalar(r * 7); skyMoonGlow.position.copy(skyMoon.position).add(V(0, 0, -5));
    ghost.scale.setScalar(R_TODAY); ghost.position.set(skyMoon.position.x - r - R_TODAY - 6, skyMoon.position.y - 2, skyMoon.position.z + 1);
    const lab = seg === 2 ? W01(t, T(2) + (E(2) - T(2)) * 0.6, E(2) + 0.1, 0.4, 0.3) : 0;
    ghost.material.opacity = lab;
    lblToday.position.copy(ghost.position).add(V(0, -R_TODAY - 7, 0)); lblToday.material.opacity = lab;
    lblClose.position.copy(skyMoon.position).add(V(0, -r - 7, 0)); lblClose.material.opacity = lab;
    const bright = seg >= 3 ? P(t, T(3) + 0.3, E(3) - 0.2) : 0;
    moonLight.intensity = kit.lerp(0.55, 2.6, bright); hemi.intensity = kit.lerp(0.25, 0.9, bright);
    skyMat.uniforms.top.value.setRGB(kit.lerp(0.008, 0.03, bright), kit.lerp(0.016, 0.05, bright), kit.lerp(0.05, 0.12, bright));
    skyMat.uniforms.hor.value.setRGB(kit.lerp(0.05, 0.16, bright), kit.lerp(0.1, 0.24, bright), kit.lerp(0.21, 0.42, bright));
    skyStars.material.opacity = 1 - bright * 0.75;
    skyMoonGlow.material.opacity = kit.lerp(0.5, 1, bright);
    const tt = t - T(2);
    skyCam.position.set(Math.sin(tt * 0.1) * 3, 6 + tt * 0.15, 40 - tt * 1.2);
    skyCam.lookAt(skyMoon.position.x * 0.4, 42, -200);
    renderer.render(sky, skyCam);
  }

  // ========== COAST SCENE (tides) ==========
  const coast = new THREE.Scene();
  coast.fog = new THREE.Fog(0x2a3550, 120, 520);
  const coastSkyMat = skyMat.clone();
  coastSkyMat.uniforms = { top: { value: new THREE.Color(0x0f1b3a) }, hor: { value: new THREE.Color(0xd7845a) }, k: { value: 1 } };
  coast.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), coastSkyMat));
  const cMoon = new THREE.Mesh(new THREE.SphereGeometry(18, 64, 48), new THREE.MeshBasicMaterial({ map: moonTex, color: 0xffffff, fog: false, toneMapped: false }));
  cMoon.position.set(-60, 120, -600); cMoon.rotation.y = -Math.PI / 2; coast.add(cMoon);
  const cGlow = kit.glowSprite('#ffe9cf', 160); cGlow.position.copy(cMoon.position).add(V(0, 0, -5)); cGlow.material.fog = false; coast.add(cGlow);
  coast.add(new THREE.HemisphereLight(0xb7c6ff, 0x2a2018, 0.9));
  const cSun = new THREE.DirectionalLight(0xffc9a0, 2.2); cSun.position.set(80, 40, -60); coast.add(cSun);
  // shore slope
  const shoreGeo = new THREE.PlaneGeometry(700, 300, 140, 60); shoreGeo.rotateX(-Math.PI / 2);
  { const p = shoreGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const zz = z - 150; p.setY(i, Math.max(-12, (-zz - 30) * 0.22) + kit.fbm(x * 0.02, z * 0.02, 4, 8) * 3); p.setZ(i, zz); } shoreGeo.computeVertexNormals(); }
  const shore = new THREE.Mesh(shoreGeo, new THREE.MeshStandardMaterial({ color: 0x8a7a5c, roughness: 1 })); coast.add(shore);
  // city
  const bGeo = new THREE.BoxGeometry(1, 1, 1); bGeo.translate(0, 0.5, 0);
  const bMat = new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.6, emissive: 0x332211, emissiveIntensity: 0.3 });
  const NB = 220; const city = new THREE.InstancedMesh(bGeo, bMat, NB);
  { const r = kit.rng(12); const m = new THREE.Matrix4(); for (let i = 0; i < NB; i++) { const x = (r() - 0.5) * 220, z = -40 - r() * 90; const y = Math.max(-12, (-z - 30) * 0.22); const h = 3 + Math.pow(r(), 2) * 26; m.compose(V(x, y - 0.5, z), new THREE.Quaternion(), V(3 + r() * 4, h, 3 + r() * 4)); city.setMatrixAt(i, m); city.setColorAt(i, new THREE.Color().setHSL(0.08 + r() * 0.5, 0.1, 0.55 + r() * 0.3)); } }
  coast.add(city);
  // ocean
  const oGeo = new THREE.PlaneGeometry(900, 700, 180, 140); oGeo.rotateX(-Math.PI / 2);
  const oBase = Float32Array.from(oGeo.attributes.position.array);
  const ocean = new THREE.Mesh(oGeo, new THREE.MeshStandardMaterial({ color: 0x1f6f9a, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.95 }));
  ocean.position.z = 80; coast.add(ocean);
  const cCam = new THREE.PerspectiveCamera(55, 1080 / 1920, 0.5, 3000);
  const tideHud = kit.hud(overlay, { y: 520, size: 64, color: '#7fd4ff' });

  function updateCoast(t, seg) {
    const tt = t - T(5), dur = E(5) - T(5) + 0.3;
    const cycles = 1.5; const ph = (tt / dur) * cycles * Math.PI * 2;
    const level = -2 + 13 * (0.5 - 0.5 * Math.cos(ph));
    ocean.position.y = level;
    const p = oGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = oBase[i * 3], z = oBase[i * 3 + 2]; p.setY(i, Math.sin(x * 0.08 + t * 1.6) * 0.5 + Math.sin(z * 0.11 - t * 2.1) * 0.6 + Math.sin((x + z) * 0.21 + t * 2.7) * 0.25); }
    p.needsUpdate = true; oGeo.computeVertexNormals();
    cCam.position.set(-8 + tt * 0.6, 8 + level * 0.15, 55 - tt * 1.2); cCam.lookAt(0, 7, -60);
    tideHud.set(`TIDE ${level >= 4.5 ? '▲' : '▼'} ${Math.round((level + 2) * 2.2)} m`, W01(t, T(5) + 0.2, E(5) + 0.2, 0.3, 0.3));
    renderer.render(coast, cCam);
  }

  // ========== ECLIPSE SCENE ==========
  const ecl = new THREE.Scene();
  const eStars = kit.starfield(2500, 500, 31); ecl.add(eStars);
  const eSun = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: 0xfff3cf })); ecl.add(eSun);
  const corona = kit.glowSprite('#cfe3ff', 7.5); corona.position.z = -3; ecl.add(corona);
  const glare = kit.glowSprite('#fff0c0', 9); glare.position.z = 1.05; ecl.add(glare);
  const eMoon = new THREE.Mesh(new THREE.SphereGeometry(2.0, 64, 48), new THREE.MeshBasicMaterial({ color: 0x050505 })); eMoon.position.z = 1; ecl.add(eMoon);
  const eCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 2000); eCam.position.set(0, -1.2, 22); eCam.lookAt(0, 1.2, 0);
  const eclHud = kit.hud(overlay, { y: 330, size: 70 });

  function updateEclipse(t) {
    const k = P(t, T(7) - 0.2, E(7) + 0.4, (x) => x);
    eMoon.position.x = kit.lerp(-6.5, 6.5, kit.easeInOut(k) * 0.35 + k * 0.65);
    const sep = Math.abs(eMoon.position.x);
    const cover = kit.clamp((3.0 - sep) / 1.0); // 1 when sun fully hidden (moon r=2 > sun r=1)
    glare.material.opacity = 1 - cover; glare.scale.setScalar(kit.lerp(9, 3, cover));
    corona.material.opacity = 0.25 + cover * 0.9; corona.scale.setScalar(kit.lerp(5.5, 8.5, cover));
    eStars.material.opacity = 0.25 + cover * 0.75;
    eclHud.set(cover > 0.98 ? 'TOTAL ECLIPSE' : '', W01(t, T(7), E(7) + 0.3, 0.2, 0.3));
    renderer.render(ecl, eCam);
  }

  // ---------- master update ----------
  return {
    update(t) {
      const seg = ctx.segAt(t);
      // scene routing
      let which = 'space';
      if (seg === 2 || seg === 3) which = 'sky';
      if (seg === 5) which = 'coast';
      if (seg === 7) which = 'eclipse';
      if (which === 'space') updateSpace(t, seg);
      else if (which === 'sky') updateSky(t, seg);
      else if (which === 'coast') updateCoast(t, seg);
      else updateEclipse(t);
      if (which !== 'coast') tideHud.set(tideHud.el.__h || '', 0);
      if (which !== 'eclipse') eclHud.set(eclHud.el.__h || '', 0);

      // fades at scene cuts
      let f = 0;
      for (const b of [2, 4, 5, 6, 7, 8]) { const tb = T(b) - 0.12; f = Math.max(f, 1 - Math.abs(t - tb) / 0.18); }
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      // HUD texts
      tag.set('<span class="tag">WHAT IF…</span>', 1);
      if (seg === 0) hudTop.set('THE MOON WAS<br>2× CLOSER?', W01(t, 0.3, E(0) + 0.2, 0.3, 0.3));
      else if (seg === 3) hudTop.set('4× BRIGHTER<br>NIGHTS', W01(t, T(3) + 0.3, E(3) + 0.2));
      else if (seg === 4) hudTop.set('TIDES ×8', W01(t, T(4) + (E(4) - T(4)) * 0.5, E(4) + 0.2));
      else if (seg === 6) hudTop.set('1 MONTH', W01(t, T(6) + 0.1, E(6) + 0.3, 0.3, 0.3));
      else if (seg === 8) hudTop.set('FOLLOW FOR<br>MORE WHAT IFS', W01(t, T(8) + 0.6, timeline.duration + 1, 0.3, 0.3));
      else hudTop.set(hudTop.el.__h || '', 0);
      if (seg === 4) hudSub.set('force ∝ 1 / distance³ → 2³ = 8', W01(t, T(4) + (E(4) - T(4)) * 0.5, E(4) + 0.2));
      else if (seg === 6) { const days = kit.lerp(29.5, 10, P(t, T(6) + 0.3, E(6) - 0.2)); hudSub.set(`${days.toFixed(1)} DAYS`, W01(t, T(6) + 0.1, E(6) + 0.3, 0.3, 0.3)); }
      else hudSub.set(hudSub.el.__h || '', 0);
      note.set('Illustration · distances not to scale', which === 'space' && seg <= 1 ? 1 : 0);
    },
  };
}
