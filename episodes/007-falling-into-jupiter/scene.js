// Episode 007 — What if you fell into Jupiter? (what if)
// Three acts: space approach (0–2) → cloud-deck descent (3–4) → interior cutaway (5–8).
export default async function (ctx) {
  const { THREE, kit, renderer, timeline, overlay, fader } = ctx;
  const S = timeline.segments;
  const T = (i) => S[i].start, E = (i) => S[i].end;
  const P = kit.prog, W01 = kit.window01;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const DUR = timeline.duration;
  const words = timeline.words || [];
  const wordAt = (seg, re, frac) => { const w = words.find((w) => w.start >= S[seg].start - 0.01 && w.start < S[seg].end && re.test(w.text)); return w ? w.start : S[seg].start + (S[seg].end - S[seg].start) * frac; };
  const SILENT = wordAt(4, /^silent/i, 0.85);
  const REACH = wordAt(8, /^Follow/i, 0.62);
  renderer.autoClear = false;
  const R = 10;

  // ---------- shared GLSL ----------
  const NOISE = `
    float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
    float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*n3(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; } return s; }`;

  // Jupiter surface (bands + Great Red Spot), lit by ldir in world space
  const jupVS = `varying vec3 vP; varying vec3 vWN; varying vec3 vWP;
    void main(){ vP = position; vWN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vWP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
  const jupFS = `uniform float time; uniform vec3 ldir; uniform float amb;
    varying vec3 vP; varying vec3 vWN; varying vec3 vWP;
    ${NOISE}
    void main(){
      vec3 p = normalize(vP);
      float lat = p.y; float lon = atan(p.z, p.x);
      float turb = fbm(p*vec3(3.0, 9.0, 3.0) + vec3(time*0.03, 0.0, 0.0));
      float l = lat + 0.05*(turb-0.5) + 0.012*sin(lon*7.0 + lat*30.0 + time*0.2);
      float streak = fbm(p*vec3(2.5, 34.0, 2.5) + vec3(0.0, 0.0, time*0.02));
      float s1 = 0.5 + 0.5*(0.6*sin(l*21.0 + 0.6) + 0.4*sin(l*37.0 + 1.7*sin(l*5.0)));
      float s2 = 0.5 + 0.5*sin(l*67.0 + 2.1);
      vec3 cream = vec3(0.95,0.89,0.78), tanc = vec3(0.80,0.60,0.42), brown = vec3(0.56,0.36,0.24), rust = vec3(0.72,0.42,0.26);
      vec3 col = mix(brown, cream, smoothstep(0.32, 0.72, s1));
      col = mix(col, tanc, s2*0.35);
      col = mix(col, rust, smoothstep(0.55, 0.8, streak)*0.45);
      col *= 0.78 + 0.44*streak;
      col = mix(col, vec3(0.97,0.93,0.85), smoothstep(0.08,0.0,abs(lat-0.02))*0.0);
      col = mix(col, vec3(0.50,0.47,0.46), smoothstep(0.62, 0.93, abs(lat)));
      // Great Red Spot
      float dl = lon - 0.9; dl = mod(dl + 3.14159, 6.28318) - 3.14159;
      vec2 g = vec2(dl/0.20, (lat + 0.37)/0.075);
      float d = length(g);
      float sw = fbm(vec3(g*1.4 + vec2(sin(d*3.0 - time*0.6), cos(d*3.0 - time*0.6)), 7.0));
      col = mix(col, mix(vec3(0.80,0.36,0.22), vec3(0.93,0.62,0.45), sw), smoothstep(1.05, 0.55, d));
      col = mix(col, cream*0.95, smoothstep(0.08, 0.0, abs(d-1.1))*0.6);
      float diff = max(dot(normalize(vWN), normalize(ldir)), 0.0);
      vec3 V = normalize(cameraPosition - vWP);
      float mu = max(dot(normalize(vWN), V), 0.0);
      col *= amb + 1.08*pow(diff, 0.85);
      col *= 0.55 + 0.45*pow(mu, 0.35);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const jupUniforms = [];
  function jupiterMat(ldir, amb = 0.05) {
    const u = { time: { value: 0 }, ldir: { value: ldir.clone().normalize() }, amb: { value: amb } };
    jupUniforms.push(u);
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: jupVS, fragmentShader: jupFS });
  }
  function label(scene, txt, color, h, font = '900 120px Montserrat, sans-serif') {
    const s = kit.textSprite(txt, { size: h, color, font }); s.material.opacity = 0; scene.add(s); return s;
  }

  // =====================================================================
  // ACT 1 — space
  // =====================================================================
  const sA = new THREE.Scene();
  const starsA = kit.starfield(6000, 600, 77); sA.add(starsA);
  const LA = V(0.85, 0.3, 0.45);
  const jupA = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), jupiterMat(LA, 0.05));
  jupA.rotation.z = 0.05; sA.add(jupA);
  const atmA = kit.atmosphere(R * 1.025, 0xffcf9a, 2.6, 1.0); sA.add(atmA);
  // the "surface?" shell that dissolves in segment 1
  const shellGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(R * 1.004, 7));
  const shell = new THREE.LineSegments(shellGeo, new THREE.LineBasicMaterial({ color: 0x9fe2ff, transparent: true, opacity: 0, depthWrite: false }));
  sA.add(shell);
  // "you": a small glowing faller with a heat trail
  const you = new THREE.Group(); sA.add(you);
  const youCore = kit.glowSprite('#ffffff', 1); you.add(youCore);
  const youGlow = kit.glowSprite('#ff9a3c', 1); you.add(youGlow);
  const TRAIL = 26;
  const trail = []; for (let i = 0; i < TRAIL; i++) { const s = kit.glowSprite(i < 6 ? '#ffd07a' : '#ff6a2a', 1); s.material.opacity = 0; sA.add(s); trail.push(s); }
  const youLab = label(sA, 'YOU', '#ffd84a', 1);
  const camA = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 3000);

  // =====================================================================
  // ACT 2 — descent through the cloud decks
  // =====================================================================
  const sB = new THREE.Scene();
  const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bot; varying vec3 vD; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-0.7, 0.5, vD.y)), 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  sB.add(sky);
  const cloudFS = `uniform vec3 c1; uniform vec3 c2; uniform vec3 fogc; uniform float time; uniform float seed; uniform float op; uniform float cover;
    varying vec3 vW;
    ${NOISE}
    void main(){
      vec2 q = vW.xz*0.03;
      float n = fbm(vec3(q + vec2(time*0.015, 0.0), seed));
      float m = fbm(vec3(q*2.7 + vec2(5.0 - time*0.02, 1.0), seed + 3.0));
      float a = smoothstep(cover, cover + 0.16, n*0.78 + m*0.32);
      vec3 col = mix(c2, c1, smoothstep(0.3, 0.75, m)) * (0.75 + 0.5*smoothstep(cover, cover+0.4, n*0.78+m*0.32));
      float d = length(vW - cameraPosition);
      col = mix(col, fogc, 1.0 - exp(-d*0.006));
      float near = smoothstep(0.6, 3.5, abs(vW.y - cameraPosition.y));
      gl_FragColor = vec4(col, a*op*near*(1.0 - smoothstep(170.0, 230.0, d)));
      #include <colorspace_fragment>
    }`;
  const cloudVS = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
  const DECKS = [
    // name, y, light colour, dark colour, cover threshold
    { y: 0, c1: '#fbf3e2', c2: '#c9b49a', cover: 0.36, n: 3, name: 'AMMONIA ICE CLOUDS' },
    { y: -26, c1: '#e0a874', c2: '#8a4f2c', cover: 0.38, n: 3, name: 'AMMONIUM HYDROSULFIDE CLOUDS' },
    { y: -52, c1: '#dfe6ee', c2: '#7d8c99', cover: 0.40, n: 3, name: 'WATER CLOUDS' },
  ];
  const cloudU = [];
  DECKS.forEach((d, di) => {
    for (let k = 0; k < d.n; k++) {
      const u = { c1: { value: new THREE.Color(d.c1) }, c2: { value: new THREE.Color(d.c2) }, fogc: { value: new THREE.Color() }, time: { value: 0 }, seed: { value: di * 11.3 + k * 3.7 }, op: { value: 1 - k * 0.2 }, cover: { value: d.cover + k * 0.04 } };
      cloudU.push(u);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.ShaderMaterial({ uniforms: u, vertexShader: cloudVS, fragmentShader: cloudFS, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.y = d.y - k * 2.6; sB.add(m);
    }
  });
  // speed streaks around the faller
  const NST = 260, stBase = [];
  const stPos = new Float32Array(NST * 6);
  { const r = kit.rng(5); for (let i = 0; i < NST; i++) stBase.push([(r() - 0.5) * 50, r() * 80, (r() - 0.5) * 40 - 4, 0.8 + r() * 2.5]); }
  const stGeo = new THREE.BufferGeometry(); stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  const streaks = new THREE.LineSegments(stGeo, new THREE.LineBasicMaterial({ color: 0xffe2bd, transparent: true, opacity: 0.35, depthWrite: false }));
  sB.add(streaks);
  // the faller (capsule + plasma)
  const fall = new THREE.Group(); fall.scale.setScalar(0.6); sB.add(fall);
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.9, 8, 24), new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.6, roughness: 0.35 }));
  fall.add(cap);
  const plasma = kit.glowSprite('#ff8a2a', 4.2); plasma.position.y = -0.9; fall.add(plasma);
  const plasmaCore = kit.glowSprite('#fff4d0', 1.6); plasmaCore.position.y = -0.8; fall.add(plasmaCore);
  const wake = []; for (let i = 0; i < 10; i++) { const s = kit.glowSprite('#ffb060', 1.6 - i * 0.1); s.position.y = 0.9 + i * 0.75; s.material.opacity = 0.35 * (1 - i / 10); fall.add(s); wake.push(s); }
  const fallLab = label(sB, 'YOU', '#ffd84a', 0.7);
  sB.add(new THREE.HemisphereLight(0xfff0dd, 0x553322, 1.2));
  const dl = new THREE.DirectionalLight(0xffffff, 2.0); dl.position.set(5, 10, 8); sB.add(dl);
  const deckLabs = DECKS.map((d) => label(sB, d.name, '#ffffff', 1.3));
  const camB = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.1, 1000);

  // =====================================================================
  // ACT 3 — interior cutaway (layer radii as fractions of the radius)
  // =====================================================================
  const RL = { liquid: 1 - 1600 / 69911, metal: 0.67, core: 0.2 };
  const sC = new THREE.Scene();
  const starsC = kit.starfield(5000, 600, 13); sC.add(starsC);
  const cut = new THREE.Group(); sC.add(cut);
  const LC = V(-0.75, 0.55, -0.35);
  const shellC = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120, 0, Math.PI * 1.5), jupiterMat(LC, 0.12));
  cut.add(shellC);
  const faceU = { time: { value: 0 }, hl: { value: new THREE.Vector4(0, 0, 0, 0) }, hlOn: { value: 0 }, R: { value: R }, rl: { value: new THREE.Vector3(RL.liquid, RL.metal, RL.core) } };
  const faceFS = `uniform float time; uniform vec4 hl; uniform float hlOn; uniform float R; uniform vec3 rl;
    varying vec3 vP;
    ${NOISE}
    void main(){
      float r = length(vP.xy)/R;
      vec2 q = vP.xy/R;
      float n = fbm(vec3(q*7.0, time*0.15));
      float swirl = fbm(vec3(q*3.0 + vec2(sin(r*20.0 - time*0.5), cos(r*17.0 + time*0.4))*0.15, 4.0 + time*0.05));
      vec3 atm = vec3(0.93, 0.80, 0.62);
      vec3 liq = mix(vec3(1.00, 0.55, 0.16), vec3(0.45, 0.13, 0.06), smoothstep(rl.y, rl.x, r));
      vec3 met = mix(vec3(0.55, 0.75, 1.00), vec3(0.16, 0.30, 0.78), smoothstep(rl.z, rl.y, r));
      met += vec3(0.25, 0.35, 0.6) * pow(swirl, 3.0) * 1.6;
      vec3 core = mix(vec3(1.6, 1.45, 1.1), vec3(1.0, 0.75, 0.45), smoothstep(0.0, rl.z*1.3, r));
      vec3 col = atm;
      col = mix(col, liq, smoothstep(rl.x + 0.004, rl.x - 0.004, r));
      col = mix(col, met, smoothstep(rl.y + 0.02, rl.y - 0.02, r));
      col = mix(col, core, smoothstep(rl.z + 0.07, rl.z - 0.05, r));
      col *= 0.82 + 0.36*n;
      float w0 = step(rl.x, r), w1 = step(rl.y, r)*(1.0 - w0), w3 = 1.0 - step(rl.z, r), w2 = 1.0 - w0 - w1 - w3;
      float h = dot(vec4(w0, w1, w2, w3), hl);
      col *= 1.0 - 0.6*hlOn*(1.0 - h);
      col *= 1.0 + 0.45*h;
      float edge = smoothstep(0.006, 0.0, abs(r - rl.y)) + smoothstep(0.006, 0.0, abs(r - rl.z));
      col = mix(col, vec3(1.0), edge*0.35);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const faceMat = new THREE.ShaderMaterial({ uniforms: faceU, side: THREE.DoubleSide, vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`, fragmentShader: faceFS });
  const faceGeo = new THREE.CircleGeometry(R * 0.999, 256, Math.PI / 2, Math.PI);
  const faceA = new THREE.Mesh(faceGeo, faceMat); cut.add(faceA); // plane z=0, x<0
  const faceB = new THREE.Mesh(faceGeo, faceMat); faceB.rotation.y = -Math.PI / 2; cut.add(faceB); // plane x=0, z<0
  const coreGlow = kit.glowSprite('#ffe2b0', R * 0.7); coreGlow.material.opacity = 0; coreGlow.material.depthTest = false; coreGlow.renderOrder = 5; coreGlow.position.set(-0.6, 0, -0.6); cut.add(coreGlow);
  // marker path on face A, 30° above the equator
  const MA = (30 * Math.PI) / 180;
  const markPos = (r) => V(-Math.cos(MA) * r * R, Math.sin(MA) * r * R, -0.12);
  const mk = new THREE.Group(); cut.add(mk);
  const mkGlow = kit.glowSprite('#ffffff', 1.4); mk.add(mkGlow);
  const mkHalo = kit.glowSprite('#ffd84a', 3.2); mk.add(mkHalo);
  const mkLab = label(sC, 'YOU', '#ffd84a', 0.9);
  const burst = kit.glowSprite('#ffb070', 1); burst.material.opacity = 0; cut.add(burst);
  // layer labels on face B (below the equator)
  const LLAB = [
    { t: 'LIQUID HYDROGEN', p: [-5.6, -7.0], c: '#ffd0a0' },
    { t: 'METALLIC HYDROGEN', p: [-4.2, -2.9], c: '#d8e6ff' },
    { t: 'CORE?', p: [-1.0, -0.2], c: '#fff1c8' },
  ].map((o) => { const s = label(sC, o.t, o.c, 0.62); s.userData = o; s.renderOrder = 20; s.center.set(0.5, 0.5); return s; });
  // depth tick line for 1,600 km (segment 5)
  const camC = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 3000);

  // =====================================================================
  // DOM HUD
  // =====================================================================
  const tag = kit.hud(overlay, { y: 120, size: 46 });
  const hudTop = kit.hud(overlay, { y: 230, size: 88 });
  const hudSub = kit.hud(overlay, { y: 345, size: 48, color: '#ffd84a' });
  hudTop.el.style.lineHeight = '1.05';
  const note = kit.hud(overlay, { y: 1840, size: 28, color: 'rgba(255,255,255,.78)' });
  note.el.style.webkitTextStroke = '3px #000';
  const flash = document.createElement('div');
  Object.assign(flash.style, { position: 'absolute', inset: '0', background: '#fff4e0', opacity: 0 });
  overlay.insertBefore(flash, overlay.firstChild.nextSibling);

  const panelCSS = { position: 'absolute', left: '90px', width: '900px', top: '1470px', fontFamily: 'Montserrat', fontWeight: 900, color: '#fff', opacity: 0, background: 'rgba(8,10,20,.62)', border: '3px solid rgba(255,255,255,.18)', borderRadius: '28px', padding: '22px 30px', boxSizing: 'border-box' };
  const st = 'style="-webkit-text-stroke:0"';
  // gauges for the descent
  const gauge = document.createElement('div'); Object.assign(gauge.style, panelCSS);
  gauge.innerHTML = `<div style="display:flex;justify-content:space-between;text-align:center">
    ${['DEPTH', 'PRESSURE', 'TEMP'].map((k, i) => `<div style="width:33%"><div style="-webkit-text-stroke:0;font-size:30px;letter-spacing:3px;color:rgba(255,255,255,.7)">${k}</div><div class="gv" style="font-size:58px;color:${i === 2 ? '#8fd3ff' : '#fff'};margin-top:4px">0</div></div>`).join('')}
    </div>
    <div style="display:flex;align-items:center;margin-top:16px;gap:18px"><div class="sl" style="font-size:30px;letter-spacing:1px;color:#3fe08a;width:330px;white-space:nowrap">● SIGNAL</div>
      <svg width="480" height="56" viewBox="0 0 560 56"><polyline class="wave" fill="none" stroke="#3fe08a" stroke-width="4" points=""/></svg></div>`;
  overlay.appendChild(gauge);
  const gv = [...gauge.querySelectorAll('.gv')], wave = gauge.querySelector('.wave'), sl = gauge.querySelector('.sl');
  // speed panel (seg 2)
  const speed = document.createElement('div'); Object.assign(speed.style, panelCSS, { textAlign: 'center' });
  speed.innerHTML = `<div style="-webkit-text-stroke:0;font-size:34px;letter-spacing:3px;color:rgba(255,255,255,.7)">ENTRY SPEED</div><div class="sv" style="font-size:96px;color:#ffd84a;line-height:1.1">0</div><div style="-webkit-text-stroke:0;font-size:32px;color:rgba(255,255,255,.85)">KM/H · LIKE NASA'S GALILEO PROBE</div>`;
  overlay.appendChild(speed);
  const sv = speed.querySelector('.sv');
  // info panel for the cutaway
  const info = document.createElement('div'); Object.assign(info.style, panelCSS);
  overlay.appendChild(info);
  const setInfo = (html) => { if (info.__h !== html) { info.innerHTML = html; info.__h = html; } };
  const bar = (name, val, w, c) => `<div style="margin:8px 0 14px"><div style="-webkit-text-stroke:0;font-size:34px;display:flex;justify-content:space-between"><span>${name}</span><span style="color:${c}">${val}</span></div>
    <div style="height:30px;border-radius:15px;background:rgba(255,255,255,.12);margin-top:8px"><div style="height:30px;width:${w}px;border-radius:15px;background:${c};box-shadow:0 0 18px ${c}"></div></div></div>`;

  // =====================================================================
  // camera helpers
  // =====================================================================
  function orbitCam(cam, tg, D, yaw, pitch, off) {
    cam.position.set(tg.x + D * Math.sin(yaw) * Math.cos(pitch), tg.y + D * Math.sin(pitch), tg.z + D * Math.cos(yaw) * Math.cos(pitch));
    cam.lookAt(tg); cam.setViewOffset(1080, 1920, 0, off, 1080, 1920); cam.updateProjectionMatrix();
  }
  const camUp = (cam) => V(0, 1, 0).applyQuaternion(cam.quaternion);
  const camRight = (cam) => V(1, 0, 0).applyQuaternion(cam.quaternion);

  // entry path (segment 2): from high above toward a point on the limb
  const HIT = V(0.42, 0.62, 0.66).normalize().multiplyScalar(R * 1.01);
  const ENTRY0 = HIT.clone().add(V(14, 16, 2));
  const entryAt = (k) => ENTRY0.clone().lerp(HIT, k);

  return {
    update(t) {
      const seg = ctx.segAt(t);
      jupUniforms.forEach((u) => (u.time.value = t));
      cloudU.forEach((u) => (u.time.value = t));
      faceU.time.value = t;
      jupA.rotation.y = 0.35 + t * 0.012;
      shellC.rotation.y = 0;
      renderer.clear();

      // ------------------------------------------------ ACT 1
      if (seg <= 2) {
        let off = 170;
        if (seg <= 1) {
          const k = P(t, 0, E(1), (q) => q);
          const D = kit.lerp(92, 60, kit.easeOut(P(t, 0, T(1) + 1.5, (q) => q)));
          const yaw = kit.lerp(-0.05, 0.22, k);
          orbitCam(camA, V(0, 0, 0), D, yaw, 0.06, off);
          // faller dives from near the camera toward the planet
          const fk = P(t, 0, E(1) + 0.5, (q) => q * (0.6 + 0.4 * q));
          const start = camA.position.clone().add(camRight(camA).multiplyScalar(1.0)).add(camUp(camA).multiplyScalar(-1.2)).add(camA.position.clone().normalize().multiplyScalar(-14));
          const end = V(0.15, 0.3, 1).normalize().multiplyScalar(R * 1.02);
          you.position.copy(start.lerp(end, fk));
          const sz = 0.9 * (1 - fk * 0.5);
          youCore.scale.setScalar(sz * 0.7); youGlow.scale.setScalar(sz * 3);
          trail.forEach((s) => (s.material.opacity = 0));
          youLab.material.opacity = W01(t, 0.4, E(1) - 0.2, 0.4, 0.4);
          { const dd = you.position.distanceTo(camA.position) * 0.06; youLab.position.copy(you.position).addScaledVector(camRight(camA), -dd).addScaledVector(camUp(camA), dd * 0.25); }
          { const h = you.position.distanceTo(camA.position) * 0.035; youLab.scale.set(youLab.scale.x / youLab.scale.y * h, h, 1); }
          // "surface?" shell
          const sk = seg === 1 ? W01(t, T(1) + 0.3, T(1) + 2.6, 0.5, 1.0) : 0;
          const flick = seg === 1 && t > T(1) + 1.6 ? 0.55 + 0.45 * Math.sin(t * 40) : 1;
          shell.material.opacity = sk * 0.55 * flick;
          shell.scale.setScalar(1 + (seg === 1 ? P(t, T(1) + 1.6, T(1) + 2.6) * 0.04 : 0));
          shell.rotation.y = t * 0.05;
          atmA.visible = true;
        } else {
          // seg 2 — fireball entry near the limb
          const k = P(t, T(2), E(2), (q) => q);
          const tg = HIT.clone().multiplyScalar(1.12).add(V(2, 2.5, 0));
          orbitCam(camA, tg, kit.lerp(36, 31, k), 0.75 + 0.1 * k, 0.15, 60);
          const ek = P(t, T(2) + 0.2, E(2) - 0.1, (q) => q * q * (1.4 - 0.4 * q));
          const pos = entryAt(ek);
          you.position.copy(pos);
          youCore.scale.setScalar(0.5 + ek * 0.6); youGlow.scale.setScalar(1.8 + ek * 3.2);
          trail.forEach((s, i) => {
            const kk = Math.max(0, ek - (i + 1) * 0.012);
            s.position.copy(entryAt(kk));
            const f = 1 - i / TRAIL;
            s.scale.setScalar((0.5 + ek * 2.2) * f + 0.2);
            s.material.opacity = ek > 0.02 ? 0.75 * f * Math.min(1, ek * 4) : 0;
          });
          youLab.material.opacity = W01(t, T(2) + 0.3, E(2) - 0.8, 0.3, 0.3);
          youLab.position.copy(pos).addScaledVector(camRight(camA), -1.8).addScaledVector(camUp(camA), 0.9);
          youLab.scale.set(youLab.scale.x / youLab.scale.y * 0.9, 0.9, 1);
          shell.material.opacity = 0;
        }
        starsA.position.copy(camA.position);
        renderer.render(sA, camA);
      }

      // ------------------------------------------------ ACT 2
      if (seg === 3 || seg === 4) {
        let y;
        if (seg === 3) y = kit.lerp(30, 4, P(t, T(3), E(3), kit.easeOut));
        else y = kit.lerp(4, -96, P(t, T(4), E(4) + 0.3, (q) => Math.pow(q, 1.35)));
        const deep = kit.clamp(-y / 90);
        const top = new THREE.Color('#1a2340').lerp(new THREE.Color('#7a5a3a'), kit.clamp((30 - y) / 40)).lerp(new THREE.Color('#2a1208'), deep);
        const bot = new THREE.Color('#c9a27a').lerp(new THREE.Color('#5a2a14'), deep).lerp(new THREE.Color('#1a0904'), kit.clamp((-y - 50) / 50));
        skyU.top.value.copy(top); skyU.bot.value.copy(bot);
        const fogc = bot.clone().lerp(top, 0.35);
        cloudU.forEach((u) => u.fogc.value.copy(fogc));
        const fy = y - 4;
        const sway = Math.sin(t * 1.3) * 0.5;
        fall.position.set(sway, fy, 0); fall.rotation.z = Math.sin(t * 2.1) * 0.12;
        camB.position.set(2.5, y + 0.5, 10);
        camB.lookAt(V(0, y - 7, -2)); camB.setViewOffset(1080, 1920, 0, 80, 1080, 1920); camB.updateProjectionMatrix();
        const heat = seg === 3 ? 0.6 : kit.lerp(0.6, 1.4, P(t, T(4), SILENT));
        plasma.scale.setScalar(4.2 * heat); plasma.material.opacity = 0.85;
        plasmaCore.scale.setScalar(1.6 * heat);
        fallLab.material.opacity = W01(t, T(3) + 0.3, E(4), 0.3, 0.3) * 0.95;
        fallLab.position.copy(fall.position).add(V(1.6, 0.2, 0));
        // streaks
        const spd = seg === 3 ? 22 : kit.lerp(22, 60, P(t, T(4), E(4)));
        stBase.forEach((b, i) => {
          const yy = y - 40 + ((b[1] + t * spd) % 80);
          stPos.set([b[0], yy, b[2], b[0], yy + b[3] * (spd / 22), b[2]], i * 6);
        });
        stGeo.attributes.position.needsUpdate = true;
        streaks.material.opacity = 0.32;
        // deck labels as each deck is approached
        deckLabs.forEach((l, i) => {
          const d = DECKS[i].y;
          const vis = 0;
          l.material.opacity = vis * (i === 0 ? W01(t, T(3) + 0.8, E(4), 0.5, 0.5) : 1);
          l.position.set(-9, d + 0.8, -14);
          l.scale.set(l.scale.x / l.scale.y * 1.6, 1.6, 1);
        });
        renderer.render(sB, camB);
      }

      // ------------------------------------------------ ACT 3
      if (seg >= 5) {
        const base = { tg: V(0, 0, 0), D: 70, yaw: Math.PI + 0.55 + 0.04 * Math.sin(t * 0.2), pitch: 0.22, off: 190 };
        let c = base;
        const near = { tg: markPos(RL.liquid).add(V(0.6, -0.6, 0)), D: 9.5, yaw: Math.PI + 0.3, pitch: 0.12, off: 120 };
        const lerpC = (a, b, k) => ({ tg: a.tg.clone().lerp(b.tg, k), D: Math.exp(kit.lerp(Math.log(a.D), Math.log(b.D), k)), yaw: kit.lerp(a.yaw, b.yaw, k), pitch: kit.lerp(a.pitch, b.pitch, k), off: kit.lerp(a.off, b.off, k) });
        if (seg === 5) {
          const kin = P(t, T(5), T(5) + 1.4); const kout = P(t, E(5) - 1.6, E(5) + 0.2);
          c = lerpC(lerpC(base, near, kin), base, kout);
          c.D *= 1 - 0.04 * P(t, T(5) + 1.4, E(5) - 1.6, (q) => q);
        } else if (seg === 6) {
          c = { ...base, yaw: base.yaw + 0.12 * P(t, T(6), E(6), (q) => q) };
        } else if (seg === 7) {
          c = lerpC({ ...base, yaw: base.yaw + 0.12 }, { tg: V(-1.5, -1.0, 0), D: 60, yaw: base.yaw + 0.1, pitch: 0.2, off: 170 }, P(t, T(7), T(7) + 2.5));
        } else {
          c = lerpC({ tg: V(-1.5, -1.0, 0), D: 60, yaw: base.yaw + 0.1, pitch: 0.2, off: 170 }, { tg: V(0, 0, 0), D: 78, yaw: base.yaw - 0.4, pitch: 0.2, off: 200 }, P(t, T(8) + 0.3, E(8)));
        }
        orbitCam(camC, c.tg, c.D, c.yaw, c.pitch, c.off);
        // highlights
        const hl = faceU.hl.value; hl.set(0, 0, 0, 0);
        let hlOn = 0;
        if (seg === 5) { hl.y = P(t, T(5) + 1.5, T(5) + 2.4); hlOn = hl.y * 0.6; }
        if (seg === 6) { hl.z = P(t, T(6) + 0.6, T(6) + 1.6); hlOn = hl.z; }
        if (seg === 7) { hl.w = P(t, T(7) + 0.3, T(7) + 1.2); hlOn = hl.w; }
        if (seg === 8) { hlOn = 1 - P(t, T(8), T(8) + 1.0); hl.w = hlOn; }
        faceU.hlOn.value = hlOn;
        coreGlow.material.opacity = (seg === 7 ? P(t, T(7) + 0.3, T(7) + 1.4) : seg === 8 ? 1 - P(t, T(8), T(8) + 1.2) : 0) * (0.55 + 0.1 * Math.sin(t * 6));
        // marker depth
        let r = 1.0;
        if (seg === 5) r = kit.lerp(1.0, RL.liquid, P(t, T(5) + 0.4, T(5) + 2.0));
        if (seg === 6) r = kit.lerp(RL.liquid, RL.metal, P(t, T(6) + 0.2, T(6) + 2.6));
        if (seg >= 7) r = kit.lerp(RL.metal, 0.5, P(t, T(7), REACH - 0.4, (q) => q));
        mk.position.copy(markPos(r));
        const dead = seg === 8 ? P(t, REACH - 0.6, REACH + 0.1) : 0;
        const ms = c.D / 60;
        mkGlow.scale.setScalar(1.4 * ms); mkHalo.scale.setScalar(3.6 * ms * (1 + 0.15 * Math.sin(t * 8)));
        mkGlow.material.opacity = mkHalo.material.opacity = 1 - dead;
        burst.position.copy(mk.position);
        const bk = seg === 8 ? kit.clamp((t - (REACH - 0.6)) / 0.9) : 0;
        burst.scale.setScalar(1 + bk * 7); burst.material.opacity = bk > 0 && bk < 1 ? (1 - bk) * 0.9 : 0;
        const up = camUp(camC), rt = camRight(camC);
        mkLab.material.opacity = (1 - dead) * W01(t, T(5) + 0.3, DUR + 1, 0.3, 0.3);
        mkLab.position.copy(mk.position).addScaledVector(rt, 2.2 * ms).addScaledVector(up, 0.9 * ms);
        mkLab.scale.set(mkLab.scale.x / mkLab.scale.y * 1.1 * ms, 1.1 * ms, 1);
        // layer labels
        LLAB.forEach((l, i) => {
          const o = l.userData;
          l.position.set(o.p[0], o.p[1], -0.4);
          let op = 0;
          if (seg === 6) op = i <= 1 ? P(t, T(6) + 0.8 + i * 0.4, T(6) + 1.4 + i * 0.4) : 0;
          if (seg === 7) op = 1;
          if (seg === 8) op = 1 - P(t, T(8) + 0.2, T(8) + 1.0);
          l.material.opacity = op;
          const hgt = 1.35 * (c.D / 70);
          l.scale.set(l.scale.x / l.scale.y * hgt, hgt, 1);
        });
        starsC.position.copy(camC.position);
        renderer.render(sC, camC);
      }

      // ------------------------------------------------ transitions
      let f = 1 - t / 0.35;
      for (const cpt of [T(2), T(5)]) f = Math.max(f, 1 - Math.abs(t - (cpt - 0.04)) / 0.2);
      fader.style.opacity = kit.clamp(f);
      flash.style.opacity = kit.clamp(1 - Math.abs(t - (T(3) - 0.02)) / 0.3) * 0.95;

      // ------------------------------------------------ HUD
      tag.set('<span class="tag">WHAT IF…</span>', 1);
      const H = (s, a, b) => hudTop.set(s, W01(t, a, b, 0.3, 0.3));
      const Sb = (s, a, b) => hudSub.set(s, W01(t, a, b, 0.3, 0.3));
      hudTop.el.style.top = '230px'; hudSub.el.style.top = '345px';
      if (seg === 0) { H('YOU FELL INTO<br>JUPITER?', 0.25, E(0) + 0.2); Sb('', 0, 0); hudTop.el.style.top = '215px'; }
      else if (seg === 1) { H('NO SOLID<br>SURFACE', T(1) + 0.3, E(1) + 0.2); Sb('GAS → LIQUID, NO GROUND', T(1) + 1.0, E(1) + 0.2); hudSub.el.style.top = '440px'; }
      else if (seg === 2) { H('ENTRY', T(2) + 0.2, E(2)); Sb('PLASMA HOTTER THAN THE SUN', T(2) + 1.4, E(2)); }
      else if (seg === 3) { H('CLOUD TOPS', T(3) + 0.3, E(3) + 0.2); Sb('FROZEN AMMONIA CLOUDS', T(3) + 0.8, E(3) + 0.2); }
      else if (seg === 4) {
        if (t < SILENT) { H('PRESSURE RISING', T(4) + 0.2, SILENT + 0.1); Sb('', 0, 0); }
        else { H('<span style="color:#ff4f4f">SIGNAL LOST</span>', SILENT - 0.05, E(4) + 0.2); Sb('GALILEO PROBE · AFTER 58 MIN', SILENT + 0.1, E(4) + 0.2); }
      }
      else if (seg === 5) { H('1,600 KM DOWN', T(5) + 0.3, E(5) + 0.2); Sb('GAS BECOMES HOT LIQUID', T(5) + 1.0, E(5) + 0.2); }
      else if (seg === 6) { H('LIQUID METAL', T(6) + 0.3, E(6) + 0.2); Sb('≈⅓ OF THE WAY TO THE CENTRE', T(6) + 0.8, E(6) + 0.2); }
      else if (seg === 7) { H('THE CORE', T(7) + 0.3, E(7) + 0.2); Sb('≈20,000 °C (ESTIMATE)', T(7) + 0.8, E(7) + 0.2); }
      else { const fol = t > REACH - 0.1; H(fol ? 'FOLLOW FOR<br>MORE WHAT IFS' : 'CRUSHED<br>&amp; MELTED', fol ? REACH - 0.1 : T(8) + 0.2, DUR + 1); Sb('', 0, 0); hudTop.el.style.top = '215px'; }

      // speed panel
      speed.style.opacity = seg === 2 ? W01(t, T(2) + 0.3, E(2) - 0.05, 0.3, 0.2) : 0;
      if (seg === 2) sv.textContent = kit.fmt(Math.round(kit.lerp(20000, 170000, P(t, T(2) + 0.3, E(2) - 0.6, kit.easeOut)) / 1000) * 1000);

      // descent gauges
      const gOp = seg === 3 || seg === 4 ? W01(t, T(3) + 0.4, E(4) + 0.1, 0.4, 0.2) : 0;
      gauge.style.opacity = gOp;
      if (gOp > 0) {
        let depth, pres, temp, live = true;
        if (seg === 3) { const k = P(t, T(3) + 0.4, E(3)); depth = 0; pres = 0.2; temp = -130; void k; }
        else {
          const k = P(t, T(4) + 0.1, SILENT, (q) => q);
          depth = 180 * k; pres = Math.exp(kit.lerp(Math.log(0.2), Math.log(22), Math.pow(k, 0.8))); temp = kit.lerp(-130, 150, Math.pow(k, 1.1));
          live = t < SILENT;
        }
        const pv = pres < 10 ? pres.toFixed(1) : Math.round(pres);
        gv[0].textContent = `${Math.round(depth)} KM`;
        gv[1].textContent = `${pv} BAR`;
        gv[2].textContent = `${temp > 0 ? '+' : temp < 0 ? '−' : ''}${Math.abs(Math.round(temp))} °C`;
        gv[2].style.color = temp < 0 ? '#8fd3ff' : '#ff9a5a';
        gv[1].style.color = pres > 5 ? '#ffd84a' : '#fff';
        const pts = [];
        for (let i = 0; i <= 70; i++) {
          const x = i * 8;
          const a = live ? 18 * Math.sin(i * 0.9 + t * 14) * (0.5 + 0.5 * Math.sin(i * 0.23 + t * 3)) : 0;
          pts.push(`${x},${(28 + a).toFixed(1)}`);
        }
        wave.setAttribute('points', pts.join(' '));
        wave.setAttribute('stroke', live ? '#3fe08a' : '#ff4f4f');
        sl.style.color = live ? '#3fe08a' : '#ff4f4f';
        sl.textContent = live ? (seg === 4 ? `● SIGNAL · ${Math.round(kit.lerp(0, 58, P(t, T(4) + 0.1, SILENT, (q) => q)))} MIN` : '● SIGNAL') : '✕ NO SIGNAL';
      }

      // cutaway info panel
      let io = 0;
      if (seg === 5) { io = W01(t, T(5) + 1.6, E(5) + 0.1, 0.4, 0.2); setInfo(`<div style="-webkit-text-stroke:0;font-size:36px;margin-bottom:10px">HOW FAR IS 1,600 KM?</div>${bar('DEPTH REACHED', '≈2% OF THE WAY', Math.max(8, 840 * 0.023), '#ffb36b')}<div style="-webkit-text-stroke:0;font-size:30px;color:rgba(255,255,255,.75)">JUPITER'S RADIUS: ~70,000 KM</div>`); }
      if (seg === 6) { io = W01(t, T(6) + 1.2, E(6) + 0.1, 0.4, 0.2); const n = Math.round(kit.lerp(1000, 2000000, P(t, T(6) + 1.2, T(6) + 3.4, kit.easeOut)) / 1000) * 1000; setInfo(`<div style="-webkit-text-stroke:0;font-size:32px;letter-spacing:3px;color:rgba(255,255,255,.7);text-align:center">PRESSURE VS EARTH'S AIR</div><div style="font-size:88px;color:#9cc4ff;text-align:center;line-height:1.1">${kit.fmt(n)}×</div><div style="-webkit-text-stroke:0;font-size:30px;color:rgba(255,255,255,.85);text-align:center">HYDROGEN STARTS TO CONDUCT ELECTRICITY</div>`); }
      if (seg === 7) { io = W01(t, T(7) + 1.0, E(7) + 0.1, 0.4, 0.2); const k = P(t, T(7) + 1.2, T(7) + 2.8); setInfo(`<div style="-webkit-text-stroke:0;font-size:36px;margin-bottom:4px">TEMPERATURE</div>${bar("JUPITER'S CORE (EST.)", '≈20,000 °C', 840 * k, '#ffe2b0')}${bar("SUN'S SURFACE", '≈5,500 °C', 840 * 0.275 * k, '#ffd84a')}`); }
      info.style.opacity = io;

      // notes
      let n = 'Illustration';
      if (seg === 2) n = 'Illustration · speed from NASA\'s Galileo probe (Dec 1995)';
      if (seg === 3 || seg === 4) n = 'Illustration · readings based on NASA\'s Galileo probe';
      if (seg >= 5) n = 'Cutaway · layer depths approximate (NASA Juno models)';
      note.set(n, 1);
    },
  };
}
