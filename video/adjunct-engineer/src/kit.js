// Shared palette, helpers and 3D props. Everything here is deterministic so that
// frames rendered by separate workers match exactly.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = {
  navyDeep: 0x050914, navy: 0x131c38, navy2: 0x1f2b52, copper: 0xc8763a,
  amber: 0xffad3b, gold: 0xffc862, red: 0xff2412, steel: 0x7f8aa3, ivory: 0xe6e2d6,
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const span = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const easeOut = x => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = x => Math.pow(clamp(x), 3);
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o });
export const glow = (color, intensity = 1) => new THREE.MeshStandardMaterial({ color: 0x050505, emissive: color, emissiveIntensity: intensity });
export const copperMat = () => mat(C.copper, { metalness: 1, roughness: 0.28 });

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function speckle(base, amp, seed, repeat, size = 512) {
  const r = rng(seed);
  return canvasTex(size, size, (g, w, h) => {
    g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const d = (r() - 0.5) * amp, s = 1 + r() * 4;
      g.fillStyle = `rgba(${base.map(v => Math.round(v + d)).join(',')},0.6)`;
      g.fillRect(r() * w, r() * h, s, s);
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = r() * h, rad = 20 + r() * 90, grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, `rgba(${base.map(v => Math.round(v + (r() - 0.5) * amp)).join(',')},0.35)`);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, repeat);
}

export function wood(seed = 7) {
  const r = rng(seed);
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#2a1a12'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const y = r() * h, a = 0.08 + r() * 0.25, light = r() > 0.5;
      g.strokeStyle = light ? `rgba(110,68,40,${a})` : `rgba(12,7,5,${a})`;
      g.lineWidth = 0.6 + r() * 3; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x / (70 + r() * 5) + i) * 3 + (r() - 0.5) * 2);
      g.stroke();
    }
  });
}

export function box(parent, w, h, d, m, x = 0, y = 0, z = 0, r = 0.012) {
  const rad = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = rad > 0.001 ? new RoundedBoxGeometry(w, h, d, 2, rad) : new THREE.BoxGeometry(w, h, d);
  const me = new THREE.Mesh(g, m);
  me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true;
  parent.add(me); return me;
}

export function cyl(parent, rt, rb, h, m, x = 0, y = 0, z = 0, seg = 32) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true;
  parent.add(me); return me;
}

export function tube(parent, pts, radius, m, seg = 160, tension = 0.1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', tension);
  const me = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, radius, 14, false), m);
  me.castShadow = true; me.receiveShadow = true; me.userData = { seg, curve };
  parent.add(me); return me;
}
export function grow(me, k) {
  me.geometry.setDrawRange(0, Math.round(me.userData.seg * clamp(k)) * 14 * 6);
  me.visible = k > 0.001;
}

// ---------------------------------------------------------------- lamp
export function lamp(parent, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const dark = mat(0x2a2f3d, { metalness: 0.85, roughness: 0.35 });
  cyl(g, 0.105, 0.12, 0.05, dark, 0, 0.025, 0);
  cyl(g, 0.082, 0.082, 0.03, copperMat(), 0, 0.065, 0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 32, 20), glow(C.amber, 1));
  bulb.position.y = 0.14; g.add(bulb);
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.4, depthWrite: false, emissive: 0x000000 });
  const dome = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.07, 10, 32), glass);
  dome.position.y = 0.145; g.add(dome);
  const light = new THREE.PointLight(C.amber, 1, 5, 2); light.position.y = 0.17; g.add(light);
  const set = (color, k) => {
    bulb.material.emissive.set(color); bulb.material.emissiveIntensity = 2.1 * k;
    glass.emissive.set(color); glass.emissiveIntensity = 0.6 * k;
    light.color.set(color); light.intensity = 0.9 * k;
  };
  return { g, set, bulb };
}

