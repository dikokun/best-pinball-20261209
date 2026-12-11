import * as THREE from 'three';

// DRAGON HOARD — three.js table, custom pinball physics on the playfield plane.
// Skills applied: physics-tuning (fixed 240 Hz step), game-feel (shake, flash,
// particles, pops), game-ui-ux (mission HUD), input-systems (named actions,
// keyboard + touch), audio-design (pitch-varied synth), aesthetic-foundations
// (painted playfield, hierarchy), create-game-assets (one coherent art asset).

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060f);
scene.fog = new THREE.Fog(0x04060f, 120, 220);
const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
const CAM = new THREE.Vector3(0, 80, 68);
camera.position.copy(CAM);
camera.lookAt(0, 0, -1);

scene.add(new THREE.AmbientLight(0xffe0bb, 1.5));
const sun = new THREE.DirectionalLight(0xfff2dd, 3.0);
sun.position.set(18, 60, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
sun.shadow.camera.top = 50; sun.shadow.camera.bottom = -50;
scene.add(sun);
const glowL = new THREE.PointLight(0xff8c1a, 900, 90); glowL.position.set(-24, 16, -18); scene.add(glowL);
const glowR = new THREE.PointLight(0xe62e1b, 700, 90); glowR.position.set(24, 16, 14); scene.add(glowR);

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// --- table geometry (physics plane: x across, z down-table) ----------------
const W2 = 30, L2 = 37;               // half width / half length
const GRAV = 58;
const walls = [];                      // [x1,z1,x2,z2,r,rest]
function wall(x1, z1, x2, z2, r = 0.8, rest = 0.42) { walls.push([x1, z1, x2, z2, r, rest]); }
for (let i = 0; i < 22; i++) {         // top dome arc, open at launch lane
  const a1 = Math.PI + i / 22 * Math.PI * 0.78;
  const a2 = Math.PI + (i + 1) / 22 * Math.PI * 0.78;
  wall(Math.cos(a1) * 28.4, -8 + Math.sin(a1) * 28.4, Math.cos(a2) * 28.4, -8 + Math.sin(a2) * 28.4, 0.9, 0.35);
}
wall(-28.4, -8, -28.4, 30);            // left side
wall(28.4, -20, 28.4, 33);             // right side / lane outer
wall(22.2, -17, 22.2, 33);             // launch lane inner
wall(22.2, 33, 28.4, 33);              // lane floor
wall(-28.4, 10, -16, 24.5, 0.8, 0.4);  // inlane guides
wall(22.2, 10, 16, 24.5, 0.8, 0.4);
wall(-20, 17, -20, 25.5, 0.55, 0.3);   // outlane dividers
wall(19.5, 17, 19.5, 25.5, 0.55, 0.3);

const bumpers = [
  { x: 0, z: -24, r: 3.5 }, { x: -16, z: -16, r: 3.3 }, { x: 16, z: -16, r: 3.3 },
  { x: -16, z: 1, r: 3.3 }, { x: 16, z: 1, r: 3.3 },
].map((b) => ({ ...b, flash: 0 }));
const letters = 'HOARD'.split('').map((ch, i) => ({ ch, x: -19 + i * 9.5, z: -6.5, r: 2.6 }));
const drops = [];
for (const sx of [-17.5, 17.5]) for (let i = 0; i < 3; i++) {
  drops.push({ x: sx, z: 8 + i * 5, r: 1.7, down: false, flash: 0, bank: sx < 0 ? 0 : 1 });
}
const scoop = { x: 0, z: 6, r: 3.1 };
const spinner = { x: 0, z: 16.5, r: 2.4, angle: 0, spin: 0 };
const posts = [
  { x: -20, z: 15.4, r: 0.85 }, { x: 19.5, z: 15.4, r: 0.85 },
  { x: -8, z: 11, r: 0.85 }, { x: 8, z: 11, r: 0.85 },
];
const slings = [
  { ax: -15.5, az: 17.5, bx: -10.5, bz: 25, flash: 0 },
  { ax: 15.5, az: 17.5, bx: 10.5, bz: 25, flash: 0 },
];
for (const s of slings) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
  s.nx = dz / len; s.nz = -dx / len;
  if (s.nx * (0 - s.ax) < 0) { s.nx = -s.nx; s.nz = -s.nz; }
}
const flippers = [
  { x: -8.8, z: 28.5, len: 8.8, r: 1.25, rest: 0.62, up: -0.62, angle: 0.62, omega: 0, held: false, side: -1 },
  { x: 8.8, z: 28.5, len: 8.8, r: 1.25, rest: Math.PI - 0.62, up: Math.PI + 0.62, angle: Math.PI - 0.62, omega: 0, held: false, side: 1 },
];
const ramps = [
  { label: 'LAVA', mouth: { x: -14.5, z: 9 }, exit: { x: 13, z: 23 }, flash: 0 },
  { label: 'ASH', mouth: { x: 14.5, z: 9 }, exit: { x: -13, z: 23 }, flash: 0 },
];
const MISSIONS = [
  { name: 'WAKE THE DRAGON', goal: 'Hit bumpers 12 times', need: 12 },
  { name: 'RIDE THE LAVA', goal: 'Shoot ramps 4 times', need: 4 },
  { name: 'CRACK THE HOARD', goal: 'Drop all 6 targets', need: 6 },
  { name: 'HOARD WIZARD', goal: 'Collect the jackpot', need: 1 },
];

