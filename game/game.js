import * as THREE from './vendor/three.module.js';

// ---------------------------------------------------------------- diagnostics
const errEl = document.getElementById('err');
function showError(msg) {
  errEl.style.display = 'block';
  errEl.textContent += msg + '\n';
}
window.addEventListener('error', (e) => showError('Error: ' + (e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => showError('Rejection: ' + (e.reason && e.reason.message || e.reason)));

// ---------------------------------------------------------------- constants
const LANES = [-2.4, 0, 2.4];
const SPAWN_Z = -95;
const KILL_Z = 14;
const BASE_SPEED = 22;
const MAX_SPEED = 74;
const START_HEALTH = 3;

const clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x05060a, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x05060a, 45, 155);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 3.5, 8.6);

scene.add(new THREE.AmbientLight(0x2b3d4f, 1.4));
const keyLight = new THREE.DirectionalLight(0xa8e4ff, 1.2);
keyLight.position.set(4, 9, 5);
scene.add(keyLight);

// ---------------------------------------------------------------- textures
function radialTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.22, 'rgba(255,255,255,0.62)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.16)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function gridTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#05070d';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(0,205,255,0.40)';
  g.lineWidth = 6;
  g.strokeRect(0, 0, s, s);
  g.strokeStyle = 'rgba(0,150,255,0.06)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(s / 2, 0); g.lineTo(s / 2, s);
  g.moveTo(0, s / 2); g.lineTo(s, s / 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(30, 200);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function wallTexture() {
  const w = 8, h = 128;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, h, 0, 0);
  grd.addColorStop(0, 'rgba(0,225,255,0.50)');
  grd.addColorStop(0.30, 'rgba(0,120,255,0.10)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const glowTex = radialTexture();

// ---------------------------------------------------------------- world
const floorTex = gridTexture();
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(64, 420),
  new THREE.MeshBasicMaterial({ map: floorTex })
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, -170);
scene.add(floor);

const railMat = new THREE.MeshBasicMaterial({ color: 0x2fe6ff });
for (const x of [-7.4, 7.4]) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 420), railMat);
  rail.position.set(x, 0.07, -170);
  scene.add(rail);
}

const wallTex = wallTexture();
for (const x of [-7.4, 7.4]) {
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 7),
    new THREE.MeshBasicMaterial({
      map: wallTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, opacity: 0.85
    })
  );
  wall.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
  wall.position.set(x, 3.2, -170);
  scene.add(wall);
}

// distant starfield
const STAR_COUNT = 900;
const starPos = new Float32Array(STAR_COUNT * 3);
for (let i = 0; i < STAR_COUNT; i++) {
  starPos[i * 3] = rand(-45, 45);
  starPos[i * 3 + 1] = rand(1.5, 34);
  starPos[i * 3 + 2] = rand(-340, 20);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  color: 0xa9ecff, size: 0.85, map: glowTex, transparent: true, opacity: 0.8,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true
}));
scene.add(stars);

const horizonGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTex, color: 0x1e9fd0, transparent: true, opacity: 0.5,
  blending: THREE.AdditiveBlending, depthWrite: false, fog: false
}));
horizonGlow.scale.set(70, 22, 1);
horizonGlow.position.set(0, 1.5, -125);
scene.add(horizonGlow);

// ---------------------------------------------------------------- player
const player = new THREE.Group();
player.position.set(0, 0.95, 0);
scene.add(player);

const shipMat = new THREE.MeshStandardMaterial({
  color: 0x0af0d8, emissive: 0x00ffd0, emissiveIntensity: 1.7,
  metalness: 0.55, roughness: 0.22
});
const ship = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), shipMat);
ship.scale.set(1, 0.72, 1.75);
player.add(ship);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.95, 0.035, 8, 48),
  new THREE.MeshBasicMaterial({ color: 0x8ffcff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
);
ring.rotation.x = Math.PI / 2;
player.add(ring);

const shipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTex, color: 0x37ffe0, transparent: true,
  blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85
}));
shipGlow.scale.setScalar(3.6);
player.add(shipGlow);

