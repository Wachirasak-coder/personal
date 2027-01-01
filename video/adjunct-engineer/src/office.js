// The office table: cover, "you can apply" beat, red-lamp dive, reveal and ending.
import * as THREE from 'three';
import { C, mat, glow, box, board, lamp, helmet, coil, outline, grow, wood, speckle, canvasTex, lights, copperMat, lerp, clamp } from './kit.js';

export function officeScene(env) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.navyDeep);
  scene.fog = new THREE.Fog(C.navyDeep, 8, 17);
  scene.environment = env;

  const wallTex = speckle([17, 25, 50], 14, 3, [3, 2]);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), mat(0xffffff, { map: wallTex, roughness: 0.95 }));
  wall.position.set(0, 3, -3.4); wall.receiveShadow = true; scene.add(wall);
  // faint night window far left and cabinet far right keep the middle free for the title
  const win = new THREE.Group(); win.position.set(-2.35, 2.9, -3.35); scene.add(win);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) box(win, 0.38, 0.55, 0.02, glow(0x1c2e66, 0.35 + ((i * 7 + j * 3) % 5) * 0.06), i * 0.42, j * 0.6, 0, 0);
  const shelf = mat(0x101830, { roughness: 0.7, metalness: 0.2 });
  for (let j = 0; j < 4; j++) {
    box(scene, 1.2, 0.05, 0.4, shelf, 2.7, 0.7 + j * 0.75, -3.1);
    for (let k = 0; k < 6; k++) box(scene, 0.09 + (k % 3) * 0.02, 0.42 + ((k + j) % 3) * 0.06, 0.3, mat([0x1b2748, 0x2a2338, 0x14233a][(k + j) % 3], { roughness: 0.6 }), 2.25 + k * 0.17, 0.95 + j * 0.75, -3.1);
  }

  const table = box(scene, 6.4, 0.16, 3.0, mat(0xffffff, { map: wood(), roughness: 0.36, metalness: 0.1 }), 0, -0.08, 0, 0.04);
  table.castShadow = false;
  const dark = mat(0x1a2033, { metalness: 0.75, roughness: 0.38 });
  box(scene, 1.95, 0.07, 0.56, dark, 0, 0.035, 0.06, 0.02);

  const bd = board(scene);
  bd.g.position.set(0, 0.647, -0.07);
  const edgeMat = glow(C.amber, 1.5);
  const edge = outline(bd.g, 0.915, 1.165, 0.183, edgeMat);

  const l1 = lamp(scene, -0.74, 0.07, 0.17);
  const l2 = lamp(scene, 0.74, 0.07, 0.17);
  coil(scene, -0.99, 0.0, 0.62);
  const hm = helmet(scene, 0.99, 0.0, 0.66); hm.rotation.y = -0.55;

  // blank request sheet that slides to the next closed breaker
  const reqTex = canvasTex(256, 360, (g, w, h) => {
    g.fillStyle = '#efeadd'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(40,55,100,0.35)';
    for (let y = 60; y < h - 30; y += 34) g.fillRect(28, y, w - 56 - ((y * 3) % 70), 7);
    g.strokeStyle = '#c8763a'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
  });
  const req = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.21), mat(0xffffff, { map: reqTex, roughness: 0.8, emissive: 0x2a2218 }));
  bd.g.add(req);

  const L = lights(scene, { hemi: 0.35, key: 34, keyPos: [-2.4, 3.6, 3.2], keyTarget: [0, 0.4, 0], angle: 0.55, rim: 0.9 });
  const fill = new THREE.PointLight(0x8fa6ff, 1.2, 8, 2); fill.position.set(1.8, 1.8, 2.4); scene.add(fill);

  /** st: {door, main, branch[], coverLift, lamp1:[color,k], lamp2:[color,k], dim, edge, request} */
  function set(st = {}) {
    const dim = st.dim ?? 0;
    L.s.intensity = 34 * (1 - dim * 0.97);
    L.h.intensity = 0.35 * (1 - dim * 0.9);
    L.d.intensity = 0.9 * (1 - dim * 0.85);
    fill.intensity = 1.2 * (1 - dim);
    scene.environmentIntensity = 0.28 * (1 - dim * 0.85);
    bd.open(st.door ?? 0);
    bd.main.set(st.main ?? 0);
    bd.br.forEach((b, i) => b.set(st.branch?.[i] ?? 0));
    bd.covers.forEach((c, i) => {
      const lift = i === 2 ? clamp(st.coverLift ?? 0) : 0;
      c.position.set((i - 2.5) * 0.108, -0.14 - lift * 0.3, 0.055 + lift * 0.18);
      c.visible = lift < 0.98;
    });
    bd.out[2].material.emissive.set(C.gold);
    bd.out[2].material.emissiveIntensity = 1.5 * (st.branch?.[2] ?? 0);
    l1.set(...(st.lamp1 ?? [C.amber, 0.7]));
    l2.set(...(st.lamp2 ?? [C.red, 1]));
    grow(edge, st.edge ?? 0);
    const r = st.request ?? 0;
    req.visible = r > 0.001;
    req.position.set(0.054, lerp(-0.62, -0.135, r), 0.11);
    req.rotation.z = lerp(0.18, -0.04, r);
  }
  set();
  return { scene, set };
}
