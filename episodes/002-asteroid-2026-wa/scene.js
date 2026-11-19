// Episode 002 — Asteroid 2026 WA passed closer than the Moon (news hook)
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;

  // ---------- shared assets ----------
  const earthTex = kit.earthTexture(2048, 1024, 13);
  const cloudTex = kit.cloudTexture(1024, 512, 33);
  const moonTex = kit.rockyTexture(1024, 512, 8, [176, 172, 166]);

  function makeRock(seed = 1, detail = 5, stretch = [1.35, 0.9, 1.0]) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position; const v = new THREE.Vector3();
    const cols = new Float32Array(p.count * 3);
    const r = kit.rng(seed); const craters = [];
    for (let i = 0; i < 14; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); craters.push([V(Math.cos(a) * s, u, Math.sin(a) * s), 0.12 + r() * 0.3]); }
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n1 = kit.fbm(v.x * 1.4 + v.z * 0.7 + 10 + seed, v.y * 1.4 - v.z * 0.5 + 3, 5, seed);
      const n2 = kit.fbm(v.y * 4 + v.x + 40, v.z * 4 - v.x + 7, 3, seed + 5);
      let h = 0.72 + n1 * 0.5 + n2 * 0.08;
      for (const [c, cr] of craters) { const d = v.distanceTo(c); if (d < cr) h -= 0.09 * (1 - (d / cr) ** 2); else if (d < cr * 1.25) h += 0.02; }
      p.setXYZ(i, v.x * h * stretch[0], v.y * h * stretch[1], v.z * h * stretch[2]);
      const k = 0.55 + n2 * 0.6;
      cols.set([0.42 * k, 0.37 * k, 0.33 * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true }));
  }

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 250, size: 82 });
  const hudSub = kit.hud(overlay, { y: 440, size: 54, color: '#ff9a3c' });
  const hudLow = kit.hud(overlay, { y: 1360, size: 62, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.75)' });
  note.el.style.webkitTextStroke = '3px #000';
  const reticle = document.createElement('div');
  Object.assign(reticle.style, { position: 'absolute', width: '120px', height: '120px', border: '6px solid #ffd84a', borderRadius: '10px', opacity: 0, boxShadow: '0 0 0 3px #000' });
  overlay.appendChild(reticle);
  const retLbl = kit.hud(overlay, { y: 0, size: 40, color: '#ffd84a', align: 'left' });

  // =====================================================================
  // 1) FLY-BY SCENE (hook + speed)
  // =====================================================================
  const fly = new THREE.Scene();
  const fStars = kit.starfield(5000, 600, 41); fly.add(fStars);
  const fSun = new THREE.DirectionalLight(0xfff0dd, 3.6); fSun.position.set(10, 4, 6); fly.add(fSun);
  fly.add(new THREE.AmbientLight(0x2a3a5a, 0.35));
  const fRim = new THREE.DirectionalLight(0x6fb8ff, 1.2); fRim.position.set(-8, -3, -6); fly.add(fRim);
  const fEarthG = new THREE.Group(); fly.add(fEarthG);
  const fEarth = new THREE.Mesh(new THREE.SphereGeometry(14, 128, 96), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.8 }));
  const fClouds = new THREE.Mesh(new THREE.SphereGeometry(14.15, 96, 72), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false }));
  const fAtm = kit.atmosphere(14.9, 0x5fb4ff, 2.4, 1.4);
  fEarthG.add(fEarth, fClouds, fAtm); fEarthG.rotation.z = 0.4;
  const fMoon = new THREE.Mesh(new THREE.SphereGeometry(2.4, 64, 48), new THREE.MeshStandardMaterial({ map: moonTex, roughness: 0.95 }));
  fly.add(fMoon);
  const rock = makeRock(7, 5); fly.add(rock);
  // speed streaks (dust / stars rushing by)
  const NSTR = 260; const sBase = new Float32Array(NSTR * 3); { const r = kit.rng(5); for (let i = 0; i < NSTR; i++) sBase.set([r() * 80 - 40, r() * 40 - 20, -r() * 30 + 4], i * 3); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSTR * 6), 3));
  const streaks = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  fly.add(streaks);
  const fCam = new THREE.PerspectiveCamera(45, 1080 / 1920, 0.1, 2000);

  function updateFly(t, seg) {
    rock.rotation.set(t * 0.35, t * 0.6, t * 0.2);
    fEarth.rotation.y = 1.3 + t * 0.03; fClouds.rotation.y = 1.3 + t * 0.04;
    let streakOp = 0, speed = 0;
    if (seg === 0) {
      const k = P(t, 0, E(0) + 0.4, (x) => x);
      rock.scale.setScalar(1.05);
      rock.position.set(kit.lerp(4.2, 0.1, kit.easeOut(k)), kit.lerp(0.2, -0.1, k), kit.lerp(-1.5, -0.2, k));
      fEarthG.position.set(-4, -27, -62);
      fMoon.position.set(14, 22, -150);
      fCam.position.set(0.4 + k * 0.6, 0.6, 11 - k * 1.2);
      fCam.lookAt(kit.lerp(1.6, 0.3, k), -0.6, 0);
    } else {
      const tt = t - T(4);
      speed = P(t, T(4) + 0.2, T(4) + 2.2);
      rock.scale.setScalar(0.95);
      rock.position.set(0, 0.2, 0);
      fEarthG.position.set(-30 + tt * 2.2, -24, -70);
      fMoon.position.set(40 - tt * 3, 26, -170);
      const a = 0.9 - tt * 0.07;
      fCam.position.set(Math.sin(a) * 10.5, 1.6 - tt * 0.06, Math.cos(a) * 10.5);
      fCam.lookAt(0, -0.5, 0);
      streakOp = W01(t, T(4), E(4) + 0.3, 0.6, 0.3) * 0.9;
      const pos = sGeo.attributes.position;
      const off = tt * 45 * (0.3 + speed);
      for (let i = 0; i < NSTR; i++) {
        let x = sBase[i * 3] - off; x = ((x + 40) % 80 + 80) % 80 - 40;
        const y = sBase[i * 3 + 1], z = sBase[i * 3 + 2];
        const L = 0.6 + speed * 5.5;
        pos.setXYZ(i * 2, x, y, z); pos.setXYZ(i * 2 + 1, x + L, y, z);
      }
      pos.needsUpdate = true;
    }
    streaks.material.opacity = streakOp;
    renderer.render(fly, fCam);
  }

  // =====================================================================
  // 2) ORBIT MAP (distances to scale: Earth radius ≈ 0.5u → Moon at 30u)
  // =====================================================================
  const U = 30 / 384400; // units per km
  const R_MOON = 384400 * U, R_AST = 126400 * U, R_GEO = 42164 * U; // from Earth's centre
  const map = new THREE.Scene();
  map.add(kit.starfield(5000, 700, 17));
  const mSun = new THREE.DirectionalLight(0xfff4e0, 3.2); mSun.position.set(12, 6, 10); map.add(mSun);
  map.add(new THREE.AmbientLight(0x3a4a6a, 0.45));
  const mEarthT = new THREE.Group(); mEarthT.rotation.z = 0.41; map.add(mEarthT);
  const mEarth = new THREE.Mesh(new THREE.SphereGeometry(1.2, 96, 72), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.8 }));
  const mClouds = new THREE.Mesh(new THREE.SphereGeometry(1.215, 96, 72), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false }));
  mEarthT.add(mEarth, mClouds);
  map.add(kit.atmosphere(1.3, 0x5fb4ff, 2.4, 1.4));
  const mMoon = new THREE.Mesh(new THREE.SphereGeometry(0.75, 64, 48), new THREE.MeshStandardMaterial({ map: moonTex, roughness: 0.95 }));
  mMoon.position.set(0, -R_MOON, 0); map.add(mMoon);
  const circle = (r, n = 256) => { const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); } return new THREE.BufferGeometry().setFromPoints(pts); };
  const moonOrbit = new THREE.Line(circle(R_MOON, 512), new THREE.LineDashedMaterial({ color: 0xaab4c8, dashSize: 0.6, gapSize: 0.45, transparent: true, opacity: 0.5 }));
  moonOrbit.computeLineDistances(); map.add(moonOrbit);
  const geoRing = new THREE.Line(circle(R_GEO, 256), new THREE.LineBasicMaterial({ color: 0x4fe3ff, transparent: true, opacity: 0 }));
  map.add(geoRing);
  const sats = []; for (let i = 0; i < 16; i++) { const s = kit.glowSprite('#9ff3ff', 0.55); const a = i / 16 * Math.PI * 2 + 0.1; s.position.set(Math.cos(a) * R_GEO, Math.sin(a) * R_GEO, 0); s.material.opacity = 0; map.add(s); sats.push(s); }
  // asteroid path: gentle hyperbola, closest point straight "below" Earth at R_AST
  const pathY = (x) => -(R_AST + 0.0045 * x * x);
  const pPts = []; for (let x = -40; x <= 40; x += 0.25) pPts.push(V(x, pathY(x), 0));
  const pathGeo = new THREE.BufferGeometry().setFromPoints(pPts);
  const pathLine = new THREE.Line(pathGeo, new THREE.LineDashedMaterial({ color: 0xff9a3c, dashSize: 0.35, gapSize: 0.25, transparent: true, opacity: 0.9 }));
  pathLine.computeLineDistances(); map.add(pathLine);
  const mAst = makeRock(3, 3); mAst.scale.setScalar(0.32); map.add(mAst);
  const mAstGlow = kit.glowSprite('#ffb066', 2.4); map.add(mAstGlow);
  const astLbl = kit.textSprite('2026 WA', { size: 1.5, color: '#ff9a3c' }); map.add(astLbl);
  const earthLbl = kit.textSprite('EARTH', { size: 1.2, color: '#ffffff' }); earthLbl.position.set(0, 2.4, 0); map.add(earthLbl);
  const moonLbl = kit.textSprite('MOON', { size: 1.4, color: '#ffffff' }); moonLbl.position.set(0, -R_MOON - 2.0, 0); map.add(moonLbl);
  // rulers
  function ruler(x, y0, y1, color) {
    const g = new THREE.BufferGeometry().setFromPoints([V(x, y0, 0), V(x, y1, 0), V(x - 0.5, y0, 0), V(x + 0.5, y0, 0), V(x - 0.5, y1, 0), V(x + 0.5, y1, 0)]);
    g.setIndex([0, 1, 2, 3, 4, 5]);
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0 }));
  }
  const rulAst = ruler(-3.2, 0, -R_AST, 0xff9a3c); map.add(rulAst);
  const rulMoon = ruler(6.2, 0, -R_MOON, 0xffd84a); map.add(rulMoon);
  const lblAst = kit.textSprite('126,400 km', { size: 1.25, color: '#ff9a3c' }); lblAst.position.set(-3.2, -R_AST / 2, 0); map.add(lblAst);
  const lblMoon = kit.textSprite('384,400 km', { size: 1.25, color: '#ffd84a' }); lblMoon.position.set(6.2, -R_MOON * 0.8, 0); map.add(lblMoon);
  const lblGeo = kit.textSprite('GEO SATELLITES · 35,786 km up', { size: 0.62, color: '#9ff3ff' }); lblGeo.position.set(0, -R_GEO - 0.75, 0); map.add(lblGeo);
  const lblAlt = kit.textSprite('2026 WA · ~120,000 km up', { size: 0.62, color: '#ff9a3c' }); map.add(lblAlt);
  // other near-Earth rocks (outro)
  const others = []; { const r = kit.rng(77); for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, d = 6 + r() * 40, L = 120; const dir = V(Math.cos(a + 1.57), Math.sin(a + 1.57), 0); const c = V(Math.cos(a) * d, Math.sin(a) * d - 14, 0); const g = new THREE.BufferGeometry().setFromPoints([c.clone().addScaledVector(dir, -L / 2), c.clone().addScaledVector(dir, L / 2)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0 })); map.add(l); const s = kit.glowSprite('#ffc08a', 2.6); s.material.opacity = 0; map.add(s); others.push({ l, s, c, dir, ph: r() * 40 - 20, sp: 2 + r() * 3 }); } }
  const mCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 3000);
  // camera keys: [time, target, distance]
  const mKeys = [
    [T(1) - 0.3, V(0, -5.5, 0), 30],
    [T(1) + (E(1) - T(1)) * 0.55, V(0, -6.5, 0), 34],
    [E(1) + 0.25, V(0, -11.2, 0), 72],
    [E(2), V(0, -11.4, 0), 70],
    [T(3) + 0.6, V(0, -3.6, 0), 31],
    [E(3) + 0.3, V(0, -3.4, 0), 29.5],
    [T(8), V(0, -11.5, 0), 70],
    [DUR, V(0, -12, 0), 78],
  ];
  const tq = V(0, 0, 0);
  function mCamAt(t) {
    let i = 0; while (i < mKeys.length - 2 && t > mKeys[i + 1][0]) i++;
    const [t0, q0, d0] = mKeys[i], [t1, q1, d1] = mKeys[i + 1];
    const k = kit.easeInOut(kit.clamp((t - t0) / (t1 - t0)));
    tq.lerpVectors(q0, q1, k); const d = kit.lerp(d0, d1, k);
    mCam.position.set(tq.x + d * 0.06, tq.y - d * 0.05, d); mCam.lookAt(tq);
  }
  function astX(t, seg) {
    if (seg <= 1) return kit.lerp(-16, 0, P(t, T(1) - 0.2, E(1) + 0.1, (x) => kit.easeOut(x)));
    if (seg <= 3) return kit.lerp(0, 2.2, P(t, E(1), E(3), (x) => x));
    return kit.lerp(2.2, 30, P(t, T(8), DUR, (x) => x));
  }
  function updateMap(t, seg) {
    mEarth.rotation.y = t * 0.2; mClouds.rotation.y = t * 0.23;
    const x = astX(t, seg);
    mAst.position.set(x, pathY(x), 0.2); mAst.rotation.set(t * 0.7, t * 0.9, 0);
    mAstGlow.position.copy(mAst.position); mAstGlow.material.opacity = 0.55;
    const near = seg === 3;
    astLbl.position.set(x + (near ? 0 : 0), pathY(x) - (near ? 1.4 : 2.0), 0); astLbl.material.opacity = seg === 3 ? 0 : seg === 1 ? P(t, T(1) + (E(1) - T(1)) * 0.6, E(1)) : 1;
    // rulers & labels
    const r2 = seg === 2 ? W01(t, T(2) - 0.1, E(2) + 0.25, 0.4, 0.3) : 0;
    const r1 = (seg === 1 ? W01(t, T(1) + (E(1) - T(1)) * 0.6, E(1) + 0.25, 0.4, 0.01) : 0) + r2;
    rulAst.material.opacity = r1; lblAst.material.opacity = r1;
    rulMoon.material.opacity = r2; lblMoon.material.opacity = r2;
    // GEO
    const g = seg === 3 ? W01(t, T(3) + 0.3, E(3) + 0.3, 0.5, 0.3) : 0;
    geoRing.material.opacity = g * 0.9; lblGeo.material.opacity = g;
    sats.forEach((s, i) => { const a = i / 16 * Math.PI * 2 + 0.1 + t * 0.05; s.position.set(Math.cos(a) * R_GEO, Math.sin(a) * R_GEO, 0); s.material.opacity = g; });
    lblAlt.position.set(x + 0.5, pathY(x) - 1.0, 0); lblAlt.material.opacity = g;
    earthLbl.material.opacity = seg === 8 ? 1 : 0;
    // outro: other rocks streaming by
    const o = seg === 8 ? P(t, T(8), T(8) + 1.2) : 0;
    for (const ob of others) {
      ob.l.material.opacity = o * 0.5; ob.s.material.opacity = o;
      ob.s.position.copy(ob.c).addScaledVector(ob.dir, ob.ph + (t - T(8)) * ob.sp);
    }
    pathLine.material.opacity = 0.9;
    mCamAt(t);
    renderer.render(map, mCam);
  }

  // =====================================================================
  // 3) OBSERVATORY (discovered one day before)
  // =====================================================================
  const obs = new THREE.Scene();
  const oSkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(0x050318) }, hor: { value: new THREE.Color(0x2b1d4d) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.5,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.5)), 1.0); }`,
  });
  obs.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), oSkyMat));
  const oStars = kit.starfield(5000, 800, 23); oStars.material.size = 2.2; obs.add(oStars);
  // milky-way band
  { const r = kit.rng(9); const n = 4000; const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2; const w = (r() + r() + r() - 1.5) * 0.12; const d = V(Math.cos(a), w, Math.sin(a)).applyAxisAngle(V(1, 0, 0), 1.0).applyAxisAngle(V(0, 1, 0), 0.6).normalize().multiplyScalar(780); pos.set([d.x, d.y, d.z], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); obs.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc9b8ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false }))); }
  const mtGeo = new THREE.PlaneGeometry(900, 900, 200, 200); mtGeo.rotateX(-Math.PI / 2);
  { const p = mtGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const peak = Math.exp(-(x * x + (z + 10) * (z + 10)) / 9000) * 70; p.setY(i, peak + (kit.fbm(x * 0.012 + 5, z * 0.012, 5, 3) - 0.5) * 50 - 20); } mtGeo.computeVertexNormals(); }
  const mountain = new THREE.Mesh(mtGeo, new THREE.MeshStandardMaterial({ color: 0x241f30, roughness: 1 })); obs.add(mountain);
  const domeG = new THREE.Group(); domeG.position.set(0, 50.5, -10); obs.add(domeG);
  const metal = new THREE.MeshStandardMaterial({ color: 0xd8dce6, roughness: 0.35, metalness: 0.6 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.4, 6, 48), new THREE.MeshStandardMaterial({ color: 0xbfc4cf, roughness: 0.6 })); base.position.y = 3; domeG.add(base);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), metal); dome.position.y = 6; domeG.add(dome);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7.6, 7.6), new THREE.MeshBasicMaterial({ color: 0x06060c })); slit.position.set(0, 9.5, 2.2); slit.rotation.x = -0.55; domeG.add(slit);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 7, 24), new THREE.MeshStandardMaterial({ color: 0x2d3340, roughness: 0.5 })); scope.position.set(0, 11, 3); scope.rotation.x = -0.75; domeG.add(scope);
  const domeLight = new THREE.PointLight(0xff5533, 30, 30, 1.5); domeLight.position.set(0, 8, 4); domeG.add(domeLight);
  obs.add(new THREE.HemisphereLight(0x8a7fcf, 0x0a0810, 1.6));
  const oMoonL = new THREE.DirectionalLight(0xbfc8ff, 1.4); oMoonL.position.set(-40, 60, 30); obs.add(oMoonL);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 3.2, 240, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fd6ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  obs.add(beam);
  const oDot = kit.glowSprite('#ffe1b0', 9); obs.add(oDot);
  const oCam = new THREE.PerspectiveCamera(55, 1080 / 1920, 0.5, 3000);
  const tmpV = V(0, 0, 0);
  function updateObs(t) {
    const tt = t - T(5), d = E(5) - T(5) + 0.3;
    const k = tt / d;
    oCam.position.set(-18 + tt * 1.4, 38 + tt * 0.6, 62 - tt * 2.2);
    oCam.lookAt(0, 82 + tt * 2, -40);
    oDot.position.set(kit.lerp(-60, 30, k), kit.lerp(250, 270, k), -260);
    // telescope beam from slit to the rock
    const from = V(0, 50.5 + 12, -10 + 4); const dir = oDot.position.clone().sub(from); const L = dir.length();
    beam.position.copy(from).addScaledVector(dir, 0.5); beam.scale.set(1, L / 240, 1);
    beam.quaternion.setFromUnitVectors(V(0, -1, 0), dir.normalize().negate());
    beam.material.opacity = 0.08 * P(t, T(5) + 0.4, T(5) + 1.2);
    oStars.rotation.y = tt * 0.004;
    renderer.render(obs, oCam);
    // reticle (DOM) around the moving dot
    tmpV.copy(oDot.position).project(oCam);
    const px = (tmpV.x * 0.5 + 0.5) * 1080, py = (-tmpV.y * 0.5 + 0.5) * 1920;
    const op = P(t, T(5) + 0.5, T(5) + 0.9);
    const sz = kit.lerp(260, 120, op);
    Object.assign(reticle.style, { left: (px - sz / 2) + 'px', top: (py - sz / 2) + 'px', width: sz + 'px', height: sz + 'px', opacity: op });
    retLbl.el.style.left = (px + 80) + 'px'; retLbl.el.style.top = (py - 25) + 'px';
    retLbl.set('2026 WA', op);
  }

  // =====================================================================
  // 4) SIZE COMPARISON (rock vs school bus)
  // =====================================================================
  const sz = new THREE.Scene();
  sz.background = new THREE.Color(0x0b1424);
  sz.fog = new THREE.Fog(0x0b1424, 60, 160);
  const grid = new THREE.GridHelper(200, 100, 0x3a6aa0, 0x1d3550); sz.add(grid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0e1a2c, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; sz.add(floor);
  sz.add(new THREE.HemisphereLight(0xcfe2ff, 0x1a2233, 1.1));
  const szSun = new THREE.DirectionalLight(0xfff0dd, 2.6); szSun.position.set(20, 30, 25); sz.add(szSun);
  // bus (box with painted canvas sides)
  function busTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#f5b400'; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = '#1b1f2a'; for (let i = 0; i < 9; i++) g.fillRect(70 + i * 100, 40, 78, 80);
    g.fillStyle = '#111'; g.fillRect(0, 150, 1024, 16); g.fillRect(0, 196, 1024, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const bus = new THREE.Group(); sz.add(bus);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf5b400, roughness: 0.5 });
  const sideMat = new THREE.MeshStandardMaterial({ map: busTex(), roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 2.6, 2.5), [bodyMat, bodyMat, bodyMat, bodyMat, sideMat, sideMat]); body.position.y = 1.9; bus.add(body);
  const wGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 24); wGeo.rotateX(Math.PI / 2); const wMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
  for (const x of [-4, 3.8]) for (const z of [-1.2, 1.2]) { const w = new THREE.Mesh(wGeo, wMat); w.position.set(x, 0.55, z); bus.add(w); }
  bus.position.set(-4.2, 0, 0);
  const sRock = makeRock(11, 5, [1.15, 0.92, 1.0]); sz.add(sRock);
  const busLbl = kit.textSprite('SCHOOL BUS ≈ 12 m', { size: 1.2, color: '#ffffff' }); busLbl.position.set(-4.2, 5.0, 0); sz.add(busLbl);
  const rockLbl = kit.textSprite('2026 WA: 4–9 m', { size: 1.25, color: '#ff9a3c' }); sz.add(rockLbl);
  const szCam = new THREE.PerspectiveCamera(45, 1080 / 1920, 0.1, 1000);
  function updateSize(t) {
    const tt = t - T(6);
    const grow = P(t, T(6) + (E(6) - T(6)) * 0.35, T(6) + (E(6) - T(6)) * 0.75);
    const rad = kit.lerp(2.0, 4.5, grow) / 1.03; // diameter 4 m → 9 m
    sRock.scale.setScalar(rad); sRock.position.set(5.0, rad * 0.9, 1.0); sRock.rotation.y = 0.4 + tt * 0.15;
    rockLbl.position.set(4.6, rad * 1.75 + 1.6, 1.0);
    const a = -0.22 + tt * 0.04;
    szCam.position.set(-0.4 + Math.sin(a) * 44, 8 - tt * 0.2, Math.cos(a) * 44);
    szCam.lookAt(-0.4, 3.5, 0);
    renderer.render(sz, szCam);
  }

  // =====================================================================
  // 5) FIREBALL (what if it had hit?)
  // =====================================================================
  const fire = new THREE.Scene();
  fire.add(kit.starfield(4000, 600, 51));
  const fiEarth = new THREE.Mesh(new THREE.SphereGeometry(60, 160, 120), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.8 }));
  const fiClouds = new THREE.Mesh(new THREE.SphereGeometry(60.3, 128, 96), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false }));
  const fiAtm = kit.atmosphere(62.5, 0x6fbaff, 2.6, 0.9);
  const fiG = new THREE.Group(); fiG.add(fiEarth, fiClouds, fiAtm); fiG.position.set(0, -68, -6); fire.add(fiG);
  const fiSun = new THREE.DirectionalLight(0xfff0dd, 1.5); fiSun.position.set(-30, 4, -10); fire.add(fiSun);
  fire.add(new THREE.AmbientLight(0x223355, 0.4));
  const fRock = makeRock(19, 4); fRock.scale.setScalar(0.32); fire.add(fRock);
  const NT = 46; const trail = []; for (let i = 0; i < NT; i++) { const s = kit.glowSprite(i < 6 ? '#fff4d0' : '#ff7a1c', 1); s.material.opacity = 0; fire.add(s); trail.push(s); }
  const head = kit.glowSprite('#fff2c8', 3); head.material.opacity = 0; fire.add(head);
  const flash = kit.glowSprite('#ffe2a8', 14); flash.material.opacity = 0; fire.add(flash);
  const frags = []; { const r = kit.rng(4); for (let i = 0; i < 12; i++) { const s = kit.glowSprite('#ffb04a', 1.1); s.material.opacity = 0; fire.add(s); frags.push({ s, v: V((r() - 0.5) * 3.2, -1.2 - r() * 2.2, (r() - 0.5) * 2) }); } }
  const fiCam = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.1, 2000);
  const A0 = V(9, 16, 0), A1 = V(-1.4, -3.4, 0);
  function updateFire(t) {
    const tt = t - T(7), d = E(7) - T(7);
    const kb = 0.62; // break-up moment (fraction)
    const k = kit.clamp(tt / d);
    const kk = Math.min(k, kb) / kb;
    const pos = V(0, 0, 0).lerpVectors(A0, A1, kk);
    fRock.position.copy(pos); fRock.rotation.set(t * 2, t * 1.5, 0);
    fRock.visible = k < kb;
    const heat = kit.clamp((kk - 0.25) / 0.6);
    head.position.copy(pos); head.material.opacity = k < kb ? heat : 0; head.scale.setScalar(1 + heat * 3.5);
    for (let i = 0; i < NT; i++) {
      const f = kit.clamp(kk - i * 0.012);
      trail[i].position.lerpVectors(A0, A1, f);
      const h = kit.clamp((f - 0.25) / 0.6);
      const fadeAfter = k > kb ? kit.clamp(1 - (k - kb) / 0.35) : 1;
      trail[i].material.opacity = h * (1 - i / NT) * fadeAfter;
      trail[i].scale.setScalar((0.8 + h * 2.6) * (1 - i / NT * 0.6));
    }
    const kb2 = kit.clamp((k - kb) / (1 - kb));
    flash.position.copy(A1); flash.material.opacity = k > kb ? Math.max(0, 1 - kb2 * 1.6) : 0; flash.scale.setScalar(6 + kb2 * 16);
    frags.forEach((f) => { f.s.position.copy(A1).addScaledVector(f.v, kb2 * 1.6); f.s.material.opacity = k > kb ? kit.clamp(1 - kb2) : 0; f.s.scale.setScalar(1.3 * (1 - kb2 * 0.6)); });
    fiEarth.rotation.y = 2 + t * 0.01; fiClouds.rotation.y = 2 + t * 0.012;
    fiCam.position.set(6 - tt * 0.3, 4, 30 - tt * 0.8); fiCam.lookAt(1, 2.2, 0);
    renderer.render(fire, fiCam);
  }

  // ---------- master update ----------
  return {
    update(t) {
      const seg = ctx.segAt(t);
      let which = 'map';
      if (seg === 0 || seg === 4) which = 'fly';
      if (seg === 5) which = 'obs';
      if (seg === 6) which = 'size';
      if (seg === 7) which = 'fire';
      if (which === 'fly') updateFly(t, seg);
      else if (which === 'map') updateMap(t, seg);
      else if (which === 'obs') updateObs(t);
      else if (which === 'size') updateSize(t);
      else updateFire(t);
      if (which !== 'obs') { reticle.style.opacity = 0; retLbl.set('2026 WA', 0); }

      // dips to black at scene cuts
      let f = 0;
      for (const b of [1, 4, 5, 6, 7, 8]) { const tb = T(b) - 0.12; f = Math.max(f, 1 - Math.abs(t - tb) / 0.18); }
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      tag.set('<span class="tag">SPACE NEWS</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      if (seg === 0) H('CLOSER THAN<br>THE MOON', 0.3, E(0) + 0.25);
      else if (seg === 2) H('ONLY ⅓ OF THE<br>WAY TO THE MOON', T(2) + 0.3, E(2) + 0.25);
      else if (seg === 4) H(`${kit.fmt(Math.round(24100 * P(t, T(4) + 0.3, T(4) + 2.4) / 100) * 100)} km/h`, T(4) + 0.2, E(4) + 0.3);
      else if (seg === 5) H('FOUND: NOV 16<br>FLYBY: NOV 17', T(5) + 0.3, E(5) + 0.3);
      else if (seg === 6) H('NO BIGGER<br>THAN A BUS', T(6) + 0.3, E(6) + 0.3);
      else if (seg === 7) H('BREAKS UP<br>HIGH IN THE SKY', T(7) + (E(7) - T(7)) * 0.55, E(7) + 0.3);
      else if (seg === 8) H('FOLLOW FOR<br>MORE SPACE NEWS', T(8) + 0.5, DUR + 1);
      else hudTop.set(hudTop.el.__h || '', 0);

      if (seg === 4) hudSub.set(`${(6.7 * P(t, T(4) + 0.3, T(4) + 2.4)).toFixed(1)} km/s`, W01(t, T(4) + 0.2, E(4) + 0.3));
      else hudSub.set(hudSub.el.__h || '', 0);

      if (seg === 1) { hudLow.el.style.top = '250px'; hudLow.el.style.fontSize = '56px'; hudLow.set('NOV 17, 2026 · 07:59 UTC', W01(t, T(1) + 0.2, E(1) + 0.25)); }
      else if (seg === 3) { hudLow.el.style.top = '1690px'; hudLow.el.style.fontSize = '62px'; hudLow.set('≈ 3× HIGHER THAN GEO', W01(t, T(3) + 0.8, E(3) + 0.3)); }
      else hudLow.set(hudLow.el.__h || '', 0);

      let n = '';
      if (which === 'map') n = 'Distances to scale · Earth, Moon & asteroid sizes enlarged';
      else if (which === 'fly' || which === 'fire') n = 'Illustration · not to scale';
      else if (which === 'size') n = 'Size estimate: ESA (4–9 m)';
      note.set(n, n ? 1 : 0);
    },
  };
}
