// Timeline director. renderFrame(t) is a pure function of t and the cue timings.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { C, span, smooth, easeOut, easeIn, lerp, lerp3 } from './kit.js';
import { officeScene } from './office.js';
import { yearsScene, reviewScene, interviewScene, installScene } from './rooms.js';
import { makeOverlay } from './overlay.js';

const W = 1080, H = 1920;
const timing = await (await fetch('/data/timing.json')).json();
await document.fonts.load('700 80px "Noto Sans Thai"', 'ทำมาหลายปีครับ ABC 0123');
await document.fonts.ready;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
document.getElementById('stage').appendChild(renderer.domElement);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const office = officeScene(env), years = yearsScene(env), review = reviewScene(env),
  interview = interviewScene(env), install = installScene(env);

const camera = new THREE.PerspectiveCamera(40, W / H, 0.02, 80);
const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
const pass = new RenderPass(office.scene, camera); composer.addPass(pass);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.4, 0.4, 0.92));
composer.addPass(new OutputPass());

const ui = makeOverlay(timing);
const T = i => timing.cues[i].start;
const DUR = timing.duration;

function cam(pos, look, fov = 40) {
  camera.position.set(...pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...look);
}
/** camera move between two [pos, look] poses */
const move = (a, b, k) => cam(lerp3(a[0], b[0], k), lerp3(a[1], b[1], k));
const fadeIn = (t, from, d = 0.28) => easeOut(span(t, from, from + d));
function project(v3) {
  camera.updateMatrixWorld();
  const p = v3.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H };
}

const COVER = [[0, 2.12, 6.7], [0, 1.41, 0]];
const LAMP2 = [0.74, 0.215, 0.17];
const CUT_A = Math.max(T(25), T(24) + 1.3);

// ------------------------------------------------------------------ segments
function opening(t) {
  const blink = 0.75 + 0.25 * Math.sin((t * Math.PI * 2) / 1.6);
  const yes = t >= T(5);
  const got = fadeIn(t, T(5), 0.18);
  office.set({
    lamp1: yes ? [C.gold, 0.75 + 0.75 * got] : [C.amber, blink],
    lamp2: [C.red, 1], edge: smooth(span(t, T(5), T(7) + 0.3)),
  });
  if (t < 2.2) move(COVER, [[0, 2.08, 6.35], [0, 1.39, 0]], span(t, 0, 2.2));
  else if (!yes) move([[-2.1, 1.6, 4.0], [-0.22, 0.55, 0]], [[-1.0, 1.3, 3.7], [-0.08, 0.55, 0]], smooth(span(t, 2.2, T(5))));
  else move([[1.15, 1.7, 4.6], [0, 0.78, 0]], [[0.45, 1.45, 3.9], [0, 0.74, 0]], smooth(span(t, T(5), T(8))));
  if (t >= T(7)) ui.label('special', { y: 360, size: 90, html: '<b>ภาคีวิศวกรพิเศษ</b>', cls: 'box', a: fadeIn(t, T(7)) });
  return { scene: office.scene, cover: 1 - span(t, 2.2, 2.45) };
}

const limitLabel = (t, y, size) => ui.label('limit', { y, size, html: 'ข้อจำกัด <b>1 ข้อ</b><br>รอท้ายคลิป', a: fadeIn(t, T(9)) });

function dive(t) {
  const u = span(t, T(8), T(11));
  office.set({ lamp1: [C.gold, 1.2], lamp2: [C.red, 1 + 0.5 * u], edge: 1, dim: 0.75 * smooth(span(u, 0, 0.4)) });
  move([[0.5, 1.45, 3.9], [0, 0.74, 0]], [[LAMP2[0], LAMP2[1] + 0.01, LAMP2[2] + 0.13], LAMP2], easeIn(u * 1.05));
  limitLabel(t, 640, 100);
  return { scene: office.scene, flash: smooth(span(u, 0.72, 0.98)) };
}

function throughGlass(t) {
  years.set([0, 0, 0, 0]);
  move([[2.6, 2.3, 6.5], [-0.4, 1.9, 0]], [[0.6, 2.5, 9.8], [0, 1.7, 0]], easeOut(span(t, T(11), T(13))));
  limitLabel(t, 360, 84);
  return { scene: years.scene, flash: 1 - smooth(span(t, T(11), T(11) + 0.4)) };
}