// ---------------------------------------------------------------- helmet & cable coil
export function helmet(parent, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const p = mat(0xd9d3c3, { roughness: 0.3, metalness: 0.08 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), p);
  dome.scale.set(1, 0.92, 1.08); dome.castShadow = true; dome.position.y = 0.015; g.add(dome);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 12, 64), p);
  brim.rotation.x = Math.PI / 2; brim.scale.set(1, 1.1, 1); brim.position.y = 0.02; brim.castShadow = true; g.add(brim);
  for (const dx of [-0.06, 0, 0.06]) {
    const ridge = new THREE.Mesh(new THREE.TorusGeometry(Math.sqrt(0.04 - dx * dx), 0.009, 8, 48, Math.PI), p);
    ridge.rotation.y = Math.PI / 2; ridge.scale.set(1.08, 0.92, 1); ridge.position.set(dx, 0.015, 0); g.add(ridge);
  }
  return g;
}

export function coil(parent, x, y, z, m = copperMat()) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const r = rng(11);
  for (let i = 0; i < 7; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.15 + r() * 0.02, 0.016, 12, 72), m);
    t.rotation.x = Math.PI / 2 + (r() - 0.5) * 0.12; t.rotation.y = (r() - 0.5) * 0.12;
    t.position.set((r() - 0.5) * 0.02, 0.02 + i * 0.019, (r() - 0.5) * 0.02);
    t.castShadow = t.receiveShadow = true; g.add(t);
  }
  tube(g, [[0.15, 0.13, 0], [0.22, 0.08, 0.07], [0.27, 0.018, 0.16], [0.2, 0.018, 0.3]], 0.016, m, 60, 0.5);
  return g;
}

// ---------------------------------------------------------------- distribution board
export function breaker(parent, x, y, z, w, h, poles = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const body = mat(0xdedbd2, { roughness: 0.5 });
  box(g, w, h, 0.08, body, 0, 0, 0, 0.01);
  box(g, w * 0.86, h * 0.42, 0.028, mat(0xcfccc2, { roughness: 0.55 }), 0, 0, 0.045, 0.008);
  for (let i = 1; i < poles; i++) box(g, 0.004, h * 0.98, 0.085, mat(0x55555a), -w / 2 + (w * i) / poles, 0, 0.002, 0);
  for (const sy of [1, -1]) for (let i = 0; i < poles; i++) {
    const px = -w / 2 + (w * (i + 0.5)) / poles;
    const s = cyl(g, 0.011, 0.011, 0.01, mat(0x9aa0aa, { metalness: 1, roughness: 0.3 }), px, sy * h * 0.39, 0.041, 16);
    s.rotation.x = Math.PI / 2;
  }
  const pivot = new THREE.Group(); pivot.position.set(0, 0, 0.055); g.add(pivot);
  box(pivot, w * 0.62, h * 0.13, 0.062, mat(0x1c2230, { roughness: 0.4, metalness: 0.2 }), 0, 0, 0.028, 0.008);
  const ind = box(g, w * 0.42, h * 0.05, 0.004, glow(C.amber, 0), 0, -h * 0.17, 0.061, 0);
  const set = k => {
    pivot.rotation.x = lerp(0.62, -0.62, k);
    ind.material.emissiveIntensity = 1.6 * k;
  };
  set(0);
  return { g, set };
}

