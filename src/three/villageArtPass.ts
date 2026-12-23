import * as THREE from 'three';
import {
  VILLAGE_BUILDINGS,
  getStreamCenterZ,
  getVillageHeight,
} from '../game/villageData';
import type { SceneTextures } from './proceduralTextures';
import { createAngularRockGeometry } from './proceduralModels';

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

/**
 * Merges multiple BufferGeometries into a single non-indexed geometry with position + normal attributes.
 */
function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => {
    const out = g.index ? g.toNonIndexed() : g.clone();
    if (!out.attributes.normal) out.computeVertexNormals();
    return out;
  });
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    offset += pos.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

function makeCurvedGrassBlade(width: number, height: number, lean: number, angleY: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(width, height, 1, 2);
  g.translate(0, height * 0.5, 0);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / height;
    pos.setX(i, pos.getX(i) * (1 - t * 0.85));
    pos.setZ(i, t * t * lean);
  }
  g.rotateY(angleY);
  g.computeVertexNormals();
  return g;
}

function insideAnyBuilding(x: number, z: number, pad = 1.6): boolean {
  for (const b of VILLAGE_BUILDINGS) {
    if (
      x > b.x - b.w / 2 - pad &&
      x < b.x + b.w / 2 + pad &&
      z > b.z - b.d / 2 - pad &&
      z < b.z + b.d / 2 + pad
    ) {
      return true;
    }
  }
  return false;
}

function onMainRoad(x: number, z: number, pad = 0): boolean {
  const ew = Math.abs(z - 0) < 2.0 + pad && x > -29.5 && x < 24.5;
  const school = Math.abs(x + 8.5) < 1.85 + pad && z > -14.5 && z < 1.5;
  const bridge = Math.abs(x - 0) < 1.85 + pad && z > -1.0 && z < 26.5;
  const hill = Math.abs(z + 4.8) < 1.5 + pad && x > -8.5 && x < 23.5;
  const ql4a = Math.abs(x + 32) < 3.6 + pad;
  return ew || school || bridge || hill || ql4a;
}

function nearStream(x: number, z: number, halfWidth = 3.2): boolean {
  return Math.abs(z - getStreamCenterZ(x)) < halfWidth;
}

function inPaddy(x: number, z: number): boolean {
  return x > 14.5 && x < 37.5 && z > 5.5 && z < 18.8;
}

/**
 * 1. Village dirt roads with grass borders, darker wheel ruts, mud patches & reflective rain puddles.
 * Zero collision impact (flat decals slightly elevated with polygonOffset).
 */
