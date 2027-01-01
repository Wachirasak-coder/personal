// Full-size sets: cable-tray wall (years), document check, interview room, installation.
import * as THREE from 'three';
import { C, mat, glow, box, cyl, tube, grow, board, paperTex, speckle, wood, canvasTex, lights, copperMat, lerp, clamp, smooth, easeOut, span } from './kit.js';

function shell(env, { wallColor = [23, 33, 62], floorColor = [16, 20, 34], wallZ = 0, envI = 0.3, fogFar = 30 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.navyDeep);
  scene.fog = new THREE.Fog(C.navyDeep, 14, fogFar);
  scene.environment = env; scene.environmentIntensity = envI;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), mat(0xffffff, { map: speckle(wallColor, 16, 21, [4, 3]), roughness: 0.92 }));
  wall.position.set(0, 6, wallZ); wall.receiveShadow = true; scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), mat(0xffffff, { map: speckle(floorColor, 20, 5, [6, 6]), roughness: 0.34, metalness: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, wallZ + 12); floor.receiveShadow = true; scene.add(floor);
  return scene;
}

// switchgear line-up
function cabinet(scene, x, z, h = 0.9, w = 0.98) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const paint = mat(0x58657f, { metalness: 0.65, roughness: 0.36 });
  box(g, w, h, 0.55, paint, 0, h / 2, 0, 0.018);
  box(g, w - 0.1, h - 0.14, 0.012, mat(0x646f88, { metalness: 0.6, roughness: 0.4 }), 0, h / 2, 0.28, 0.006);
  for (let i = 0; i < 5; i++) box(g, w * 0.5, 0.012, 0.012, mat(0x20263a), -0.08, h * 0.16 + i * 0.035, 0.29, 0);
  box(g, 0.035, 0.15, 0.03, mat(0x151a28, { metalness: 0.8, roughness: 0.3 }), w * 0.34, h * 0.55, 0.3, 0.008);
  box(g, 0.07, 0.035, 0.012, glow(C.amber, 0.9), -w * 0.25, h * 0.86, 0.29, 0);
  return g;
}

export function yearsScene(env) {
  const scene = shell(env);
  const rows = [3.35, 2.6, 1.85, 1.1];
  const lens = [1.0, 2.0, 3.0, 5.0]; // 2 : 4 : 6 : 10
  const x0 = -2.5;
  const steel = mat(0x737f99, { metalness: 0.9, roughness: 0.36 });
  for (const y of rows) {
    for (const z of [0.1, 0.34]) box(scene, 6.4, 0.07, 0.025, steel, 0.25, y, z, 0.006);
    for (let x = -2.9; x <= 3.4; x += 0.27) box(scene, 0.035, 0.022, 0.24, steel, x, y - 0.025, 0.22, 0);
    for (let x = -2.7; x <= 3.3; x += 1.5) box(scene, 0.06, 0.09, 0.34, mat(0x2b344f, { metalness: 0.8, roughness: 0.4 }), x, y - 0.07, 0.17, 0.008);
  }
  const cu = mat(C.copper, { metalness: 1, roughness: 0.24, emissive: 0x2a1204, emissiveIntensity: 0.25 });
  const jacket = mat(0x20242f, { roughness: 0.6 });
  const cables = [], clamps = [];
  rows.forEach((y, i) => {
    cables.push(tube(scene, [[x0, y + 0.065, 0.23], [x0 + lens[i] / 2, y + 0.065, 0.23], [x0 + lens[i], y + 0.065, 0.23]], 0.062, cu, 100));
    const j = cyl(scene, 0.08, 0.08, 0.3, jacket, x0 - 0.13, y + 0.065, 0.23); j.rotation.z = Math.PI / 2;
    const c = new THREE.Group(); c.position.set(x0 + lens[i], y + 0.065, 0.23); scene.add(c);
    box(c, 0.08, 0.2, 0.2, mat(0xd9d3c3, { metalness: 0.4, roughness: 0.3 }), 0.02, 0, 0, 0.015);
    box(c, 0.02, 0.12, 0.02, glow(C.gold, 2.2), 0.02, 0, 0.11, 0);
    clamps.push(c);
  });
  for (let i = -3; i <= 3; i++) cabinet(scene, i * 1.0, 0.45, 0.62);
  for (const x of [-1.8, 1.8]) {
    box(scene, 1.5, 0.05, 0.16, glow(0xffe2b8, 1.4), x, 5.6, 0.9, 0);
    const p = new THREE.PointLight(0xffd9a8, 7, 10, 2); p.position.set(x, 5.2, 1.6); scene.add(p);
  }
  lights(scene, { hemi: 0.55, key: 150, keyPos: [-4, 6.5, 6], keyTarget: [0, 2, 0], angle: 0.65, rim: 0.5 });
  const runner = new THREE.PointLight(C.copper, 0, 2.4, 2); scene.add(runner);

  /** k: array of 4 growth fractions */
  function set(k = [0, 0, 0, 0]) {
    let active = -1;
    k.forEach((g, i) => {
      grow(cables[i], g);
      clamps[i].visible = g >= 0.999;
      if (g > 0.01 && g < 0.999) active = i;
    });
    runner.intensity = active >= 0 ? 0.9 : 0;
    if (active >= 0) runner.position.set(x0 + lens[active] * k[active], rows[active] + 0.1, 0.6);
  }
  set();
  return { scene, set, anchors: rows.map(y => new THREE.Vector3(x0 - 0.22, y + 0.2, 0.3)) };
}