const shipLight = new THREE.PointLight(0x3cffe4, 26, 22, 1.7);
shipLight.position.set(0, 0.4, -0.6);
player.add(shipLight);

// ---------------------------------------------------------------- particles
const PARTICLES = 320;
const particles = [];
for (let i = 0; i < PARTICLES; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0
  }));
  sprite.visible = false;
  sprite.userData = { life: 0, maxLife: 1, vel: new THREE.Vector3(), size: 1 };
  scene.add(sprite);
  particles.push(sprite);
}
let pCursor = 0;

function emit(x, y, z, color, opts = {}) {
  const { count = 1, spread = 0.5, speed = 3, size = 0.7, life = 0.5 } = opts;
  for (let i = 0; i < count; i++) {
    const p = particles[pCursor];
    pCursor = (pCursor + 1) % PARTICLES;
    p.visible = true;
    p.position.set(x + rand(-spread, spread) * 0.2, y + rand(-spread, spread) * 0.2, z + rand(-spread, spread) * 0.2);
    p.material.color.set(color);
    p.material.opacity = 1;
    const l = life * rand(0.75, 1.25);
    p.userData.life = l;
    p.userData.maxLife = l;
    p.userData.size = size * rand(0.7, 1.3);
    p.userData.vel.set(rand(-speed, speed), rand(-speed * 0.35, speed * 0.7), rand(-speed, speed));
    p.scale.setScalar(p.userData.size);
  }
}

function updateParticles(dt, worldSpeed) {
  for (const p of particles) {
    if (!p.visible) continue;
    const d = p.userData;
    d.life -= dt;
    if (d.life <= 0) { p.visible = false; p.material.opacity = 0; continue; }
    const t = d.life / d.maxLife;
    p.position.addScaledVector(d.vel, dt);
    p.position.z += worldSpeed * dt;
    d.vel.multiplyScalar(1 - 2.4 * dt);
    p.material.opacity = t * t;
    p.scale.setScalar(d.size * (0.35 + t * 0.9));
  }
}

// ---------------------------------------------------------------- obstacles
const OB_POOL = 26;
const obGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const obEdgeGeo = new THREE.EdgesGeometry(obGeo);
const obMat = new THREE.MeshStandardMaterial({
  color: 0x300010, emissive: 0xff1f45, emissiveIntensity: 1.15, metalness: 0.4, roughness: 0.35
});
const obEdgeMat = new THREE.LineBasicMaterial({ color: 0xff6b8a });

const obstacles = [];
for (let i = 0; i < OB_POOL; i++) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(obGeo, obMat));
  g.add(new THREE.LineSegments(obEdgeGeo, obEdgeMat));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff2a55, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7
  }));
  glow.scale.setScalar(4.2);
  g.add(glow);
  g.visible = false;
  g.userData = { active: false, lane: 0, spin: 0 };
  scene.add(g);
  obstacles.push(g);
}

function spawnObstacle(lane, z) {
  const g = obstacles.find((o) => !o.userData.active);
  if (!g) return;
  g.userData.active = true;
  g.userData.hit = false;
  g.userData.lane = lane;
  g.userData.spin = rand(-0.8, 0.8);
  g.position.set(LANES[lane], 0.9, z);
  g.rotation.set(rand(-0.15, 0.15), rand(-0.3, 0.3), rand(-0.15, 0.15));
  g.visible = true;
}

// ---------------------------------------------------------------- orbs
const ORB_POOL = 60;
const orbGeo = new THREE.IcosahedronGeometry(0.3, 0);
const orbMat = new THREE.MeshStandardMaterial({
  color: 0xffd35e, emissive: 0xffb400, emissiveIntensity: 1.9, metalness: 0.3, roughness: 0.2
});
const orbs = [];
for (let i = 0; i < ORB_POOL; i++) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(orbGeo, orbMat));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffcf4a, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75
  }));
  glow.scale.setScalar(1.9);
  g.add(glow);
  g.visible = false;
  g.userData = { active: false, bob: rand(0, Math.PI * 2) };
  scene.add(g);
  orbs.push(g);
}

function spawnOrb(lane, z) {
  const g = orbs.find((o) => !o.userData.active);
  if (!g) return;
  g.userData.active = true;
  g.position.set(LANES[lane], 1.05, z);
  g.visible = true;
}