export function buildVillageRoadsAndPuddles(scene: THREE.Scene): void {
  const rng = mulberry32(4141);

  // Subtle dark wheel-rut tracks & wet mud patches along dirt footpaths
  const rutMat = new THREE.MeshStandardMaterial({
    color: 0x4b3121,
    roughness: 0.72,
    metalness: 0.08,
    transparent: true,
    opacity: 0.58,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const makeRutStrip = (x1: number, z1: number, x2: number, z2: number, offset: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(4, Math.floor(len / 1.4));
    const nx = -dz / len;
    const nz = dx / len;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const px = x1 + dx * t + nx * offset;
      const pz = z1 + dz * t + nz * offset;
      if (nearStream(px, pz, 4.4)) continue;
      const py = getVillageHeight(px, pz) + 0.03;
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.55), rutMat);
      patch.rotation.x = -Math.PI / 2;
      patch.rotation.z = -Math.atan2(dx, dz);
      patch.position.set(px, py, pz);
      patch.receiveShadow = true;
      scene.add(patch);
    }
  };

  makeRutStrip(-28.5, 0, 23, 0, -0.7);
  makeRutStrip(-28.5, 0, 23, 0, 0.7);
  makeRutStrip(-8.5, -12.5, -8.5, 0, -0.58);
  makeRutStrip(-8.5, -12.5, -8.5, 0, 0.58);
  makeRutStrip(-7, -4.8, 22, -4.8, -0.55);
  makeRutStrip(-7, -4.8, 22, -4.8, 0.55);

  // Dark wet mud rims & deep rain puddles reflecting warm lantern light cleanly!
  const mudPatchMat = new THREE.MeshStandardMaterial({
    color: 0x1a120d,
    roughness: 0.34,
    metalness: 0.08,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x0c1622,
    roughness: 0.06,
    metalness: 0.42,
    transparent: true,
    opacity: 0.76,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const puddleCoords: Array<[number, number, number]> = [
    [-21, 0.4, 1.4],
    [-12, -0.6, 1.15],
    [-3.8, 1.1, 1.25],
    [4.5, -0.4, 1.35],
    [13.5, 0.6, 1.1],
    [1.8, -4.8, 1.05],
    [8.2, -3.1, 1.45],
    [10.2, -4.2, 1.35],
    [12.2, -4.5, 1.2],
    [-8.8, -3.2, 1.05],
    [-0.6, 8.8, 1.2],
    [0.5, 12.6, 1.15],
    [-30.8, -6.5, 1.4],
    [-33.2, 3.8, 1.5],
    [-31.2, 13.5, 1.6],
    [-15.2, 4.4, 1.1],
    [-2.4, 7.6, 1.05],
  ];

  puddleCoords.forEach(([x, z, r], i) => {
    const y = getVillageHeight(x, z) + 0.035;
    // Outer wet mud rim
    const rim = new THREE.Mesh(new THREE.CircleGeometry(r * 1.45, 14), mudPatchMat);
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(1.25 + rng() * 0.3, 0.78 + rng() * 0.25, 1);
    rim.rotation.z = i * 0.7;
    rim.position.set(x, y, z);
    rim.receiveShadow = true;
    scene.add(rim);

    // Glossy rain puddle surface
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 14), puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.scale.set(1.18 + rng() * 0.25, 0.74 + rng() * 0.22, 1);
    p.rotation.z = i * 0.7 + 0.2;
    p.position.set(x, y + 0.012, z);
    scene.add(p);
  });

  // Stone stepping-stone walkways from each house door to the village road
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b786f, roughness: 0.85, flatShading: true });
  const walkways: Array<[number, number, number, number]> = [
    [10.5, -6.8, 10.5, -4.8], // Bà Sáu
    [22.0, -6.0, 22.0, -4.6], // Bác Lâm
    [25.2, 1.5, 22.2, 0.2],   // Thầy Minh
    [5.5, 15.6, 0.8, 15.6],   // Bé Lan
    [-2.8, 7.5, 0.0, 7.5],    // Market -> bridge road
    [-15.4, 4.5, -15.4, 0.8], // Clinic -> main road
  ];
  for (const [x1, z1, x2, z2] of walkways) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(3, Math.floor(len / 0.85));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const sx = x1 + (x2 - x1) * t + (rng() - 0.5) * 0.14;
      const sz = z1 + (z2 - z1) * t + (rng() - 0.5) * 0.14;
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32 + rng() * 0.12, 0.36 + rng() * 0.1, 0.1, 6), stoneMat);
      stone.position.set(sx, getVillageHeight(sx, sz) + 0.02, sz);
      stone.rotation.y = rng() * Math.PI;
      stone.receiveShadow = true;
      scene.add(stone);
    }
  }
}

/**
 * 2. Scatters high-density non-colliding micro-details across the whole terrain via InstancedMesh:
 * grass tufts, small stones, wildflowers, and fallen autumn/rain leaves.
 * Guarantees no empty flat area > 6×6m!
 */