// --- state -------------------------------------------------------------------
const state = {
  screen: 'attract', time: 0, score: 0, best: +(localStorage.getItem('hoard-best') || 0),
  ball: 1, ballsPerGame: 3, balls: [], letters: [0, 0, 0, 0, 0],
  mission: 0, missionHits: 0, jackpot: 15000000, multiball: false, wizard: false,
  ballSave: 0, combo: 0, comboTimer: 0, plunging: false, plunge: 0,
  shake: 0, msg: '', msgTimer: 0, extra1: false, extra2: false,
};
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const $ = (id) => document.getElementById(id);
function say(t) { state.msg = t; state.msgTimer = 2.4; $('msg').textContent = t; drawDmd(t); }
function drawDmd(text) {
  const c = $('dmd'); if (!c) return;
  const g = c.getContext('2d');
  g.fillStyle = '#1a0500'; g.fillRect(0, 0, c.width, c.height);
  const off = document.createElement('canvas'); off.width = 116; off.height = 29;
  const og = off.getContext('2d');
  og.fillStyle = '#fff'; og.font = '900 10px monospace'; og.textAlign = 'center';
  const words = text.split(' ');
  og.fillText(words.slice(0, 2).join(' '), 58, 13);
  og.fillText(words.slice(2).join(' '), 58, 27);
  const img = og.getImageData(0, 0, 116, 29).data;
  g.fillStyle = '#ff9a1f';
  for (let y = 0; y < 29; y++) for (let x = 0; x < 116; x++) {
    if (img[(y * 116 + x) * 4 + 3] > 90) {
      g.beginPath(); g.arc(x * 2 + 1, y * 2 + 1, 0.85, 0, Math.PI * 2); g.fill();
    }
  }
}

// --- audio -------------------------------------------------------------------
let actx = null;
function beep(freq, dur = 0.07, type = 'square', vol = 0.045) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.value = freq * (1 + (Math.random() - 0.5) * 0.06);
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination);
    o.start(); o.stop(actx.currentTime + dur);
  } catch { /* audio optional */ }
}
function fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16, 'triangle', 0.07), i * 110)); }

// --- 3D build ------------------------------------------------------------------
const table = new THREE.Group();
scene.add(table);
const artTex = new THREE.TextureLoader().load('assets/playfield.jpg');
artTex.colorSpace = THREE.SRGBColorSpace;
artTex.repeat.set(0.72, 1);
artTex.offset.set(0.14, 0);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(W2 * 2, L2 * 2),
  new THREE.MeshStandardMaterial({ map: artTex, color: 0x8a6a55, roughness: 0.6, metalness: 0.05 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
table.add(floor);
const backTex = new THREE.TextureLoader().load('assets/backglass.jpg');
backTex.colorSpace = THREE.SRGBColorSpace;
const backglass = new THREE.Mesh(new THREE.PlaneGeometry(58, 23),
  new THREE.MeshStandardMaterial({ map: backTex, emissive: 0xffffff, emissiveMap: backTex, emissiveIntensity: 0.55 }));
backglass.position.set(0, 10.5, -43);
backglass.rotation.x = -0.16;
scene.add(backglass);
const backFrame = new THREE.Mesh(new THREE.BoxGeometry(60, 25, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x2a0f04, roughness: 0.4, metalness: 0.5 }));
backFrame.position.set(0, 10.5, -44.2);
backFrame.rotation.x = -0.16;
scene.add(backFrame);
const cabinet = new THREE.Mesh(
  new THREE.BoxGeometry(W2 * 2 + 5, 4.5, L2 * 2 + 5),
  new THREE.MeshStandardMaterial({ color: 0x3a1608, roughness: 0.35, metalness: 0.45 }),
);
cabinet.position.y = -2.6;
table.add(cabinet);
const trimMat = new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xcc5500, emissiveIntensity: 1.6 });
for (const [x, z, w, d] of [[0, -L2 - 2.2, W2 * 2 + 5, 0.7], [0, L2 + 2.2, W2 * 2 + 5, 0.7],
  [-W2 - 2.2, 0, 0.7, L2 * 2 + 5], [W2 + 2.2, 0, 0.7, L2 * 2 + 5]]) {
  const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), trimMat);
  trim.position.set(x, -0.2, z);
  table.add(trim);
}
// chrome rails along physics walls
const railMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.22, metalness: 0.95 });
for (const [x1, z1, x2, z2, r] of walls) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, len, 10), railMat);
  rail.position.set((x1 + x2) / 2, 1.15, (z1 + z2) / 2);
  rail.rotation.z = Math.PI / 2;
  rail.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  rail.castShadow = true;
  table.add(rail);
  for (const [px, pz] of [[x1, z1], [x2, z2]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.2, 8), railMat);
    post.position.set(px, 0.6, pz);
    table.add(post);
  }
}
// bumpers: lit base ring + glowing cap
for (const b of bumpers) {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(b.r, b.r * 1.12, 1.7, 36),
    new THREE.MeshStandardMaterial({ color: 0xe8fbff, roughness: 0.25, metalness: 0.4 }),
  );
  base.position.y = 0.85; base.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(b.r * 0.86, 0.34, 12, 40),
    new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 1.8 }),
  );
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.75;
  b.capMat = new THREE.MeshStandardMaterial({
    color: 0xe62e1b, emissive: 0xe62e1b, emissiveIntensity: 0.85, roughness: 0.3,
  });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(b.r * 0.62, 32, 20), b.capMat);
  cap.scale.y = 0.62; cap.position.y = 2.15; cap.castShadow = true;
  grp.add(base, ring, cap);
  grp.position.set(b.x, 0, b.z);
  b.grp = grp;
  table.add(grp);
}
// letter discs with canvas glyphs
function glyphTexture(ch, lit) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = lit ? '#ffe45e' : '#0a324b';
  g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
  g.strokeStyle = lit ? '#ffffff' : '#ff8c1a'; g.lineWidth = 7; g.stroke();
  g.fillStyle = lit ? '#123' : '#9fd8ea';
  g.font = '900 84px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ch, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
