// GTA series g001 — GTA 5 vs GTA 6: the real places behind the maps
// Real-world coastlines are drawn from approximate lon/lat outlines (no game assets).
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;
  renderer.autoClear = false;

  // ---------- geography (km, local equirectangular) ----------
  function proj(lon0, lat0) { const c = Math.cos(lat0 * Math.PI / 180) * 111.32; return (lon, lat) => [(lon - lon0) * c, (lat - lat0) * 110.57]; }
  const CA = { lon0: -117.6, lat0: 33.8, off: V(-20, 0, -640) };
  const FL = { lon0: -83.4, lat0: 27.9, off: V(40, 0, 60) };
  CA.p = proj(CA.lon0, CA.lat0); FL.p = proj(FL.lon0, FL.lat0);
  const caOutline = [[-120.65, 34.58], [-120.45, 34.45], [-119.7, 34.41], [-119.25, 34.18], [-118.8, 34.02], [-118.52, 34.04], [-118.47, 33.97], [-118.42, 33.9], [-118.39, 33.78], [-118.29, 33.71], [-118.15, 33.76], [-117.95, 33.62], [-117.72, 33.47], [-117.45, 33.27], [-117.3, 33.07], [-117.26, 32.85], [-117.2, 32.7], [-117.12, 32.53], [-114.72, 32.72], [-114.45, 33.4], [-114.6, 34.2], [-114.6, 35.1], [-120.65, 35.1]];
  const flOutline = [[-87.6, 30.27], [-86.9, 30.38], [-86.3, 30.38], [-85.8, 30.17], [-85.4, 29.75], [-84.95, 29.65], [-84.4, 29.9], [-83.95, 30.05], [-83.55, 29.75], [-83.15, 29.25], [-82.75, 28.85], [-82.82, 28.2], [-82.68, 27.75], [-82.55, 27.35], [-82.25, 26.85], [-81.95, 26.45], [-81.78, 26.1], [-81.5, 25.88], [-81.2, 25.55], [-80.95, 25.15], [-80.6, 25.2], [-80.35, 25.45], [-80.25, 25.65], [-80.14, 25.9], [-80.07, 26.4], [-80.03, 26.85], [-80.13, 27.25], [-80.37, 27.9], [-80.6, 28.45], [-80.62, 28.95], [-80.95, 29.35], [-81.22, 29.95], [-81.4, 30.4], [-81.45, 30.72], [-82.05, 30.58], [-82.2, 30.5], [-84.9, 30.7], [-85.0, 31.0], [-87.6, 31.0]];
  const keys = []; for (let i = 0; i < 22; i++) { const k = i / 21; const lon = kit.lerp(-80.38, -81.8, k), lat = 25.2 - 0.62 * Math.pow(k, 0.8) - 0.04 * Math.sin(k * 3); keys.push([lon, lat, 2.5 + 3 * Math.sin(k * 7) ** 2]); }

  const PLACES = {
    losSantos: { m: CA, ll: [-118.25, 34.05], game: 'LOS SANTOS', real: 'LOS ANGELES' },
    vinewood: { m: CA, ll: [-118.33, 34.12], game: 'VINEWOOD', real: 'HOLLYWOOD' },
    vespucci: { m: CA, ll: [-118.47, 33.985], game: 'VESPUCCI BEACH', real: 'VENICE BEACH' },
    delPerro: { m: CA, ll: [-118.497, 34.01], game: 'DEL PERRO PIER', real: 'SANTA MONICA PIER' },
    alamo: { m: CA, ll: [-115.83, 33.3], game: 'ALAMO SEA', real: 'SALTON SEA' },
    viceCity: { m: FL, ll: [-80.2, 25.77], game: 'VICE CITY', real: 'MIAMI' },
    oceanBeach: { m: FL, ll: [-80.13, 25.79], game: 'OCEAN BEACH', real: 'SOUTH BEACH' },
    grass: { m: FL, ll: [-80.85, 25.85], game: 'GRASSRIVERS', real: 'EVERGLADES' },
    keysP: { m: FL, ll: [-81.1, 24.72], game: 'LEONIDA KEYS', real: 'FLORIDA KEYS' },
  };
  const wpos = (m, ll, y = 6) => { const [x, z] = m.p(ll[0], ll[1]); return V(m.off.x + x, y, m.off.z - z); };

  // ---------- land textures ----------
  function landTexture(m, outline, kind) {
    const pts = outline.map(([lo, la]) => m.p(lo, la));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs) - 20, maxX = Math.max(...xs) + 20, minY = Math.min(...ys) - 60, maxY = Math.max(...ys) + 20;
    const W = 1024, H = Math.round(1024 * (maxY - minY) / (maxX - minX));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = kit.fbm(x / 90, y / 90, 5, kind === 'ca' ? 3 : 7), d = kit.fbm(x / 22, y / 22, 3, 11);
      let r, gg, b;
      if (kind === 'ca') { // dry hills -> desert to the east
        const desert = kit.clamp((x / W - 0.45) * 2.2);
        r = kit.lerp(118, 205, desert) + n * 50; gg = kit.lerp(122, 170, desert) + n * 35; b = kit.lerp(78, 115, desert) + n * 20;
        if (n > 0.62) { r -= 30; gg -= 20; b -= 10; }
      } else { // lush green, wetter south
        const wet = kit.clamp(1 - y / H);
        r = 60 + n * 50 + d * 20; gg = 120 + n * 60 - wet * 10; b = 60 + n * 25 + wet * 10;
      }
      const i = (y * W + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const toPx = (lo, la) => { const [px, py] = m.p(lo, la); return [(px - minX) / (maxX - minX) * W, (1 - (py - minY) / (maxY - minY)) * H]; };
    const kmPx = W / (maxX - minX);
    const blob = (lo, la, rkm, col, a = 1) => { const [x, y] = toPx(lo, la); const gr = g.createRadialGradient(x, y, 0, x, y, rkm * kmPx); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, rkm * kmPx, 0, 7); g.fill(); g.globalAlpha = 1; };
    const lake = (lo, la, rx, ry, rot) => { const [x, y] = toPx(lo, la); g.fillStyle = '#2f7fb0'; g.beginPath(); g.ellipse(x, y, rx * kmPx, ry * kmPx, rot, 0, 7); g.fill(); g.strokeStyle = '#a9e4ff'; g.lineWidth = 3; g.stroke(); };
    const city = (lo, la, rkm, seed) => {
      const r = kit.rng(seed); const [cx, cy] = toPx(lo, la);
      blob(lo, la, rkm * 1.3, 'rgba(255,190,110,0.55)');
      g.strokeStyle = 'rgba(255,230,170,0.55)'; g.lineWidth = 1.2;
      for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * rkm * kmPx; const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; const L = (4 + r() * 10) * kmPx * 0.3; g.beginPath(); if (r() > 0.5) { g.moveTo(x - L, y); g.lineTo(x + L, y); } else { g.moveTo(x, y - L); g.lineTo(x, y + L); } g.stroke(); }
      for (let i = 0; i < 400; i++) { const a = r() * 6.28, d = Math.pow(r(), 0.7) * rkm * kmPx; g.fillStyle = r() > 0.5 ? '#fff2c8' : '#ffd38a'; g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2); }
    };
    if (kind === 'ca') {
      lake(-115.83, 33.3, 17, 7, -0.65);
      city(-118.3, 34.03, 38, 5); city(-117.15, 32.75, 16, 6); city(-117.9, 33.75, 18, 7);
      // mountains (darker ridges)
      for (let i = 0; i < 3; i++) blob(-117.6 + i * 0.5, 34.25 + i * 0.05, 30, 'rgba(70,60,45,0.5)');
    } else {
      // Everglades wetlands
      for (let i = 0; i < 26; i++) { const r = kit.rng(40 + i); blob(-81.05 + (r() - 0.5) * 0.7, 25.75 + (r() - 0.5) * 0.6, 18 + r() * 14, 'rgba(110,140,70,0.7)'); }
      for (let i = 0; i < 40; i++) { const r = kit.rng(90 + i); blob(-80.95 + (r() - 0.5) * 0.8, 25.7 + (r() - 0.5) * 0.7, 3 + r() * 5, 'rgba(60,120,140,0.7)'); }
      lake(-80.83, 26.95, 26, 22, 0);
      city(-80.22, 25.85, 28, 8); city(-82.5, 27.95, 20, 9); city(-81.38, 28.54, 18, 10); city(-85.66, 30.18, 8, 11);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.repeat.set(1 / (maxX - minX), 1 / (maxY - minY)); t.offset.set(-minX / (maxX - minX), -minY / (maxY - minY));
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }

  function landMesh(m, outline, kind, depth = 5) {
    const shape = new THREE.Shape(outline.map(([lo, la]) => new THREE.Vector2(...m.p(lo, la))));
    if (kind === 'ca') { // Salton Sea as a hole is handled in texture; keep solid
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    const top = new THREE.MeshStandardMaterial({ map: landTexture(m, outline, kind), roughness: 0.9, metalness: 0 });
    const side = new THREE.MeshStandardMaterial({ color: kind === 'ca' ? 0x8a6a45 : 0x4f6a3a, roughness: 1 });
    const mesh = new THREE.Mesh(geo, [top, side]);
    mesh.position.copy(m.off);
    return mesh;
  }

  // ---------- scene ----------
  const sm = new THREE.Scene();
  sm.fog = new THREE.FogExp2(0x2a1840, 0.00045);
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.6); sun.position.set(-600, 500, -300); sm.add(sun);
  const hemi = new THREE.HemisphereLight(0xb9a0ff, 0x203040, 0.9); sm.add(hemi);
  sm.add(new THREE.AmbientLight(0xffffff, 0.25));

  // water: shader with soft ripples + gradient
  const waterU = { time: { value: 0 }, c1: { value: new THREE.Color('#0d3e5c') }, c2: { value: new THREE.Color('#1a8aa8') } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000, 1, 1), new THREE.ShaderMaterial({
    uniforms: waterU, transparent: false,
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float time; uniform vec3 c1; uniform vec3 c2; varying vec2 vW;
      void main(){ float r = sin(vW.x*0.05 + time*0.8)*sin(vW.y*0.043 - time*0.6) + 0.5*sin((vW.x+vW.y)*0.11 + time*1.3);
        float d = clamp(length(vW)/2600.0, 0.0, 1.0);
        vec3 col = mix(c2, c1, d) * (0.85 + 0.08*r);
        float grid = (1.0 - smoothstep(0.0, 1.2, abs(mod(vW.x, 100.0)-50.0) - 48.8)) + (1.0 - smoothstep(0.0, 1.2, abs(mod(vW.y, 100.0)-50.0) - 48.8));
        col += vec3(0.25,0.6,0.8)*grid*0.06*(1.0-d);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  water.rotation.x = -Math.PI / 2; sm.add(water);

  const caMesh = landMesh(CA, caOutline, 'ca'); sm.add(caMesh);
  const flMesh = landMesh(FL, flOutline, 'fl'); sm.add(flMesh);
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xd9c690, roughness: 0.9 });
  keys.forEach(([lo, la, r]) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.2, 5, 14), keyMat); k.position.copy(wpos(FL, [lo, la], 2.5)); k.scale.z = 0.6; sm.add(k); });
  // Seven-mile-bridge style line
  const bridgePts = keys.map(([lo, la]) => wpos(FL, [lo, la], 5.5));
  const bridge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(bridgePts), new THREE.LineBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.8 }));
  sm.add(bridge);

  // region glows (highlight)
  const hl = {};
  const mkHL = (key, color, size) => { const s = kit.glowSprite(color, size); s.material.opacity = 0; s.material.depthTest = false; s.position.copy(wpos(PLACES[key].m, PLACES[key].ll, 10)); sm.add(s); hl[key] = s; };
  mkHL('grass', '#7dff9a', 170); mkHL('keysP', '#5ff3ff', 120); mkHL('alamo', '#6fd0ff', 140);

  // pins
  const pins = {};
  Object.entries(PLACES).forEach(([key, pl], i) => {
    const g = new THREE.Group(); g.position.copy(wpos(pl.m, pl.ll, 6));
    const col = pl.m === CA ? 0x3fe08a : 0xff4fb8;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); stick.position.y = 0.5; g.add(stick);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), new THREE.MeshBasicMaterial({ color: col })); head.position.y = 1.05; g.add(head);
    const glow = kit.glowSprite(pl.m === CA ? '#3fe08a' : '#ff4fb8', 0.9); glow.position.y = 1.05; g.add(glow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
    const lab = kit.textSprite(pl.game, { size: 1, color: '#ffffff', font: '900 120px Montserrat, sans-serif' }); lab.userData.asp = lab.scale.x / lab.scale.y; lab.position.y = 1.55; g.add(lab);
    g.userData = { ring, lab, head }; g.visible = false; sm.add(g); pins[key] = g;
  });

  // big map titles
  const title5 = kit.textSprite('GTA 5', { size: 1, color: '#3fe08a', font: '400 140px Anton, sans-serif', stroke: '#000' });
  const title6 = kit.textSprite('GTA 6', { size: 1, color: '#ff4fb8', font: '400 140px Anton, sans-serif', stroke: '#000' });
  [title5, title6].forEach((s) => { s.userData.asp = s.scale.x / s.scale.y; sm.add(s); });

  // ---------- sky ----------
  const bg = new THREE.Scene();
  const skyU = { top: { value: new THREE.Color('#1b1a4a') }, mid: { value: new THREE.Color('#ff7a59') }, bot: { value: new THREE.Color('#ffcf7a') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0.05 ? mix(mid, top, smoothstep(0.05, 0.55, h)) : mix(bot, mid, smoothstep(-0.2, 0.05, h)); gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
      }`,
  }));
  bg.add(sky);
  const bgStars = kit.starfield(1500, 90, 3); bgStars.material.opacity = 0.5; bg.add(bgStars);
  const bgCam = new THREE.PerspectiveCamera(40, 1080 / 1920, 1, 500);

  const cam = new THREE.PerspectiveCamera(40, 1080 / 1920, 1, 20000);

  // ---------- HUD ----------
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 230, size: 88 });
  const hudSub = kit.hud(overlay, { y: 345, size: 50, color: '#ffd84a' });
  const note = kit.hud(overlay, { y: 1840, size: 30, color: 'rgba(255,255,255,.8)' });
  note.el.style.webkitTextStroke = '3px #000';
  hudTop.el.style.lineHeight = '1.05';
  // in-game -> real-life cards
  const cards = document.createElement('div');
  Object.assign(cards.style, { position: 'absolute', left: '70px', top: '1400px', width: '940px', fontFamily: 'Montserrat', fontWeight: 900 });
  overlay.appendChild(cards);
  function cardHTML(pl, accent) {
    return `<div style="display:flex;align-items:center;gap:18px;margin-bottom:18px">
      <div style="flex:1;background:${accent};color:#111;border-radius:22px;padding:14px 18px;text-align:center"><div style="font-size:22px;letter-spacing:2px;opacity:.75">IN GAME</div><div style="font-size:38px;line-height:1.05">${pl.game}</div></div>
      <div style="font-size:56px;color:#fff;-webkit-text-stroke:6px #000;paint-order:stroke fill">→</div>
      <div style="flex:1;background:rgba(10,10,20,.82);border:4px solid #fff;color:#fff;border-radius:22px;padding:12px 18px;text-align:center"><div style="font-size:22px;letter-spacing:2px;opacity:.75">REAL LIFE</div><div style="font-size:38px;line-height:1.05">${pl.real}</div></div></div>`;
  }
  let cardKey = '';
  // 2x size graphic (segment 7)
  const sizeBox = document.createElement('div');
  Object.assign(sizeBox.style, { position: 'absolute', left: '0', top: '1380px', width: '1080px', height: '400px', opacity: 0, fontFamily: 'Montserrat', fontWeight: 900, color: '#fff' });
  sizeBox.innerHTML = `<div style="position:absolute;left:230px;bottom:70px;width:180px;height:180px;background:rgba(63,224,138,.85);border:5px solid #fff;border-radius:10px"></div>
    <div style="position:absolute;left:230px;bottom:20px;width:180px;text-align:center;font-size:34px;-webkit-text-stroke:5px #000;paint-order:stroke fill">GTA 5</div>
    <div id="sq6" style="position:absolute;left:560px;bottom:70px;width:254px;height:254px;background:rgba(255,79,184,.85);border:5px solid #fff;border-radius:10px;transform-origin:bottom left"></div>
    <div style="position:absolute;left:560px;bottom:20px;width:254px;text-align:center;font-size:34px;-webkit-text-stroke:5px #000;paint-order:stroke fill">GTA 6 ≈ 2×</div>`;
  overlay.appendChild(sizeBox);
  const sq6 = sizeBox.querySelector('#sq6');

  // ---------- camera ----------
  const CA_C = V(-20, 0, -640), FL_C = V(40, 0, 60);
  const LA = wpos(CA, [-118.32, 34.04], 0), BEACH = wpos(CA, [-118.47, 33.99], 0), SALTON = wpos(CA, [-116.6, 33.55], 0);
  const MIA = wpos(FL, [-80.2, 25.8], 0), SOUTH = wpos(FL, [-80.95, 25.42], 0);
  // shot list: [target, distance, yaw, pitch]
  const shots = {
    0: (k) => [V(10, 0, -420), kit.lerp(2650, 2350, k), kit.lerp(-0.12, 0.06, k), 0.92],
    1: (k) => [LA, kit.lerp(190, 150, k), kit.lerp(0.95, 1.2, k), 0.62],
    2: (k) => [BEACH, kit.lerp(125, 105, k), kit.lerp(1.35, 1.55, k), 0.6],
    3: (k) => [SALTON, kit.lerp(700, 620, k), kit.lerp(0.25, 0.05, k), 0.8],
    4: (k) => [FL_C, kit.lerp(1650, 1450, k), kit.lerp(0.15, -0.05, k), 0.88],
    5: (k) => [MIA, kit.lerp(150, 115, k), kit.lerp(-1.25, -1.05, k), 0.62],
    6: (k) => [SOUTH, kit.lerp(420, 360, k), kit.lerp(0.15, -0.05, k), 0.85],
    7: (k) => [V(10, 0, -420), kit.lerp(2400, 2600, k), kit.lerp(0.06, -0.06, k), 0.92],
    8: (k) => [FL_C, kit.lerp(1500, 1250, k), kit.lerp(-0.3, 0.3, k), 0.8],
  };
  const TRANS = { 1: 2.2, 2: 1.4, 3: 1.6, 4: 2.4, 5: 2.2, 6: 1.6, 7: 1.8, 8: 1.6 };
  function shotAt(seg, t) { const k = P(t, T(seg), E(seg) + 0.4, (q) => q); return shots[seg](k); }
  function camState(seg, t) {
    const b = shotAt(seg, t);
    if (seg === 0) return b;
    const k = P(t, T(seg) - 0.25, T(seg) - 0.25 + TRANS[seg]);
    if (k >= 1) return b;
    const a = shotAt(seg - 1, T(seg) - 0.25);
    // arc: zoom out in the middle of a long move
    const dist = a[0].distanceTo(b[0]);
    const lD = kit.lerp(Math.log(a[1]), Math.log(b[1]), k) + Math.sin(k * Math.PI) * Math.log(1 + dist / Math.max(a[1], b[1])) * 0.6;
    return [a[0].clone().lerp(b[0], k), Math.exp(lD), kit.lerp(a[2], b[2], k), kit.lerp(a[3], b[3], k)];
  }

  const ACTIVE = { 1: ['losSantos', 'vinewood'], 2: ['vespucci', 'delPerro'], 3: ['alamo'], 5: ['viceCity', 'oceanBeach'], 6: ['grass', 'keysP'] };

  return {
    update(t) {
      const seg = ctx.segAt(t);
      waterU.time.value = t;

      // sky palette: LA golden hour -> Vice neon dusk
      const vk = P(t, T(4) - 0.4, T(4) + 1.6);
      skyU.top.value.set('#1d3a6a').lerp(new THREE.Color('#2a0f4a'), vk);
      skyU.mid.value.set('#ff9a55').lerp(new THREE.Color('#ff3f8e'), vk);
      skyU.bot.value.set('#ffd98a').lerp(new THREE.Color('#ff9a5a'), vk);
      sun.color.set('#ffd2a0').lerp(new THREE.Color('#ff9ad0'), vk * 0.5);
      waterU.c2.value.set('#1a8aa8').lerp(new THREE.Color('#1a7f9e'), vk);
      sm.fog.color.copy(skyU.mid.value).multiplyScalar(0.35);

      const [tg, D, yaw, pitch] = camState(seg, t);
      cam.position.set(tg.x + D * Math.sin(yaw) * Math.cos(pitch), tg.y + D * Math.sin(pitch), tg.z + D * Math.cos(yaw) * Math.cos(pitch));
      cam.near = Math.max(0.5, D * 0.01); cam.far = D * 20 + 4000; cam.updateProjectionMatrix();
      cam.lookAt(tg); cam.setViewOffset(1080, 1920, 0, 180, 1080, 1920);
      sm.fog.density = 0.00012 * 1200 / Math.max(300, D);

      // pins
      const act = ACTIVE[seg] || [];
      Object.entries(pins).forEach(([key, g]) => {
        const on = act.includes(key);
        const idx = act.indexOf(key);
        const k = on ? kit.easeOut(kit.clamp((t - (T(seg) + 0.5 + idx * 0.9)) / 0.6)) : 0;
        g.visible = k > 0.01;
        const s = D * 0.04 * k; g.scale.setScalar(Math.max(0.001, s));
        g.userData.lab.visible = false;
        g.userData.ring.scale.setScalar(1 + 0.5 * ((t * 1.5) % 1)); g.userData.ring.material.opacity = 1 - ((t * 1.5) % 1);
        g.userData.head.position.y = 1.05 + 0.05 * Math.sin(t * 4 + idx);
      });
      // nudge overlapping beach labels apart
      pins.delPerro.userData.lab.position.set(-0.9, 2.15, 0); pins.vespucci.userData.lab.position.set(0.7, 1.55, 0);
      pins.oceanBeach.userData.lab.position.set(0.8, 2.15, 0); pins.viceCity.userData.lab.position.set(-0.6, 1.55, 0);
      pins.vinewood.userData.lab.position.set(0, 2.15, 0);

      hl.grass.material.opacity = seg === 6 ? 0.35 * P(t, T(6) + 0.4, T(6) + 1.2) : 0;
      hl.keysP.material.opacity = seg === 6 ? 0.28 * P(t, T(6) + 1.3, T(6) + 2.1) : 0;
      hl.alamo.material.opacity = seg === 3 ? 0.55 * P(t, T(3) + 0.5, T(3) + 1.2) : 0;

      // map titles
      const tOp = seg === 0 ? P(t, 0.3, 1.0) : 0;
      const tH = D * 0.06;
      [[title5, CA_C, 0], [title6, FL_C, 1]].forEach(([s, c, i]) => {
        s.material.opacity = seg === 0 ? (i === 0 ? P(t, 0.3, 0.9) : P(t, 1.4, 2.0)) : tOp;
        s.scale.set(tH * s.userData.asp, tH, 1); s.position.copy(c).add(i === 0 ? V(-150, 40, 200) : V(-260, 40, 260));
      });

      bgCam.quaternion.copy(cam.quaternion); bgCam.setViewOffset(1080, 1920, 0, 180, 1080, 1920);
      renderer.clear(); renderer.render(bg, bgCam); renderer.clearDepth(); renderer.render(sm, cam);

      fader.style.opacity = kit.clamp(1 - t / 0.35);

      // ---------- HUD ----------
      tag.set('<span class="tag">GTA 5 vs GTA 6</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      const Sb = (s, a, b) => hudSub.set(s, W01(t, a, b, 0.3, 0.3));
      if (seg === 0) { H('THE REAL PLACES<br>BEHIND THE MAPS', 0.3, E(0) + 0.3); Sb('', 0, 0); }
      else if (seg <= 3) { H('GTA 5', T(1) - 0.1, E(3) + 0.2); Sb(seg === 3 ? 'BLAINE COUNTY' : 'LOS SANTOS = L.A.', T(seg) + 0.2, E(seg) + 0.2); hudTop.el.style.color = '#3fe08a'; }
      else if (seg <= 6) { H('GTA 6', T(4) + 0.3, E(6) + 0.2); Sb(seg === 4 ? 'LEONIDA = FLORIDA' : seg === 5 ? 'VICE CITY = MIAMI' : 'SOUTH LEONIDA', T(seg) + 0.4, E(seg) + 0.2); hudTop.el.style.color = '#ff4fb8'; }
      else if (seg === 7) { H('MAP SIZE', T(7) + 0.2, E(7) + 0.2); Sb('ROCKSTAR: ABOUT TWICE GTA 5', T(7) + 0.5, E(7) + 0.2); hudTop.el.style.color = '#fff'; }
      else { H('WHICH ONE<br>FIRST?', T(8) + 0.2, DUR + 1); Sb('FOLLOW FOR PART 2', T(8) + 1.4, DUR + 1); hudTop.el.style.color = '#fff'; }
      if (seg === 0) hudTop.el.style.color = '#fff';
      hudSub.el.style.top = (seg === 8 ? 430 : 345) + 'px';

      // cards
      const key = act.join(',') + ':' + seg;
      if (key !== cardKey) { cardKey = key; cards.innerHTML = act.map((k) => cardHTML(PLACES[k], PLACES[k].m === CA ? '#3fe08a' : '#ff4fb8')).join(''); }
      [...cards.children].forEach((c, i) => { const a = T(seg) + 0.5 + i * 0.9; c.style.opacity = W01(t, a, E(seg) + 0.15, 0.3, 0.25); c.style.transform = `translateX(${(1 - P(t, a, a + 0.4)) * -60}px)`; });
      if (seg === 4) { cards.innerHTML = ''; cardKey = ''; }

      // size squares
      const sk = seg === 7 ? W01(t, T(7) + 0.6, E(7) + 0.2, 0.3, 0.3) : 0;
      sizeBox.style.opacity = sk;
      sq6.style.transform = `scale(${kit.lerp(180 / 254, 1, P(t, T(7) + 1.0, T(7) + 2.2))})`;

      let n = 'Unofficial fan comparison · real-world maps, not game maps';
      if (seg === 7) n = 'Per Rockstar via Game Informer · exact size not published';
      note.set(n, 1);
    },
  };
}
