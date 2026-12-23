import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SceneTextures } from './proceduralTextures';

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
 * Shared ground elevation for the 25m × 7m asphalt mountain pass road.
 * Playable pass zone: X ∈ [-12.5, +12.5], Z ∈ [-11, +11] (550 m²).
 * - Ta-luy dương (positive slope): Z ∈ [-11, -4.0]
 * - Rãnh thoát nước dọc (drainage ditch): Z ∈ [-4.0, -2.5]
 * - Mặt đường nhựa (asphalt road): Z ∈ [-2.5, +4.5]
 * - Mép ta-luy âm & Hộ lan (negative slope & guardrail): Z ∈ [+4.5, +9.0]
 */
export function getRoadY(x: number): number {
  // Subtle realistic pass slope downward from left (-12.5) to right (+12.5)
  return 0.25 - x * 0.022;
}

export function getPositiveSlopeHeight(x: number, z: number): number {
  const baseY = getRoadY(x) - 0.1;
  if (z >= -4.0) return baseY;
  // Steep slope climbing from z=-4.0 to z=-11.0 (6m–9m high!)
  const t = Math.max(0, Math.min(1, (-4.0 - z) / 7.0));
  const ridgeProfile =
    Math.pow(t, 0.72) * 7.6 +
    Math.sin(x * 0.34 + 0.6) * 0.75 * t +
    Math.cos(x * 0.72 - z * 0.4) * 0.35 * t;
  // Fresh landslide tear scar carving around X ∈ [-1.6, 4.4], Z ∈ [-9.5, -4.2]
  const scarDistX = Math.abs(x - 1.4) / 3.1;
  const scarDistZ = Math.abs(z + 6.9) / 2.6;
  const scarFactor = Math.max(0, 1 - (scarDistX * scarDistX + scarDistZ * scarDistZ));
  return baseY + ridgeProfile - scarFactor * 1.15;
}