letters.forEach((L, i) => {
  L.mat = new THREE.MeshStandardMaterial({ map: glyphTexture(L.ch, false), emissive: 0x224455, emissiveIntensity: 0.7 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(L.r, L.r, 0.55, 28), [
    new THREE.MeshStandardMaterial({ color: 0x3a1608 }),
    L.mat,
    new THREE.MeshStandardMaterial({ color: 0x3a1608 }),
  ]);
  disc.position.set(L.x, 0.3, L.z);
  L.disc = disc;
  table.add(disc);
  void i;
});
// drop targets
for (const d of drops) {
  d.mat = new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0x996600, emissiveIntensity: 0.9, roughness: 0.35 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 0.9), d.mat);
  box.position.set(d.x, 1.7, d.z);
  box.castShadow = true;
  d.mesh = box;
  table.add(box);
}
// scoop: dark hole + gold ring
const hole = new THREE.Mesh(new THREE.CylinderGeometry(scoop.r, scoop.r, 0.4, 36),
  new THREE.MeshStandardMaterial({ color: 0x02141f, roughness: 0.9 }));
hole.position.set(scoop.x, 0.2, scoop.z);
table.add(hole);
const scoopMat = new THREE.MeshStandardMaterial({ color: 0xff8c1a, emissive: 0xff8c1a, emissiveIntensity: 1.5 });
const scoopRing = new THREE.Mesh(new THREE.TorusGeometry(scoop.r + 0.25, 0.42, 12, 44), scoopMat);
scoopRing.rotation.x = Math.PI / 2;
scoopRing.position.set(scoop.x, 0.55, scoop.z);
table.add(scoopRing);
// animated crown toy hovering over the scoop
const crown = new THREE.Group();
{
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0x996600, emissiveIntensity: 1.2, metalness: 0.85, roughness: 0.25 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 1.3, 24, 1, true), gold);
  crown.add(band);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.9, 8), gold);
    spike.position.set(Math.cos(a) * 2.5, 1.4, Math.sin(a) * 2.5);
    crown.add(spike);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe62e1b, emissive: 0xaa1100, emissiveIntensity: 1.8 }));
    gem.position.set(Math.cos(a) * 2.65, 0, Math.sin(a) * 2.65);
    crown.add(gem);
  }
  crown.scale.setScalar(1.1); crown.position.set(scoop.x, 7.6, scoop.z);
  table.add(crown);
}
// lit shot arrows: the shots worth aiming for, readable at a glance
for (const [x, z, rot] of [[-14.5, 14, 0.5], [14.5, 14, -0.5], [0, 11.5, 0], [-20.6, 3.5, 0.9], [20.6, 3.5, -0.9]]) {
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.6, 4),
    new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 2.4 }));
  arrow.rotation.x = -Math.PI / 2;
  arrow.rotation.z = rot;
  arrow.scale.z = 0.25;
  arrow.position.set(x, 0.45, z);
  table.add(arrow);
}
// kickback in the left outlane + ball lock saucer right side
const kickback = { x: -23.5, z: 27, lit: true };
{
  const kb = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.6, 24),
    new THREE.MeshStandardMaterial({ color: 0x37e08b, emissive: 0x0f7a4d, emissiveIntensity: 2.0 }));
  kb.position.set(kickback.x, 0.3, kickback.z);
  table.add(kb);
}
const lockSaucer = { x: -23.5, z: -6, r: 2.6, locked: 0 };
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(lockSaucer.r, 0.4, 12, 36),
    new THREE.MeshStandardMaterial({ color: 0x9fd8ea, emissive: 0x2277aa, emissiveIntensity: 1.8 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(lockSaucer.x, 0.6, lockSaucer.z);
  table.add(ring);
}
// rollover lanes across the top + standup targets mid-table
const rollovers = [-12, -4, 4, 12].map((x) => ({ x, z: -29.5, r: 1.9, lit: false }));
for (const r of rollovers) {
  r.mat = new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 0.5 });
  const lane = new THREE.Mesh(new THREE.CylinderGeometry(r.r, r.r, 0.5, 24), r.mat);
  lane.position.set(r.x, 0.28, r.z);
  table.add(lane);
  for (const dx of [-2.6, 2.6]) {
    const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.4, 8), railMat);
    guide.rotation.x = Math.PI / 2;
    guide.position.set(r.x + dx, 1.0, r.z);
    table.add(guide);
  }
}
const standups = [-9, 9].map((x) => ({ x, z: 13.5, r: 1.6, flash: 0 }));
for (const t of standups) {
  t.mat = new THREE.MeshStandardMaterial({ color: 0xe62e1b, emissive: 0xaa1100, emissiveIntensity: 1.4 });
  const face = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, 0.7, 24), t.mat);
  face.rotation.x = Math.PI / 2.4;
  face.position.set(t.x, 1.8, t.z);
  face.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8), railMat);
  leg.position.set(t.x, 0.9, t.z + 0.5);
  table.add(face, leg);
}
// castle towers at the top corners + dragon head toy over the centre
for (const sx of [-24, 24]) {
  const tower = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.9, 11, 18),
    new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 0.8 }));
  body.position.y = 5.5; body.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5.5, 18),
    new THREE.MeshStandardMaterial({ color: 0xe62e1b, emissive: 0x661111, emissiveIntensity: 0.7, roughness: 0.5 }));
  roof.position.y = 13.7; roof.castShadow = true;
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 2.2 }));
  win.position.set(0, 8, 3.6);
  tower.add(body, roof, win);
  tower.position.set(sx, 0, -30);
  table.add(tower);
}
const dragon = new THREE.Group();
{
  const hide = new THREE.MeshStandardMaterial({ color: 0xb02020, emissive: 0x550000, emissiveIntensity: 0.8, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc400, emissive: 0x996600, emissiveIntensity: 1.1, metalness: 0.8, roughness: 0.3 });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(3.1, 24, 18), hide);
  skull.scale.set(1, 0.85, 1.25);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.6, 14), hide);
  snout.rotation.x = Math.PI / 2.15; snout.position.set(0, -0.7, 4.4);
  dragon.add(skull, snout);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.2, 10), gold);
    horn.position.set(sx * 2.1, 2.6, -1.4); horn.rotation.z = -sx * 0.5; horn.rotation.x = -0.4;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 3 }));
    eye.position.set(sx * 1.9, 0.9, 2.5);
    const wing = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 4), hide);
    wing.scale.z = 0.18; wing.position.set(sx * 6.4, 2.2, -2.4); wing.rotation.z = sx * 1.15;
    dragon.add(horn, eye, wing);
  }
  dragon.position.set(0, 8.5, -30); dragon.scale.setScalar(1.5);
  table.add(dragon);
}
// spinner: pink cross on a post
const spinGrp = new THREE.Group();
for (let i = 0; i < 2; i++) {
  const blade = new THREE.Mesh(new THREE.BoxGeometry(spinner.r * 2, 0.5, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xe62e1b, emissive: 0x881111, emissiveIntensity: 1.1 }));
  blade.rotation.y = i * Math.PI / 2;
  spinGrp.add(blade);
}
spinGrp.position.set(spinner.x, 1.5, spinner.z);
table.add(spinGrp);
// posts
for (const p of posts) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 2.2, 18),
    new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xcc9900, emissiveIntensity: 1.1 }));
  post.position.set(p.x, 1.1, p.z);
  post.castShadow = true;
  table.add(post);
}
// slingshot triangles
for (const s of slings) {
  const shape = new THREE.Shape();
  shape.moveTo(s.ax, -s.az); shape.lineTo(s.bx, -s.bz);
  shape.lineTo(s.bx - s.nx * 3.4, -(s.bz - s.nz * 3.4)); shape.closePath();
  s.mat = new THREE.MeshStandardMaterial({ color: 0x7a1408, emissive: 0xe62e1b, emissiveIntensity: 0.55 });
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false }), s.mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 1.6;
  mesh.castShadow = true;
  table.add(mesh);
}
// ramps: translucent tubes sweeping over the field
for (const r of ramps) {
  const dir = r.mouth.x < 0 ? 1 : -1;
  const sx = r.mouth.x < 0 ? -1 : 1;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(r.mouth.x, 1.4, r.mouth.z + 3),
    new THREE.Vector3(sx * 21, 4.0, r.mouth.z - 8),
    new THREE.Vector3(sx * 23.5, 6.0, -16),
    new THREE.Vector3(sx * 20, 5.4, -27),
    new THREE.Vector3(sx * 8, 4.6, -31),
    new THREE.Vector3(-sx * 10, 3.4, -29),
    new THREE.Vector3(r.exit.x, 2.0, r.exit.z - 6),
    new THREE.Vector3(r.exit.x, 1.4, r.exit.z),
  ]);
  r.curve = curve;
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 1.45, 14, false),
    new THREE.MeshStandardMaterial({
      color: 0xff7a1a, transparent: true, opacity: 0.38, roughness: 0.15,
      metalness: 0.1, emissive: 0x883300, emissiveIntensity: 0.9, side: THREE.DoubleSide,
    }));
  tube.castShadow = true;
  table.add(tube);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.22, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 1.8 }));
  wire.position.y = 1.9;
  table.add(wire);
}
// flippers: capsules pivoting on posts
for (const f of flippers) {
  const grp = new THREE.Group();
  const bat = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.len - f.r * 2, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe62e1b, emissiveIntensity: 0.25, roughness: 0.3 }));
  bat.rotation.z = Math.PI / 2;
  bat.position.x = f.len / 2;
  bat.castShadow = true;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 1.7, 24),
    new THREE.MeshStandardMaterial({ color: 0xe8fbff, roughness: 0.25, metalness: 0.5 }));
  grp.add(bat, hub);
  grp.position.set(f.x, 1.25, f.z);
  f.grp = grp;
  table.add(grp);
}
// chasing lamp inserts
const lampMats = [];
for (let row = 0; row < 3; row++) {
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xffc400, emissiveIntensity: 0.4 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), mat);
    lamp.position.set(-19 + i * 4.75, 0.55, 19.5 + row * 2.6 + Math.abs(i - 4) * 0.35);
    lampMats.push(mat);
    table.add(lamp);
  }
}
// plunger
const plunger = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 4),
  new THREE.MeshStandardMaterial({ color: 0xffe45e, emissive: 0xcc9900, emissiveIntensity: 1.0 }));