export function reviewScene(env) {
  const scene = shell(env, { wallZ: -3.8, envI: 0.34 });
  const top = box(scene, 5.4, 0.12, 4.4, mat(0xffffff, { map: wood(13), roughness: 0.34, metalness: 0.1 }), 0, -0.06, -0.4, 0.03);
  top.castShadow = false;
  const steel = mat(0x8d99b5, { metalness: 0.9, roughness: 0.3 });
  // inspection gate facing the camera; folders travel towards the viewer
  for (const x of [-0.5, 0.5]) box(scene, 0.09, 0.8, 0.09, steel, x, 0.4, -0.25, 0.02);
  box(scene, 1.09, 0.12, 0.12, steel, 0, 0.84, -0.25, 0.02);
  const beamMat = glow(C.amber, 2.2);
  box(scene, 0.88, 0.014, 0.03, beamMat, 0, 0.77, -0.19, 0);
  const beam = new THREE.PointLight(C.amber, 1.2, 2.2, 2); beam.position.set(0, 0.62, -0.15); scene.add(beam);
  function folder(color, signed) {
    const g = new THREE.Group(); scene.add(g);
    box(g, 0.58, 0.05, 0.78, mat(color, { roughness: 0.55, metalness: 0.15 }), 0, 0.025, 0, 0.012);
    box(g, 0.52, 0.02, 0.72, mat(0xe8e3d5, { roughness: 0.8 }), 0.015, 0.056, 0, 0.004);
    box(g, 0.56, 0.018, 0.76, mat(color, { roughness: 0.5, metalness: 0.15 }), 0, 0.074, 0, 0.008);
    box(g, 0.18, 0.019, 0.1, mat(color, { roughness: 0.5 }), -0.15, 0.074, -0.41, 0.006);
    box(g, 0.36, 0.008, 0.18, signed ? mat(0xcfc6ac, { emissive: C.gold, emissiveIntensity: 0.06 }) : mat(0x77756f, { roughness: 0.8 }), 0, 0.087, 0.2, 0);
    for (const [w, d, x, z] of [[0.38, 0.012, 0, 0.1], [0.38, 0.012, 0, 0.3], [0.012, 0.2, -0.185, 0.2], [0.012, 0.2, 0.185, 0.2]]) box(g, w, 0.01, d, signed ? glow(C.gold, 1.1) : glow(0x3a4060, 1), x, 0.09, z, 0);
    return g;
  }
  const F = [folder(0x3d4870, false), folder(0x8a5532, true), folder(0x356a74, true)];
  lights(scene, { hemi: 0.7, key: 52, keyPos: [-2.5, 4.5, 2.8], keyTarget: [0, 0, 0], angle: 0.65, rim: 0.9 });

  /** {a: unsigned arrives, drop: unsigned set aside, b, c: signed pass, pick} all 0..1 */
  function set({ a = 0, drop = 0, b = 0, c = 0, pick = 0 } = {}) {
    const d = smooth(drop);
    F[0].position.set(lerp(0, -0.86, d), 0, lerp(lerp(-3.0, -0.25, easeOut(a)), -0.55, d));
    F[0].rotation.y = 0.35 * d;
    const p = smooth(pick);
    [[F[1], b, -0.33], [F[2], c, 0.33]].forEach(([f, k, x]) => {
      const z = lerp(-3.0, 0.72, smooth(k));
      f.position.set(lerp(x * smooth(clamp(k * 1.6 - 0.6)), x * 1.04, p), lerp(0, 0.4, p), lerp(z, 1.25, p));
      f.rotation.set(0.62 * p, -x * 0.12 * p, 0);
      f.visible = k > 0.001;
    });
    const dark = drop > 0.15 && b < 0.2;
    beam.color.set(dark ? 0x394064 : C.amber);
    beamMat.emissive.set(beam.color);
  }
  set();
  return { scene, set };
}