export function createAngularRockGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.72 + Math.sin(vx * 3.1 + seed) * 0.14 + Math.cos(vy * 4.2 - vz * 2.5) * 0.16 + rng() * 0.08;
    // Slight horizontal stratification squash
    pos.setXYZ(i, vx * n * 1.12, vy * n * 0.76, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic recursive branching tree (bark geometry + leaf sprig card transforms)
 * — ZERO cones or spheres!
 */
export function buildBranchingTreeTemplate(seed: number): {
  woodGeo: THREE.BufferGeometry;
  leafLocalMatrices: THREE.Matrix4[];
} {
  const rng = mulberry32(seed);
  const woodParts: THREE.BufferGeometry[] = [];
  const leafLocalMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const addBranchSegment = (
    start: THREE.Vector3,
    end: THREE.Vector3,
    rBottom: number,
    rTop: number,
    radialSegs = 6
  ) => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    if (len < 0.05) return;
    const cyl = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegs, 1);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
    cyl.applyMatrix4(mat);
    woodParts.push(cyl);
  };

  const addLeafCluster = (pos: THREE.Vector3, scale: number, count: number) => {
    for (let i = 0; i < count; i++) {
      dummy.position.set(
        pos.x + (rng() - 0.5) * 0.55 * scale,
        pos.y + (rng() - 0.35) * 0.45 * scale,
        pos.z + (rng() - 0.5) * 0.55 * scale
      );
      dummy.rotation.set(
        -0.5 + (rng() - 0.5) * 0.9,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.85
      );
      dummy.scale.setScalar((0.78 + rng() * 0.5) * scale);
      dummy.updateMatrix();
      leafLocalMatrices.push(dummy.matrix.clone());
    }
  };

  // Multi-segment curved main trunk
  const trunkPts = [
    new THREE.Vector3(0, -0.25, 0),
    new THREE.Vector3((rng() - 0.5) * 0.16, 1.05, (rng() - 0.5) * 0.16),
    new THREE.Vector3((rng() - 0.5) * 0.35, 2.2, (rng() - 0.5) * 0.25),
    new THREE.Vector3((rng() - 0.5) * 0.45, 3.25 + rng() * 0.4, (rng() - 0.5) * 0.35),
  ];
  const trunkRadii = [0.22, 0.16, 0.11, 0.06];
  for (let i = 0; i < trunkPts.length - 1; i++) {
    addBranchSegment(trunkPts[i], trunkPts[i + 1], trunkRadii[i], trunkRadii[i + 1], 7);
  }

  // Primary & secondary angled branches
  const branchCount = 5 + Math.floor(rng() * 3);
  for (let b = 0; b < branchCount; b++) {
    const startIdx = b < 2 ? 1 : 2;
    const base = trunkPts[startIdx].clone().lerp(trunkPts[startIdx + 1], 0.3 + rng() * 0.65);
    const yaw = (b / branchCount) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const pitch = 0.55 + rng() * 0.5;
    const len = 1.05 + rng() * 0.85;
    const end = new THREE.Vector3(
      base.x + Math.cos(yaw) * Math.sin(pitch) * len,
      base.y + Math.cos(pitch) * len * 0.9,
      base.z + Math.sin(yaw) * Math.sin(pitch) * len
    );
    addBranchSegment(base, end, 0.085, 0.036, 5);
    addLeafCluster(end, 1.05, 5);

    // Secondary forks
    for (let s = 0; s < 2; s++) {
      const subYaw = yaw + (s === 0 ? -0.55 : 0.55) + (rng() - 0.5) * 0.25;
      const subLen = 0.55 + rng() * 0.45;
      const subStart = base.clone().lerp(end, 0.55 + rng() * 0.35);
      const subEnd = new THREE.Vector3(
        subStart.x + Math.cos(subYaw) * subLen,
        subStart.y + (0.28 + rng() * 0.32) * subLen,
        subStart.z + Math.sin(subYaw) * subLen
      );
      addBranchSegment(subStart, subEnd, 0.042, 0.018, 4);
      addLeafCluster(subEnd, 0.92, 4);
    }
  }

  // Crown foliage sprigs
  addLeafCluster(trunkPts[3], 1.15, 7);

  const woodGeo = mergeGeometries(woodParts, false);
  woodParts.forEach((p) => p.dispose());
  if (!woodGeo) {
    throw new Error('Failed to merge procedural tree wood geometries');
  }
  woodGeo.computeVertexNormals();
  return { woodGeo, leafLocalMatrices };
}

/**
 * Creates a standalone multi-part uprooted tree (for the dynamic landslide mesh).
 */
export function createUprootedTree(
  textures: SceneTextures,
  seed: number,
  leafTintHex: number
): THREE.Group {
  const group = new THREE.Group();
  const tmpl = buildBranchingTreeTemplate(seed);
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
  });
  const wood = new THREE.Mesh(tmpl.woodGeo, barkMat);
  wood.castShadow = true;
  wood.receiveShadow = true;
  group.add(wood);

  // Exposed muddy root clump at base
  const rootMat = new THREE.MeshStandardMaterial({
    map: textures.slopeClayMap,
    color: 0xffffff,
    roughness: 0.85,
  });
  for (let i = 0; i < 4; i++) {
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.075, 0.72, 5),
      rootMat
    );
    const ang = (i / 4) * Math.PI * 2 + 0.3;
    root.position.set(Math.cos(ang) * 0.24, -0.32, Math.sin(ang) * 0.24);
    root.rotation.set(Math.sin(ang) * 0.9, 0, -Math.cos(ang) * 0.9);
    group.add(root);
  }

  // Instanced leaf sprig cards
  const cardGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.leafSprigMap,
    color: leafTintHex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  const leafMesh = new THREE.InstancedMesh(cardGeo, leafMat, tmpl.leafLocalMatrices.length);
  tmpl.leafLocalMatrices.forEach((m, i) => leafMesh.setMatrixAt(i, m));
  leafMesh.instanceMatrix.needsUpdate = true;
  leafMesh.computeBoundingSphere();
  leafMesh.castShadow = false;
  leafMesh.receiveShadow = true;
  group.add(leafMesh);

  return group;
}

