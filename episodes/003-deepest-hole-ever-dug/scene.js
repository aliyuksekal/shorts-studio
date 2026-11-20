// Episode 003 — Deepest hole ever dug vs the ocean's deepest point (scale)
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;
  const KM = 10; // world units per km (1 u = 100 m)

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 250, size: 84 });
  const hudSub = kit.hud(overlay, { y: 450, size: 56, color: '#ffd84a' });
  const hudLow = kit.hud(overlay, { y: 1400, size: 64, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.75)' });
  note.el.style.webkitTextStroke = '3px #000';

  // ---------- canvas helpers ----------
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  // layered rock strata (front face of the cross-section block)
  const strataTex = canvasTex(1024, 2048, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const warp = kit.fbm(x / 160, y / 160, 4, 3) * 60;
        const band = kit.fbm(0.5, (y + warp) / 38, 3, 9);
        const grain = kit.fbm(x / 9, y / 9, 2, 4);
        const deep = v; // darker + warmer with depth
        const k = 0.55 + band * 0.55 + grain * 0.18;
        const r = kit.lerp(120, 105, deep) * k, gg = kit.lerp(98, 62, deep) * k, b = kit.lerp(78, 50, deep) * k;
        const i = (y * w + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // soft vignette at the very top: topsoil line
    const grd = g.createLinearGradient(0, 0, 0, 40); grd.addColorStop(0, 'rgba(40,30,20,.9)'); grd.addColorStop(1, 'rgba(40,30,20,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, 40);
  });
  const topTex = canvasTex(1024, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = kit.fbm(x / 40, y / 40, 5, 12), m = kit.fbm(x / 7, y / 7, 2, 2);
      const snow = n > 0.56;
      const k = 0.75 + m * 0.4;
      const c = snow ? [220 * k, 228 * k, 236 * k] : [70 * k, 96 * k, 58 * k];
      const i = (y * w + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });

  // =====================================================================
  // 1) CROSS-SECTION SCENE (segments 0–5)
  // =====================================================================
  const xs = new THREE.Scene();
  xs.background = new THREE.Color(0x0b1220);
  xs.fog = new THREE.Fog(0x0b1220, 260, 520);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(30, 60, 50); xs.add(sun);
  xs.add(new THREE.HemisphereLight(0x9cc8ff, 0x3a2a1c, 0.9));
  const fill = new THREE.DirectionalLight(0xffd8a8, 0.8); fill.position.set(-40, -30, 60); xs.add(fill);

  // sky gradient backdrop above ground
  const skyTex = canvasTex(16, 512, (g, w, h) => { const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#0b1830'); grd.addColorStop(0.7, '#2c5c8f'); grd.addColorStop(1, '#8fc0e8'); g.fillStyle = grd; g.fillRect(0, 0, w, h); });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }));
  sky.position.set(0, 60, -60); xs.add(sky);

  // ground block: x from -45..45, y 0..-150, z -12..0 ; ocean carved at x 6..24
  const GX0 = -45, GX1 = 45, GD = -150, OX0 = 6, OX1 = 24;
  const seafloor = (x) => {
    // gentle shelf → abyssal plain (~5.5 km) → V trench to 10.935 km at x = 15
    const c = 15, half = (OX1 - OX0) / 2; const u = Math.abs(x - c) / half; // 0 centre .. 1 edge
    const plain = -55 + Math.pow(u, 6) * 55;
    const trench = -109.35 * Math.max(0, 1 - u / 0.42) ** 1.4;
    return Math.min(plain, trench === 0 ? plain : Math.min(plain, trench));
  };
  // front face as a shape (rock), with ocean notch removed
  const shape = new THREE.Shape();
  shape.moveTo(GX0, 0); shape.lineTo(OX0, 0);
  for (let x = OX0; x <= OX1 + 1e-6; x += 0.25) shape.lineTo(x, seafloor(x));
  shape.lineTo(GX1, 0); shape.lineTo(GX1, GD); shape.lineTo(GX0, GD); shape.lineTo(GX0, 0);
  const blockGeo = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false, curveSegments: 1 });
  blockGeo.translate(0, 0, -14);
  // planar UVs on front/back faces (x,y) so strata line up
  { const p = blockGeo.attributes.position, uv = blockGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - GX0) / (GX1 - GX0), 1 - p.getY(i) / GD); }
  strataTex.wrapS = strataTex.wrapT = THREE.ClampToEdgeWrapping;
  const block = new THREE.Mesh(blockGeo, new THREE.MeshStandardMaterial({ map: strataTex, roughness: 0.95 }));
  xs.add(block);
  // grassy / snowy top surface
  const topL = new THREE.Mesh(new THREE.PlaneGeometry(OX0 - GX0, 14), new THREE.MeshStandardMaterial({ map: topTex, roughness: 1 }));
  topL.rotation.x = -Math.PI / 2; topL.position.set((GX0 + OX0) / 2, 0.02, -7); xs.add(topL);
  const topR = new THREE.Mesh(new THREE.PlaneGeometry(GX1 - OX1, 14), new THREE.MeshStandardMaterial({ map: topTex, roughness: 1 }));
  topR.rotation.x = -Math.PI / 2; topR.position.set((GX1 + OX1) / 2, 0.02, -7); xs.add(topR);

  // ocean water (front slab + surface)
  const waterShape = new THREE.Shape();
  waterShape.moveTo(OX0, 0);
  for (let x = OX0; x <= OX1 + 1e-6; x += 0.25) waterShape.lineTo(x, seafloor(x));
  waterShape.lineTo(OX1, 0); waterShape.lineTo(OX0, 0);
  const waterTex = canvasTex(8, 512, (g, w, h) => { const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#2aa4e0'); grd.addColorStop(0.25, '#0c5d9c'); grd.addColorStop(1, '#03142e'); g.fillStyle = grd; g.fillRect(0, 0, w, h); });
  const waterGeo = new THREE.ExtrudeGeometry(waterShape, { depth: 13.8, bevelEnabled: false, curveSegments: 1 });
  waterGeo.translate(0, 0, -13.9);
  { const p = waterGeo.attributes.position, uv = waterGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5, 1 + p.getY(i) / 110); }
  const water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({ map: waterTex, transparent: true, opacity: 0.88, roughness: 0.3, emissive: 0x06243f, emissiveIntensity: 0.6 }));
  xs.add(water);
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(OX1 - OX0, 13.8, 40, 12), new THREE.MeshStandardMaterial({ color: 0x3fb6f0, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }));
  waterTop.rotation.x = -Math.PI / 2; waterTop.position.set((OX0 + OX1) / 2, 0.05, -7); xs.add(waterTop);

  // depth ruler on the left
  const RX = -40;
  const ruler = new THREE.Group(); xs.add(ruler);
  const rulerMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  { const pts = [V(RX, 0, 0.3), V(RX, -130, 0.3)]; for (let k = 0; k <= 13; k++) { pts.push(V(RX, -k * KM, 0.3), V(RX + (k % 2 ? 1.5 : 3), -k * KM, 0.3)); } ruler.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), rulerMat)); }
  for (let k = 2; k <= 12; k += 2) { const l = kit.textSprite(`${k} km`, { size: 2.6, color: '#ffffff' }); l.position.set(RX + 7.5, -k * KM, 0.4); ruler.add(l); }
  // dashed guide line helper (horizontal depth marker)
  function depthLine(y, color) {
    const g = new THREE.BufferGeometry().setFromPoints([V(RX, y, 0.35), V(GX1, y, 0.35)]);
    const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color, dashSize: 1.2, gapSize: 0.8, transparent: true, opacity: 0 }));
    l.computeLineDistances(); xs.add(l); return l;
  }

  // --- Burj Khalifa (upside down) at x = -30 ---
  const BX = -30;
  const burj = new THREE.Group(); burj.position.set(BX, 0, 0.2); xs.add(burj);
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xcfe3f2, metalness: 0.7, roughness: 0.25, emissive: 0x24384a, emissiveIntensity: 0.5 });
    // stepped tiers, total 8.28 u (828 m), hanging down from y = 0
    const tiers = [[0, 2.2, 1.7], [2.2, 4.2, 1.25], [4.2, 5.8, 0.9], [5.8, 6.9, 0.6], [6.9, 7.5, 0.35]];
    for (const [a, b, r] of tiers) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, b - a, 6), mat); m.position.y = -(a + b) / 2; burj.add(m); }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 8), mat); spire.rotation.x = Math.PI; spire.position.y = -7.89; burj.add(spire);
  }
  const burjLine = depthLine(-8.28, 0xbfe6ff);

  // --- Mponeng mine (shafts + tunnels) at x = -20 ---
  const MX = -20;
  const mine = new THREE.Group(); mine.position.set(MX, 0, 0.25); xs.add(mine);
  const mineMat = new THREE.MeshBasicMaterial({ color: 0xffa640 });
  const mineParts = [];
  { const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.6, 40, 0.3), mineMat); shaft.position.y = -20; mine.add(shaft); mineParts.push([shaft, 0, 40]);
    for (let k = 1; k <= 9; k++) { const y = -k * 4.2 - 1; if (y < -39.5) break; const len = 3 + (k % 3) * 1.6; const tun = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.3), mineMat); tun.position.set((k % 2 ? 1 : -1) * len / 2, y, 0); mine.add(tun); mineParts.push([tun, -y, 0]); }
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2), new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.6 })); head.position.set(0, 1.1, -1); mine.add(head);
  }
  const mineGlow = kit.glowSprite('#ffb050', 5); mineGlow.position.set(MX, -40, 0.5); xs.add(mineGlow);
  const mineLine = depthLine(-40, 0xffa640);

  // --- Mount Everest upside down at x = -6 ---
  const EX = -6;
  const ev = new THREE.Group(); ev.position.set(EX, 0, -1); xs.add(ev);
  {
    const geo = new THREE.ConeGeometry(9, 88.49, 7, 30);
    const p = geo.attributes.position; const cols = new Float32Array(p.count * 3); const r = kit.rng(4);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i); const h = (y + 44.245) / 88.49; // 0 base .. 1 peak
      const wob = 1 + (kit.fbm(p.getX(i) * 0.3 + 5, y * 0.12, 3, 7) - 0.5) * 0.5 * (1 - h * 0.6);
      p.setX(i, p.getX(i) * wob); p.setZ(i, p.getZ(i) * wob);
      const snow = h > 0.72 + r() * 0.05;
      const c = snow ? [0.92, 0.95, 1] : [0.36 + h * 0.1, 0.34 + h * 0.08, 0.36 + h * 0.08];
      cols.set(c, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, emissive: 0x1a1d24, emissiveIntensity: 0.6 }));
    m.rotation.x = Math.PI; m.position.y = -44.245; m.position.z = 0; ev.add(m);
    ev.userData.mesh = m;
  }
  const evLine = depthLine(-88.49, 0xffffff);

  // --- Challenger Deep marker ---
  const cdGlow = kit.glowSprite('#4fd2ff', 7); cdGlow.position.set(15, -109.35, 0.6); xs.add(cdGlow);
  const cdLine = depthLine(-109.35, 0x4fd2ff);

  // --- Kola borehole at x = 34 ---
  const KX = 34, KD = -122.62;
  const kola = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
  kola.position.set(KX, 0, 0.3); xs.add(kola);
  const bit = kit.glowSprite('#ffd84a', 6); bit.position.set(KX, 0, 0.6); xs.add(bit);
  const kolaLine = depthLine(KD, 0xffd84a);
  // small drill rig at the surface
  const rig = new THREE.Group(); rig.position.set(KX, 0, -1.5); xs.add(rig);
  {
    const m = new THREE.LineBasicMaterial({ color: 0xd8dde4 });
    const pts = []; const H = 7, B = 2.2;
    const c = [V(-B, 0, -B), V(B, 0, -B), V(B, 0, B), V(-B, 0, B)];
    for (const q of c) pts.push(q, V(0, H, 0));
    for (let k = 1; k <= 4; k++) { const s = 1 - k / 5, y = H * k / 5; for (let j = 0; j < 4; j++) pts.push(V(c[j].x * s, y, c[j].z * s), V(c[(j + 1) % 4].x * s, y, c[(j + 1) % 4].z * s)); }
    rig.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), m));
    const shed = new THREE.Mesh(new THREE.BoxGeometry(5, 2, 3), new THREE.MeshStandardMaterial({ color: 0x9a3b2e, roughness: 0.8 })); shed.position.set(5, 1, 0); rig.add(shed);
    const light = kit.glowSprite('#ff6050', 1.6); light.position.set(0, H + 0.3, 0); rig.add(light);
  }

  // labels (sprites in world)
  function label(txt, color, x, y, size = 3.2) { const s = kit.textSprite(txt, { size, color }); s.position.set(x, y, 1); s.material.opacity = 0; xs.add(s); return s; }
  const lBurj = label('828 m', '#bfe6ff', BX + 4.6, -4.5, 1.6);
  const lMine = label('≈ 4 km', '#ffb050', MX + 4, -43.5, 3.2);
  const lEv = label('8,849 m', '#ffffff', EX + 0.5, -93, 3.6);
  const lCd = label('≈ 10.9 km', '#4fd2ff', 15, -114.5, 3.8);
  const lKola = label('12,262 m', '#ffd84a', KX - 9, -127, 4.4);

  const xsCam = new THREE.PerspectiveCamera(45, 1080 / 1920, 0.1, 2000);
  // camera keyframes: [time, cx, cy, dist, yaw]
  // [time, cx, cy, dist, yaw, elev]
  const camKeys = () => [
    [0, KX - 1, -1, 34, 0.5, 0.45],
    [E(0) - 0.2, KX - 1, -4, 30, 0.35, 0.25],
    [T(1) + 0.01, BX + 1.5, -6.2, 32, 0.3, 0.07],
    [E(1), BX + 2, -6.5, 29, 0.22, 0.05],
    [T(2) + 0.8, MX - 4, -21, 74, 0.2, 0.05],
    [E(2), MX - 3, -22, 72, 0.15, 0.05],
    [T(3) + 0.8, EX - 10, -48, 140, 0.18, 0.04],
    [E(3), EX - 9, -49, 136, 0.14, 0.04],
    [T(4) + 0.8, -4, -57, 160, 0.16, 0.04],
    [E(4), -3, -58, 156, 0.12, 0.04],
    [T(5) + 1.0, 0, -63, 186, 0.12, 0.04],
    [E(5) + 0.3, 0, -63, 184, 0.08, 0.04],
  ];
  let keys = null;
  function camAt(t) {
    keys = keys || camKeys();
    let i = 0; while (i < keys.length - 1 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
    const k = a === b ? 0 : kit.easeInOut((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
    return a.map((v, j) => kit.lerp(v, b[j], kit.clamp(k)));
  }

  function updateXS(t, seg) {
    const [, cx, cy, d, yaw, elev] = camAt(t);
    xsCam.position.set(cx + Math.sin(yaw) * d, cy + d * elev, Math.cos(yaw) * d);
    xsCam.lookAt(cx, cy, -2);

    // progressive reveals
    const burjK = seg >= 1 ? P(t, T(1) + 0.2, T(1) + 2.6) : 0;
    burj.scale.y = Math.max(0.001, burjK); burj.visible = burjK > 0;
    const mineK = seg >= 2 ? P(t, T(2) + 0.4, T(2) + 3.8) : 0;
    mine.scale.y = Math.max(0.001, mineK); mine.visible = mineK > 0;
    mineGlow.material.opacity = mineK >= 1 ? 0.9 : 0;
    const evK = seg >= 3 ? P(t, T(3) + 0.6, T(3) + 3.4) : 0;
    ev.visible = evK > 0; ev.position.y = kit.lerp(60, 0, evK);
    ev.userData.mesh.rotation.y = t * 0.15;
    cdGlow.material.opacity = seg >= 4 ? 0.6 + 0.3 * Math.sin(t * 4) : 0;
    water.material.opacity = 0.88;

    // Kola drilling
    let kd = 0;
    if (seg === 0) kd = kit.lerp(0, 6, P(t, 0.4, E(0)));
    else if (seg >= 5) kd = kit.lerp(0, -KD, P(t, T(5) + 0.3, T(5) + 3.6, (x) => x * x * (3 - 2 * x)));
    kola.visible = kd > 0.01; kola.scale.y = Math.max(0.01, kd); kola.position.y = -kd / 2;
    bit.position.y = -kd; bit.material.opacity = kd > 0.01 && (seg === 0 || seg >= 5) ? 0.9 : 0;

    // depth lines & labels
    const op = (cond, a) => (cond ? kit.clamp((t - a) / 0.5) : 0);
    burjLine.material.opacity = op(seg >= 1, T(1) + 2.4) * 0.8;
    mineLine.material.opacity = op(seg >= 2, T(2) + 3.6) * 0.8;
    evLine.material.opacity = op(seg >= 3, T(3) + 3.2) * 0.8;
    cdLine.material.opacity = op(seg >= 4, T(4) + 0.8) * 0.9;
    kolaLine.material.opacity = op(seg >= 5, T(5) + 3.5);
    lBurj.material.opacity = op(seg >= 1, T(1) + 2.4) * (seg <= 2 ? 1 : 0);
    lMine.material.opacity = op(seg >= 2, T(2) + 3.6);
    lEv.material.opacity = op(seg >= 3, T(3) + 3.2);
    lCd.material.opacity = op(seg >= 4, T(4) + 0.9);
    lKola.material.opacity = op(seg >= 5, T(5) + 3.5);
    // wide shots: make labels larger
    const big = seg >= 4 ? 1.7 : seg >= 3 ? 1.4 : 1;
        for (const [n, base] of [[lMine, 1], [lEv, 1], [lCd, 1], [lKola, 1]]) { n.scale.set(n.scale.x / (n.userData.k || 1) * big, n.scale.y / (n.userData.k || 1) * big, 1); n.userData.k = big; }
    ruler.children.forEach((c) => { if (c.isSprite) { c.visible = seg >= 2; c.scale.set(c.scale.x / (c.userData.k || 1) * big, c.scale.y / (c.userData.k || 1) * big, 1); c.userData.k = big; } });

    waterTop.position.y = 0.05 + Math.sin(t * 1.3) * 0.03;
    renderer.render(xs, xsCam);
    return kd;
  }

  // =====================================================================
  // 2) BOREHOLE SCENE (segments 6–7)
  // =====================================================================
  const bh = new THREE.Scene();
  bh.background = new THREE.Color(0x07090d);
  bh.add(new THREE.AmbientLight(0x88776a, 0.6));
  const headLamp = new THREE.PointLight(0xfff0dd, 60, 40, 1.6); bh.add(headLamp);
  const rockTex = canvasTex(512, 1024, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = kit.fbm(x / 50, y / 30, 5, 21), m = kit.fbm(x / 6, y / 6, 2, 8);
      const k = 0.45 + n * 0.7 + m * 0.15;
      const i = (y * w + x) * 4; img.data[i] = 120 * k; img.data[i + 1] = 104 * k; img.data[i + 2] = 92 * k; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.repeat.set(2, 10);
  const R_HOLE = 1.15; // 23 cm diameter → r 11.5 cm, 1 u = 10 cm
  const tunnelMat = new THREE.MeshStandardMaterial({ map: rockTex, side: THREE.BackSide, roughness: 1, emissive: 0xff4a10, emissiveIntensity: 0 });
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(R_HOLE, R_HOLE, 400, 48, 1, true), tunnelMat);
  tunnel.position.y = -200; bh.add(tunnel);
  // surface plate with hole (ring) at y = 0
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x5c534a, roughness: 0.95, map: rockTex });
  const plate = new THREE.Mesh(new THREE.RingGeometry(R_HOLE, 30, 64, 1), plateMat); plate.rotation.x = -Math.PI / 2; bh.add(plate);
  // metal cap ring (wellhead flange)
  const flange = new THREE.Mesh(new THREE.TorusGeometry(R_HOLE + 0.35, 0.3, 16, 64), new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.3 }));
  flange.rotation.x = Math.PI / 2; flange.position.y = 0.2; bh.add(flange);
  // drill pipe
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 400, 24), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.85, roughness: 0.35 }));
  bh.add(pipe);
  // dimension line across the hole (23 cm)
  const dimMat = new THREE.LineBasicMaterial({ color: 0xffd84a, linewidth: 3, transparent: true, opacity: 0, depthTest: false });
  const dim = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([V(-R_HOLE, 0.7, 0.9), V(R_HOLE, 0.7, 0.9), V(-R_HOLE, 0.7, 0.6), V(-R_HOLE, 0.7, 1.2), V(R_HOLE, 0.7, 0.6), V(R_HOLE, 0.7, 1.2)]), dimMat);
  dim.renderOrder = 20; bh.add(dim);
  const dimLbl = kit.textSprite('23 cm', { size: 0.9, color: '#ffd84a' }); dimLbl.position.set(0, 1.9, 1.9); dimLbl.material.depthTest = false; bh.add(dimLbl);
  // heat particles inside the hole
  const NH = 500; const hp = new Float32Array(NH * 3); { const r = kit.rng(77); for (let i = 0; i < NH; i++) { const a = r() * 6.283, rr = r() * R_HOLE * 0.9; hp.set([Math.cos(a) * rr, -r() * 60, Math.sin(a) * rr], i * 3); } }
  const hGeo = new THREE.BufferGeometry(); hGeo.setAttribute('position', new THREE.BufferAttribute(hp.slice(), 3));
  const heat = new THREE.Points(hGeo, new THREE.PointsMaterial({ color: 0xffa040, size: 6, sizeAttenuation: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  bh.add(heat);
  const bhCam = new THREE.PerspectiveCamera(55, 1080 / 1920, 0.05, 500);

  function updateBH(t, seg) {
    let camY, look;
    if (seg === 6) {
      const k = P(t, T(6), E(6) + 0.2, (x) => x);
      camY = kit.lerp(12, 9.5, k);
      const a = 0.15 + k * 0.35;
      bhCam.position.set(Math.sin(a) * 4.5, camY, Math.cos(a) * 4.5);
      bhCam.lookAt(0, -1.2, 0);
      pipe.visible = true; bhCam.up.set(0, 1, 0);
      pipe.position.y = -180 - (t - T(6)) * 0.8; // slowly lowering drill string
      pipe.rotation.y = t * 3;
      dimMat.opacity = W01(t, T(6) + 1.8, E(6) + 0.3, 0.4, 0.3);
      dimLbl.visible = false;
      tunnelMat.emissiveIntensity = 0; heat.material.opacity = 0; headLamp.position.set(2, 5, 4); headLamp.intensity = 70;
      plate.visible = flange.visible = true;
    } else {
      const k = P(t, T(7) - 0.1, E(7) + 0.4, (x) => x);
      camY = kit.lerp(-6, -40, k);
      bhCam.position.set(0.55, camY, 0.25);
      bhCam.lookAt(0.0, camY - 10, -0.05);
      bhCam.up.set(0, 0, -1);
      pipe.visible = false;
      const hot = P(t, T(7) + 0.3, T(7) + 2.6);
      tunnelMat.emissiveIntensity = hot * 0.32;
      tunnelMat.color.setRGB(1, kit.lerp(1, 0.6, hot), kit.lerp(1, 0.45, hot));
      headLamp.position.set(0, camY - 1, 0); headLamp.intensity = 25; headLamp.color.setRGB(1, kit.lerp(0.95, 0.6, hot), kit.lerp(0.87, 0.4, hot));
      heat.material.opacity = hot * 0.85;
      const pos = hGeo.attributes.position;
      for (let i = 0; i < NH; i++) { const y0 = hp[i * 3 + 1]; let y = y0 + (t * 5 + i * 0.37) % 60; y = ((y % 60) + 60) % 60 - 60 + camY + 2; pos.setY(i, y - 8); }
      pos.needsUpdate = true;
      dimMat.opacity = 0; dimLbl.visible = false;
      plate.visible = flange.visible = false;
    }
    renderer.render(bh, bhCam);
  }

  // =====================================================================
  // 3) EARTH CUTAWAY (segment 8)
  // =====================================================================
  const ec = new THREE.Scene();
  ec.add(kit.starfield(5000, 600, 23));
  const eSun = new THREE.DirectionalLight(0xfff2e0, 3.2); eSun.position.set(-8, 6, -10); ec.add(eSun);
  ec.add(new THREE.AmbientLight(0x50607a, 0.7));
  const eFront = new THREE.DirectionalLight(0xffffff, 1.0); eFront.position.set(-10, 4, -2); ec.add(eFront);
  const earthTex = kit.earthTexture(2048, 1024, 13);
  const cloudTex = kit.cloudTexture(1024, 512, 33);
  const RE = 10;
  const shellGeo = new THREE.SphereGeometry(RE, 128, 96, 0, Math.PI * 1.5);
  const earthG = new THREE.Group(); ec.add(earthG);
  earthG.add(new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.85, side: THREE.DoubleSide })));
  earthG.add(new THREE.Mesh(new THREE.SphereGeometry(RE * 1.008, 96, 72, 0, Math.PI * 1.5), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false })));
  // ring texture for cut faces: radii fractions (inner core 1221, outer core 3480, mantle to 6336, crust to 6371 km)
  const ringTex = canvasTex(1024, 1024, (g, w, h) => {
    const c = w / 2; const R = c;
    const layers = [[1, '#7a5a3c'], [6336 / 6371, '#d4542a'], [5600 / 6371, '#e06a2c'], [3480 / 6371, '#f2a032'], [1221 / 6371, '#fff1a8']];
    for (const [f, col] of layers) {
      const grd = g.createRadialGradient(c, c, 0, c, c, R * f);
      grd.addColorStop(0, col); grd.addColorStop(1, col);
      g.fillStyle = col; g.beginPath(); g.arc(c, c, R * f, 0, Math.PI * 2); g.fill();
    }
    // soft shading inside mantle
    const sh = g.createRadialGradient(c, c, R * 0.55, c, c, R); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(60,10,0,0.35)');
    g.fillStyle = sh; g.beginPath(); g.arc(c, c, R * 6336 / 6371, 0, Math.PI * 2); g.fill();
    const glow = g.createRadialGradient(c, c, 0, c, c, R * 0.25); glow.addColorStop(0, 'rgba(255,255,230,0.9)'); glow.addColorStop(1, 'rgba(255,255,230,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(c, c, R * 0.25, 0, Math.PI * 2); g.fill();
  });
  const faceMat = new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide });
  const face1 = new THREE.Mesh(new THREE.CircleGeometry(RE, 128, Math.PI / 2, Math.PI), faceMat); earthG.add(face1);
  const face2 = new THREE.Mesh(new THREE.CircleGeometry(RE, 128, Math.PI / 2, Math.PI), faceMat); face2.rotation.y = -Math.PI / 2; earthG.add(face2);
  // borehole marker at the top edge of the cut (north pole-ish point on the x=0/z=0 seam)
  const pin = kit.glowSprite('#ffd84a', 2.4); pin.position.set(0, RE, 0); earthG.add(pin);
  const pinLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, RE, 0), V(0, RE + 1.8, 0)]), new THREE.LineBasicMaterial({ color: 0xffd84a }));
  earthG.add(pinLine);
  const pinLbl = kit.textSprite('KOLA: 12 km DEEP', { size: 2.0, color: '#ffd84a' }); pinLbl.position.set(0, RE + 3.2, 0); earthG.add(pinLbl);
  const centerLbl = kit.textSprite('CENTER: 6,371 km', { size: 1.8, color: '#ffffff' }); centerLbl.position.set(0, 2.6, 0); earthG.add(centerLbl);
  const coreDot = kit.glowSprite('#ffffff', 1.2); earthG.add(coreDot);
  const ecCam = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.1, 2000);

  function updateEC(t) {
    const k = P(t, T(8) - 0.1, DUR, (x) => x);
    const z = kit.easeOut(P(t, T(8), T(8) + 3.2));
    const a = -2.35 + k * 0.35;
    const d = kit.lerp(16, 68, z);
    const ty = kit.lerp(RE - 1, 4.5, z);
    ecCam.position.set(Math.sin(a) * d, ty + kit.lerp(3, 6, z), Math.cos(a) * d);
    ecCam.lookAt(0, ty, 0);
    earthG.rotation.y = 0;
    pinLbl.material.opacity = 1; centerLbl.material.opacity = P(t, T(8) + 2.4, T(8) + 3.2);
    renderer.render(ec, ecCam);
  }

  // ---------- master update ----------
  return {
    update(t) {
      const seg = ctx.segAt(t);
      let kd = 0;
      if (seg <= 5) kd = updateXS(t, seg);
      else if (seg <= 7) updateBH(t, seg);
      else updateEC(t);

      let f = 0;
      for (const b of [1, 6, 8]) { const tb = T(b) - 0.12; f = Math.max(f, 1 - Math.abs(t - tb) / 0.2); }
      f = Math.max(f, 1 - t / 0.35);
      fader.style.opacity = kit.clamp(f);

      tag.set('<span class="tag">SCALE</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      if (seg === 0) H('THE DEEPEST<br>HOLE EVER DUG?', 0.3, E(0) + 0.25);
      else if (seg === 1) H('BURJ KHALIFA<br>UPSIDE DOWN', T(1) + 0.3, E(1) + 0.2);
      else if (seg === 2) H('MPONENG<br>GOLD MINE', T(2) + 0.3, E(2) + 0.2);
      else if (seg === 3) H('EVEREST<br>UPSIDE DOWN', T(3) + 0.3, E(3) + 0.2);
      else if (seg === 4) H('CHALLENGER<br>DEEP', T(4) + 0.3, E(4) + 0.2);
      else if (seg === 5) H(`${kit.fmt(Math.round(kd * 100))} m`, T(5) + 0.2, E(5) + 0.25);
      else if (seg === 6) H(`${Math.round(kit.lerp(1970, 1989, P(t, T(6) + 0.3, T(6) + 2.6)))}`, T(6) + 0.2, E(6) + 0.25);
      else if (seg === 7) H(`${Math.round(kit.lerp(20, 180, P(t, T(7) + 0.3, T(7) + 2.6)))} °C`, T(7) + 0.1, E(7) + 0.3);
      else if (seg === 8) H(t < T(8) + (E(8) - T(8)) * 0.55 ? 'LESS THAN 0.2%<br>TO THE CENTER' : 'FOLLOW FOR<br>MORE SCALE', T(8) + 0.4, DUR + 1);
      else hudTop.set(hudTop.el.__h || '', 0);

      if (seg === 5) hudSub.set('KOLA SUPERDEEP BOREHOLE', W01(t, T(5) + 0.4, E(5) + 0.25));
      else if (seg === 6) hudSub.set('DRILLING: 1970 → 1989', W01(t, T(6) + 0.4, E(6) + 0.25));
      else hudSub.set(hudSub.el.__h || '', 0);
      if (seg === 6) hudLow.set('ONLY 23 cm WIDE', W01(t, T(6) + 2.2, E(6) + 0.25));
      else hudLow.set(hudLow.el.__h || '', 0);

      let n = '';
      if (seg <= 5) n = 'Depths to scale · widths not to scale';
      else if (seg <= 7) n = 'Illustration';
      else n = 'Earth layers to scale · borehole marker enlarged';
      note.set(n, 1);
    },
  };
}
