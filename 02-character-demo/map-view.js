import * as THREE from 'three';
import { MAP } from './map.js';

const CYAN = 0x4fe3ff;
const DECK = 0x1b2a38;
const BODY = 0x22303c;

function standard(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.08, ...opts });
}

function neon(color = CYAN, opacity = 0.9) {
  return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
}

function block(w, h, d, material) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}

function rampGeometry(r) {
  const a0 = [r.minX, 0, r.minZ];
  const a1 = [r.minX, 0, r.maxZ];
  const b0 = [r.maxX, 0, r.minZ];
  const b1 = [r.maxX, 0, r.maxZ];
  const c0 = [r.maxX, r.high, r.minZ];
  const c1 = [r.maxX, r.high, r.maxZ];
  const triangles = [
    a0, a1, c1, a0, c1, c0, // slope
    b0, c1, b1, b0, c0, c1, // back
    a0, b0, b1, a0, b1, a1, // bottom
    a0, c0, b0, a1, b1, c1, // sides
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildMap() {
  const group = new THREE.Group();

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), standard(0x101923, { roughness: 0.96 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const grid = new THREE.GridHelper(64, 64, 0x2a5570, 0x16232e);
  grid.position.y = 0.006;
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  group.add(grid);

  for (const w of MAP.walls) {
    const wall = block(w.w, w.h, w.d, standard(0x18242f, { roughness: 0.92 }));
    wall.position.set(w.x, w.h / 2, w.z);
    wall.castShadow = wall.receiveShadow = true;
    group.add(wall);

    const cap = block(w.w + 0.08, 0.06, w.d + 0.08, neon(CYAN, 0.85));
    cap.position.set(w.x, w.h + 0.03, w.z);
    group.add(cap);
  }

  const p = MAP.platform;
  const pw = p.maxX - p.minX;
  const pd = p.maxZ - p.minZ;
  const platform = block(pw, p.top, pd, standard(DECK, { metalness: 0.18 }));
  platform.position.set((p.minX + p.maxX) / 2, p.top / 2, (p.minZ + p.maxZ) / 2);
  platform.castShadow = platform.receiveShadow = true;
  group.add(platform);

  const trimY = p.top + 0.02;
  const edgeX = block(pw + 0.08, 0.04, 0.08, neon(CYAN, 0.8));
  const edgeZ = block(0.08, 0.04, pd + 0.08, neon(CYAN, 0.8));
  for (const z of [p.minZ, p.maxZ]) {
    const edge = edgeX.clone();
    edge.position.set((p.minX + p.maxX) / 2, trimY, z);
    group.add(edge);
  }
  for (const x of [p.minX, p.maxX]) {
    const edge = edgeZ.clone();
    edge.position.set(x, trimY, (p.minZ + p.maxZ) / 2);
    group.add(edge);
  }

  const ramp = new THREE.Mesh(rampGeometry(MAP.ramp), standard(DECK, { metalness: 0.18 }));
  ramp.castShadow = ramp.receiveShadow = true;
  group.add(ramp);

  for (const c of MAP.crates) {
    const crate = block(c.s, c.h, c.s, standard(BODY, { metalness: 0.2, roughness: 0.7 }));
    crate.position.set(c.x, c.h / 2, c.z);
    crate.castShadow = crate.receiveShadow = true;
    group.add(crate);

    const lid = new THREE.Mesh(new THREE.PlaneGeometry(c.s * 0.55, c.s * 0.55), neon(CYAN, 0.4));
    lid.rotation.x = -Math.PI / 2;
    lid.position.set(c.x, c.h + 0.004, c.z);
    group.add(lid);
  }

  for (const p of MAP.pillars) {
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(p.r, p.r, p.h, 20),
      standard(0x1e2c38, { metalness: 0.3, roughness: 0.6 })
    );
    pillar.position.set(p.x, p.h / 2, p.z);
    pillar.castShadow = pillar.receiveShadow = true;
    group.add(pillar);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(p.r + 0.05, p.r + 0.05, 0.07, 20),
      neon(CYAN, 0.8)
    );
    band.position.set(p.x, p.h * 0.72, p.z);
    group.add(band);
  }

  for (const r of MAP.rocks) {
    const rock = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r.s, 0),
      standard(0x1a2530, { flatShading: true, roughness: 0.95 })
    );
    rock.position.set(r.x, r.s * 0.55, r.z);
    rock.scale.set(1, 0.7, 1);
    rock.rotation.set(r.s * 1.7, r.s * 4.1, r.s * 2.3);
    rock.castShadow = rock.receiveShadow = true;
    group.add(rock);
  }

  for (const p of MAP.posts) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, p.h, 8),
      standard(0x2a3a48, { metalness: 0.4 })
    );
    pole.position.set(p.x, p.h / 2, p.z);
    pole.castShadow = true;
    group.add(pole);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), neon(0xbdf4ff, 0.95));
    bulb.position.set(p.x, p.h + 0.1, p.z);
    group.add(bulb);
  }

  const pad = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.7, 64), neon(CYAN, 0.55));
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.012;
  group.add(pad);

  const pathMat = neon(CYAN, 0.28);
  for (const [w, d, x, z] of [
    [3.4, 0.45, 1.7, 0],
    [3.4, 0.45, -1.7, 0],
    [0.45, 3.4, 0, 1.7],
    [0.45, 3.4, 0, -1.7],
  ]) {
    const path = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pathMat);
    path.rotation.x = -Math.PI / 2;
    path.position.set(x, 0.011, z);
    group.add(path);
  }

  return group;
}