export function interviewScene(env) {
  const scene = shell(env, { wallZ: -3.2, envI: 0.22 });
  const tableMat = mat(0xffffff, { map: wood(29), roughness: 0.3, metalness: 0.12 });
  box(scene, 3.3, 0.08, 1.5, tableMat, 0, 0.78, 0, 0.025);
  const leg = mat(0x1b2133, { metalness: 0.8, roughness: 0.35 });
  for (const x of [-1.5, 1.5]) for (const z of [-0.6, 0.6]) box(scene, 0.08, 0.76, 0.08, leg, x, 0.38, z, 0.02);
  const fabric = mat(0x273252, { roughness: 0.85 });
  for (const x of [-1.05, 0, 1.05]) {
    const g = new THREE.Group(); g.position.set(x, 0, -1.25); scene.add(g);
    box(g, 0.66, 0.09, 0.6, fabric, 0, 0.5, 0, 0.04);
    box(g, 0.66, 0.78, 0.09, fabric, 0, 1.04, -0.31, 0.04);
    for (const sx of [-0.28, 0.28]) for (const sz of [-0.25, 0.25]) box(g, 0.05, 0.48, 0.05, leg, sx, 0.24, sz, 0.01);
  }
  // pendant lamp that refuses to light
  box(scene, 0.012, 1.4, 0.012, leg, 0, 3.45, -0.1, 0);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.34, 48, 1, true), mat(0x3a4462, { metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }));
  shade.position.set(0, 2.62, -0.1); shade.castShadow = true; scene.add(shade);
  const bulbMat = mat(0x6a6a70, { roughness: 0.15, metalness: 0.3, emissive: C.amber, emissiveIntensity: 0 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 20), bulbMat); bulb.position.set(0, 2.49, -0.1); scene.add(bulb);
  // wall switch
  box(scene, 0.34, 0.46, 0.05, mat(0xd9d5c9, { roughness: 0.4 }), 1.25, 1.75, -3.16, 0.02);
  const sw = new THREE.Group(); sw.position.set(1.25, 1.75, -3.12); scene.add(sw);
  box(sw, 0.15, 0.24, 0.06, mat(0xefece2, { roughness: 0.35 }), 0, 0, 0, 0.02);
  // dim window light on the wall
  for (let i = 0; i < 5; i++) box(scene, 0.22, 1.9, 0.01, glow(0x22366e, 0.35), -2.4 + i * 0.28, 2.3, -3.18, 0);

  const blueTex = canvasTex(1024, 700, (g, w, h) => {
    g.fillStyle = '#17336e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,215,255,0.16)'; g.lineWidth = 2;
    for (let x = 0; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(220,235,255,0.85)'; g.lineWidth = 5;
    g.strokeRect(60, 60, w - 120, h - 120);
    g.strokeRect(140, 150, 180, 260);
    for (let i = 0; i < 4; i++) { g.strokeRect(420 + i * 130, 160, 80, 70); g.beginPath(); g.moveTo(460 + i * 130, 230); g.lineTo(460 + i * 130, 330); g.stroke(); }
    g.beginPath(); g.moveTo(230, 410); g.lineTo(230, 520); g.lineTo(850, 520); g.moveTo(320, 330); g.lineTo(850, 330); g.stroke();
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(380 + i * 120, 520, 20, 0, 7); g.stroke(); }
  });
  const blue = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), mat(0xffffff, { map: blueTex, roughness: 0.75, emissive: 0x0a1430 }));
  blue.rotation.x = -Math.PI / 2; blue.position.set(0.02, 0.826, 0.02); blue.receiveShadow = true; scene.add(blue);
  const roll = cyl(scene, 0.055, 0.055, 1.17, mat(0x2a4a92, { roughness: 0.6 }), 0, 0.87, 0.02); roll.rotation.x = Math.PI / 2;

  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.88), mat(0xffffff, { map: paperTex('ทำมาหลายปีครับ'), roughness: 0.85, side: THREE.DoubleSide, emissive: 0x1c1a14 }));
  paper.castShadow = true; scene.add(paper);
  const trace = tube(scene, [[0.35, 0.845, 0.28], [0.75, 0.845, 0.28], [0.86, 0.845, 0.5], [1.35, 0.845, 0.5], [1.65, 0.845, 0.5], [1.75, 0.7, 0.55]], 0.016, mat(C.copper, { metalness: 1, roughness: 0.25, emissive: C.copper, emissiveIntensity: 0.9 }), 140, 0.05);

  const L = lights(scene, { hemi: 0.4, key: 42, keyPos: [-2.6, 4, 2.6], keyTarget: [0, 0.8, 0], angle: 0.55, rim: 0.7 });

  /** {fall, click, unroll, trace} */
  function set({ fall = 0, click = 0, unroll = 0, tr = 0 } = {}) {
    const f = clamp(fall);
    paper.visible = f > 0.001;
    const e = smooth(f);
    paper.position.set(-0.25 * (1 - e) - 0.05, lerp(2.5, 0.832, f * f) + (f >= 1 ? 0 : 0.05 * Math.sin(f * 9)), 0.05);
    paper.rotation.set(-Math.PI / 2 + 0.7 * (1 - e), 0.25 * Math.sin(f * 7) * (1 - e), 0.09 - 0.5 * (1 - e));
    sw.rotation.x = lerp(0.18, -0.18, clamp(click));
    const u = smooth(unroll);
    blue.visible = u > 0.01;
    blue.scale.x = Math.max(0.01, u);
    blue.position.x = 0.02 - 0.85 * (1 - u);
    roll.visible = false;
    roll.position.x = -0.83 + 1.7 * u;
    grow(trace, tr);
  }
  set();
  return { scene, set };
}