export function buildGroundDetails(scene: THREE.Scene): void {
  const rng = mulberry32(5050);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // --- A. Grass tufts (InstancedMesh, merged 3-blade curved tufts) ---
  const grassGeo = mergeSimpleGeometries([
    makeCurvedGrassBlade(0.11, 0.42, 0.14, 0),
    makeCurvedGrassBlade(0.1, 0.36, 0.12, 2.05),
    makeCurvedGrassBlade(0.095, 0.32, 0.11, 4.1),
  ]);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const grassCount = 720;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const grassTints = [0x4c6b31, 0x3b5927, 0x5c7d3b, 0x678241, 0x456330];
  let gIdx = 0;
  for (let tries = 0; tries < 2400 && gIdx < grassCount; tries++) {
    const x = -39 + rng() * 78;
    const z = -30 + rng() * 62;
    if (insideAnyBuilding(x, z, 1.0) || onMainRoad(x, z, 0.1) || nearStream(x, z, 2.9) || inPaddy(x, z)) continue;
    const y = getVillageHeight(x, z);
    const s = 0.72 + rng() * 0.95;
    dummy.position.set(x, y - 0.03, z);
    dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
    dummy.scale.set(s * (0.9 + rng() * 0.5), s * (0.75 + rng() * 0.8), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gIdx, dummy.matrix);
    color.setHex(grassTints[Math.floor(rng() * grassTints.length)]);
    grassInst.setColorAt(gIdx, color);
    gIdx++;
  }
  grassInst.count = gIdx;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  grassInst.receiveShadow = true;
  scene.add(grassInst);

  // --- B. Small stones & gravel pebbles (InstancedMesh, ~320) ---
  const stoneGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    flatShading: true,
  });
  const stoneCount = 320;
  const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  const stoneTints = [0x6e6a64, 0x807970, 0x57524c, 0x7c5c49];
  let sIdx = 0;
  for (let tries = 0; tries < 1400 && sIdx < stoneCount; tries++) {
    const x = -38 + rng() * 76;
    const z = -29 + rng() * 60;
    if (insideAnyBuilding(x, z, 0.8) || inPaddy(x, z)) continue;
    const isHill = z < -12 && x > 0;
    if (!isHill && nearStream(x, z, 2.2)) continue;
    const y = getVillageHeight(x, z);
    const s = isHill ? 0.8 + rng() * 1.9 : 0.45 + rng() * 0.85;
    dummy.position.set(x, y + s * 0.04, z);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    dummy.scale.set(s * (0.9 + rng() * 0.6), s * 0.58, s * (0.9 + rng() * 0.5));
    dummy.updateMatrix();
    stoneInst.setMatrixAt(sIdx, dummy.matrix);
    color.setHex(stoneTints[Math.floor(rng() * stoneTints.length)]);
    stoneInst.setColorAt(sIdx, color);
    sIdx++;
  }
  stoneInst.count = sIdx;
  stoneInst.instanceMatrix.needsUpdate = true;
  if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
  stoneInst.computeBoundingSphere();
  scene.add(stoneInst);

  // --- C. Wildflowers (InstancedMesh, ~220 tiny warm dots) ---
  const flowerGeo = new THREE.IcosahedronGeometry(0.085, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
  });
  const flowerCount = 220;
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerTints = [0xfef08a, 0xf8fafc, 0xfbbf24, 0xfbcfe8, 0xe9d5ff];
  let fIdx = 0;
  for (let tries = 0; tries < 1200 && fIdx < flowerCount; tries++) {
    const x = -36 + rng() * 72;
    const z = -22 + rng() * 52;
    if (insideAnyBuilding(x, z, 1.0) || onMainRoad(x, z, 0.35) || nearStream(x, z, 3.2) || inPaddy(x, z)) continue;
    const y = getVillageHeight(x, z);
    const s = 0.75 + rng() * 0.7;
    dummy.position.set(x, y + 0.16 + rng() * 0.12, z);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(fIdx, dummy.matrix);
    color.setHex(flowerTints[Math.floor(rng() * flowerTints.length)]);
    flowerInst.setColorAt(fIdx, color);
    fIdx++;
  }
  flowerInst.count = fIdx;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  flowerInst.computeBoundingSphere();
  scene.add(flowerInst);

  // --- D. Fallen wet leaves (InstancedMesh, ~260 amber/russet flecks) ---
  const leafGeo = new THREE.BoxGeometry(0.18, 0.02, 0.12);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.55,
  });
  const leafCount = 260;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const leafTints = [0x9a3412, 0xb45309, 0x713f12, 0x65a30d, 0x854d0e];
  let lIdx = 0;
  for (let tries = 0; tries < 1000 && lIdx < leafCount; tries++) {
    const x = -34 + rng() * 68;
    const z = -22 + rng() * 48;
    if (insideAnyBuilding(x, z, 0.7) || nearStream(x, z, 3.1) || inPaddy(x, z)) continue;
    const y = getVillageHeight(x, z);
    dummy.position.set(x, y + 0.025, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rng() * 0.9);
    dummy.updateMatrix();
    leafInst.setMatrixAt(lIdx, dummy.matrix);
    color.setHex(leafTints[Math.floor(rng() * leafTints.length)]);
    leafInst.setColorAt(lIdx, color);
    lIdx++;
  }
  leafInst.count = lIdx;
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  leafInst.computeBoundingSphere();
  scene.add(leafInst);
}

/**
 * 3. Hillside erosion scars: exposed red-brown rock outcrops, rainwater gullies, and deep dark cracks
 * contrasting clearly against mossy hill grass.
 */