// ---------------------------------------------------------------- audio
let actx = null;
function audioCtx() {
  if (!actx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) actx = new Ctx();
  }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function beep(freq, dur, type = 'sine', vol = 0.07, slideTo = 0) {
  const a = audioCtx();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, a.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + dur + 0.02);
}

// ---------------------------------------------------------------- state
const state = {
  mode: 'menu',
  score: 0,
  best: Number(localStorage.getItem('neondrift.best') || 0),
  distance: 0,
  speed: BASE_SPEED,
  health: START_HEALTH,
  combo: 1,
  comboTimer: 0,
  invuln: 0,
  lane: 1,
  playerX: 0,
  playerVel: 0,
  shake: 0,
  spawnTimer: 1.2,
  time: 0
};

// ---------------------------------------------------------------- HUD
const el = {
  score: document.getElementById('score'),
  best: document.getElementById('best'),
  hearts: document.getElementById('hearts'),
  combo: document.getElementById('combo'),
  veloFill: document.getElementById('veloFill'),
  hud: document.getElementById('hud'),
  overlay: document.getElementById('overlay'),
  card: document.getElementById('card')
};

function renderHearts() {
  const pips = el.hearts.children;
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('lost', i >= state.health);
}

function updateHUD() {
  el.score.textContent = Math.floor(state.score);
  el.best.textContent = Math.floor(state.best);
  const pct = ((state.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 100;
  el.veloFill.style.width = clamp(pct, 0, 100) + '%';
  el.combo.textContent = 'COMBO x' + state.combo;
  el.combo.classList.toggle('on', state.combo > 1);
}

function showOverlay(html) {
  el.card.innerHTML = html;
  el.overlay.classList.remove('hidden');
  el.hud.classList.remove('on');
}

function hideOverlay() {
  el.overlay.classList.add('hidden');
  el.hud.classList.add('on');
}

function menuScreen() {
  showOverlay(`
    <div class="kicker">Endless Neon Runner</div>
    <h1>NEON<br>DRIFT</h1>
    <div class="sub">Collect the gold. Dodge the red.</div>
    <div class="keys">
      <div class="key"><b>A</b> / <b>D</b> or <b>&larr;</b> <b>&rarr;</b> steer</div>
      <div class="key"><b>Space</b> start</div>
      <div class="key"><b>P</b> pause</div>
      <div class="key">Tap screen on mobile</div>
    </div>
    <div class="cta">Press Space to fly</div>
  `);
}

function overScreen() {
  showOverlay(`
    <div class="kicker">Run Complete</div>
    <h1 class="pink">WRECKED</h1>
    <div class="stats">
      <div class="stat"><div class="label">Score</div><div class="value">${Math.floor(state.score)}</div></div>
      <div class="stat"><div class="label">Best</div><div class="value">${Math.floor(state.best)}</div></div>
    </div>
    <div class="cta">Press Space to retry</div>
  `);
}

function pauseScreen() {
  showOverlay(`
    <div class="kicker">Systems Idle</div>
    <h1>PAUSED</h1>
    <div class="sub">Press P or Space to resume</div>
    <div class="cta">Resume</div>
  `);
}

// ---------------------------------------------------------------- game flow
function resetWorld() {
  for (const o of obstacles) { o.visible = false; o.userData.active = false; }
  for (const o of orbs) { o.visible = false; o.userData.active = false; }
  for (const p of particles) { p.visible = false; p.material.opacity = 0; }
}

function startGame() {
  resetWorld();
  state.mode = 'playing';
  state.score = 0;
  state.distance = 0;
  state.speed = BASE_SPEED;
  state.health = START_HEALTH;
  state.combo = 1;
  state.comboTimer = 0;
  state.invuln = 1;
  state.lane = 1;
  state.playerX = 0;
  state.playerVel = 0;
  state.shake = 0;
  state.spawnTimer = 1.4;
  player.position.x = 0;
  player.rotation.set(0, 0, 0);
  player.visible = true;
  hideOverlay();
  renderHearts();
  updateHUD();
  audioCtx();
  beep(420, 0.12, 'triangle', 0.06, 880);
  beep(660, 0.16, 'triangle', 0.05, 1320);
}

function gameOver() {
  state.mode = 'over';
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem('neondrift.best', String(Math.floor(state.best)));
  }
  for (const o of obstacles) { o.visible = false; o.userData.active = false; }
  for (const o of orbs) { o.visible = false; o.userData.active = false; }
  player.visible = false;
  emit(player.position.x, 1, 0, 0x66fff0, { count: 40, spread: 3, speed: 9, size: 1.6, life: 0.9 });
  emit(player.position.x, 1, 0, 0xff5577, { count: 20, spread: 3, speed: 6, size: 1.2, life: 0.7 });
  state.shake = 1.2;
  beep(320, 0.5, 'sawtooth', 0.11, 60);
  overScreen();
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    pauseScreen();
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    hideOverlay();
  }
}

