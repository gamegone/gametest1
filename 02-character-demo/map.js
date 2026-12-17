// Layout and collision math for the demo map. No three.js imports so it can be
// tested in isolation; map-view.js turns this data into meshes.

export const STEP_HEIGHT = 0.35;

export const MAP = {
  bounds: 29.55,
  platform: { minX: 6, maxX: 11, minZ: -3, maxZ: 3, top: 0.8 },
  ramp: { minX: 3.6, maxX: 6, minZ: -1.5, maxZ: 1.5, low: 0, high: 0.8 },
  walls: [
    { x: 0, z: 30.6, w: 62.4, d: 1.2, h: 3 },
    { x: 0, z: -30.6, w: 62.4, d: 1.2, h: 3 },
    { x: 30.6, z: 0, w: 1.2, d: 62.4, h: 3 },
    { x: -30.6, z: 0, w: 1.2, d: 62.4, h: 3 },
  ],
  crates: [
    { x: 5, z: 5, s: 1.6, h: 1.6 },
    { x: 6.9, z: 5.6, s: 1.1, h: 1.1 },
    { x: -6, z: 3, s: 2.0, h: 1.8 },
    { x: -7.6, z: 4.8, s: 1.2, h: 1.2 },
    { x: 3, z: -8, s: 1.6, h: 1.6 },
    { x: -4, z: -9, s: 1.3, h: 1.3 },
  ],
  pillars: [
    { x: -10, z: -8, r: 0.55, h: 2.6 },
    { x: -10, z: 8, r: 0.55, h: 2.6 },
    { x: 14, z: -10, r: 0.55, h: 2.6 },
    { x: 14, z: 10, r: 0.55, h: 2.6 },
  ],
  rocks: [
    { x: 18, z: 4, s: 0.9, r: 0.85 },
    { x: -16, z: -4, s: 0.7, r: 0.65 },
    { x: 20, z: -14, s: 1.0, r: 0.95 },
    { x: -20, z: 12, s: 0.8, r: 0.75 },
    { x: 12, z: 16, s: 0.7, r: 0.65 },
    { x: -14, z: 18, s: 0.6, r: 0.55 },
  ],
  posts: [
    { x: -3, z: -3, h: 2.2 },
    { x: 3, z: -3, h: 2.2 },
    { x: -3, z: 3, h: 2.2 },
    { x: 3, z: 3, h: 2.2 },
  ],
};

const BOXES = [
  ...MAP.walls.map((w) => ({
    minX: w.x - w.w / 2,
    maxX: w.x + w.w / 2,
    minZ: w.z - w.d / 2,
    maxZ: w.z + w.d / 2,
    top: w.h,
    walkable: false,
  })),
  ...MAP.crates.map((c) => ({
    minX: c.x - c.s / 2,
    maxX: c.x + c.s / 2,
    minZ: c.z - c.s / 2,
    maxZ: c.z + c.s / 2,
    top: c.h,
    walkable: false,
  })),
  {
    minX: MAP.platform.minX,
    maxX: MAP.platform.maxX,
    minZ: MAP.platform.minZ,
    maxZ: MAP.platform.maxZ,
    top: MAP.platform.top,
    walkable: true,
  },
];

const CIRCLES = [
  ...MAP.pillars.map((p) => ({ x: p.x, z: p.z, r: p.r })),
  ...MAP.rocks.map((r) => ({ x: r.x, z: r.z, r: r.r })),
  ...MAP.posts.map((p) => ({ x: p.x, z: p.z, r: 0.16 })),
];

export function heightAt(x, z) {
  const p = MAP.platform;
  if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) return p.top;
  const r = MAP.ramp;
  if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
    return r.low + ((r.high - r.low) * (x - r.minX)) / (r.maxX - r.minX);
  }
  return 0;
}

export function canStep(fromX, fromZ, toX, toZ) {
  return heightAt(toX, toZ) - heightAt(fromX, fromZ) <= STEP_HEIGHT;
}

export function resolveCollision(x, z, radius, groundY) {
  for (let pass = 0; pass < 3; pass++) {
    let hit = false;
    for (const b of BOXES) {
      if (b.walkable && b.top - groundY <= STEP_HEIGHT) continue;
      const minX = b.minX - radius;
      const maxX = b.maxX + radius;
      const minZ = b.minZ - radius;
      const maxZ = b.maxZ + radius;
      if (x <= minX || x >= maxX || z <= minZ || z >= maxZ) continue;
      const pushLeft = x - minX;
      const pushRight = maxX - x;
      const pushBack = z - minZ;
      const pushFront = maxZ - z;
      const min = Math.min(pushLeft, pushRight, pushBack, pushFront);
      if (min === pushLeft) x = minX;
      else if (min === pushRight) x = maxX;
      else if (min === pushBack) z = minZ;
      else z = maxZ;
      hit = true;
    }
    for (const c of CIRCLES) {
      const dx = x - c.x;
      const dz = z - c.z;
      const rr = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-4;
      x = c.x + (dx / d) * rr;
      z = c.z + (dz / d) * rr;
      hit = true;
    }
    if (!hit) break;
  }
  return {
    x: Math.min(MAP.bounds, Math.max(-MAP.bounds, x)),
    z: Math.min(MAP.bounds, Math.max(-MAP.bounds, z)),
  };
}

// Fraction of the target -> camera segment that stays clear of the walls.
export function cameraClip(fromX, fromZ, toX, toZ, pad = 0.8) {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  let t = 1;
  for (const w of MAP.walls) {
    const minX = w.x - w.w / 2 - pad;
    const maxX = w.x + w.w / 2 + pad;
    const minZ = w.z - w.d / 2 - pad;
    const maxZ = w.z + w.d / 2 + pad;
    let t0 = 0;
    let t1 = 1;
    if (Math.abs(dx) < 1e-9) {
      if (fromX <= minX || fromX >= maxX) continue;
    } else {
      let a = (minX - fromX) / dx;
      let b = (maxX - fromX) / dx;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
    }
    if (Math.abs(dz) < 1e-9) {
      if (fromZ <= minZ || fromZ >= maxZ) continue;
    } else {
      let a = (minZ - fromZ) / dz;
      let b = (maxZ - fromZ) / dz;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
    }
    if (t0 <= t1 && t1 > 0 && t0 < t) t = Math.max(0, t0);
  }
  return t;
}