/**
 * Builds a swaying clump of Vietnamese highland bamboo (no cones/spheres!)
 */
export function createBambooClump(textures: SceneTextures, seed: number): THREE.Group {
  const rng = mulberry32(seed);
  const group = new THREE.Group();
  const culmMat = new THREE.MeshStandardMaterial({
    color: 0x4f7535,
    roughness: 0.42,
    metalness: 0.05,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.bambooLeafMap,
    color: 0xffffff,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.58,
  });
  const cardGeo = new THREE.PlaneGeometry(0.95, 0.95);

  const culmCount = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < culmCount; i++) {
    const h = 3.2 + rng() * 1.9;
    const baseOffX = (rng() - 0.5) * 0.55;
    const baseOffZ = (rng() - 0.5) * 0.55;
    const leanX = (rng() - 0.5) * 0.95;
    const leanZ = (rng() - 0.2) * 0.9;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(baseOffX, 0, baseOffZ),
      new THREE.Vector3(baseOffX + leanX * 0.35, h * 0.45, baseOffZ + leanZ * 0.35),
      new THREE.Vector3(baseOffX + leanX, h, baseOffZ + leanZ),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.042, 6, false), culmMat);
    tube.castShadow = true;
    group.add(tube);

    // Leaf sprig cards at upper third of culm
    for (let l = 0; l < 3; l++) {
      const pt = curve.getPoint(0.68 + l * 0.15);
      const card = new THREE.Mesh(cardGeo, leafMat);
      card.position.copy(pt);
      card.rotation.set(-0.35 + (rng() - 0.5) * 0.4, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
      card.scale.setScalar(0.85 + rng() * 0.45);
      group.add(card);
    }
  }
  return group;
}

/**
 * Builds composite 3D student character with bottom-center pivot (grounded on road surface).
 */
export interface StudentRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backpack: THREE.Group;
}

