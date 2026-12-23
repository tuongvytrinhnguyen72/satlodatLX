import * as THREE from 'three';
import {
  VILLAGE_BUILDINGS,
  getStreamCenterZ,
  getVillageHeight,
} from '../game/villageData';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WeatherFxHandle {
  update: (params: {
    dt: number;
    elapsed: number;
    rainStrength: number; // 0..1.4 (memory storm pushes > 1)
    playerX: number;
    playerZ: number;
    playerMoving: boolean;
    playerSprint: boolean;
    playerY: number;
    playerYaw: number;
    streamOffsetY: number;
  }) => void;
  dispose: () => void;
}

/**
 * Generates seamless glossy wet water-streak canvas texture for hillside & road runoff.
 */
function createRunoffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(148,180,204,0)');
  grad.addColorStop(0.25, 'rgba(182,212,232,0.38)');
  grad.addColorStop(0.5, 'rgba(220,240,252,0.58)');
  grad.addColorStop(0.75, 'rgba(182,212,232,0.34)');
  grad.addColorStop(1, 'rgba(148,180,204,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = 'rgba(236, 248, 255, 0.45)';
  const rng = mulberry32(4207);
  for (let i = 0; i < 36; i++) {
    const x = 18 + rng() * 92;
    const y = rng() * 256;
    const h = 16 + rng() * 38;
    ctx.fillRect(x, y, 2.5, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.5);
  return tex;
}

/**
 * Generates reusable rain-streaked puddle/road coordinates synchronized with villageArtPass.
 */
const PUDDLE_RIPPLE_ZONES: Array<[number, number, number]> = [
  [-21, 0.4, 1.3],
  [-12, -0.6, 1.05],
  [-3.8, 1.1, 1.15],
  [4.5, -0.4, 1.25],
  [13.5, 0.6, 1.0],
  [1.8, -4.8, 0.95],
  [12.2, -4.5, 1.1],
  [-8.8, -3.2, 0.95],
  [-0.6, 8.8, 1.1],
  [0.5, 12.6, 1.05],
  [-30.8, -6.5, 1.3],
  [-33.2, 3.8, 1.4],
  [-31.2, 13.5, 1.45],
  [-15.2, 4.4, 1.0],
  [-2.4, 7.6, 0.95],
];

/**
 * Creates lightweight, GPU-friendly procedural weather FX layers:
 * 1. Near-camera wind-slanted soft rain streaks (depth cue vs distant rain)
 * 2. Expanding rain ripples on puddles & stream surface (InstancedMesh)
 * 3. Water droplets dripping from village building roof eaves (InstancedMesh)
 * 4. Animated thin rainwater runoff streaks sliding down sloped paths
 * 5. Pooled hero boot water-splash puffs when running/walking in rain (InstancedMesh)
 */
export function buildVillageWeatherFx(scene: THREE.Scene): WeatherFxHandle {
  const rng = mulberry32(90210);
  const group = new THREE.Group();
  scene.add(group);

  // ---- 1. Near-camera softer slanted rain layer ----
  const nearCount = 340;
  const nearPos = new Float32Array(nearCount * 6);
  for (let i = 0; i < nearCount; i++) {
    const idx = i * 6;
    const x = (rng() - 0.5) * 26;
    const y = rng() * 14;
    const z = (rng() - 0.5) * 26;
    nearPos[idx] = x;
    nearPos[idx + 1] = y;
    nearPos[idx + 2] = z;
    nearPos[idx + 3] = x + 0.34;
    nearPos[idx + 4] = y - 1.75;
    nearPos[idx + 5] = z + 0.16;
  }
  const nearGeo = new THREE.BufferGeometry();
  nearGeo.setAttribute('position', new THREE.BufferAttribute(nearPos, 3));
  const nearMat = new THREE.LineBasicMaterial({
    color: 0xd8ecff,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const nearRain = new THREE.LineSegments(nearGeo, nearMat);
  nearRain.frustumCulled = false;
  group.add(nearRain);

  // ---- 2. Puddle & stream expanding ripple rings ----
  const rippleCount = 52;
  const rippleGeo = new THREE.RingGeometry(0.12, 0.19, 14);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xcbe4f5,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const rippleInst = new THREE.InstancedMesh(rippleGeo, rippleMat, rippleCount);
  rippleInst.frustumCulled = false;
  group.add(rippleInst);

  interface RippleState {
    x: number;
    z: number;
    isStream: boolean;
    age: number;
    life: number;
    maxScale: number;
  }
  const ripples: RippleState[] = [];
  const spawnRipple = (st: RippleState, randomAge = false) => {
    const pickStream = rng() < 0.42;
    if (pickStream) {
      const sx = -28 + rng() * 58;
      const sz = getStreamCenterZ(sx) + (rng() - 0.5) * 4.4;
      st.x = sx;
      st.z = sz;
      st.isStream = true;
      st.maxScale = 1.6 + rng() * 1.4;
    } else {
      const [px, pz, pr] = PUDDLE_RIPPLE_ZONES[Math.floor(rng() * PUDDLE_RIPPLE_ZONES.length)];
      const ang = rng() * Math.PI * 2;
      const rad = rng() * pr * 0.72;
      st.x = px + Math.cos(ang) * rad;
      st.z = pz + Math.sin(ang) * rad;
      st.isStream = false;
      st.maxScale = 1.0 + rng() * 1.1;
    }
    st.life = 0.55 + rng() * 0.6;
    st.age = randomAge ? rng() * st.life : 0;
  };
  for (let i = 0; i < rippleCount; i++) {
    const st: RippleState = { x: 0, z: 0, isStream: false, age: 0, life: 1, maxScale: 1 };
    spawnRipple(st, true);
    ripples.push(st);
  }

  // ---- 3. Roof eave water drips ----
  const eavePoints: Array<{ x: number; yTop: number; yGround: number; z: number }> = [];
  for (const b of VILLAGE_BUILDINGS) {
    const baseY = getVillageHeight(b.x, b.z);
    const eaveY = baseY + (b.kind === 'school' ? 4.08 : b.kind === 'clinic' ? 3.55 : b.kind === 'market' ? 3.45 : 3.25);
    const halfW = b.w * 0.5 + 0.5;
    const halfD = b.d * 0.5 + 0.5;
    const countPerSide = b.kind === 'school' ? 6 : 4;
    for (let i = 0; i < countPerSide; i++) {
      const t = i / (countPerSide - 1);
      const ex = b.x - halfW + t * (halfW * 2);
      const ez = b.z + halfD;
      eavePoints.push({ x: ex, yTop: eaveY, yGround: getVillageHeight(ex, ez) + 0.05, z: ez });
    }
  }
  const dripCount = eavePoints.length;
  const dripGeo = new THREE.BoxGeometry(0.028, 0.28, 0.028);
  const dripMat = new THREE.MeshBasicMaterial({
    color: 0xdbeeff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const dripInst = new THREE.InstancedMesh(dripGeo, dripMat, dripCount);
  dripInst.frustumCulled = false;
  group.add(dripInst);
  const dripPhase = eavePoints.map(() => rng());

  // ---- 4. Sloped path rainwater runoff streaks ----
  const runoffTex = createRunoffTexture();
  const runoffMat = new THREE.MeshBasicMaterial({
    map: runoffTex,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const runoffPaths: Array<[number, number, number, number, number]> = [
    [-8.5, -13.5, -8.5, -1.0, 0.8], // School stairs / path down to main road
    [13.5, -16.5, 13.5, -5.0, 0.9], // Clay hillside runoff gully to village road
    [19.2, -16.0, 19.2, -4.8, 0.85],
    [1.8, -5.0, 1.8, 8.2, 0.72],    // Slope runoff across road toward bridge
    [-31.8, -14.0, -31.8, 6.0, 1.2], // QL4A pass gutter runoff
  ];
  for (const [x1, z1, x2, z2, width] of runoffPaths) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const segs = Math.max(3, Math.floor(len / 2.2));
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const ax = x1 + dx * t0;
      const az = z1 + dz * t0;
      const bx = x1 + dx * t1;
      const bz = z1 + dz * t1;
      const ay = getVillageHeight(ax, az) + 0.05;
      const by = getVillageHeight(bx, bz) + 0.05;
      const sl = Math.hypot(bx - ax, bz - az, by - ay);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, sl + 0.15), runoffMat);
      plane.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
      plane.lookAt(bx, by, bz);
      plane.rotateX(-Math.PI / 2);
      group.add(plane);
    }
  }

  // ---- 5. Pooled hero footstep splash puffs ----
  const splashCount = 24;
  const splashGeo = new THREE.RingGeometry(0.08, 0.15, 10);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  splashInst.frustumCulled = false;
  group.add(splashInst);
  const splashes = Array.from({ length: splashCount }, () => ({
    x: 0,
    y: -10,
    z: 0,
    age: 9,
    life: 0.36,
    scale: 1,
  }));
  let splashCursor = 0;
  let stepSplashTimer = 0;

  // Scratch math
  const dummy = new THREE.Object3D();

  return {
    update({ dt, elapsed, rainStrength, playerX, playerZ, playerMoving, playerSprint, playerY, playerYaw, streamOffsetY }) {
      const clampedRain = Math.max(0, Math.min(1.5, rainStrength));
      const active = clampedRain > 0.04;

      // 1. Near rain streaks (gentle gusting slant)
      nearRain.visible = active;
      if (active) {
        const gust = 1.0 + Math.sin(elapsed * 0.55) * 0.25 + Math.cos(elapsed * 1.13) * 0.12;
        const slantX = 0.28 * gust;
        const slantZ = 0.12 * gust;
        nearMat.opacity = Math.min(0.32, clampedRain * 0.22);
        const fall = (28 + clampedRain * 8) * dt;
        const windX = 7.4 * gust * dt;
        const windZ = 2.6 * gust * dt;
        for (let i = 0; i < nearCount; i++) {
          const idx = i * 6;
          nearPos[idx] += windX;
          nearPos[idx + 1] -= fall;
          nearPos[idx + 2] += windZ;
          if (nearPos[idx + 1] < -0.5) {
            nearPos[idx + 1] = 12.5 + rng() * 2.5;
            nearPos[idx] = playerX + (rng() - 0.5) * 26;
            nearPos[idx + 2] = playerZ + (rng() - 0.5) * 26;
          }
          if (Math.abs(nearPos[idx] - playerX) > 15) {
            nearPos[idx] = playerX + (rng() - 0.5) * 24;
          }
          if (Math.abs(nearPos[idx + 2] - playerZ) > 15) {
            nearPos[idx + 2] = playerZ + (rng() - 0.5) * 24;
          }
          nearPos[idx + 3] = nearPos[idx] + slantX;
          nearPos[idx + 4] = nearPos[idx + 1] - (1.45 + clampedRain * 0.55);
          nearPos[idx + 5] = nearPos[idx + 2] + slantZ;
        }
        nearGeo.attributes.position.needsUpdate = true;
      }

      // 2. Puddle & stream ripples
      rippleInst.visible = active;
      if (active) {
        rippleMat.opacity = Math.min(0.55, clampedRain * 0.42);
        for (let i = 0; i < rippleCount; i++) {
          const st = ripples[i];
          st.age += dt * (0.75 + clampedRain * 0.55);
          if (st.age >= st.life) {
            spawnRipple(st, false);
          }
          const t = st.age / st.life;
          const sc = 0.25 + t * st.maxScale;
          const y = st.isStream ? 0.39 + streamOffsetY : getVillageHeight(st.x, st.z) + 0.055;
          dummy.position.set(st.x, y, st.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc * (1 - t * 0.15), 1, sc * (1 - t * 0.15));
          dummy.updateMatrix();
          rippleInst.setMatrixAt(i, dummy.matrix);
        }
        rippleInst.instanceMatrix.needsUpdate = true;
      }

      // 3. Roof eave drips
      dripInst.visible = active;
      if (active) {
        dripMat.opacity = Math.min(0.65, clampedRain * 0.48);
        for (let i = 0; i < dripCount; i++) {
          const ep = eavePoints[i];
          dripPhase[i] = (dripPhase[i] + dt * (1.25 + clampedRain * 0.9)) % 1;
          const p = dripPhase[i];
          // Accelerating drop curve (gravity feel)
          const dropT = p * p;
          const y = THREE.MathUtils.lerp(ep.yTop, ep.yGround, dropT);
          dummy.position.set(ep.x, y, ep.z);
          dummy.rotation.set(0, 0, 0.08);
          dummy.scale.set(1, 0.75 + dropT * 0.9, 1);
          dummy.updateMatrix();
          dripInst.setMatrixAt(i, dummy.matrix);
        }
        dripInst.instanceMatrix.needsUpdate = true;
      }

      // 4. Road slope runoff animation
      runoffMat.opacity = active ? Math.min(0.42, clampedRain * 0.28) : 0;
      if (active) {
        runoffTex.offset.y += dt * (0.85 + clampedRain * 0.75);
      }

      // 5. Hero footstep rain splashes
      if (active && playerMoving) {
        stepSplashTimer -= dt;
        const interval = playerSprint ? 0.14 : 0.24;
        if (stepSplashTimer <= 0) {
          stepSplashTimer = interval;
          const sp = splashes[splashCursor];
          splashCursor = (splashCursor + 1) % splashCount;
          const side = splashCursor % 2 === 0 ? -0.14 : 0.14;
          const rx = Math.cos(playerYaw) * side;
          const rz = -Math.sin(playerYaw) * side;
          sp.x = playerX + rx + (Math.random() - 0.5) * 0.12;
          sp.z = playerZ + rz + (Math.random() - 0.5) * 0.12;
          sp.y = playerY + 0.04;
          sp.age = 0;
          sp.life = playerSprint ? 0.34 : 0.28;
          sp.scale = playerSprint ? 1.55 : 1.05;
        }
      }

      let anySplash = false;
      for (let i = 0; i < splashCount; i++) {
        const sp = splashes[i];
        if (sp.age < sp.life) {
          anySplash = true;
          sp.age += dt;
          const t = Math.min(1, sp.age / sp.life);
          const sc = (0.35 + t * 1.4) * sp.scale;
          dummy.position.set(sp.x, sp.y + Math.sin(t * Math.PI) * 0.025, sp.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(sc, 1, sc);
          dummy.updateMatrix();
          splashInst.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          splashInst.setMatrixAt(i, dummy.matrix);
        }
      }
      splashInst.visible = anySplash;
      if (anySplash) {
        splashInst.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      nearGeo.dispose();
      nearMat.dispose();
      rippleGeo.dispose();
      rippleMat.dispose();
      dripGeo.dispose();
      dripMat.dispose();
      runoffTex.dispose();
      runoffMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
      scene.remove(group);
    },
  };
}
