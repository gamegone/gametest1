import * as THREE from 'three';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { heightAt, canStep, resolveCollision, cameraClip } from './map.js';
import { buildMap } from './map-view.js';

// ---------------------------------------------------------------- diagnostics
const errEl = document.getElementById('err');
function showError(msg) {
  errEl.style.display = 'block';
  errEl.textContent += msg + '\n';
}
window.addEventListener('error', (e) => showError('Error: ' + (e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => showError('Rejection: ' + (e.reason && e.reason.message || e.reason)));

const clamp = THREE.MathUtils.clamp;

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x0a0e14, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0e14);
scene.fog = new THREE.Fog(0x0a0e14, 26, 85);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 200);

// ---------------------------------------------------------------- lights
scene.add(new THREE.HemisphereLight(0xa8dcff, 0x0b1119, 1.15));

const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
keyLight.position.set(5, 9, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 30;
keyLight.shadow.camera.left = -8;
keyLight.shadow.camera.right = 8;
keyLight.shadow.camera.top = 8;
keyLight.shadow.camera.bottom = -8;
keyLight.shadow.bias = -0.0006;
scene.add(keyLight);
scene.add(keyLight.target);

const rimLight = new THREE.PointLight(0x3fd0ff, 28, 26, 1.8);
rimLight.position.set(-5, 3.4, -6);
scene.add(rimLight);

const fillLight = new THREE.PointLight(0xff9f6b, 10, 20, 1.8);
fillLight.position.set(6, 2.2, -3);
scene.add(fillLight);

// ---------------------------------------------------------------- map
scene.add(buildMap());

// ---------------------------------------------------------------- state
const state = {
  keys: new Set(),
  model: null,
  mixer: null,
  actions: {},
  current: null,
  override: null,
  emote: null,
  ready: false
};

// Feet offset of the loaded model, before the map's ground height is added.
let baseY = 0;

const ONESHOT = ['Punch', 'Jump', 'Wave', 'ThumbsUp', 'Yes', 'No', 'Death', 'WalkJump'];

const clipLabel = document.getElementById('clipName');
const clipsEl = document.getElementById('clips');
const loadingEl = document.getElementById('loading');

// ---------------------------------------------------------------- animation
function fadeTo(name, dur = 0.25, once = false) {
  const next = state.actions[name];
  if (!next) return;
  if (state.current === name && !once) return;

  const prev = state.current ? state.actions[state.current] : null;
  next.reset();
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  next.clampWhenFinished = once;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  next.fadeIn(dur).play();
  if (prev && prev !== next) prev.fadeOut(dur);

  state.current = name;
  clipLabel.textContent = name;
  for (const btn of clipsEl.children) btn.classList.toggle('active', btn.dataset.clip === name);
}

function playClip(name) {
  if (!state.ready) return;
  if (ONESHOT.includes(name)) {
    state.emote = null;
    state.override = name;
    fadeTo(name, 0.12, true);
  } else {
    state.override = null;
    // A clicked loop previews until movement or another clip replaces it.
    state.emote = name === 'Idle' ? null : name;
    fadeTo(name, 0.22, false);
  }
}

function locomotionTarget(moving, running) {
  if (state.override) return null;
  if (moving) return running ? 'Running' : 'Walking';
  return state.emote || 'Idle';
}

// ---------------------------------------------------------------- load model
const loader = new GLTFLoader();
loader.load(
  './assets/RobotExpressive.glb',
  (gltf) => {
    const model = gltf.scene;
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    // Skinned meshes here carry inflated bind-pose bounds, so measure the skeleton.
    model.updateMatrixWorld(true);
    const boneBox = new THREE.Box3();
    const v = new THREE.Vector3();
    model.traverse((o) => {
      if (o.isBone) boneBox.expandByPoint(o.getWorldPosition(v));
    });
    const boneHeight = Math.max(boneBox.max.y - boneBox.min.y, 0.001);
    const scale = 1.62 / boneHeight;
    model.scale.setScalar(scale);
    baseY = -boneBox.min.y * scale;
    model.position.y = baseY;

    scene.add(model);
    state.model = model;

    state.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      state.actions[clip.name] = state.mixer.clipAction(clip);
    }
    state.mixer.addEventListener('finished', (e) => {
      if (state.override && e.action === state.actions[state.override]) {
        state.override = null;
        const next = state.emote || 'Idle';
        fadeTo(next, 0.25, false);
      }
    });

    buildButtons(gltf.animations.map((c) => c.name));
    state.ready = true;
    fadeTo('Idle', 0);
    loadingEl.classList.add('done');
  },
  undefined,
  (err) => showError('Failed to load character: ' + (err && err.message ? err.message : err))
);

function buildButtons(names) {
  clipsEl.innerHTML = '';
  for (const name of names) {
    const btn = document.createElement('button');
    btn.dataset.clip = name;
    btn.textContent = name;
    btn.addEventListener('click', () => playClip(name));
    clipsEl.appendChild(btn);
  }
}