plunger.position.set(25.3, 1.1, 34.5);
table.add(plunger);
// bubbles backdrop
{
  const n = 420, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 150;
    pos[i * 3 + 1] = Math.random() * 55 - 4;
    pos[i * 3 + 2] = -55 - Math.random() * 45;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffc98a, size: 0.85, transparent: true, opacity: 0.65,
  }));
  scene.add(pts);
}
// particles
const particles = [];
const pGeo = new THREE.SphereGeometry(0.32, 8, 6);
function burst(x, z, colour, count = 16) {
  const mat = new THREE.MeshBasicMaterial({ color: colour });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(pGeo, mat);
    m.position.set(x, 2.2, z);
    const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 13;
    particles.push({ m, vx: Math.cos(a) * sp, vy: 7 + Math.random() * 11, vz: Math.sin(a) * sp, life: 0.65 });
    scene.add(m);
  }
}

// --- balls ---------------------------------------------------------------------
const ballGeo = new THREE.SphereGeometry(1.3, 28, 20);
const ballMat = new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.12, metalness: 0.95 });
function newBall(x, z) {
  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.castShadow = true;
  scene.add(mesh);
  return { x, z, vx: 0, vz: 0, r: 1.3, state: 'lane', hold: 0, rampT: -1, ramp: null, rampCool: 6, mesh };
}
function serve() {
  const b = newBall(25.3, 31.5);
  state.balls.push(b);
  state.ballSave = 9;
}
function startGame() {
  for (const b of state.balls) scene.remove(b.mesh);
  Object.assign(state, {
    screen: 'play', score: 0, ball: 1, balls: [], letters: [0, 0, 0, 0, 0],
    mission: 0, missionHits: 0, jackpot: 15000000, multiball: false, wizard: false,
    combo: 0, extra1: false, extra2: false,
  });
  drops.forEach((d) => { d.down = false; });
  $('title').style.display = 'none';
  serve();
  say('BALL 1 — HOLD SPACE, RELEASE TO PLUNGE');
  refreshLetters();
  hud();
}
function addScore(n, x, z) {
  const mult = 1 + Math.min(4, state.combo) * 0.25;
  state.score += n * mult;
  if (!state.extra1 && state.score >= 30000000) { state.extra1 = true; state.ballsPerGame++; say('EXTRA BALL!'); fanfare(); }
  if (!state.extra2 && state.score >= 100000000) { state.extra2 = true; state.ballsPerGame++; say('EXTRA BALL!'); fanfare(); }
  if (x !== undefined) burst(x, z, 0xffe45e, 7);
  hud();
}
function missionHit(kind) {
  const m = MISSIONS[state.mission];
  if (!m) return;
  const want = ['bumper', 'ramp', 'drop', 'jackpot'][state.mission];
  if (kind !== want) return;
  state.missionHits++;
  if (state.missionHits >= m.need) {
    addScore(7500000);
    say(`MISSION COMPLETE: ${m.name} +7,500,000`);
    fanfare();
    state.mission++;
    state.missionHits = 0;
    if (state.mission === 3) { state.wizard = true; say('HOARD WIZARD — JACKPOT LIT AT THE SCOOP!'); }
    if (state.mission > 3) { state.mission = 0; state.wizard = false; }
  }
  hud();
}
function refreshLetters() {
  letters.forEach((L, i) => {
    L.mat.map = glyphTexture(L.ch, !!state.letters[i]);
    L.mat.emissiveIntensity = state.letters[i] ? 1.5 : 0.7;
    L.mat.needsUpdate = true;
  });
}
function hud() {
  $('score').textContent = fmt(state.score);
  $('best').textContent = `BEST ${fmt(Math.max(state.best, state.score))}`;
  $('ball').textContent = `BALL ${Math.min(state.ball, state.ballsPerGame)} / ${state.ballsPerGame}`;
  $('jackpot').textContent = fmt(state.jackpot);
  $('multi').textContent = state.multiball ? 'MULTIBALL!' : '';
  $('combo').textContent = `COMBO x${(1 + Math.min(4, state.combo) * 0.25).toFixed(2)}`;
  $('missions').innerHTML = MISSIONS.map((m, i) => {
    const cls = i === state.mission ? 'active' : i < state.mission ? 'done' : '';
    const bar = i === state.mission
      ? `<div class="bar"><i style="width:${Math.min(100, state.missionHits / m.need * 100)}%"></i></div>` : '';
    return `<div class="mission ${cls}"><b>${i < state.mission ? '✓ ' : ''}${m.name}</b><span>${m.goal}</span>${bar}</div>`;
  }).join('');
}