const ROWS = [
  ['ป.ตรีวิศวะ', '2 ปี', 17, 18], ['ปวส. สายช่าง', '4 ปี', 19, 20],
  ['ปวช. สายช่าง', '6 ปี', 21, 22], ['ปวช.สาขาอื่น / ต่ำกว่า', '10 ปี', 23, 24],
];
function countYears(t) {
  const k = ROWS.map(([, , a, b]) => smooth(span(t, T(a), T(b) + 0.2)));
  years.set(k);
  const track = [[[-2.3, 2.9, 7.0], [-1.5, 2.2, 0]], [[-0.4, 2.6, 10.0], [-0.2, 1.7, 0]]];
  const hold = [[0, 2.4, 13.2], [0, 1.36, 0]];
  if (t < T(17)) move(track[0], track[1], smooth(span(t, T(13), T(17))));
  else move(track[1], hold, smooth(span(t, T(17), T(17) + 0.55)));
  if (t >= T(14)) ui.label('match', { y: 268, size: 58, html: 'นับเฉพาะงานที่<b>ตรงกับงานที่ขอ</b>', cls: 'box', a: fadeIn(t, T(14)) });
  if (t >= T(17)) {
    ROWS.forEach(([who, yrs, a, b], i) => {
      if (t < T(a)) return;
      const p = project(years.anchors[i]);
      ui.label('row' + i, { x: Math.max(66, p.x), y: p.y - 104, size: 60, align: 'left', a: fadeIn(t, T(a)),
        html: t >= T(b) ? `${who} <b style="font-size:76px">${yrs}</b>` : who });
    });
  }
  return { scene: years.scene };
}

function check(t) {
  review.set({
    a: span(t, CUT_A, CUT_A + 1.1), drop: span(t, T(28), T(28) + 0.9),
    b: span(t, T(29), T(30) + 0.35), c: span(t, T(30), T(31) + 0.2), pick: span(t, T(31) + 0.25, T(33)),
  });
  if (t < T(31) + 0.25) move([[-0.55, 3.9, 4.9], [0, 0.15, -0.2]], [[0, 3.6, 4.8], [0, 0.18, -0.05]], smooth(span(t, CUT_A, T(31))));
  else move([[0, 3.6, 4.8], [0, 0.18, -0.05]], [[0, 3.0, 4.6], [0, 0.4, 0.85]], smooth(span(t, T(31) + 0.25, T(33) + 0.4)));
  if (t >= T(27) && t < T(31) + 0.25) {
    ui.label('sign', { y: 330, size: 66, html: '<b>สามัญวิศวกรขึ้นไป</b><br>เซ็นรับรอง', cls: 'box', a: fadeIn(t, T(27)) });
    if (t >= T(29)) ui.label('same', { y: 560, size: 46, html: 'สาขาและแขนงเดียวกัน', a: fadeIn(t, T(29)) });
  }
  if (t >= T(32)) ui.label('two', { y: 350, size: 70, html: 'ผลงานเด่น <b>2–5 งาน</b>', cls: 'box', a: fadeIn(t, T(32)) });
  return { scene: review.scene };
}

function room(t) {
  const landed = T(38) + 0.55;
  interview.set({
    fall: span(t, T(38) - 0.1, landed), click: span(t, T(39), T(39) + 0.1),
    unroll: span(t, T(39) + 0.55, T(40) + 0.25), tr: span(t, T(40), T(41) - 0.1),
  });
  if (t < landed + 0.1) move([[1.1, 2.3, 6.3], [0, 1.35, -0.4]], [[0.5, 2.15, 5.3], [0, 1.25, -0.3]], smooth(span(t, T(35), landed)));
  else if (t < T(39)) cam([0.15, 2.9, 2.0], [-0.03, 0.83, 0.02]);
  else if (t < T(39) + 0.55) move([[0.2, 2.05, 5.0], [0.35, 1.95, -1.0]], [[0.35, 2.0, 4.6], [0.4, 1.95, -1.2]], span(t, T(39), T(39) + 0.55));
  else move([[0.0, 4.2, 2.9], [0.15, 0.8, 0.05]], [[0.8, 3.7, 2.6], [0.55, 0.8, 0.2]], smooth(span(t, T(39) + 0.55, T(41))));
  if (t >= T(39)) ui.label('one', { y: 330, size: 70, html: 'เล่า <b>1 งาน</b> ให้จบ', cls: 'box', a: fadeIn(t, T(39)) });
  return { scene: interview.scene };
}