function moveLane(dir) {
  if (state.mode !== 'playing') return;
  const next = clamp(state.lane + dir, 0, LANES.length - 1);
  if (next !== state.lane) {
    state.lane = next;
    beep(760, 0.05, 'square', 0.025, 900);
  }
}

function takeHit() {
  if (state.invuln > 0) return;
  state.health--;
  state.invuln = 1.7;
  state.combo = 1;
  state.comboTimer = 0;
  state.shake = 1;
  emit(player.position.x, 1, 0, 0xff3355, { count: 22, spread: 2, speed: 7, size: 1.2, life: 0.6 });
  beep(150, 0.28, 'sawtooth', 0.12, 55);
  renderHearts();
  if (state.health <= 0) gameOver();
}

// ---------------------------------------------------------------- spawning
function spawnRow() {
  const r = Math.random();
  const blockCount = r < 0.55 ? 1 : r < 0.85 ? 2 : 0;
  const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
  const blocked = lanes.slice(0, blockCount);
  for (const lane of blocked) spawnObstacle(lane, SPAWN_Z);

  const free = [0, 1, 2].filter((l) => !blocked.includes(l));
  const orbLane = free[Math.floor(Math.random() * free.length)];
  if (blockCount === 0 || Math.random() < 0.6) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) spawnOrb(orbLane, SPAWN_Z - i * 3.4);
  }
}