// --- physics -------------------------------------------------------------------
function collideCircle(b, cx, cz, cr, rest, kick = 0) {
  const dx = b.x - cx, dz = b.z - cz, min = b.r + cr;
  const d2 = dx * dx + dz * dz;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
  b.x = cx + nx * min; b.z = cz + nz * min;
  const vn = b.vx * nx + b.vz * nz;
  if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vz -= (1 + rest) * vn * nz; }
  if (kick) { b.vx += nx * kick; b.vz += nz * kick; }
  return true;
}
function collideSegment(b, x1, z1, x2, z2, r, rest) {
  const dx = x2 - x1, dz = z2 - z1, len2 = dx * dx + dz * dz;
  let t = len2 ? ((b.x - x1) * dx + (b.z - z1) * dz) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return collideCircle(b, x1 + dx * t, z1 + dz * t, r, rest);
}
function stepBall(b, dt) {
  if (b.state === 'lane') return;
  if (b.hold > 0) {
    b.hold -= dt;
    if (b.hold <= 0) { b.hold = 0; b.z = scoop.z + 4.5; b.vz = 42; b.vx = (Math.random() - 0.5) * 8; }
    return;
  }
  if (b.state === 'ramp') {
    b.rampT += dt / 1.15;
    if (b.rampT >= 1) {
      b.state = 'live';
      b.x = b.ramp.exit.x; b.z = b.ramp.exit.z;
      b.vx = 0; b.vz = 16;
    }
    return;
  }
  b.rampCool = Math.max(0, (b.rampCool || 0) - dt); b.scoopCool = Math.max(0, (b.scoopCool || 0) - dt);
  b.anchorT = (b.anchorT || 0) + dt;
  if (b.anchorX === undefined || b.anchorT > 1.2) {
    if (b.anchorX !== undefined && Math.hypot(b.x - b.anchorX, b.z - b.anchorZ) < 2 && b.z < 30) {
      b.x = 0; b.z = 18; b.vx = 6; b.vz = -34; say('BALL SEARCH'); beep(440, 0.12, 'square', 0.07);
    }
    b.anchorX = b.x; b.anchorZ = b.z; b.anchorT = 0;
  }
  if (b.x > 22.2 && b.z > 18 && b.vz > -6) {   // ball fell back into the launch lane: re-seat on the plunger
    b.state = 'lane'; b.x = 25.3; b.z = 31.5; b.vx = 0; b.vz = 0;
    say('PLUNGE AGAIN');
    return;
  }
  if (b.x > 22.2 && b.z < -14 && b.vz < 0) b.vx -= 520 * dt;   // dome guide
  b.vz += GRAV * dt;
  b.vx *= (1 - 0.05 * dt); b.vz *= (1 - 0.02 * dt);
  const sp = Math.hypot(b.vx, b.vz);
  if (sp > 95) { b.vx *= 95 / sp; b.vz *= 95 / sp; }
  b.x += b.vx * dt; b.z += b.vz * dt;
  for (const w of walls) collideSegment(b, w[0], w[1], w[2], w[3], w[4], w[5]);
  if (kickback.lit && Math.hypot(b.x - kickback.x, b.z - kickback.z) < 3.2) {
    kickback.lit = false; b.vx = 14; b.vz = -38; say('KICKBACK!'); beep(520, 0.14, 'square', 0.08); burst(kickback.x, kickback.z, 0x37e08b, 18);
  }
  if (Math.hypot(b.x - lockSaucer.x, b.z - lockSaucer.z) < lockSaucer.r && b.lockCool !== 1) {
    b.lockCool = 1; lockSaucer.locked += 1; addScore(1000000, lockSaucer.x, lockSaucer.z);
    say(lockSaucer.locked >= 2 ? 'BALL LOCKED - MULTIBALL READY' : 'BALL 1 LOCKED');
    b.vx = 18; b.vz = -24; beep(880, 0.16, 'triangle', 0.08);
    setTimeout(() => { b.lockCool = 0; }, 4000);
  }
  for (const r of rollovers) {
    if (!r.lit && Math.hypot(b.x - r.x, b.z - r.z) < r.r + 1) {
      r.lit = true; r.mat.emissiveIntensity = 2.4; addScore(300000, r.x, r.z); beep(1180, 0.09, 'triangle', 0.06);
      if (rollovers.every((q) => q.lit)) { rollovers.forEach((q) => { q.lit = false; q.mat.emissiveIntensity = 0.5; }); addScore(2500000, 0, -29); say('ROLLOVER BONUS 2,500,000'); }
    }
  }
  for (const t of standups) {
    if (collideCircle(b, t.x, t.z, t.r, 0.85) && t.flash <= 0) {
      t.flash = 0.35; addScore(500000, t.x, t.z); beep(740, 0.08, 'square', 0.06); burst(t.x, t.z, 0xe62e1b, 10);
    }
  }
  for (const bp of bumpers) {
    if (collideCircle(b, bp.x, bp.z, bp.r, 0.9, 21)) {
      bp.flash = 1;
      addScore(100000, bp.x, bp.z);
      missionHit('bumper');
      beep(880, 0.06);
      state.shake = Math.min(1, state.shake + 0.22);
    }
  }
  letters.forEach((L, i) => {
    if (collideCircle(b, L.x, L.z, L.r, 0.75) && !state.letters[i]) {
      state.letters[i] = 1;
      addScore(400000, L.x, L.z);
      beep(660 + i * 90, 0.09, 'triangle');
      refreshLetters();
      if (state.letters.every(Boolean)) {
        state.letters = [0, 0, 0, 0, 0];
        refreshLetters();
        addScore(4000000);
        say('HOARD SPELLED — MULTIBALL!');
        fanfare();
        state.multiball = true;
        const nb = newBall(25.3, 31.5);
        nb.state = 'live'; nb.vz = -88;
        state.balls.push(nb);
        const nb2 = newBall(0, -18);
        nb2.state = 'live'; nb2.vx = 14; nb2.vz = 10;
        state.balls.push(nb2);
      }
    }
  });
  for (const d of drops) {
    if (!d.down && collideCircle(b, d.x, d.z, d.r, 0.55)) {
      d.down = true; d.flash = 1;
      addScore(600000, d.x, d.z);
      missionHit('drop');
      beep(520, 0.08);
      const bank = drops.filter((x) => x.bank === d.bank);
      if (bank.every((x) => x.down)) {
        addScore(5000000, d.x, d.z);
        say('DROP BANK COMPLETE +5,000,000');
        bank.forEach((x) => { x.down = false; });
      }
    }
  }
  for (const p of posts) collideCircle(b, p.x, p.z, p.r, 0.8);
  for (const s of slings) {
    if (collideSegment(b, s.ax, s.az, s.bx, s.bz, 0.8, 0.6)) {
      const vn = b.vx * s.nx + b.vz * s.nz;
      if (vn < 4) {
        b.vx += s.nx * 26; b.vz += s.nz * 26;
        s.flash = 1;
        addScore(50000, b.x, b.z);
        beep(300, 0.05);
      }
    }
  }
  // scoop capture
  if (Math.hypot(b.x - scoop.x, b.z - scoop.z) < 2.2 && b.hold === 0 && (b.scoopCool || 0) <= 0) {
    b.hold = 0.9; b.scoopCool = 5;
    b.x = scoop.x; b.z = scoop.z; b.vx = 0; b.vz = 0;
    if (state.multiball || state.wizard) {
      addScore(state.jackpot, scoop.x, scoop.z);
      say(`JACKPOT ${fmt(state.jackpot)}!`);
      missionHit('jackpot');
      state.jackpot += 5000000;
      state.multiball = false; state.wizard = false;
      fanfare();
      burst(scoop.x, scoop.z, 0xffe45e, 42);
      state.shake = 1;
    } else {
      addScore(1000000, scoop.x, scoop.z);
      say('SCOOP +1,000,000');
      beep(740, 0.12, 'triangle');
    }
    hud();
  }
  // spinner
  if (Math.abs(b.x - spinner.x) < 2.6 && Math.abs(b.z - spinner.z) < 1.4 && Math.abs(b.vz) > 12) {
    spinner.spin = Math.min(26, spinner.spin + Math.abs(b.vz) * 0.22);
    addScore(250000, spinner.x, spinner.z);
    beep(1180, 0.04);
  }
  // ramp capture
  for (const r of ramps) {
    if (Math.hypot(b.x - r.mouth.x, b.z - r.mouth.z) < 1.8 && b.vz < -30 && (b.rampCool || 0) <= 0) {
      b.state = 'ramp'; b.ramp = r; b.rampT = 0; b.rampCool = 4;
      r.flash = 1;
      state.combo = Math.min(4, state.combo + 1);
      state.comboTimer = 6;
      addScore(1600000, r.mouth.x, r.mouth.z);
      say(`${r.label} RAMP +1,600,000`);
      missionHit('ramp');
      beep(980, 0.14, 'triangle');
      hud();
    }
  }
  // flippers
  for (const f of flippers) {
    const tipX = f.x + Math.cos(f.angle) * f.len;
    const tipZ = f.z + Math.sin(f.angle) * f.len;
    const dx = tipX - f.x, dz = tipZ - f.z, len2 = dx * dx + dz * dz;
    let t = ((b.x - f.x) * dx + (b.z - f.z) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = f.x + dx * t, cz = f.z + dz * t;
    const ddx = b.x - cx, ddz = b.z - cz, min = b.r + f.r;
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 < min * min && d2 > 0) {
      const d = Math.sqrt(d2), nx = ddx / d, nz = ddz / d;
      b.x = cx + nx * min; b.z = cz + nz * min;
      const surfVx = -Math.sin(f.angle) * f.omega * f.len * t;
      const surfVz = Math.cos(f.angle) * f.omega * f.len * t;
      const rvx = b.vx - surfVx, rvz = b.vz - surfVz;
      const vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        b.vx -= 1.55 * vn * nx;
        b.vz -= 1.55 * vn * nz;
        if (Math.abs(f.omega) > 4) beep(240, 0.05);
      }
    }
  }
}
function drainCheck() {
  for (let i = state.balls.length - 1; i >= 0; i--) {
    const b = state.balls[i];
    if (b.state === 'live' && b.z > L2 + 2) {
      scene.remove(b.mesh);
      state.balls.splice(i, 1);
      if (state.screen !== 'play') continue;
      if (state.ballSave > 0) { say('BALL SAVED!'); serve(); }
      else if (state.balls.length === 0) {
        state.multiball = false;
        state.ball++;
        if (state.ball > state.ballsPerGame) {
          state.screen = 'over';
          state.best = Math.max(state.best, state.score);
          localStorage.setItem('hoard-best', state.best);
          $('title').style.display = 'flex';
          $('title').innerHTML = `<h2>GAME OVER</h2><p>${fmt(state.score)} — BEST ${fmt(state.best)}</p><p>PRESS SPACE</p>`;
          beep(220, 0.4, 'triangle');
        } else {
          say(`BALL ${state.ball}`);
          serve();
        }
        hud();
      }
    }
  }
}
function step(dt) {
  state.time += dt;
  state.msgTimer = Math.max(0, state.msgTimer - dt);
  if (state.msgTimer === 0) $('msg').textContent = '';
  state.ballSave = Math.max(0, state.ballSave - dt);
  $('save').textContent = state.ballSave > 0 && state.screen === 'play'
    ? `BALL SAVE ${Math.ceil(state.ballSave)}s` : '';
  state.comboTimer -= dt;
  if (state.comboTimer <= 0 && state.combo > 0) { state.combo = 0; hud(); }
  for (const f of flippers) {
    const target = f.held ? f.up : f.rest;
    const prev = f.angle;
    const speed = f.held ? 26 : 15;
    const diff = target - f.angle;
    f.angle += Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
    f.omega = dt ? (f.angle - prev) / dt : 0;
  }
  for (const b of state.balls) stepBall(b, dt);
  drainCheck();
  spinner.angle += spinner.spin * dt;
  spinner.spin *= (1 - 1.6 * dt);
  for (const bp of bumpers) bp.flash = Math.max(0, bp.flash - dt * 5);
  for (const d of drops) d.flash = Math.max(0, d.flash - dt * 5);
  for (const s of slings) s.flash = Math.max(0, s.flash - dt * 5);
  state.shake = Math.max(0, state.shake - dt * 2.6);
}