const STEPS = [[41, '1&ensp;งานที่ขอ'], [45, '2&ensp;หน้าที่ของผม'], [49, '3&ensp;ปัญหา'], [51, '4&ensp;แจ้งและแก้'], [53, '5&ensp;ทดสอบซ้ำ']];
function site(t) {
  install.set({
    drawing: span(t, T(45), T(45) + 0.5) * (1 - span(t, T(54), T(54) + 0.3)),
    scan: t >= T(47) && t < T(49) ? span(t, T(47), T(49)) : -1,
    mark: span(t, T(49), T(49) + 0.4),
    pause: span(t, T(51), T(51) + 0.3) * (1 - span(t, T(53), T(53) + 0.3)),
    fix: span(t, T(52), T(53) - 0.05),
    test: span(t, T(53), T(53) + 0.45),
    pass: span(t, T(54) - 0.3, T(54) - 0.05),
    power: span(t, T(54) + 0.2, T(54) + 0.45),
  });
  if (t < T(45)) move([[2.0, 2.3, 6.6], [0, 1.45, 0]], [[1.2, 2.0, 5.6], [0, 1.4, 0]], smooth(span(t, T(41), T(45))));
  else if (t < T(49)) move([[0.75, 1.65, 4.2], [0, 1.18, 0]], [[-0.45, 1.5, 3.9], [0, 1.12, 0]], smooth(span(t, T(45), T(49))));
  else if (t < T(53)) move([[1.25, 1.15, 2.9], [0.26, 0.86, -0.05]], [[0.85, 1.0, 2.5], [0.32, 0.8, -0.05]], smooth(span(t, T(49), T(53))));
  else move([[0.9, 1.75, 5.0], [0.12, 1.2, 0]], [[0.3, 1.75, 4.8], [0.08, 1.25, 0]], smooth(span(t, T(53), T(55))));
  ui.label('sample', { y: 260, size: 44, html: 'ตัวอย่าง • เปลี่ยนเป็นงานจริงของคุณ', cls: 'box' });
  const s = [...STEPS].reverse().find(([i]) => t >= T(i));
  if (s) ui.label('step' + s[0], { y: 344, size: 68, html: s[1], cls: 'box', a: fadeIn(t, T(s[0]), 0.22) });
  if (t >= T(51) && t < T(53)) ui.label('tell', { y: 500, size: 66, html: 'แจ้งวิศวกร', cls: 'alert', a: fadeIn(t, T(51), 0.2) });
  return { scene: install.scene };
}

function reveal(t) {
  const on = span(t, T(59), T(59) + 0.12);
  const warm = smooth(span(t, T(59), T(59) + 0.6));
  const col = new THREE.Color(C.red).lerp(new THREE.Color(C.gold), on);
  office.set({
    dim: lerp(1, 0.6, warm), lamp1: [C.amber, 0], lamp2: [col, lerp(2.6, 2.0, warm)],
    door: smooth(span(t, T(57) - 0.3, T(57) + 0.8)), main: 1,
    coverLift: span(t, T(59) - 0.55, T(59) - 0.05), branch: [0, 0, on, 0, 0, 0],
    request: easeOut(span(t, T(62), T(63) + 0.2)),
  });
  if (t < T(57)) move([[1.05, 0.5, 1.15], [0.74, 0.22, 0.17]], [[1.2, 1.25, 3.4], [0.05, 0.6, 0]], smooth(span(t, T(55), T(57))));
  else if (t < T(59)) move([[0.75, 1.2, 3.3], [0, 0.65, 0]], [[0.32, 0.95, 3.55], [0.27, 0.49, 0]], smooth(span(t, T(57), T(59))));
  else if (t < T(62)) move([[0.32, 0.95, 3.55], [0.27, 0.49, 0]], [[0.3, 0.9, 3.4], [0.26, 0.48, 0]], span(t, T(59), T(62)));
  else move([[0.32, 0.98, 3.5], [0.26, 0.51, 0]], [[0.3, 1.1, 3.8], [0.2, 0.56, 0]], span(t, T(62), T(64)));
  if (t >= T(60)) ui.label('only', { y: 330, size: 60, html: 'เฉพาะงานที่ระบุใน<b>ใบอนุญาต</b>', cls: 'box', a: fadeIn(t, T(60)) });
  if (t >= T(62)) ui.label('again', { y: 460, size: 60, html: 'ครั้งละ <b>1 ลักษณะงาน</b>', a: fadeIn(t, T(62)) });
  return { scene: office.scene };
}

function ending(t) {
  const back = smooth(span(t, T(64), T(64) + 0.7));
  const last = span(t, DUR - 0.55, DUR - 0.3);
  const col = new THREE.Color(C.gold).lerp(new THREE.Color(C.red), last);
  office.set({
    dim: lerp(0.6, 0, back), lamp1: [C.amber, 0.75 * back], lamp2: [col, lerp(1.6, 1, Math.max(back * last, last))],
    door: 1 - smooth(span(t, T(64), T(64) + 0.55)), main: 1 - span(t, T(64), T(64) + 0.55),
  });
  move([[0.3, 1.9, 5.7], [0, 1.22, 0]], COVER, smooth(span(t, T(64), DUR - 0.05)));
  ui.label('howlong', { y: 590, size: 108, html: 'คุณทำมา<b>กี่ปี?</b>', a: fadeIn(t, T(64)) });
  ui.label('blank', { y: 790, size: 64, html: 'วุฒิ ____ • ____ ปี', cls: 'box', a: fadeIn(t, T(64) + 0.35) });
  return { scene: office.scene };
}

window.renderFrame = t => {
  ui.begin();
  const seg = t < T(8) ? opening : t < T(11) ? dive : t < T(13) ? throughGlass : t < CUT_A ? countYears
    : t < T(35) ? check : t < T(41) ? room : t < T(55) ? site : t < T(64) ? reveal : ending;
  const out = seg(t);
  if (timing.draft) ui.label('draft', { y: 1500, size: 40, html: 'ร่างตรวจภาพ • เสียงชั่วคราว', cls: 'box' });
  pass.scene = out.scene;
  composer.render();
  ui.end(t, out);
};
window.info = { duration: DUR, source: timing.source };
window.ready = true;