export function createStudentCharacter(
  textures: SceneTextures,
  variant: 'hero_yellow' | 'hung_blue'
): StudentRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const isHero = variant === 'hero_yellow';
  const coatColor = isHero ? 0xf5c518 : 0x2563eb;
  const trimColor = isHero ? 0x1e293b : 0x1d4ed8;
  const bagColor = isHero ? 0x1e3a5f : 0x475569;

  // Subtle wet rain-droplet bump sheen for vinyl raincoat
  const wetCanvas = document.createElement('canvas');
  wetCanvas.width = 128;
  wetCanvas.height = 128;
  const wctx = wetCanvas.getContext('2d')!;
  wctx.fillStyle = '#808080';
  wctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 65; i++) {
    const dx = (i * 47) % 128;
    const dy = (i * 73) % 128;
    wctx.fillStyle = i % 3 === 0 ? '#bcbcbc' : '#a0a0a0';
    wctx.fillRect(dx, dy, 2, 7 + (i % 9));
  }
  const wetBump = new THREE.CanvasTexture(wetCanvas);
  wetBump.wrapS = THREE.RepeatWrapping;
  wetBump.wrapT = THREE.RepeatWrapping;
  wetBump.repeat.set(2, 2);

  const coatMat = new THREE.MeshStandardMaterial({
    color: coatColor,
    roughness: isHero ? 0.18 : 0.28, // glistening wet rain vinyl
    metalness: isHero ? 0.15 : 0.08,
    bumpMap: wetBump,
    bumpScale: isHero ? 0.018 : 0.008,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c7a4,
    roughness: 0.65,
    metalness: 0.0,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.55,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
  });
  const bagMat = new THREE.MeshStandardMaterial({
    color: bagColor,
    roughness: 0.78,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.75,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.45,
  });

  // Soft contact shadow disc on ground
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.018;
  root.add(shadowDisc);

  // Legs + rain boots
  const makeLeg = (offsetX: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(offsetX, 0.56, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.36, 8), pantsMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    legGroup.add(thigh);
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.076, 0.24, 8), bootMat);
    bootShaft.position.y = -0.44;
    bootShaft.castShadow = true;
    legGroup.add(bootShaft);
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.23), bootMat);
    bootFoot.position.set(0, -0.515, 0.045);
    bootFoot.castShadow = true;
    legGroup.add(bootFoot);
    return legGroup;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);
  body.add(leftLeg, rightLeg);

  // Flared raincoat torso (LatheGeometry silhouette, zero plain box!)
  const coatProfile = [
    new THREE.Vector2(0.32, 0.44),
    new THREE.Vector2(0.28, 0.68),
    new THREE.Vector2(0.23, 0.96),
    new THREE.Vector2(0.21, 1.18),
    new THREE.Vector2(0.14, 1.24),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 12), coatMat);
  torso.scale.set(1.06, 1.0, 0.86);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Reflective safety belt band on raincoat
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.268, 0.055, 12), reflectorMat);
  band.position.y = 0.82;
  band.scale.set(1.06, 1, 0.87);
  body.add(band);

  // School backpack on back grouped on shoulder pivot for natural walk sway
  const backpack = new THREE.Group();
  backpack.position.set(0, 1.14, -0.22);
  const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), bagMat);
  bagBody.position.set(0, -0.18, 0);
  bagBody.castShadow = true;
  backpack.add(bagBody);
  const bagReflect = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.02), reflectorMat);
  bagReflect.position.set(0, -0.28, -0.095);
  backpack.add(bagReflect);
  const bagPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.18, 0.06),
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.72 })
  );
  bagPocket.position.set(0, -0.24, -0.095);
  backpack.add(bagPocket);
  body.add(backpack);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.28, 1.14, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.42, 8), coatMat);
    sleeve.position.y = -0.2;
    sleeve.rotation.z = side * 0.14;
    sleeve.castShadow = true;
    armGroup.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), skinMat);
    hand.position.set(side * 0.04, -0.43, 0.01);
    armGroup.add(hand);
    return armGroup;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  // Head + expressive face (hero uses crisp cute voxel/low-poly head with neat black hair)
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  body.add(head);

  if (isHero) {
    // Subtle neck joining the raincoat collar cleanly into the blocky head
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.14), skinMat);
    neck.position.set(0, -0.155, 0);
    neck.castShadow = true;
    head.add(neck);

    // Compact folded yellow raincoat hood resting neatly on shoulders behind the collar
    // (keeps the yellow raincoat silhouette intact without covering the black hair)
    const hoodPouch = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 0.16), coatMat);
    hoodPouch.position.set(0, 1.245, -0.145);
    hoodPouch.rotation.x = -0.32;
    hoodPouch.castShadow = true;
    body.add(hoodPouch);

    const hoodFold = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.11), coatMat);
    hoodFold.position.set(0, 1.215, -0.185);
    hoodFold.rotation.x = -0.18;
    body.add(hoodFold);

    for (const side of [-1, 1] as const) {
      const collarFlap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.2), coatMat);
      collarFlap.position.set(side * 0.142, 1.24, -0.02);
      collarFlap.rotation.y = side * 0.14;
      body.add(collarFlap);
    }

    const frontCollar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 0.055), coatMat);
    frontCollar.position.set(0, 1.225, 0.1);
    body.add(frontCollar);

    // Voxel / low-poly square-block head (front surface sits cleanly at z = +0.16)
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xf4caa6,
      roughness: 0.62,
      metalness: 0.0,
    });
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.34, 0.32), faceMat);
    face.position.set(0, 0.015, 0);
    face.castShadow = true;
    face.receiveShadow = true;
    head.add(face);

    // Cute voxel ears peeking cleanly beneath side hair
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.092, 0.072), faceMat);
      ear.position.set(side * 0.184, -0.005, 0.015);
      ear.castShadow = true;
      head.add(ear);
    }

    // Neat layered black hair (rich charcoal-black so volume reads in both day & rainy night)
    const heroHairMat = new THREE.MeshStandardMaterial({
      color: 0x16171c,
      roughness: 0.78,
      metalness: 0.04,
    });

    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.382, 0.088, 0.352), heroHairMat);
    hairTop.position.set(0, 0.188, -0.004);
    hairTop.castShadow = true;
    head.add(hairTop);

    const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.036, 0.28), heroHairMat);
    hairCrown.position.set(0, 0.236, -0.012);
    hairCrown.castShadow = true;
    head.add(hairCrown);

    // Full neat back hair covering the rear of the head
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.382, 0.25, 0.1), heroHairMat);
    hairBack.position.set(0, 0.045, -0.145);
    hairBack.castShadow = true;
    head.add(hairBack);

    const hairNape = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.068, 0.072), heroHairMat);
    hairNape.position.set(0, -0.095, -0.142);
    hairNape.castShadow = true;
    head.add(hairNape);

    // Side hair plates framing temples neatly without covering the eyes
    for (const side of [-1, 1] as const) {
      const sideHair = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.215, 0.235), heroHairMat);
      sideHair.position.set(side * 0.178, 0.066, -0.025);
      sideHair.castShadow = true;
      head.add(sideHair);

      // Cute short temple lock tucking slightly forward along outer forehead
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.092, 0.054), heroHairMat);
      sideLock.position.set(side * 0.148, 0.118, 0.156);
      head.add(sideLock);
    }

    // Layered neat front bangs leaving crisp breathing room above eyebrows
    const bangLeft = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.064, 0.056), heroHairMat);
    bangLeft.position.set(-0.072, 0.148, 0.158);
    const bangRight = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.056, 0.056), heroHairMat);
    bangRight.position.set(0.074, 0.152, 0.158);
    const bangTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.062), heroHairMat);
    bangTopTrim.position.set(0, 0.172, 0.154);
    head.add(bangLeft, bangRight, bangTopTrim);

    // Balanced expressive voxel eyes (sclera + upper lash + brown iris + dark pupil + dual catchlights)
    const scleraMat = new THREE.MeshBasicMaterial({ color: 0xfaf8f2 });
    const lashMat = new THREE.MeshBasicMaterial({ color: 0x171412 });
    const irisMat = new THREE.MeshBasicMaterial({ color: 0x3e2518 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0e14 });
    const glintMainMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glintSoftMat = new THREE.MeshBasicMaterial({ color: 0xe2f0ff });
    const heroBrowMat = new THREE.MeshBasicMaterial({ color: 0x1c1816 });
    const cheekMat = new THREE.MeshBasicMaterial({
      color: 0xef8f7d,
      transparent: true,
      opacity: 0.4,
    });

    for (const side of [-1, 1] as const) {
      const ex = side * 0.074;
      const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.06, 0.012), scleraMat);
      sclera.position.set(ex, 0.022, 0.161);

      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.015, 0.016), lashMat);
      lash.position.set(ex, 0.054, 0.164);

      const iris = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.012), irisMat);
      iris.position.set(ex * 0.96, 0.019, 0.166);

      const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 0.01), pupilMat);
      pupil.position.set(ex * 0.96, 0.019, 0.17);

      const glintMain = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.008), glintMainMat);
      glintMain.position.set(ex * 0.96 + 0.011, 0.034, 0.173);

      const glintSoft = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.008), glintSoftMat);
      glintSoft.position.set(ex * 0.96 - 0.01, 0.008, 0.173);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.015, 0.014), heroBrowMat);
      brow.position.set(ex, 0.09, 0.165);
      brow.rotation.z = side * 0.05;

      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.006), cheekMat);
      cheek.position.set(side * 0.114, -0.036, 0.161);

      head.add(sclera, lash, iris, pupil, glintMain, glintSoft, brow, cheek);
    }

    // Cute sculpted voxel nose slightly catching warm light
    const noseMat = new THREE.MeshStandardMaterial({
      color: 0xe6b58f,
      roughness: 0.65,
      metalness: 0.0,
    });
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.024), noseMat);
    nose.position.set(0, -0.022, 0.169);
    head.add(nose);

    // Warm friendly voxel smile (center bar + gently lifted corners + soft lower lip accent)
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x9c423a });
    const mouthCenter = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.014, 0.01), mouthMat);
    mouthCenter.position.set(0, -0.08, 0.164);
    const mouthLeft = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.01), mouthMat);
    mouthLeft.position.set(-0.036, -0.071, 0.164);
    const mouthRight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.01), mouthMat);
    mouthRight.position.set(0.036, -0.071, 0.164);
    const lowerLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.008, 0.008),
      new THREE.MeshBasicMaterial({ color: 0xd98778 })
    );
    lowerLip.position.set(0, -0.092, 0.162);
    head.add(mouthCenter, mouthLeft, mouthRight, lowerLip);
  } else {
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), skinMat);
    face.castShadow = true;
    head.add(face);

    // Hood enveloping back/top/sides of head
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.78),
      coatMat
    );
    hood.rotation.x = -0.52;
    hood.position.set(0, 0.02, -0.025);
    hood.castShadow = true;
    head.add(hood);

    // Hood visor brim
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.03, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      coatMat
    );
    brim.position.set(0, 0.13, 0.08);
    brim.rotation.x = 0.22;
    head.add(brim);

    // Hair fringe visible under hood
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), hairMat);
    fringe.position.set(0, 0.1, 0.125);
    head.add(fringe);

    // Eyes & eyebrows
    const eyeGeo = new THREE.SphereGeometry(0.023, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.062, 0.02, 0.165);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.062, 0.02, 0.165);
    head.add(leftEye, rightEye);

    // Worried eyebrows for Hung
    const browMat = new THREE.MeshBasicMaterial({ color: 0x1e1b18 });
    const lBrow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.012), browMat);
    lBrow.position.set(-0.062, 0.062, 0.165);
    lBrow.rotation.z = 0.25;
    const rBrow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.012), browMat);
    rBrow.position.set(0.062, 0.062, 0.165);
    rBrow.rotation.z = -0.25;
    head.add(lBrow, rBrow);
  }

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, backpack };
}