// --- input (named actions) ------------------------------------------------------
const actions = { flipL: false, flipR: false };
function setAction(name, on) {
  actions[name] = on;
  flippers[0].held = actions.flipL;
  flippers[1].held = actions.flipR;
}
const keys = {};
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (keys[k]) return;
  keys[k] = true;
  if (k === 'a' || k === 'arrowleft' || (e.key === 'Shift' && e.location === 1)) setAction('flipL', true);
  if (k === 'd' || k === 'arrowright' || (e.key === 'Shift' && e.location === 2)) setAction('flipR', true);
  if (k === 'p' && (state.screen === 'play' || state.screen === 'paused')) {
    state.screen = state.screen === 'play' ? 'paused' : 'play';
    say(state.screen === 'paused' ? 'PAUSED' : '');
  }
  if (k === 'n' && state.screen === 'play') {
    for (const b of state.balls) if (b.state === 'live') b.vx += (Math.random() - 0.5) * 22;
    state.shake = Math.min(1, state.shake + 0.5);
    beep(140, 0.08);
  }
  if (k === ' ') {
    if (state.screen === 'attract' || state.screen === 'over') startGame();
    else if (state.screen === 'play') { state.plunging = true; state.plunge = 0; }
  }
});
addEventListener('mousedown', (e) => {
  if (state.screen === 'attract' || state.screen === 'over') { startGame(); return; }
  if (state.balls.some((x) => x.state === 'lane')) { state.plunging = true; state.plunge = 0.7; }
  else setAction(e.clientX < innerWidth / 2 ? 'flipL' : 'flipR', true);
});
addEventListener('mouseup', (e) => {
  if (state.plunging) {
    state.plunging = false;
    const b = state.balls.find((x) => x.state === 'lane');
    if (b) { b.state = 'live'; b.vz = -124; b.vx = 0; beep(650, 0.12, 'triangle'); }
    state.plunge = 0;
  }
  setAction('flipL', false); setAction('flipR', false);
  void e;
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = false;
  if (k === 'a' || k === 'arrowleft' || (e.key === 'Shift' && e.location === 1)) setAction('flipL', false);
  if (k === 'd' || k === 'arrowright' || (e.key === 'Shift' && e.location === 2)) setAction('flipR', false);
  if (k === ' ' && state.plunging) {
    state.plunging = false;
    const b = state.balls.find((x) => x.state === 'lane');
    if (b) {
      b.state = 'live';
      b.vz = -(98 + state.plunge * 38);
      if (state.plunge > 0.55 && state.plunge < 0.8) {
        addScore(5000000);
        say('SKILL SHOT +5,000,000');
        fanfare();
      }
      b.vx = 0;
      beep(300 + state.plunge * 500, 0.12, 'triangle');
    }
    state.plunge = 0;
  }
});
stage.addEventListener('pointerdown', (e) => {
  if (state.screen !== 'play') { startGame(); return; }
  const r = stage.getBoundingClientRect();
  setAction(e.clientX - r.left < r.width / 2 ? 'flipL' : 'flipR', true);
});
addEventListener('pointerup', () => { setAction('flipL', false); setAction('flipR', false); });