export function installScene(env) {
  const scene = shell(env, { wallZ: -0.45, envI: 0.25 });
  const holder = new THREE.Group(); holder.position.set(0, 1.42, -0.12); holder.scale.setScalar(1.7); scene.add(holder);
  const bd = board(holder, { wires: false });
  const cu = copperMat();
  const steel = mat(0x737f99, { metalness: 0.9, roughness: 0.36 });
  // overhead tray with incoming feeder and floor tray for outgoing circuits
  for (const y of [2.78, 0.16]) {
    for (const z of [-0.3, -0.08]) box(scene, 4.6, 0.07, 0.02, steel, 0, y, z, 0.005);
    for (let x = -2.2; x <= 2.2; x += 0.22) box(scene, 0.03, 0.02, 0.22, steel, x, y - 0.025, -0.19, 0);
  }
  [0x6b3f22, 0x17181c, 0x8b8e93, 0x2b5fb0, 0x6a8f2a].forEach((col, i) => {
    const x = (i - 2) * 0.07;
    tube(scene, [[x, 2.38, -0.22], [x, 2.62, -0.22], [x - 0.15, 2.84, -0.2 + i * 0.012], [-0.8, 2.85, -0.2 + i * 0.012], [-2.4, 2.85, -0.2 + i * 0.012]], 0.027, mat(col, { roughness: 0.45 }), 80, 0.3);
  });
  const colors = [0x6b3f22, 0x17181c, 0x8b8e93, 0x6b3f22, 0x17181c, 0x8b8e93];
  const route = i => {
    const x = (i - 2.5) * 0.108;
    return [[x, -0.245, -0.04], [x, -0.34, -0.03], [x * 0.62, -0.45, -0.05], [x * 0.5, -0.57, -0.07], [x * 0.5, -0.72, -0.08]];
  };
  const wrong = (() => { const x = 1.5 * 0.108; return [[x, -0.245, -0.04], [x + 0.08, -0.31, 0.04], [x + 0.16, -0.41, 0.03], [x + 0.11, -0.53, -0.03], [x + 0.06, -0.72, -0.08]]; })();
  const cables = [];
  for (let i = 0; i < 6; i++) cables.push(tube(bd.g, route(i), 0.019, mat(colors[i], { roughness: 0.42 }), 90, 0.5));
  const bad = tube(bd.g, wrong, 0.019, mat(colors[4], { roughness: 0.42, emissive: 0x2a1500 }), 90, 0.5);
  // design drawing floating over the real thing: dashed routes
  const dashes = new THREE.Group(); bd.g.add(dashes);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 6; i++) {
    const curve = new THREE.CatmullRomCurve3(route(i).map(p => new THREE.Vector3(p[0], p[1], 0.075)), false, 'catmullrom', 0.5);
    const n = 22;
    for (let k = 0; k < n; k++) {
      const a = curve.getPoint(k / n), b = curve.getPoint((k + 0.55) / n);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.006, a.distanceTo(b), 0.004), dashMat);
      seg.position.copy(a).lerp(b, 0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      dashes.add(seg);
    }
  }
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x5f9ce8, transparent: true, opacity: 0.55 });
  for (const [w, h, x, y] of [[0.86, 0.005, 0, 0.44], [0.86, 0.005, 0, -0.6], [0.005, 1.04, -0.43, -0.08], [0.005, 1.04, 0.43, -0.08]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.004), frameMat); m.position.set(x, y, 0.075); dashes.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 12, 64), glow(C.amber, 1.7));
  ring.position.set(0.31, -0.41, 0.09); bd.g.add(ring);
  const scanBar = box(bd.g, 0.86, 0.007, 0.007, glow(0xbfe0ff, 1.1), 0, 0, 0.1, 0);
  scanBar.castShadow = false;
  const scanLight = new THREE.PointLight(0x9fd0ff, 0, 1.4, 2); scene.add(scanLight);
  // lock-out tag + padlock on the open main breaker
  const loto = new THREE.Group(); loto.position.set(0.075, 0.25, 0.075); bd.g.add(loto);
  box(loto, 0.07, 0.11, 0.006, mat(0xffc21e, { roughness: 0.4, emissive: 0x4a3000 }), 0, -0.07, 0.01, 0.004);
  box(loto, 0.045, 0.008, 0.002, mat(0x111111), 0, -0.05, 0.015, 0);
  box(loto, 0.045, 0.008, 0.002, mat(0x111111), 0, -0.07, 0.015, 0);
  box(loto, 0.04, 0.035, 0.02, mat(0xb8923a, { metalness: 0.9, roughness: 0.3 }), 0.045, -0.005, 0.012, 0.006);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 8, 32, Math.PI), mat(0xc9ced8, { metalness: 1, roughness: 0.2 }));
  shackle.position.set(0.045, 0.012, 0.012); loto.add(shackle);
  // hand-held tester with a blank screen
  const tester = new THREE.Group(); scene.add(tester);
  box(tester, 0.3, 0.44, 0.09, mat(0xd8a21a, { roughness: 0.5 }), 0, 0, 0, 0.04);
  box(tester, 0.24, 0.38, 0.02, mat(0x1a1f2c, { roughness: 0.5 }), 0, 0, 0.045, 0.02);
  const screenMat = mat(0x0f2a2c, { emissive: 0x0f5a56, emissiveIntensity: 0.6, roughness: 0.15 });
  box(tester, 0.18, 0.14, 0.008, screenMat, 0, 0.08, 0.058, 0.004);
  const knob = cyl(tester, 0.045, 0.045, 0.03, mat(0x777f90, { metalness: 0.8, roughness: 0.3 }), 0, -0.09, 0.065); knob.rotation.x = Math.PI / 2;
  const leads = new THREE.Group(); scene.add(leads);
  tube(leads, [[0.62, 0.52, 0.48], [0.52, 0.3, 0.55], [0.22, 0.55, 0.42], [0.09, 1.02, 0.04]], 0.012, mat(0x16171c, { roughness: 0.5 }), 60, 0.5);
  tube(leads, [[0.7, 0.52, 0.48], [0.72, 0.25, 0.55], [0.45, 0.4, 0.4], [0.27, 1.0, 0.04]], 0.012, mat(0x2b5fb0, { roughness: 0.5 }), 60, 0.5);
  const check = new THREE.Group(); tester.add(check);
  const c1 = box(check, 0.025, 0.07, 0.012, glow(0x7dffb0, 2.4), -0.03, 0.065, 0.068, 0); c1.rotation.z = 0.8;
  const c2 = box(check, 0.025, 0.13, 0.012, glow(0x7dffb0, 2.4), 0.025, 0.085, 0.068, 0); c2.rotation.z = -0.62;
  // ceiling battens (off while the circuit is dead), portable work light
  const battenMat = glow(0xfff0d8, 0);
  const roomLights = [];
  for (const x of [-1.5, 1.5]) {
    box(scene, 1.2, 0.05, 0.14, battenMat, x, 3.35, 0.35, 0);
    const p = new THREE.PointLight(0xffe6c0, 0, 9, 2); p.position.set(x, 3.15, 1.1); scene.add(p); roomLights.push(p);
  }
  const L = lights(scene, { hemi: 0.4, key: 30, keyPos: [-2.2, 3.2, 3.0], keyTarget: [0, 1.3, 0], angle: 0.55, rim: 0.6 });
  for (const x of [-1.75, 1.75]) cabinet(scene, x, -0.1, 2.1, 0.9);

  /** {scan 0..1|-1, drawing 0..1, ring 0..1, pause 0..1, fix 0..1, test 0..1, pass 0..1, power 0..1} */
  function set({ scan = -1, drawing = 0, mark = 0, pause = 0, fix = 0, test = 0, pass = 0, power = 0 } = {}) {
    bd.open(1.0);
    const on = smooth(power);
    bd.main.set(on);
    bd.br.forEach(b => b.set(on));
    bd.covers.forEach(c => { c.visible = false; });
    for (let i = 0; i < 6; i++) grow(cables[i], i === 4 ? clamp((fix - 0.5) * 2) : 1);
    grow(bad, 1 - clamp(fix * 2));
    dashes.visible = drawing > 0.02;
    dashMat.opacity = 0.9 * drawing; frameMat.opacity = 0.5 * drawing;
    ring.visible = mark > 0.02 && fix < 0.99;
    ring.scale.setScalar(lerp(1.8, 1, easeOut(mark)));
    const scanning = scan >= 0 && scan <= 1;
    scanBar.visible = scanning;
    scanBar.position.y = lerp(0.45, -0.58, scan);
    scanLight.intensity = scanning ? 0.45 : 0;
    scanLight.position.set(0, 1.42 + scanBar.position.y * 1.7, 0.35);
    loto.visible = power < 0.05;
    tester.visible = test > 0.01;
    tester.position.set(0.66, lerp(0.1, 0.72, easeOut(test)), 0.46);
    tester.rotation.set(-0.18, -0.35, 0);
    leads.visible = test > 0.99 && power < 0.05;
    check.visible = pass > 0.05;
    check.scale.setScalar(lerp(1.8, 1, easeOut(pass)));
    const dim = 1 - 0.55 * pause;
    L.s.intensity = 30 * dim * (1 - 0.35 * on);
    L.h.intensity = (0.4 + 0.35 * on) * dim;
    battenMat.emissiveIntensity = 1.2 * on;
    roomLights.forEach(p => { p.intensity = 4.5 * on; });
    scene.environmentIntensity = (0.25 + 0.1 * on) * dim;
  }
  set();
  return { scene, set };
}