/**
 * Builds the yellow triangular warning sign "CHÚ Ý SẠT LỞ"
 */
export function createWarningSign(textures: SceneTextures): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.65 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 2.35, 8), postMat);
  post.position.y = 1.175;
  post.castShadow = true;
  group.add(post);

  // Striped collar base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }));
  base.position.y = 0.09;
  group.add(base);

  // Sign plate
  const plateGeo = new THREE.PlaneGeometry(1.12, 1.12);
  const plateMat = new THREE.MeshStandardMaterial({
    map: textures.warningSignMap,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.35,
    metalness: 0.15,
  });
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(0, 2.08, 0.055);
  plate.castShadow = true;
  group.add(plate);

  return group;
}

/**
 * Builds the white-red road milestone "QL4A - Km15"
 */
export function createKilometerPost(textures: SceneTextures): THREE.Group {
  const group = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(0.38, 1.05, 0.24);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const frontMat = new THREE.MeshStandardMaterial({ map: textures.kmPostMap, roughness: 0.62 });
  const post = new THREE.Mesh(bodyGeo, [sideMat, sideMat, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }), sideMat, frontMat, frontMat]);
  post.position.y = 0.525;
  post.castShadow = true;
  group.add(post);

  // Concrete plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.34), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 }));
  plinth.position.y = 0.07;
  group.add(plinth);
  return group;
}