// --- render loop -----------------------------------------------------------------
function syncMeshes(dt) {
  for (const b of state.balls) {
    if (b.state === 'ramp') {
      const p = b.ramp.curve.getPoint(Math.min(1, b.rampT));
      b.mesh.position.copy(p);
      b.x = p.x; b.z = p.z;
    } else {
      b.mesh.position.set(b.x, 1.3, b.z);
      b.mesh.rotation.x += b.vz * dt / b.r;
      b.mesh.rotation.z -= b.vx * dt / b.r;
    }
  }
  for (const f of flippers) f.grp.rotation.y = -f.angle;
  for (const bp of bumpers) {
    bp.capMat.emissiveIntensity = 0.85 + bp.flash * 2.6;
    const s = 1 + bp.flash * 0.13;
    bp.grp.scale.set(s, 1, s);
  }
  for (const d of drops) {
    d.mesh.position.y += ((d.down ? -1.2 : 1.7) - d.mesh.position.y) * Math.min(1, dt * 14);
    d.mat.emissiveIntensity = 0.9 + d.flash * 2.2;
  }
  for (const s of slings) s.mat.emissiveIntensity = 1.0 + s.flash * 2.4;
  scoopMat.emissiveIntensity = (state.multiball || state.wizard)
    ? 2.2 + Math.sin(state.time * 10) * 1.1 : 1.5;
  scoopMat.color.set(state.multiball || state.wizard ? 0xffe45e : 0xff8c1a);
  scoopMat.emissive.set(state.multiball || state.wizard ? 0xffc400 : 0xff8c1a);
  spinGrp.rotation.y = spinner.angle;
  crown.rotation.y = state.time * 0.9;
  crown.position.y = 6.4 + Math.sin(state.time * 2.1) * 0.55;
  lampMats.forEach((m, i) => { m.emissiveIntensity = Math.floor(state.time * 4 + i) % 4 === 0 ? 2.4 : 0.35; });
  plunger.position.z = 34.5 + (state.plunging ? state.plunge * 2.6 : 0);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vy -= 42 * dt;
    p.m.position.x += p.vx * dt;
    p.m.position.y += p.vy * dt;
    p.m.position.z += p.vz * dt;
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); }
  }
  const sh = state.shake * state.shake;
  camera.position.set(
    CAM.x + Math.sin(state.time * 47) * sh * 1.6,
    CAM.y + Math.sin(state.time * 39) * sh * 1.1,
    CAM.z,
  );
  camera.lookAt(0, 0, -3);
}