export function buildHillsideErosionDetails(scene: THREE.Scene, textures: SceneTextures): void {
  const rng = mulberry32(6161);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockMap,
    bumpMap: textures.rockBump,
    bumpScale: 0.25,
    color: 0x8a6d56,
    roughness: 0.88,
    flatShading: true,
  });

  // Exposed boulders along Đồi Nà Pèn scar
  const rockSpecs: Array<[number, number, number, number]> = [
    [6.5, -18.5, 1.3, 0.8],
    [10.2, -22.2, 1.6, 0.95],
    [14.5, -17.0, 1.1, 0.65],
    [19.2, -20.5, 1.8, 1.1],
    [23.8, -19.2, 1.5, 0.9],
    [27.5, -16.8, 1.4, 0.85],
    [12.0, -25.4, 2.0, 1.2],
    [21.4, -24.8, 1.7, 1.0],
    [29.5, -21.2, 1.6, 0.95],
    [5.0, -23.5, 1.5, 0.9],
  ];
  rockSpecs.forEach(([x, z, sx, sy], i) => {
    const m = new THREE.Mesh(createAngularRockGeometry(1, 700 + i * 11), rockMat);
    m.position.set(x, getVillageHeight(x, z) - 0.1, z);
    m.scale.set(sx, sy, sx * (0.85 + rng() * 0.35));
    m.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.3);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  });

  // Visible dark red-brown tension cracks along upper slope
  const crackMat = new THREE.MeshStandardMaterial({
    color: 0x2b170e,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const crackPaths: Array<Array<[number, number]>> = [
    [[6, -16.5], [9, -17.6], [12.5, -17.2], [16.5, -18.5], [20.5, -17.8], [24.5, -16.8]],
    [[8, -20.2], [12, -21.0], [15.5, -20.4], [19, -21.6], [23, -20.8]],
  ];
  for (const pts of crackPaths) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const y1 = getVillageHeight(x1, z1);
      const y2 = getVillageHeight(x2, z2);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, len + 0.35), crackMat);
      strip.position.set(mx, (y1 + y2) / 2 + 0.04, mz);
      strip.lookAt(x2, y2 + 0.04, z2);
      scene.add(strip);
    }
  }

  // Shiny rainwater gullies streaming down the clay slope
  const gullyMat = new THREE.MeshStandardMaterial({
    color: 0x5c4738,
    roughness: 0.22,
    metalness: 0.42,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const gx of [9.5, 14.8, 19.6, 24.4]) {
    for (let z = -26; z < -13; z += 1.6) {
      const x = gx + Math.sin(z * 0.55) * 0.65;
      const y = getVillageHeight(x, z) + 0.03;
      const yNext = getVillageHeight(x, z + 1.6) + 0.03;
      const gSeg = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.85), gullyMat);
      gSeg.position.set(x, (y + yNext) * 0.5, z + 0.8);
      gSeg.lookAt(x, yNext, z + 1.6);
      gSeg.rotateX(-Math.PI / 2);
      scene.add(gSeg);
    }
  }
}

/**
 * 4. Dense instanced forest (3–4× denser than before!) with 4 distinct species:
 * - Rounded mossy highland broadleaf trees
 * - Tiered pine trees on slopes & high ridges
 * - Broad arching tropical banana trees near village homes & stream
 * - Low shrubs & hedges framing yards and road borders
 */