// ---------------------------------------------------------------- update
function update(dt) {
  state.time += dt;
  const playing = state.mode === 'playing';
  const worldSpeed = playing ? state.speed : state.mode === 'paused' ? 0 : 11;

  floorTex.offset.y += worldSpeed * dt * 0.5;

  const sp = starGeo.attributes.position;
  for (let i = 0; i < STAR_COUNT; i++) {
    let z = sp.getZ(i) + worldSpeed * dt;
    if (z > 22) {
      z -= 362;
      sp.setX(i, rand(-45, 45));
      sp.setY(i, rand(1.5, 34));
    }
    sp.setZ(i, z);
  }
  sp.needsUpdate = true;

  if (playing) {
    state.distance += state.speed * dt;
    state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.distance * 0.012);
    state.score += state.speed * dt * 0.55;
    state.invuln = Math.max(0, state.invuln - dt);

    if (state.combo > 1) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // lane movement
    const targetX = LANES[state.lane];
    const k = 1 - Math.exp(-15 * dt);
    const prevX = state.playerX;
    state.playerX += (targetX - state.playerX) * k;
    state.playerVel = (state.playerX - prevX) / Math.max(dt, 1e-4);

    // spawning
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnRow();
      state.spawnTimer = clamp(0.98 - state.distance * 0.00004, 0.56, 0.98);
    }

    // obstacles
    for (const o of obstacles) {
      if (!o.userData.active) continue;
      o.position.z += state.speed * dt;
      o.rotation.x += o.userData.spin * dt * 0.5;
      o.rotation.y += o.userData.spin * dt * 0.8;
      if (o.position.z > -1.1 && o.position.z < 1.1 && !o.userData.hit) {
        if (Math.abs(o.position.x - state.playerX) < 0.92) {
          o.userData.hit = true;
          emit(o.position.x, o.position.y, o.position.z, 0xff4466, { count: 16, spread: 1.2, speed: 6, size: 1.1, life: 0.55 });
          takeHit();
        }
      }
      if (o.position.z > KILL_Z) {
        o.visible = false;
        o.userData.active = false;
        o.userData.hit = false;
      }
    }

    // orbs
    for (const o of orbs) {
      if (!o.userData.active) continue;
      o.position.z += state.speed * dt;
      o.userData.bob += dt * 3;
      o.position.y = 1.05 + Math.sin(o.userData.bob) * 0.12;
      o.rotation.y += dt * 2.2;
      o.rotation.x += dt * 1.1;
      if (Math.abs(o.position.z) < 1.1 && Math.abs(o.position.x - state.playerX) < 1.0) {
        o.visible = false;
        o.userData.active = false;
        state.combo = Math.min(8, state.combo + 1);
        state.comboTimer = 2.6;
        state.score += 20 * state.combo;
        emit(o.position.x, o.position.y, o.position.z, 0xffd45e, { count: 10, spread: 0.5, speed: 3.2, size: 0.85, life: 0.45 });
        beep(620 + state.combo * 70, 0.08, 'triangle', 0.05, 1100 + state.combo * 90);
      } else if (o.position.z > KILL_Z) {
        o.visible = false;
        o.userData.active = false;
      }
    }

    // ship trail
    emit(state.playerX, 0.95, 0.75, 0x35ffe0, { count: 2, spread: 0.35, speed: 0.9, size: 0.75, life: 0.34 });
  }

  // player transform
  player.position.x = state.playerX;
  player.position.y = 0.95 + Math.sin(state.time * 3.2) * 0.06;
  const bank = clamp(-state.playerVel * 0.055, -0.55, 0.55);
  player.rotation.z += (bank - player.rotation.z) * Math.min(1, dt * 12);
  player.rotation.y += (-state.playerVel * 0.02 - player.rotation.y) * Math.min(1, dt * 10);
  ring.rotation.z += dt * 1.6;
  const blink = state.invuln > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(state.time * 16)) : 1;
  shipGlow.material.opacity = 0.85 * blink;
  ship.material.emissiveIntensity = 1.7 * blink;
  shipLight.intensity = 26 * blink;

  updateParticles(dt, playing ? state.speed : worldSpeed * 0.4);

  // camera
  state.shake = Math.max(0, state.shake - dt * 2.2);
  const shakeAmp = state.shake * state.shake * 0.55;
  const camTargetX = state.playerX * 0.32;
  camera.position.x += (camTargetX - camera.position.x) * Math.min(1, dt * 5);
  camera.position.y = 3.5 + Math.sin(state.time * 1.4) * 0.06;
  camera.position.z = 8.6;
  camera.position.x += rand(-shakeAmp, shakeAmp);
  camera.position.y += rand(-shakeAmp, shakeAmp);
  camera.lookAt(state.playerX * 0.22, 1.0, -9);

  updateHUD();
}

// ---------------------------------------------------------------- input
function primaryAction() {
  if (state.mode === 'menu' || state.mode === 'over') startGame();
  else if (state.mode === 'paused') togglePause();
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
    e.preventDefault();
    primaryAction();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    togglePause();
    return;
  }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); moveLane(-1); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); moveLane(1); }
}, { passive: false });

let pointerStart = null;
canvas.addEventListener('pointerdown', (e) => {
  pointerStart = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (state.mode === 'menu' || state.mode === 'over') primaryAction();
});
canvas.addEventListener('pointerup', (e) => {
  if (!pointerStart || state.mode !== 'playing') { pointerStart = null; return; }
  const dx = e.clientX - pointerStart.x;
  if (Math.abs(dx) > 26) moveLane(dx > 0 ? 1 : -1);
  else moveLane(e.clientX < window.innerWidth / 2 ? -1 : 1);
  pointerStart = null;
});
canvas.addEventListener('pointercancel', () => { pointerStart = null; });

el.overlay.addEventListener('click', () => primaryAction());

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'playing') togglePause();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  renderer.render(scene, camera);
}

renderHearts();
updateHUD();
menuScreen();
frame();