/**
 * Builds the digital rainfall gauge pillar displaying "245mm - BÁO ĐỘNG ĐỎ"
 */
export function createRainGaugePillar(textures: SceneTextures): {
  group: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.55, 10), metalMat);
  pole.position.y = 1.275;
  pole.castShadow = true;
  group.add(pole);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }));
  plinth.position.y = 0.11;
  group.add(plinth);

  // Screen housing box
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.98, 0.22), metalMat);
  housing.position.set(0, 2.15, 0);
  housing.castShadow = true;
  group.add(housing);

  const screenMat = new THREE.MeshStandardMaterial({
    map: textures.rainGaugeDangerMap,
    emissive: 0xef4444,
    emissiveMap: textures.rainGaugeDangerMap,
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  const screenFront = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.86), screenMat);
  screenFront.position.set(0, 2.15, 0.115);
  const screenBack = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.86), screenMat);
  screenBack.position.set(0, 2.15, -0.115);
  screenBack.rotation.y = Math.PI;
  group.add(screenFront, screenBack);

  // Rain funnel collector on top
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.72 }));
  funnel.position.set(0, 2.86, 0);
  group.add(funnel);

  // Warning beacon bulb on corner
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), beaconMat);
  beacon.position.set(0.68, 2.72, 0);
  group.add(beacon);

  return { group, screenMat, beaconMat };
}