// ---------------------------------------------------------------- camera orbit
const cam = { yaw: -0.5, pitch: 0.13, dist: 5.4, targetYaw: -0.5, targetPitch: 0.13, targetDist: 5.4 };
const camTarget = new THREE.Vector3(0, 1.0, 0);
const smoothTarget = new THREE.Vector3(0, 1.0, 0);

let dragging = false;
let dragMoved = 0;
let lastX = 0;
let lastY = 0;

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  dragMoved = 0;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  cam.targetYaw -= dx * 0.006;
  cam.targetPitch = clamp(cam.targetPitch + dy * 0.005, -0.15, 0.9);
});

canvas.addEventListener('pointerup', (e) => {
  dragging = false;
  if (dragMoved < 8) playClip('Punch');
  canvas.releasePointerCapture(e.pointerId);
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.targetDist = clamp(cam.targetDist + e.deltaY * 0.0035, 2.2, 12);
}, { passive: false });

// ---------------------------------------------------------------- input
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  state.keys.add(e.code);

  if (e.code === 'KeyF' || e.code === 'KeyJ') { e.preventDefault(); playClip('Punch'); }
  if (e.code === 'Space') { e.preventDefault(); playClip('Jump'); }
  if (e.code === 'KeyE') playClip('Wave');
  if (e.code === 'KeyQ') playClip('Dance');
  if (MOVE_KEYS.includes(e.code)) e.preventDefault();
});

window.addEventListener('keyup', (e) => state.keys.delete(e.code));
window.addEventListener('blur', () => state.keys.clear());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// ---------------------------------------------------------------- movement
const moveDir = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const BODY_RADIUS = 0.45;

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function updateMovement(dt) {
  const model = state.model;
  if (!model) return;

  forward.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  right.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));

  moveDir.set(0, 0, 0);
  const k = state.keys;
  if (k.has('KeyW') || k.has('ArrowUp')) moveDir.add(forward);
  if (k.has('KeyS') || k.has('ArrowDown')) moveDir.sub(forward);
  if (k.has('KeyD') || k.has('ArrowRight')) moveDir.add(right);
  if (k.has('KeyA') || k.has('ArrowLeft')) moveDir.sub(right);

  const moving = moveDir.lengthSq() > 0.0001;
  const running = k.has('ShiftLeft') || k.has('ShiftRight');

  if (moving) {
    moveDir.normalize();
    if (state.emote) state.emote = null;

    const step = (running ? 4.6 : 1.9) * dt;
    moveAxis(model, moveDir.x * step, 0);
    moveAxis(model, 0, moveDir.z * step);

    const targetYaw = Math.atan2(moveDir.x, moveDir.z);
    model.rotation.y += shortestAngle(model.rotation.y, targetYaw) * Math.min(1, dt * 11);
  }

  const groundY = heightAt(model.position.x, model.position.z);
  model.position.y += (baseY + groundY - model.position.y) * Math.min(1, dt * 14);

  const target = locomotionTarget(moving, running);
  if (target && target !== state.current) fadeTo(target, 0.22, false);
}

function moveAxis(model, dx, dz) {
  const { x, z } = model.position;
  if (!canStep(x, z, x + dx, z + dz)) return;
  const p = resolveCollision(x + dx, z + dz, BODY_RADIUS, heightAt(x, z));
  model.position.x = p.x;
  model.position.z = p.z;
}

function updateCamera(dt) {
  cam.yaw += shortestAngle(cam.yaw, cam.targetYaw) * Math.min(1, dt * 12);
  cam.pitch += (cam.targetPitch - cam.pitch) * Math.min(1, dt * 12);
  cam.dist += (cam.targetDist - cam.dist) * Math.min(1, dt * 10);

  if (state.model) camTarget.set(state.model.position.x, state.model.position.y - baseY + 1.0, state.model.position.z);
  smoothTarget.lerp(camTarget, Math.min(1, dt * 8));

  const cosPitch = Math.cos(cam.pitch);
  const camX = smoothTarget.x + Math.sin(cam.yaw) * cosPitch * cam.dist;
  const camZ = smoothTarget.z + Math.cos(cam.yaw) * cosPitch * cam.dist;
  const clip = cameraClip(smoothTarget.x, smoothTarget.z, camX, camZ);
  camera.position.set(
    smoothTarget.x + (camX - smoothTarget.x) * clip,
    smoothTarget.y + Math.sin(cam.pitch) * cam.dist + 0.35,
    smoothTarget.z + (camZ - smoothTarget.z) * clip
  );
  camera.lookAt(smoothTarget);
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state.mixer) state.mixer.update(dt);
  updateMovement(dt);
  updateCamera(dt);
  if (state.model) {
    keyLight.position.set(state.model.position.x + 5, 9, state.model.position.z + 6);
    keyLight.target.position.set(state.model.position.x, 0, state.model.position.z);
  }
  renderer.render(scene, camera);
}

updateCamera(0.016);
frame();