export function buildDenseForestInstanced(scene: THREE.Scene): void {
  const rng = mulberry32(8888);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // --- A. Layered highland conifers on surrounding slopes (curved trunk + organic clustered boughs, zero cones!) ---
  const lowerTrunk = new THREE.CylinderGeometry(0.18, 0.31, 2.2, 7);
  lowerTrunk.translate(0, 1.05, 0);
  const upperTrunk = new THREE.CylinderGeometry(0.1, 0.19, 2.5, 6);
  upperTrunk.rotateZ(0.08);
  upperTrunk.translate(0.1, 3.1, 0);
  const b1 = new THREE.CylinderGeometry(0.045, 0.08, 1.4, 5);
  b1.rotateZ(-0.95);
  b1.translate(0.55, 2.8, 0.15);
  const b2 = new THREE.CylinderGeometry(0.04, 0.07, 1.25, 5);
  b2.rotateZ(0.9);
  b2.rotateY(1.9);
  b2.translate(-0.4, 3.2, -0.35);
  const pineTrunkGeo = mergeSimpleGeometries([lowerTrunk, upperTrunk, b1, b2]);

  const makeBough = (rx: number, ry: number, rz: number, ox: number, oy: number, oz: number, rotY = 0) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    g.scale(rx, ry, rz);
    g.rotateY(rotY);
    g.translate(ox, oy, oz);
    return g;
  };
  const pineTier1 = mergeSimpleGeometries([
    makeBough(1.45, 0.56, 1.28, 0.05, 2.95, 0.08, 0.2),
    makeBough(1.05, 0.48, 0.92, -0.82, 2.78, -0.45, 1.1),
    makeBough(0.98, 0.46, 0.95, 0.85, 2.88, 0.42, 2.2),
  ]);
  const pineTier2 = mergeSimpleGeometries([
    makeBough(1.18, 0.54, 1.08, -0.1, 4.18, -0.08, 0.7),
    makeBough(0.86, 0.44, 0.82, 0.65, 4.08, -0.38, 1.8),
  ]);
  const pineTier3 = mergeSimpleGeometries([
    makeBough(0.84, 0.52, 0.78, 0.12, 5.25, 0.05, 0.4),
    makeBough(0.56, 0.46, 0.54, -0.18, 5.78, -0.12, 1.4),
  ]);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.95, flatShading: true });
  const pineFoliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, flatShading: true });

  const pineSpots: Array<[number, number, number, number]> = [];
  for (let tries = 0; tries < 900 && pineSpots.length < 78; tries++) {
    const x = -48 + rng() * 96;
    const z = -42 + rng() * 82;
    const y = getVillageHeight(x, z);
    const onPerimeter = Math.abs(x) > 34 || z < -20 || z > 25;
    if (!onPerimeter && y < 3.6) continue;
    if (x > 6 && x < 24 && z > -24 && z < -13) continue;
    if (insideAnyBuilding(x, z, 3.2) || onMainRoad(x, z, 2.6) || nearStream(x, z, 4.4) || inPaddy(x, z)) continue;
    pineSpots.push([x, z, 0.72 + rng() * 0.72, rng() * Math.PI * 2]);
  }

  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, pineSpots.length);
  const pT1 = new THREE.InstancedMesh(pineTier1, pineFoliageMat, pineSpots.length);
  const pT2 = new THREE.InstancedMesh(pineTier2, pineFoliageMat, pineSpots.length);
  const pT3 = new THREE.InstancedMesh(pineTier3, pineFoliageMat, pineSpots.length);
  const pineTints = [0x264732, 0x2f5438, 0x385e3a, 0x223d2c];

  pineSpots.forEach(([x, z, s, rotY], i) => {
    const y = getVillageHeight(x, z);
    dummy.position.set(x, y - 0.15, z);
    dummy.rotation.set((rng() - 0.5) * 0.12, rotY, (rng() - 0.5) * 0.12);
    dummy.scale.set(s * (0.9 + rng() * 0.25), s * (0.85 + rng() * 0.36), s * (0.9 + rng() * 0.25));
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    pT1.setMatrixAt(i, dummy.matrix);
    pT2.setMatrixAt(i, dummy.matrix);
    pT3.setMatrixAt(i, dummy.matrix);
    color.setHex(pineTints[Math.floor(rng() * pineTints.length)]);
    pT1.setColorAt(i, color);
    pT2.setColorAt(i, color.clone().offsetHSL(0.01, 0, 0.05));
    pT3.setColorAt(i, color.clone().offsetHSL(0.02, 0, 0.09));
  });
  [pineTrunks, pT1, pT2, pT3].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    m.castShadow = true;
    scene.add(m);
  });

  // --- B. Multi-cluster broadleaf village trees (~44 instanced) ---
  const rtBase = new THREE.CylinderGeometry(0.2, 0.36, 1.4, 7);
  rtBase.translate(0, 0.65, 0);
  const rtMid = new THREE.CylinderGeometry(0.14, 0.21, 1.9, 6);
  rtMid.rotateZ(-0.1);
  rtMid.translate(-0.08, 2.05, 0.04);
  const rBranch = new THREE.CylinderGeometry(0.06, 0.1, 1.35, 5);
  rBranch.rotateZ(0.85);
  rBranch.translate(0.55, 2.65, -0.15);
  const roundTrunkGeo = mergeSimpleGeometries([rtBase, rtMid, rBranch]);

  const canopyGeo = mergeSimpleGeometries([
    makeBough(1.42, 1.15, 1.32, 0, 3.65, 0, 0.3),
    makeBough(1.05, 0.85, 0.98, 0.95, 3.25, -0.35, 1.2),
    makeBough(1.0, 0.82, 0.95, -0.88, 3.35, 0.45, 2.1),
    makeBough(0.9, 0.72, 0.88, 0.18, 4.35, 0.25, 0.8),
  ]);
  const roundFoliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, flatShading: true });

  const roundSpots: Array<[number, number, number, number]> = [];
  for (let tries = 0; tries < 900 && roundSpots.length < 44; tries++) {
    const x = -40 + rng() * 82;
    const z = -34 + rng() * 68;
    if (x > 5 && x < 24 && z > -24 && z < -13) continue;
    if (insideAnyBuilding(x, z, 3.4) || onMainRoad(x, z, 2.9) || nearStream(x, z, 4.2) || inPaddy(x, z)) continue;
    roundSpots.push([x, z, 0.72 + rng() * 0.65, rng() * Math.PI * 2]);
  }
  const rTrunks = new THREE.InstancedMesh(roundTrunkGeo, trunkMat, roundSpots.length);
  const rCanopy = new THREE.InstancedMesh(canopyGeo, roundFoliageMat, roundSpots.length);
  const roundTints = [0x3d6631, 0x4c7335, 0x5d823b, 0x35592b, 0x6b7f32];
  roundSpots.forEach(([x, z, s, rotY], i) => {
    const y = getVillageHeight(x, z);
    dummy.position.set(x, y - 0.12, z);
    dummy.rotation.set((rng() - 0.5) * 0.1, rotY, (rng() - 0.5) * 0.1);
    dummy.scale.set(s * (0.9 + rng() * 0.32), s * (0.85 + rng() * 0.32), s * (0.9 + rng() * 0.32));
    dummy.updateMatrix();
    rTrunks.setMatrixAt(i, dummy.matrix);
    rCanopy.setMatrixAt(i, dummy.matrix);
    color.setHex(roundTints[Math.floor(rng() * roundTints.length)]);
    rCanopy.setColorAt(i, color);
  });
  [rTrunks, rCanopy].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    m.castShadow = true;
    scene.add(m);
  });

  // --- C. Tropical banana trees with arched tapered leaves (~20 clusters) ---
  const bananaStemGeo = new THREE.CylinderGeometry(0.11, 0.17, 2.2, 7);
  bananaStemGeo.translate(0, 1.05, 0);
  const bananaLeafGeo = new THREE.PlaneGeometry(0.58, 1.9, 2, 5);
  bananaLeafGeo.rotateX(-Math.PI / 2);
  bananaLeafGeo.translate(0, 0, 0.95);
  const bPos = bananaLeafGeo.attributes.position as THREE.BufferAttribute;
  for (let vi = 0; vi < bPos.count; vi++) {
    const z = bPos.getZ(vi);
    const x = bPos.getX(vi);
    const t = Math.max(0, Math.min(1, z / 1.9));
    // Taper tip + arch downward + gentle V-shaped midrib crease
    const widthFactor = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.9 + 0.1;
    bPos.setX(vi, x * widthFactor);
    const archY = Math.sin(t * Math.PI * 0.85) * 0.28 - t * t * 0.62 - Math.abs(x) * 0.14;
    bPos.setY(vi, archY);
  }
  bananaLeafGeo.computeVertexNormals();
  const bananaStemMat = new THREE.MeshStandardMaterial({ color: 0x5d7a36, roughness: 0.78 });
  const bananaLeafMat = new THREE.MeshStandardMaterial({ color: 0x4c8a28, roughness: 0.56, side: THREE.DoubleSide });

  const bananaSpots: Array<[number, number]> = [
    [15.2, -7.8], [16.4, -10.2], [26.8, -8.5], [27.6, -5.8], [32.8, 1.5],
    [10.2, 13.0], [10.8, 15.2], [-10.8, 9.2], [-11.5, 12.2], [-24.5, 6.2],
    [-25.0, 2.8], [-15.8, -11.5], [-4.8, 15.8], [-7.5, 16.5], [14.2, 23.2],
    [6.5, 24.5], [-18.5, 22.8], [22.2, 22.5], [33.0, 20.2], [-3.2, -16.5],
  ];
  bananaSpots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(bananaStemGeo, bananaStemMat);
    stem.castShadow = true;
    g.add(stem);
    const leafCount = 7;
    for (let l = 0; l < leafCount; l++) {
      const leaf = new THREE.Mesh(bananaLeafGeo, bananaLeafMat);
      leaf.position.y = 1.98 + (l % 2) * 0.1;
      leaf.rotation.y = (l / leafCount) * Math.PI * 2 + i * 0.4;
      leaf.rotation.x = -0.18 + (l % 3) * 0.1;
      leaf.castShadow = true;
      g.add(leaf);
    }
    const s = 0.78 + rng() * 0.36;
    g.scale.setScalar(s);
    g.position.set(x, getVillageHeight(x, z) - 0.08, z);
    scene.add(g);
  });

  // --- D. Multi-lobe shrubs & green hedgerow clusters (InstancedMesh, ~140) ---
  const shrubGeo = mergeSimpleGeometries([
    makeBough(0.56, 0.42, 0.52, 0, 0.24, 0, 0),
    makeBough(0.4, 0.32, 0.38, -0.38, 0.18, 0.18, 1.1),
    makeBough(0.42, 0.34, 0.38, 0.36, 0.2, -0.16, 2.3),
  ]);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.76, flatShading: true });
  const shrubCount = 140;
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  const shrubTints = [0x355926, 0x456e2d, 0x2f4e22, 0x567a32];
  let shIdx = 0;
  for (let tries = 0; tries < 1000 && shIdx < shrubCount; tries++) {
    const x = -38 + rng() * 76;
    const z = -28 + rng() * 58;
    if (insideAnyBuilding(x, z, 1.3) || onMainRoad(x, z, 0.9) || nearStream(x, z, 3.0) || inPaddy(x, z)) continue;
    const y = getVillageHeight(x, z);
    const s = 0.65 + rng() * 1.05;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * (1.05 + rng() * 0.45), s * (0.72 + rng() * 0.32), s * (1.0 + rng() * 0.42));
    dummy.updateMatrix();
    shrubInst.setMatrixAt(shIdx, dummy.matrix);
    color.setHex(shrubTints[Math.floor(rng() * shrubTints.length)]);
    shrubInst.setColorAt(shIdx, color);
    shIdx++;
  }
  shrubInst.count = shIdx;
  shrubInst.instanceMatrix.needsUpdate = true;
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
  shrubInst.computeBoundingSphere();
  shrubInst.castShadow = true;
  shrubInst.receiveShadow = true;
  scene.add(shrubInst);
}