/**
 * Builds the reflective warning barrier & amber beacons (Mission 3 correct action).
 */
export function createReflectiveBarrier(): {
  group: THREE.Group;
  amberMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32, emissive: 0x7f1d1d, emissiveIntensity: 0.25 });
  const whiteStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, emissive: 0x94a3b8, emissiveIntensity: 0.2 });

  const makeAFrame = (x: number, z: number, rotY: number) => {
    const unit = new THREE.Group();
    unit.position.set(x, 0, z);
    unit.rotation.y = rotY;
    for (const sx of [-0.65, 0.65]) {
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), legMat);
      leg1.position.set(sx, 0.55, 0.16);
      leg1.rotation.x = -0.24;
      const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), legMat);
      leg2.position.set(sx, 0.55, -0.16);
      leg2.rotation.x = 0.24;
      unit.add(leg1, leg2);
    }
    for (let s = 0; s < 6; s++) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.22, 0.045),
        s % 2 === 0 ? redStripeMat : whiteStripeMat
      );
      bar.position.set(-0.7 + s * 0.28, 0.92, 0);
      bar.castShadow = true;
      unit.add(bar);
    }
    return unit;
  };

  group.add(makeAFrame(-0.9, 0, 0.15), makeAFrame(1.0, 0.4, -0.2));

  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  for (const [bx, bz] of [[-0.9, 0], [1.0, 0.4]]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), amberMat);
    lamp.position.set(bx, 1.16, bz);
    group.add(lamp);
  }
  return { group, amberMat };
}

/**
 * Builds the 10m safety cordon (orange cones + warning tape) around the leaning utility pole (Mission 4).
 */
export function createSafetyCordon(): THREE.Group {
  const group = new THREE.Group();
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 });
  const positions: Array<[number, number]> = [
    [-2.4, -1.8],
    [-2.8, 0.2],
    [-2.4, 2.2],
    [-0.5, 2.8],
    [1.6, 2.4],
  ];

  const tapePts: THREE.Vector3[] = [];
  for (const [px, pz] of positions) {
    const cone = new THREE.Group();
    cone.position.set(px, 0, pz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.36), coneMat);
    base.position.y = 0.025;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.13, 0.56, 10), coneMat);
    body.position.y = 0.31;
    body.castShadow = true;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.12, 10), whiteMat);
    ring.position.y = 0.36;
    cone.add(base, body, ring);
    group.add(cone);
    tapePts.push(new THREE.Vector3(px, 0.5, pz));
  }

  // Red-white tape curve linking cones
  const curve = new THREE.CatmullRomCurve3(tapePts);
  const tape = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.024, 4, false),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, emissive: 0x7f1d1d, emissiveIntensity: 0.25 })
  );
  group.add(tape);

  return group;
}