export function board(parent, { branches = 6, wires = true } = {}) {
  const g = new THREE.Group(); parent.add(g);
  const paint = mat(0x56627f, { metalness: 0.6, roughness: 0.34 });
  const plate = mat(0xaeb3bd, { metalness: 0.75, roughness: 0.48 });
  box(g, 0.9, 1.15, 0.035, paint, 0, 0, -0.14);
  for (const s of [-1, 1]) box(g, 0.035, 1.15, 0.29, paint, s * 0.4325, 0, 0, 0.008);
  for (const s of [-1, 1]) box(g, 0.9, 0.035, 0.29, paint, 0, s * 0.5575, 0, 0.008);
  box(g, 0.8, 1.05, 0.012, plate, 0, 0, -0.115, 0);
  for (const y of [0.27, -0.14]) box(g, 0.74, 0.035, 0.022, mat(0x8d939f, { metalness: 1, roughness: 0.35 }), 0, y, -0.096, 0);
  const cu = copperMat();
  box(g, 0.72, 0.026, 0.014, cu, 0, 0.075, -0.075, 0.004);
  for (const dx of [-0.08, 0, 0.08]) box(g, 0.022, 0.12, 0.012, cu, dx, 0.13, -0.08, 0);
  const main = breaker(g, 0, 0.29, -0.045, 0.27, 0.23, 3);
  const colors = [0x6b3f22, 0x17181c, 0x8b8e93, 0x6b3f22, 0x17181c, 0x8b8e93]; // L1 brown, L2 black, L3 grey
  const br = [], covers = [], out = [];
  const pitch = 0.108;
  for (let i = 0; i < branches; i++) {
    const x = (i - (branches - 1) / 2) * pitch;
    br.push(breaker(g, x, -0.14, -0.045, 0.092, 0.22));
    box(g, 0.022, 0.11, 0.012, cu, x, 0.02, -0.08, 0);
    const wm = mat(colors[i % 6], { roughness: 0.45 });
    if (wires) out[i] = tube(g, [[x, -0.245, -0.04], [x, -0.33, -0.05], [x * 0.55, -0.44, -0.08], [x * 0.35, -0.55, -0.08]], 0.017, wm, 48, 0.5);
    const cover = box(g, 0.1, 0.27, 0.006, new THREE.MeshStandardMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.5, depthWrite: false }), x, -0.14, 0.055, 0.003);
    cover.castShadow = false; covers.push(cover);
  }
  for (const dx of [-0.09, -0.03, 0.03, 0.09]) {
    const colr = [0x6b3f22, 0x17181c, 0x8b8e93, 0x2b5fb0][[-0.09, -0.03, 0.03, 0.09].indexOf(dx)];
    tube(g, [[dx, 0.4, -0.04], [dx, 0.47, -0.07], [dx * 0.8, 0.56, -0.08]], 0.017, mat(colr, { roughness: 0.45 }), 24, 0.5);
  }
  // door (hinged on the left)
  const door = new THREE.Group(); door.position.set(-0.45, 0, 0.16); g.add(door);
  box(door, 0.9, 1.15, 0.026, paint, 0.45, 0, 0, 0.012);
  box(door, 0.78, 1.02, 0.008, mat(0x4b5672, { metalness: 0.6, roughness: 0.4 }), 0.45, 0, 0.016, 0.004);
  box(door, 0.032, 0.15, 0.03, mat(0x1b1f2a, { metalness: 0.8, roughness: 0.3 }), 0.82, 0, 0.032, 0.008);
  for (const y of [-0.4, 0.4]) cyl(door, 0.018, 0.018, 0.09, mat(0x9aa0aa, { metalness: 1, roughness: 0.3 }), 0.008, y, 0.004, 16);
  const open = k => { door.rotation.y = -2.05 * k; };
  return { g, main, br, covers, out, door, open };
}

// outline of the board front that "lights up" (copper/amber line)
export function outline(parent, w, h, z, m) {
  const pts = [[-w / 2, -h / 2, z], [-w / 2, h / 2, z], [w / 2, h / 2, z], [w / 2, -h / 2, z], [-w / 2, -h / 2, z]];
  return tube(parent, pts, 0.011, m, 240, 0.0);
}

// blank document with faint ruled lines
export function paperTex(text) {
  return canvasTex(768, 1024, (g, w, h) => {
    g.fillStyle = '#eee9dc'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,55,100,0.22)'; g.lineWidth = 5;
    for (let y = 130; y < h - 80; y += 74) { g.beginPath(); g.moveTo(80, y); g.lineTo(w - 80 - ((y * 7) % 160), y); g.stroke(); }
    if (text) {
      g.fillStyle = '#eee9dc'; g.fillRect(30, 390, w - 60, 250);
      g.fillStyle = '#1a2240'; g.font = '700 98px "Noto Sans Thai"'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, 515);
    }
  });
}

export function lights(scene, { hemi = 0.35, key = 30, keyPos = [-2.2, 4, 3], keyTarget = [0, 0, 0], angle = 0.6, rim = 0.8, keyColor = 0xffd9a8 } = {}) {
  const h = new THREE.HemisphereLight(0x3a4a80, 0x0a0806, hemi); scene.add(h);
  const s = new THREE.SpotLight(keyColor, key, 0, angle, 0.75, 1.6);
  s.position.set(...keyPos); s.target.position.set(...keyTarget); scene.add(s, s.target);
  s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0002; s.shadow.radius = 5;
  s.shadow.camera.near = 0.5; s.shadow.camera.far = 20;
  const d = new THREE.DirectionalLight(0x6f8fe0, rim); d.position.set(3, 2.5, -2); scene.add(d);
  return { h, s, d };
}