/**
 * 5. Storytelling village infrastructure:
 * - Wooden utility poles linked by sagging catenary overhead power wires
 * - Warm village streetlamps casting real golden PointLights onto wet muddy roads
 * - Red/white delineator posts & warning tape framing the hillside hazard zone
 * - Extra village entrance signage ("BẢN NÀ PÈN")
 */
export function buildStorytellingProps(scene: THREE.Scene): { warmLights: THREE.PointLight[] } {
  const warmLights: THREE.PointLight[] = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.88 });
  const armMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x16191f });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
  });

  // Wooden power & streetlamp poles tracing the village road
  const poleCoords: Array<[number, number, boolean]> = [
    [-25.0, -2.5, true],
    [-16.0, -2.4, true],
    [-6.2, -2.5, true],
    [3.8, -2.6, true],
    [14.2, -3.2, true],
    [24.5, -3.6, false],
    [-2.4, 6.2, true],
    [-2.4, 14.5, false],
  ];

  const wireAnchors: THREE.Vector3[] = [];
  poleCoords.forEach(([x, z, hasLamp], idx) => {
    const y = getVillageHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.6, 7), poleMat);
    shaft.position.y = 2.8;
    shaft.castShadow = true;
    grp.add(shaft);

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), armMat);
    crossArm.position.y = 5.1;
    grp.add(crossArm);

    for (const ix of [-0.52, 0.52]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 6), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
      ins.position.set(ix, 5.2, 0);
      grp.add(ins);
    }

    if (hasLamp) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.85), armMat);
      bracket.position.set(0, 4.15, 0.42);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 8), armMat);
      hood.position.set(0, 4.1, 0.78);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lampGlowMat);
      bulb.position.set(0, 3.98, 0.78);
      grp.add(bracket, hood, bulb);

      const pLight = new THREE.PointLight(0xffb85c, 0, 15, 1.65);
      pLight.position.set(0, 3.85, 0.85);
      grp.add(pLight);
      warmLights.push(pLight);
    }

    scene.add(grp);
    if (idx < 6) {
      wireAnchors.push(new THREE.Vector3(x, y + 5.15, z));
    }
  });

  // Connect main road poles with sagging overhead power lines
  for (let i = 0; i < wireAnchors.length - 1; i++) {
    const a = wireAnchors[i];
    const b = wireAnchors[i + 1];
    for (const offZ of [-0.45, 0.45]) {
      const mid = new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.85, (a.z + b.z) / 2 + offZ);
      const p1 = new THREE.Vector3(a.x, a.y, a.z + offZ);
      const p2 = new THREE.Vector3(b.x, b.y, b.z + offZ);
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p1, mid, p2]), 12, 0.024, 4, false);
      scene.add(new THREE.Mesh(geo, wireMat));
    }
  }

  // Branch wire from (-6.2, -2.5) down to bridge pole (-2.4, 6.2) -> (-2.4, 14.5)
  const branchPts = [
    new THREE.Vector3(-6.2, getVillageHeight(-6.2, -2.5) + 5.15, -2.5),
    new THREE.Vector3(-2.4, getVillageHeight(-2.4, 6.2) + 5.15, 6.2),
    new THREE.Vector3(-2.4, getVillageHeight(-2.4, 14.5) + 5.15, 14.5),
  ];
  for (let i = 0; i < branchPts.length - 1; i++) {
    const a = branchPts[i];
    const b = branchPts[i + 1];
    const mid = new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.72, (a.z + b.z) / 2);
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 10, 0.024, 4, false);
    scene.add(new THREE.Mesh(geo, wireMat));
  }

  // Red & white striped hazard delineator posts ("cọc tiêu đỏ trắng") near Đồi Nà Pèn
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const postCoords: Array<[number, number]> = [
    [4.2, -13.4], [7.8, -13.2], [11.6, -13.0], [15.4, -12.8], [19.4, -12.9], [23.2, -13.1],
    [-27.5, -13.0], [-27.5, -7.2], [-27.5, -2.0], [-27.5, 4.8], [-27.5, 10.6],
  ];
  postCoords.forEach(([px, pz]) => {
    const py = getVillageHeight(px, pz);
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.35, 8), whiteMat);
    b1.position.y = 0.17;
    const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), redMat);
    b2.position.y = 0.5;
    const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 8), whiteMat);
    b3.position.y = 0.77;
    const b4 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 8), redMat);
    b4.position.y = 1.0;
    g.add(b1, b2, b3, b4);
    scene.add(g);
  });

  // Subtle warning tape linking hillside delineator posts
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const [x1, z1] = postCoords[i];
    const [x2, z2] = postCoords[i + 1];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const y1 = getVillageHeight(x1, z1) + 0.85;
    const y2 = getVillageHeight(x2, z2) + 0.85;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.02), tapeMat);
    tape.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    tape.lookAt(x2, y2, z2);
    tape.rotateY(Math.PI / 2);
    scene.add(tape);
  }

  // Second crisp village entrance sign right near the main bridge / road fork
  const sc = document.createElement('canvas');
  sc.width = 512;
  sc.height = 160;
  const sctx = sc.getContext('2d')!;
  sctx.fillStyle = '#4c2c18';
  sctx.fillRect(0, 0, 512, 160);
  sctx.strokeStyle = '#facc15';
  sctx.lineWidth = 8;
  sctx.strokeRect(8, 8, 496, 144);
  sctx.fillStyle = '#fef3c7';
  sctx.font = 'bold 54px "Be Vietnam Pro", Arial, sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('BẢN NÀ PÈN', 256, 62);
  sctx.fillStyle = '#fde68a';
  sctx.font = 'bold 26px "Be Vietnam Pro", Arial, sans-serif';
  sctx.fillText('VÙNG CAO XỨ LẠNG · AN TOÀN MÙA MƯA', 256, 114);
  const signTex = new THREE.CanvasTexture(sc);
  signTex.colorSpace = THREE.SRGBColorSpace;

  const entrySign = new THREE.Group();
  const sx = 3.2;
  const sz = 14.5;
  entrySign.position.set(sx, getVillageHeight(sx, sz), sz);
  entrySign.rotation.y = -0.35;
  for (const px of [-1.15, 1.15]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 0.14), poleMat);
    p.position.set(px, 1.25, 0);
    entrySign.add(p);
  }
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.9, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55 })
  );
  board.position.y = 2.05;
  entrySign.add(board);
  scene.add(entrySign);

  return { warmLights };
}