// screenshot staging
const shot = new URLSearchParams(location.search).get('shot');
resize();
hud();
if (shot === 'play') {
  startGame();
  state.score = 28400000; state.ball = 2; state.mission = 1; state.missionHits = 2;
  state.letters = [1, 1, 1, 0, 0];
  state.multiball = true; state.ballSave = 7;
  refreshLetters();
  for (const b of state.balls) scene.remove(b.mesh);
  state.balls = [];
  for (const [x, z, vx, vz] of [[0, -14, 9, -12], [-13, 5, -13, 7], [13, 12, 11, -4]]) {
    const b = newBall(x, z);
    b.state = 'live'; b.vx = vx; b.vz = vz;
    state.balls.push(b);
  }
  bumpers[1].flash = 1; bumpers[3].flash = 0.8;
  burst(0, -24, 0xff8c1a, 26);
  burst(-14, 9, 0xffe45e, 20);
  say('MULTIBALL! JACKPOT LIT!');
  hud();
  let frames = 0;
  const paint = () => {
    syncMeshes(0.016);
    renderer.render(scene, camera);
    if (++frames < 24) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const demo = newBall(0, -16);
  demo.state = 'live'; demo.vx = 16; demo.vz = -10;
  state.balls = [demo];
  let last = performance.now(), acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.plunging) state.plunge = Math.min(1, state.plunge + dt / 1.1);
    if (state.screen !== 'paused') {
      acc += dt;
      const h = 1 / 240;
      let n = 0;
      while (acc >= h && n < 40) { step(h); acc -= h; n++; }
      if (n === 40) acc = 0;
    }
    if (state.screen === 'attract' && state.balls.length === 0) {
      const b = newBall(0, -16);
      b.state = 'live'; b.vx = -15; b.vz = -12;
      state.balls = [b];
    }
    syncMeshes(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.__game = state;
