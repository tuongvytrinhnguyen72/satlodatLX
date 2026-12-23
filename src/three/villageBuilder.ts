import * as THREE from 'three';
import type { SceneTextures } from './proceduralTextures';
import { getVillageHeight, type BuildingFootprint, type NpcDefinition } from '../game/villageData';
import { createRoofTileTexture, createWallTexture } from './villageAtmosphere';

function makeCanvasLabelTexture(
  text: string,
  bg: string,
  fg: string,
  borderColor = '#e2e8f0',
  width = 512,
  height = 128,
  fontSize = 40
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.fillStyle = fg;
  ctx.font = `bold ${fontSize}px "Be Vietnam Pro", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Framed glowing village window with timber sash, sill, and cross mullions.
 */
function createFramedWindow(
  w: number,
  h: number,
  frameMat: THREE.Material,
  glassMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), glassMat);
  g.add(pane);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.1, 0.14), frameMat);
  top.position.y = h / 2 + 0.03;
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.1, 0.2), frameMat);
  sill.position.set(0, -h / 2 - 0.03, 0.04);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.12), frameMat);
  left.position.x = -w / 2 - 0.03;
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.12), frameMat);
  right.position.x = w / 2 + 0.03;
  const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.11), frameMat);
  const mullH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.11), frameMat);
  g.add(top, sill, left, right, mullV, mullH);
  return g;
}

/**
 * Low-poly highland motorbike parked under a porch.
 */
function createParkedMotorbike(): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35, metalness: 0.45 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.72 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });

  for (const wz of [-0.58, 0.58]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 6, 12), tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.28, wz);
    g.add(wheel);
  }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 1.05), bodyMat);
  frame.position.set(0, 0.56, 0);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.68), seatMat);
  seat.position.set(0, 0.78, -0.14);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.56, 6), metalMat);
  stem.position.set(0, 0.74, 0.46);
  stem.rotation.x = -0.25;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.05), metalMat);
  bar.position.set(0, 1.0, 0.4);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.4 })
  );
  lamp.position.set(0, 0.88, 0.55);
  g.add(frame, seat, stem, bar, lamp);
  g.rotation.z = 0.08;
  return g;
}

/**
 * Potted courtyard plant in terracotta pot.
 */
function createPottedPlant(leafHex = 0x3f7d2f): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.15, 0.32, 10),
    new THREE.MeshStandardMaterial({ color: 0x8a3a1e, roughness: 0.65 })
  );
  pot.position.y = 0.16;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.215, 0.025, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x692914, roughness: 0.6 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.31;
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.03, 10),
    new THREE.MeshStandardMaterial({ color: 0x26170e, roughness: 0.94 })
  );
  soil.position.y = 0.3;
  const leafMat = new THREE.MeshStandardMaterial({ color: leafHex, roughness: 0.45, side: THREE.DoubleSide });
  const bladeGeo = new THREE.PlaneGeometry(0.16, 0.48, 1, 3);
  bladeGeo.translate(0, 0.24, 0);
  const bp = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bp.count; i++) {
    const t = Math.max(0, Math.min(1, bp.getY(i) / 0.48));
    bp.setX(i, bp.getX(i) * Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.1);
    bp.setZ(i, t * t * 0.22);
  }
  bladeGeo.computeVertexNormals();
  g.add(pot, rim, soil);
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(bladeGeo, leafMat);
    blade.position.y = 0.29;
    blade.rotation.y = (i / 6) * Math.PI * 2;
    blade.rotation.x = 0.3 + (i % 2) * 0.22;
    g.add(blade);
  }
  return g;
}

/**
 * Flood-protection sandbag pile stacked neatly along wall bases.
 */
function createSandbagStack(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xb6a27e, roughness: 0.94 });
  const specs: Array<[number, number, number]> = [
    [-0.28, 0.11, 0],
    [0.28, 0.11, 0],
    [-0.26, 0.11, 0.28],
    [0.26, 0.11, 0.28],
    [0, 0.28, 0.14],
  ];
  for (const [x, y, z] of specs) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.26), mat);
    bag.position.set(x, y, z);
    bag.rotation.y = (x - z) * 0.08;
    g.add(bag);
  }
  return g;
}

/**
 * Small rustic bamboo/wood chicken coop ("chuồng gà nhỏ").
 */
function createChickenCoop(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.75 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.85), wood);
  base.position.y = 0.36;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 1.0), roof);
  top.position.y = 0.74;
  top.rotation.x = 0.14;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.06), new THREE.MeshStandardMaterial({ color: 0x1c1917 }));
  door.position.set(0, 0.26, 0.43);
  g.add(base, top, door);
  return g;
}

/**
 * Bamboo clothesline strung with colorful laundry items.
 */
function createClothesline(colors: number[]): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b5a34, roughness: 0.85 });
  for (const sx of [-1.2, 1.2]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.75, 6), poleMat);
    p.position.set(sx, 0.87, 0);
    g.add(p);
  }
  const line = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 2.4, 5),
    new THREE.MeshBasicMaterial({ color: 0x334155 })
  );
  line.rotation.z = Math.PI / 2;
  line.position.y = 1.6;
  g.add(line);
  colors.forEach((hex, idx) => {
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.48 + (idx % 2) * 0.1, 0.04),
      new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85 })
    );
    const x = -0.82 + idx * (1.64 / Math.max(1, colors.length - 1));
    cloth.position.set(x, 1.32, 0);
    cloth.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.06;
    g.add(cloth);
  });
  return g;
}

/**
 * Hanging vine trellis ("giàn trầu" or "giàn bầu/bí") over side yards.
 */
function createVineTrellis(withGourds = false): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c4327, roughness: 0.88 });
  const leafMat = new THREE.MeshStandardMaterial({ color: withGourds ? 0x3f7d24 : 0x2d6a2e, roughness: 0.78 });
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.7, 0.7]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.25, 6), poleMat);
      p.position.set(sx, 1.12, sz);
      g.add(p);
    }
  }
  const grid = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 1.65), leafMat);
  grid.position.y = 2.25;
  g.add(grid);
  // Hanging vine tendrils
  for (let i = 0; i < 6; i++) {
    const vine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55 + (i % 2) * 0.25, 0.12), leafMat);
    vine.position.set(-0.75 + i * 0.3, 1.9, i % 2 === 0 ? 0.72 : -0.72);
    g.add(vine);
  }
  if (withGourds) {
    const gourdMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.55 });
    for (const [gx, gz] of [[-0.45, 0.2], [0.25, -0.15], [0.55, 0.3]]) {
      const gourd = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.34, 4, 8), gourdMat);
      gourd.position.set(gx, 1.92, gz);
      g.add(gourd);
    }
  }
  return g;
}

/**
 * Wooden swing set for Bé Lan's yard.
 */
function createSwingSet(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  for (const sx of [-0.9, 0.9]) {
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), wood);
    l1.position.set(sx, 1.05, -0.4);
    l1.rotation.x = 0.22;
    const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), wood);
    l2.position.set(sx, 1.05, 0.4);
    l2.rotation.x = -0.22;
    g.add(l1, l2);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.05, 6), wood);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.y = 2.02;
  g.add(topBar);
  for (const rx of [-0.32, 0.32]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 4), ropeMat);
    rope.position.set(rx, 1.32, 0);
    g.add(rope);
  }
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.07, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 })
  );
  seat.position.set(0, 0.62, 0);
  g.add(seat);
  return g;
}

/**
 * Small chalkboard + study desk/stool for porch corners.
 */
function createSmallChalkboard(text: string): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
  const boardTex = makeCanvasLabelTexture(text, '#1a3829', '#fef9c3', '#92400e', 256, 160, 26);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.82, 0.08), frameMat);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.68),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 })
  );
  face.position.z = 0.045;
  g.add(frame, face);
  return g;
}

function createStudyDesk(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4e2a, roughness: 0.8 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.56), wood);
  top.position.y = 0.72;
  g.add(top);
  for (const lx of [-0.48, 0.48]) {
    for (const lz of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), wood);
      leg.position.set(lx, 0.36, lz);
      g.add(leg);
    }
  }
  const stool = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.34), wood);
  stool.position.set(0, 0.21, 0.52);
  g.add(stool);
  return g;
}

/**
 * Adds solid triangular gable attic walls under pitched roofs so no gaps show from any angle.
 */
function createGableTriangle(spanZ: number, peakH: number, thickX: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-spanZ / 2, 0);
  shape.lineTo(spanZ / 2, 0);
  shape.lineTo(0, peakH);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickX, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  geo.translate(-thickX / 2, 0, 0);
  return new THREE.Mesh(geo, mat);
}

/**
 * Creates a rich, cozy Vietnamese highland building with procedural damp plaster walls,
 * mossy clay tile roofs, framed glowing amber windows, porches, yards, fences & unique props.
 */
export function createVillageBuilding(
  b: BuildingFootprint,
  textures: SceneTextures
): { group: THREE.Group; crackDecals: THREE.Mesh[]; warmLights: THREE.PointLight[] } {
  const group = new THREE.Group();
  const crackDecals: THREE.Mesh[] = [];
  const warmLights: THREE.PointLight[] = [];

  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.brickPlinthMap,
    bumpMap: textures.brickPlinthBump,
    bumpScale: 0.12,
    color: 0xffffff,
    roughness: 0.66, // damp rainy brick sheen
    metalness: 0.04,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.08,
    color: 0x8f6b4a,
    roughness: 0.48, // glistening damp timber
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBumpMap,
    bumpScale: 0.07,
    color: 0x452d1b,
    roughness: 0.44,
  });
  const yardMat = new THREE.MeshStandardMaterial({
    map: textures.slopeClayMap,
    bumpMap: textures.slopeClayBump,
    bumpScale: 0.08,
    color: 0x4d3f33, // darker rain-soaked earth yard for contrast under amber pools
    roughness: 0.36,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.warmWindowMap,
    emissiveMap: textures.warmWindowMap,
    color: 0xfff0c4,
    emissive: 0xffb242,
    emissiveIntensity: 1.55,
    roughness: 0.16,
    metalness: 0.12,
  });

  // Ground foundation plinth extending deep to eliminate floating on slopes
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.65, 1.9, b.d + 0.65), plinthMat);
  plinth.position.y = -0.6;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  if (b.kind === 'school') {
    const wallMat = new THREE.MeshStandardMaterial({
      map: createWallTexture('#ebdcb6', '#695843', 101),
      roughness: 0.82,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: createRoofTileTexture('#8f3422', '#4a170c', 102),
      roughness: 0.44,
      metalness: 0.12,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3.85, b.d), wallMat);
    body.position.y = 2.25;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roofGeo = new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.75, 2.7, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.scale.set((b.w + 2.2) / (Math.max(b.w, b.d) * 1.05), 1, (b.d + 2.2) / (Math.max(b.w, b.d) * 1.05));
    roof.position.y = 5.45;
    roof.castShadow = true;
    group.add(roof);

    // Eaves fascia trim around roof base
    const trim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.85, 0.2, b.d + 1.85), darkWoodMat);
    trim.position.y = 4.18;
    group.add(trim);

    // Covered porch & timber pillars
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.0, 0.22, 2.2), roofMat);
    porchRoof.position.set(0, 3.38, b.d / 2 + 0.95);
    porchRoof.rotation.x = 0.14;
    porchRoof.castShadow = true;
    group.add(porchRoof);
    for (const px of [-4.8, -1.8, 1.8, 4.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.15, 0.26), woodMat);
      col.position.set(px, 1.85, b.d / 2 + 1.65);
      col.castShadow = true;
      group.add(col);
    }

    // Concrete courtyard slab in front of school
    const yard = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 6.0, 0.14, 7.6),
      new THREE.MeshStandardMaterial({ color: 0x8f9296, roughness: 0.9 })
    );
    yard.position.set(0, 0.08, b.d / 2 + 3.8);
    yard.receiveShadow = true;
    group.add(yard);

    // Signboard
    const signTex = makeCanvasLabelTexture('NHÀ VĂN HÓA · TRƯỜNG HỌC', '#1e3a8a', '#fef08a', '#facc15', 768, 128, 38);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 1.0),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
    );
    sign.position.set(0, 3.85, b.d / 2 + 0.08);
    group.add(sign);

    // Double wooden door & 8 warm-lit framed classroom windows (front + sides)
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.5, 0.14), woodMat);
    door.position.set(0, 1.58, b.d / 2 + 0.04);
    group.add(door);
    for (const wx of [-4.3, -2.4, 2.4, 4.3]) {
      const win = createFramedWindow(1.12, 1.32, darkWoodMat, glassMat);
      win.position.set(wx, 2.12, b.d / 2 + 0.04);
      group.add(win);
    }
    for (const sx of [-1, 1]) {
      for (const wz of [-1.4, 1.4]) {
        const sw = createFramedWindow(1.05, 1.22, darkWoodMat, glassMat);
        sw.rotation.y = sx * (Math.PI / 2);
        sw.position.set(sx * (b.w / 2 + 0.04), 2.12, wz);
        group.add(sw);
      }
    }

    const pLight = new THREE.PointLight(0xffc970, 0, 19, 1.55);
    pLight.position.set(0, 3.25, b.d / 2 + 2.0);
    group.add(pLight);
    warmLights.push(pLight);

    for (const bx of [-4.2, 4.2]) {
      const bench = createWoodenBench();
      bench.position.set(bx, 0.15, b.d / 2 + 5.6);
      group.add(bench);
    }
    for (const px of [-5.8, 5.8]) {
      const plant = createPottedPlant(0x3f7d2f);
      plant.position.set(px, 0.15, b.d / 2 + 1.8);
      group.add(plant);
    }
  } else if (b.kind === 'clinic') {
    const wallMat = new THREE.MeshStandardMaterial({
      map: createWallTexture('#e5eadf', '#596658', 202),
      roughness: 0.78,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: createRoofTileTexture('#285e58', '#143330', 203),
      roughness: 0.42,
      metalness: 0.14,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3.35, b.d), wallMat);
    body.position.y = 2.02;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const gable = createGableTriangle(b.d, 1.35, b.w, wallMat);
    gable.position.y = 3.68;
    group.add(gable);

    const slopeLen = b.d * 0.72;
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 0.2, slopeLen), roofMat);
    s1.position.set(0, 4.28, -b.d * 0.27);
    s1.rotation.x = -0.46;
    s1.castShadow = true;
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.2, 0.2, slopeLen), roofMat);
    s2.position.set(0, 4.28, b.d * 0.27);
    s2.rotation.x = 0.46;
    s2.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.3, 0.2, 0.26), darkWoodMat);
    ridge.position.y = 5.02;
    group.add(s1, s2, ridge);

    // Warm lit clinic windows front & back
    for (const wz of [-1.45, 1.45]) {
      const ew = createFramedWindow(0.95, 1.0, darkWoodMat, glassMat);
      ew.rotation.y = Math.PI / 2;
      ew.position.set(b.w / 2 + 0.04, 2.05, wz);
      group.add(ew);
    }
    for (const wx of [-2.0, 2.0]) {
      const sw = createFramedWindow(1.0, 1.0, darkWoodMat, glassMat);
      sw.position.set(wx, 2.05, b.d / 2 + 0.04);
      group.add(sw);
    }

    const crossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, emissive: 0x991b1b, emissiveIntensity: 0.35 });
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 1.08), crossMat);
    hBar.position.set(b.w / 2 + 0.08, 2.9, 0);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.34), crossMat);
    vBar.position.set(b.w / 2 + 0.08, 2.9, 0);
    group.add(hBar, vBar);

    const signTex = makeCanvasLabelTexture('TRẠM Y TẾ XÃ', '#f8fafc', '#b91c1c', '#b91c1c', 512, 128, 42);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.76),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
    );
    sign.rotation.y = Math.PI / 2;
    sign.position.set(b.w / 2 + 0.1, 3.65, 0);
    group.add(sign);

    // Waiting porch & timber columns + yard slab
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, b.d + 0.4), roofMat);
    canopy.position.set(b.w / 2 + 1.05, 2.75, 0);
    canopy.rotation.z = -0.18;
    group.add(canopy);
    for (const pz of [-2.0, 2.0]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), woodMat);
      col.position.set(b.w / 2 + 1.9, 1.35, pz);
      group.add(col);
    }
    const bench = createWoodenBench();
    bench.rotation.y = Math.PI / 2;
    bench.position.set(b.w / 2 + 1.4, 0.08, 1.35);
    group.add(bench);

    const plant = createPottedPlant(0x407a3d);
    plant.position.set(b.w / 2 + 1.5, 0.08, -1.75);
    group.add(plant);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 1.35), roofMat);
    door.position.set(b.w / 2 + 0.04, 1.48, 0);
    group.add(door);

    const cLight = new THREE.PointLight(0xd9f5ff, 0, 15, 1.6);
    cLight.position.set(b.w / 2 + 1.7, 2.55, 0);
    group.add(cLight);
    warmLights.push(cLight);
  } else if (b.kind === 'market') {
    const wallMat = new THREE.MeshStandardMaterial({
      map: createWallTexture('#ebd4ab', '#695339', 303),
      roughness: 0.84,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: createRoofTileTexture('#6a4526', '#331e0f', 304),
      roughness: 0.46,
      metalness: 0.1,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3.05, b.d), wallMat);
    body.position.y = 1.86;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.3, 0.3, b.d + 1.3), roofMat);
    roof.position.y = 3.5;
    roof.castShadow = true;
    group.add(roof);

    // Side glowing windows on market house
    for (const wx of [-1.7, 1.7]) {
      const win = createFramedWindow(0.9, 0.85, darkWoodMat, glassMat);
      win.position.set(wx, 1.95, b.d / 2 + 0.04);
      group.add(win);
    }

    // Vibrant striped market awning
    const ac = document.createElement('canvas');
    ac.width = 256;
    ac.height = 128;
    const actx = ac.getContext('2d')!;
    for (let i = 0; i < 8; i++) {
      actx.fillStyle = i % 2 === 0 ? '#c2410c' : '#fef3c7';
      actx.fillRect(i * 32, 0, 32, 128);
    }
    const awningTex = new THREE.CanvasTexture(ac);
    awningTex.colorSpace = THREE.SRGBColorSpace;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.09, b.d + 1.1),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.68 })
    );
    awning.position.set(b.w / 2 + 1.2, 2.62, 0);
    awning.rotation.z = -0.26;
    awning.castShadow = true;
    group.add(awning);

    // Support poles for market canopy
    for (const pz of [-2.2, 2.2]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), woodMat);
      col.position.set(b.w / 2 + 2.25, 1.18, pz);
      group.add(col);
    }

    // Colorful produce crates & baskets
    const crateColors = [0xdc2626, 0xf59e0b, 0x16a34a, 0xeab308];
    for (let i = 0; i < 4; i++) {
      const cz = -1.4 + i * 0.92;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.64, 0.72), woodMat);
      crate.position.set(b.w / 2 + 0.76, 0.65, cz);
      crate.castShadow = true;
      group.add(crate);

      const produce = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.2, 0.6),
        new THREE.MeshStandardMaterial({ color: crateColors[i], roughness: 0.62 })
      );
      produce.position.set(b.w / 2 + 0.76, 1.04, cz);
      group.add(produce);
    }

    // Small chalkboard notice + wooden desk/stool beside shop (Cô Hương's signature prop!)
    const board = createSmallChalkboard('BÁN ĐỒ MƯA');
    board.rotation.y = Math.PI / 2;
    board.position.set(b.w / 2 + 0.08, 1.55, -2.55);
    group.add(board);

    const desk = createStudyDesk();
    desk.position.set(-1.5, 0.05, b.d / 2 + 1.0);
    group.add(desk);

    const bike = createParkedMotorbike();
    bike.position.set(1.6, 0.02, b.d / 2 + 1.25);
    bike.rotation.y = Math.PI * 0.42;
    group.add(bike);

    const sb = createSandbagStack();
    sb.position.set(-b.w / 2 - 0.5, 0.02, 0.6);
    group.add(sb);

    // Warm hanging string lights
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xffa732,
      emissiveIntensity: 1.7,
    });
    for (let i = -2; i <= 2; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bulbMat);
      bulb.position.set(b.w / 2 + 2.05, 2.24, i * 0.92);
      group.add(bulb);
    }

    const mLight = new THREE.PointLight(0xffb84d, 0, 17, 1.55);
    mLight.position.set(b.w / 2 + 2.0, 2.2, 0);
    group.add(mLight);
    warmLights.push(mLight);

    const signTex = makeCanvasLabelTexture('CHỢ NHỎ · CÔ HƯƠNG', '#7c2d12', '#fef08a', '#fb923c', 512, 128, 36);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.8),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 })
    );
    sign.rotation.y = Math.PI / 2;
    sign.position.set(b.w / 2 + 0.08, 3.08, 0);
    group.add(sign);
  } else {
    // Rich cozy Vietnamese highland houses — distinct warm colors, damp walls, clay tiles,
    // glowing framed windows, timber porches, dirt yards, bamboo fences & signature props!
    const wallSpecs: Record<string, [string, string, number, boolean]> = {
      house_ba_sau: ['#e8d4b5', '#614a35', 401, true],   // warm ivory-cream with cracks
      house_neighbor: ['#cad4bd', '#4f5945', 402, true], // muted mossy sage-green
      house_teacher: ['#f0e0b2', '#665336', 403, false], // cozy pale butter yellow
      house_child: ['#f0d6ca', '#694a3d', 404, false],   // soft warm blush clay
    };
    const roofHexes: Record<string, [string, string, number]> = {
      house_ba_sau: ['#7c3518', '#3c1608', 501],
      house_neighbor: ['#5c5852', '#2d2a26', 502],
      house_teacher: ['#8f2c1f', '#42120c', 503],
      house_child: ['#8c4420', '#421c0a', 504],
    };

    const [wBase, wDamp, wSeed, wCrack] = wallSpecs[b.kind] ?? ['#e5d3b5', '#5e4c39', 410, false];
    const [rBase, rDark, rSeed] = roofHexes[b.kind] ?? ['#7c3518', '#3c1608', 510];
    const useTinRoof = b.kind === 'house_neighbor';
    const wallMat = new THREE.MeshStandardMaterial({
      map: createWallTexture(wBase, wDamp, wSeed, wCrack),
      bumpMap: textures.rockBump,
      bumpScale: 0.035,
      roughness: 0.82,
    });
    const roofMat = useTinRoof
      ? new THREE.MeshStandardMaterial({
          map: textures.corrugatedTinMap,
          bumpMap: textures.corrugatedTinBump,
          bumpScale: 0.12,
          color: 0x7c8791,
          roughness: 0.34,
          metalness: 0.38,
        })
      : new THREE.MeshStandardMaterial({
          map: createRoofTileTexture(rBase, rDark, rSeed),
          bumpMap: textures.rockBump,
          bumpScale: 0.06,
          roughness: 0.38,
          metalness: 0.16,
        });

    // Main plastered body
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, 3.05, b.d), wallMat);
    body.position.y = 1.86;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Solid gable attic wall under roof ridge
    const gable = createGableTriangle(b.d, 1.48, b.w, wallMat);
    gable.position.y = 3.38;
    group.add(gable);

    // Pitched tiled roof with overhanging eaves & dark wood fascia
    const slopeLen = b.d * 0.74;
    const roofAngle = 0.5;
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.35, 0.2, slopeLen), roofMat);
    leftSlope.position.set(0, 4.02, -b.d * 0.27);
    leftSlope.rotation.x = -roofAngle;
    leftSlope.castShadow = true;
    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.35, 0.2, slopeLen), roofMat);
    rightSlope.position.set(0, 4.02, b.d * 0.27);
    rightSlope.rotation.x = roofAngle;
    rightSlope.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(b.w + 1.45, 0.22, 0.28), darkWoodMat);
    ridge.position.y = 4.86;
    group.add(leftSlope, rightSlope, ridge);

    // Packed-dirt front yard slab sitting flush under door
    const isWest = b.doorSide === 'west';
    const yard = new THREE.Mesh(
      new THREE.BoxGeometry(isWest ? 3.2 : b.w + 2.4, 0.08, isWest ? b.d + 2.2 : 3.0),
      yardMat
    );
    yard.position.set(isWest ? -b.w / 2 - 1.5 : 0, 0.03, isWest ? 0 : b.d / 2 + 1.45);
    yard.receiveShadow = true;
    group.add(yard);

    // Covered wooden porch overhang & turned timber posts
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(isWest ? 1.5 : b.w * 0.65, 0.14, isWest ? b.d * 0.65 : 1.5),
      roofMat
    );
    porchRoof.position.set(isWest ? -b.w / 2 - 0.68 : 0, 2.75, isWest ? 0 : b.d / 2 + 0.68);
    if (isWest) porchRoof.rotation.z = 0.2;
    else porchRoof.rotation.x = 0.2;
    porchRoof.castShadow = true;
    group.add(porchRoof);
    for (const off of [-1.45, 1.45]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), woodMat);
      col.position.set(isWest ? -b.w / 2 - 1.25 : off, 1.32, isWest ? off : b.d / 2 + 1.25);
      col.castShadow = true;
      group.add(col);
    }

    // Wooden main door + recessed frame + cross-brace + iron latch + weathered brick step
    const doorGrp = new THREE.Group();
    if (isWest) {
      doorGrp.position.set(-b.w / 2 - 0.04, 1.4, 0);
      doorGrp.rotation.y = -Math.PI / 2;
    } else {
      doorGrp.position.set(0, 1.4, b.d / 2 + 0.04);
    }
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.15, 0.1), woodMat);
    const doorBraceTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.14), darkWoodMat);
    doorBraceTop.position.set(0, 0.52, 0.01);
    const doorBraceBot = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.14), darkWoodMat);
    doorBraceBot.position.set(0, -0.52, 0.01);
    const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.14, 0.125), new THREE.MeshBasicMaterial({ color: 0x160f09 }));
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.35 })
    );
    handle.position.set(0.14, -0.05, 0.09);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.44, 2.34, 0.12), darkWoodMat);
    frame.position.z = -0.04;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 0.52), plinthMat);
    step.position.set(0, -1.04, 0.24);
    doorGrp.add(doorPanel, doorBraceTop, doorBraceBot, doorSeam, handle, frame, step);
    group.add(doorGrp);

    // 4 warm glowing framed windows per house (front + sides!)
    for (const [wx, wy, wz, ry] of [
      [-1.9, 1.92, b.d / 2 + 0.04, 0],
      [1.9, 1.92, b.d / 2 + 0.04, 0],
      [b.w / 2 + 0.04, 1.92, 0, Math.PI / 2],
      [0, 1.92, -b.d / 2 - 0.04, Math.PI],
    ]) {
      const win = createFramedWindow(0.95, 0.92, darkWoodMat, glassMat);
      win.position.set(wx, wy, wz);
      win.rotation.y = ry;
      group.add(win);
    }

    // Warm golden porch lantern + real PointLight pool
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.12, 0.3, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xffa732,
        emissiveIntensity: 1.6,
      })
    );
    const lPos: [number, number, number] = isWest
      ? [-b.w / 2 - 0.65, 2.5, 0.85]
      : [0.95, 2.5, b.d / 2 + 0.65];
    lantern.position.set(...lPos);
    group.add(lantern);

    const hLight = new THREE.PointLight(0xffb44c, 0, b.kind === 'house_ba_sau' ? 18 : 14, 1.65);
    hLight.position.set(lPos[0], lPos[1] - 0.18, lPos[2] + (isWest ? 0 : 0.45));
    group.add(hLight);
    warmLights.push(hLight);

    // Common rustic base props: firewood stack, ceramic water jar, low front bamboo fence
    const logMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 });
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.05, 6), logMat);
        log.rotation.z = Math.PI / 2;
        log.position.set(-b.w / 2 - 0.52, 0.25 + r * 0.18, -0.9 + c * 0.2);
        group.add(log);
      }
    }
    const jar = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.18, 0),
          new THREE.Vector2(0.32, 0.28),
          new THREE.Vector2(0.3, 0.56),
          new THREE.Vector2(0.2, 0.72),
        ],
        10
      ),
      new THREE.MeshStandardMaterial({ color: 0x7c3e26, roughness: 0.42, metalness: 0.08 })
    );
    jar.position.set(b.w / 2 + 0.55, 0.02, 0.95);
    group.add(jar);

    // Low bamboo picket fence along front yard edge (leaves center entrance wide open!)
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x7a5c39, roughness: 0.88 });
    if (!isWest) {
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.07), fenceMat);
        rail.position.set(side * (b.w / 2 - 0.35), 0.72, b.d / 2 + 2.35);
        group.add(rail);
        for (let p = 0; p < 5; p++) {
          const stake = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.88, 0.06), fenceMat);
          stake.position.set(side * (b.w / 2 - 1.2 + p * 0.42), 0.45, b.d / 2 + 2.35);
          group.add(stake);
        }
      }
    }

    // ---- UNIQUE CHARACTER PROPS PER WITNESS HOUSE ----
    if (b.kind === 'house_ba_sau') {
      // Giàn trầu (betel leaf trellis) + ghế gỗ ngoài hiên + chuồng gà + bao cát + vết nứt
      const trellis = createVineTrellis(false);
      trellis.position.set(-b.w / 2 - 1.35, 0.02, 1.45);
      group.add(trellis);

      const bench = createWoodenBench();
      bench.position.set(-1.75, 0.06, b.d / 2 + 0.92);
      bench.scale.setScalar(0.85);
      group.add(bench);

      const coop = createChickenCoop();
      coop.position.set(b.w / 2 + 1.05, 0.02, -0.5);
      group.add(coop);

      const sb = createSandbagStack();
      sb.position.set(1.9, 0.04, b.d / 2 + 0.35);
      group.add(sb);

      const plant = createPottedPlant(0x2f7d32);
      plant.position.set(1.2, 0.04, b.d / 2 + 1.15);
      group.add(plant);

      // Detailed jagged plaster wall crack decal + fallen pale mortar dust chips below
      const crackMat = new THREE.MeshBasicMaterial({
        map: textures.wallCrackMap,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const crackPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.25), crackMat);
      crackPlane.position.set(-1.12, 1.56, b.d / 2 + 0.045);
      group.add(crackPlane);
      crackDecals.push(crackPlane);

      // Brick course band visible at wall bottom + fallen plaster mortar dust flakes directly beneath crack!
      const brickCourse = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, 0.48, b.d + 0.14), plinthMat);
      brickCourse.position.set(0, 0.3, 0);
      group.add(brickCourse);

      const dustMat = new THREE.MeshStandardMaterial({ color: 0xc8bca6, roughness: 0.94 });
      const dustPatch = new THREE.Mesh(new THREE.CircleGeometry(0.42, 10), dustMat);
      dustPatch.rotation.x = -Math.PI / 2;
      dustPatch.scale.set(1.4, 0.72, 1);
      dustPatch.position.set(-1.12, 0.085, b.d / 2 + 0.28);
      group.add(dustPatch);
      const chipSpecs: Array<[number, number, number]> = [
        [-1.32, 0.24, 0.055], [-1.05, 0.32, 0.042], [-0.88, 0.22, 0.048],
        [-1.22, 0.4, 0.036], [-0.96, 0.36, 0.03], [-1.42, 0.3, 0.034],
      ];
      for (const [cx, cz, cr] of chipSpecs) {
        const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 0), dustMat);
        chip.scale.set(1.2, 0.45, 0.9);
        chip.position.set(cx, 0.09, b.d / 2 + cz);
        group.add(chip);
      }

      // Soft warm amber light-spill gradient beneath front glowing windows
      const winSpillMat = new THREE.MeshBasicMaterial({
        map: textures.warmHaloMap,
        color: 0xffa838,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (const wx of [-1.9, 1.9]) {
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), winSpillMat);
        sp.rotation.x = -Math.PI / 2;
        sp.position.set(wx, 0.09, b.d / 2 + 0.72);
        group.add(sp);
      }

      const mudMat = new THREE.MeshStandardMaterial({ map: textures.slopeClayMap, roughness: 0.72 });
      const spill = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), mudMat);
      spill.scale.set(1.6, 0.7, 1.2);
      spill.position.set(b.w / 2 + 0.5, 0.35, -b.d / 2 + 0.2);
      group.add(spill);
    } else if (b.kind === 'house_neighbor') {
      // Giàn bầu/bí + xe máy dựng hiên + bao cát + dây phơi
      const gourd = createVineTrellis(true);
      gourd.position.set(b.w / 2 + 1.35, 0.02, -0.35);
      group.add(gourd);

      const bike = createParkedMotorbike();
      bike.position.set(-1.55, 0.04, b.d / 2 + 1.12);
      bike.rotation.y = 0.52;
      group.add(bike);

      const line = createClothesline([0xe2e8f0, 0x3b82f6, 0x475569]);
      line.position.set(-b.w / 2 - 1.4, 0.02, 1.25);
      line.rotation.y = Math.PI / 2;
      group.add(line);

      const sb = createSandbagStack();
      sb.position.set(1.65, 0.04, b.d / 2 + 0.4);
      group.add(sb);
    } else if (b.kind === 'house_teacher') {
      // Bảng lớp nhỏ + bàn học ngoài hiên + chậu cây
      const desk = createStudyDesk();
      desk.position.set(-b.w / 2 - 1.15, 0.04, 1.15);
      desk.rotation.y = Math.PI / 2;
      group.add(desk);

      const board = createSmallChalkboard('PHÒNG SẠT LỞ');
      board.rotation.y = -Math.PI / 2;
      board.position.set(-b.w / 2 - 0.06, 1.85, -1.2);
      group.add(board);

      const plant1 = createPottedPlant(0x4b7c2d);
      plant1.position.set(-b.w / 2 - 1.25, 0.04, -1.65);
      group.add(plant1);

      const bike = createParkedMotorbike();
      bike.position.set(1.15, 0.02, b.d / 2 + 0.95);
      bike.rotation.y = Math.PI * 0.4;
      group.add(bike);
    } else if (b.kind === 'house_child') {
      // Xích đu gỗ + dây phơi đồ trẻ em đầy màu sắc + chậu hoa
      const swing = createSwingSet();
      swing.position.set(b.w / 2 + 1.45, 0.02, 0.9);
      swing.rotation.y = -0.35;
      group.add(swing);

      const kidsLine = createClothesline([0xf472b6, 0xfacc15, 0x38bdf8, 0xfb923c]);
      kidsLine.position.set(-b.w / 2 - 1.35, 0.02, 0.9);
      kidsLine.rotation.y = Math.PI * 0.45;
      group.add(kidsLine);

      const p1 = createPottedPlant(0x4c9a2a);
      p1.position.set(-1.35, 0.04, b.d / 2 + 1.2);
      const p2 = createPottedPlant(0xeab308);
      p2.position.set(1.35, 0.04, b.d / 2 + 1.2);
      group.add(p1, p2);
    }
  }

  return { group, crackDecals, warmLights };
}

export function createWoodenBench(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x6c4a2e, roughness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.48), mat);
  seat.position.y = 0.46;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 0.08), mat);
  back.position.set(0, 0.78, -0.2);
  for (const sx of [-0.72, 0.72]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.44), mat);
    leg.position.set(sx, 0.24, 0);
    g.add(leg);
  }
  g.add(seat, back);
  return g;
}

/**
 * Builds the village entrance welcome arch, flagpole, bulletin board & loudspeaker at Nhà văn hóa.
 */
export function createSchoolCourtyardProps(): {
  flagpole: THREE.Group;
  loudspeaker: THREE.Group;
  speakerBeaconMat: THREE.MeshStandardMaterial;
  archGate: THREE.Group;
  bulletinBoard: THREE.Group;
} {
  const flagpole = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 8.0, 10), poleMat);
  pole.position.y = 4.0;
  pole.castShadow = true;
  flagpole.add(pole);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.55, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
  );
  plinth.position.y = 0.28;
  flagpole.add(plinth);

  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 170;
  const fctx = fc.getContext('2d')!;
  fctx.fillStyle = '#dc2626';
  fctx.fillRect(0, 0, 256, 170);
  fctx.fillStyle = '#facc15';
  fctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 44 : 18;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const x = 128 + Math.cos(ang) * r;
    const y = 85 + Math.sin(ang) * r;
    if (i === 0) fctx.moveTo(x, y);
    else fctx.lineTo(x, y);
  }
  fctx.closePath();
  fctx.fill();
  const flagTex = new THREE.CanvasTexture(fc);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.25),
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.7 })
  );
  flag.position.set(1.0, 7.1, 0);
  flagpole.add(flag);

  // Loudspeaker pole
  const loudspeaker = new THREE.Group();
  const sPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.13, 6.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.65 })
  );
  sPole.position.y = 3.2;
  sPole.castShadow = true;
  loudspeaker.add(sPole);

  const hornMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 });
  for (const ang of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.68, 10, 1, true), hornMat);
    horn.position.set(Math.sin(ang) * 0.36, 6.0, Math.cos(ang) * 0.36);
    horn.rotation.z = -Math.sin(ang) * Math.PI * 0.45;
    horn.rotation.x = Math.cos(ang) * Math.PI * 0.45;
    loudspeaker.add(horn);
  }
  const speakerBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), speakerBeaconMat);
  beacon.position.y = 6.55;
  loudspeaker.add(beacon);

  // Welcome Arch at the village square road leading up to the school
  const archGate = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 });
  for (const px of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), pillarMat);
    pillar.position.set(px, 2.1, 0);
    pillar.castShadow = true;
    archGate.add(pillar);
  }
  const bannerTex = makeCanvasLabelTexture('BẢN NÀ PÈN · AN TOÀN MÙA MƯA', '#7f1d1d', '#fef08a', '#facc15', 768, 128, 36);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.9, 0.22),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.42 })
  );
  banner.position.set(0, 4.0, 0);
  archGate.add(banner);

  // Evacuation plan bulletin board ("4 TẠI CHỖ")
  const bulletinBoard = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.85 });
  for (const bx of [-0.95, 0.95]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), postMat);
    p.position.set(bx, 1.15, 0);
    bulletinBoard.add(p);
  }
  const boardTex = makeCanvasLabelTexture('SƠ ĐỒ SƠ TÁN · 114 / 112', '#0f3d2e', '#bbf7d0', '#4ade80', 512, 256, 32);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.25, 0.12),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.45 })
  );
  board.position.set(0, 1.65, 0.06);
  bulletinBoard.add(board);

  return { flagpole, loudspeaker, speakerBeaconMat, archGate, bulletinBoard };
}

/**
 * Builds the arched wooden/concrete village bridge with glowing corner lanterns.
 */
export function createStreamBridge(): { group: THREE.Group; bridgeLights: THREE.PointLight[] } {
  const group = new THREE.Group();
  const bridgeLights: THREE.PointLight[] = [];
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6c4a2e, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4b321d, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });

  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const z = -4.6 + t * 9.2;
    const arch = Math.sin(t * Math.PI) * 0.38;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 0.58), woodMat);
    plank.position.set(0, 1.42 + arch, z);
    plank.receiveShadow = true;
    plank.castShadow = true;
    group.add(plank);
  }

  for (const sx of [-2.15, 2.15]) {
    for (let p = 0; p < 5; p++) {
      const t = p / 4;
      const z = -4.2 + t * 8.4;
      const arch = Math.sin(t * Math.PI) * 0.38;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), railMat);
      post.position.set(sx, 1.92 + arch, z);
      post.castShadow = true;
      group.add(post);

      // Glowing lanterns at the 4 corners of the bridge
      if (p === 0 || p === 4) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
        );
        bulb.position.set(sx, 2.6, z);
        group.add(bulb);
      }
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 9.0), railMat);
    topRail.position.set(sx, 2.62, 0);
    group.add(topRail);
  }

  const bl = new THREE.PointLight(0xffb85c, 0, 16, 1.6);
  bl.position.set(0, 2.8, 0);
  group.add(bl);
  bridgeLights.push(bl);

  for (const sz of [-4.6, 4.6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.0, 1.3), stoneMat);
    pier.position.set(0, 0.45, sz);
    group.add(pier);
  }

  return { group, bridgeLights };
}

/**
 * Builds concrete/stone step stairs linking village square up to Trường học plateau.
 */
export function createStoneStairs(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  for (let i = 0; i < 8; i++) {
    const z = -6.0 - i * 0.65;
    const x = -8.5;
    const y = getVillageHeight(x, z);
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 0.72), mat);
    step.position.set(x, y - 0.05, z);
    step.receiveShadow = true;
    g.add(step);
  }
  return g;
}

/**
 * Builds Anh Tài's blue Vietnamese cargo truck with real forward SpotLight beams.
 */
export function createCargoTruck(): { group: THREE.Group; headlights: THREE.SpotLight[] } {
  const group = new THREE.Group();
  const headlights: THREE.SpotLight[] = [];
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.45 });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.3 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.15, metalness: 0.5 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 5.2), wheelMat);
  chassis.position.y = 0.65;
  chassis.castShadow = true;
  group.add(chassis);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 3.3), bedMat);
  bed.position.set(0, 1.58, -0.85);
  bed.castShadow = true;
  group.add(bed);

  const tarp = new THREE.Mesh(
    new THREE.BoxGeometry(2.36, 0.65, 3.35),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 })
  );
  tarp.position.set(0, 2.45, -0.85);
  group.add(tarp);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.75, 1.65), cabMat);
  cab.position.set(0, 1.62, 1.68);
  cab.castShadow = true;
  group.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.72, 0.1), glassMat);
  windshield.position.set(0, 1.98, 2.5);
  group.add(windshield);

  for (const hx of [-0.72, 0.72]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), lampMat);
    lamp.position.set(hx, 1.15, 2.52);
    group.add(lamp);
  }

  // Forward SpotLight beam illuminating QL4A pass asphalt
  const beam = new THREE.SpotLight(0xfff1b8, 0, 24, Math.PI / 5, 0.5, 1.4);
  beam.position.set(0, 1.25, 2.7);
  const tgt = new THREE.Object3D();
  tgt.position.set(0, 0.2, 12);
  group.add(beam, tgt);
  beam.target = tgt;
  headlights.push(beam);

  for (const wx of [-1.05, 1.05]) {
    for (const wz of [-1.55, 1.55]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.45, wz);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }

  return { group, headlights };
}

/**
 * Builds composite NPC villager rig with headwear & floating quest indicator.
 */
export type NpcExpression = 'neutral' | 'worried' | 'tired' | 'relieved';

export interface NpcRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  markerMesh: THREE.Mesh;
  doneRing: THREE.Mesh;
  umbrella?: THREE.Group;
  stool?: THREE.Group;
  leftBrow?: THREE.Mesh;
  rightBrow?: THREE.Mesh;
  mouth?: THREE.Mesh;
  currentExpression?: NpcExpression;
}

export function setNpcExpression(rig: NpcRig, expr: NpcExpression): void {
  if (rig.currentExpression === expr) return;
  rig.currentExpression = expr;
  if (!rig.leftBrow || !rig.rightBrow || !rig.mouth) return;

  if (expr === 'worried') {
    rig.leftBrow.rotation.z = 0.28;
    rig.rightBrow.rotation.z = -0.28;
    rig.leftBrow.position.y = 0.088;
    rig.rightBrow.position.y = 0.088;
    rig.mouth.scale.set(0.82, 0.72, 1);
    rig.mouth.position.y = -0.068;
    rig.mouth.rotation.z = 0;
  } else if (expr === 'tired') {
    rig.leftBrow.rotation.z = -0.1;
    rig.rightBrow.rotation.z = 0.1;
    rig.leftBrow.position.y = 0.072;
    rig.rightBrow.position.y = 0.072;
    rig.mouth.scale.set(0.95, 0.52, 1);
    rig.mouth.position.y = -0.066;
    rig.mouth.rotation.z = 0;
  } else if (expr === 'relieved') {
    rig.leftBrow.rotation.z = -0.06;
    rig.rightBrow.rotation.z = 0.06;
    rig.leftBrow.position.y = 0.092;
    rig.rightBrow.position.y = 0.092;
    rig.mouth.scale.set(1.15, 0.85, 1);
    rig.mouth.position.y = -0.06;
    rig.mouth.rotation.z = 0;
  } else {
    rig.leftBrow.rotation.z = 0;
    rig.rightBrow.rotation.z = 0;
    rig.leftBrow.position.y = 0.08;
    rig.rightBrow.position.y = 0.08;
    rig.mouth.scale.set(0.9, 0.6, 1);
    rig.mouth.position.y = -0.065;
    rig.mouth.rotation.z = 0;
  }
}

export function createNpcRig(npc: NpcDefinition, textures: SceneTextures): NpcRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(npc.scale);
  root.add(body);

  // Subtle fabric weave + damp rain sheen for outdoor villagers
  const coatMat = new THREE.MeshStandardMaterial({
    color: npc.coatColor,
    map: textures.fabricWeaveMap,
    bumpMap: textures.fabricWeaveMap,
    bumpScale: 0.015,
    roughness: 0.42,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc29e, roughness: 0.62 });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    map: textures.fabricWeaveMap,
    roughness: 0.85,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: npc.id === 'ba_sau' ? 0xd4d4d8 : 0x18181b, roughness: 0.78 });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42 * npc.scale, 16),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const makeLeg = (sx: number) => {
    const lg = new THREE.Group();
    lg.position.set(sx, 0.56, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.56, 8), pantsMat);
    shaft.position.y = -0.28;
    shaft.castShadow = true;
    lg.add(shaft);
    return lg;
  };
  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.72, 10), coatMat);
  torso.position.y = 0.88;
  torso.scale.set(1.06, 1, 0.82);
  torso.castShadow = true;
  body.add(torso);

  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.26, 1.16, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.42, 8), coatMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    hand.position.y = -0.42;
    g.add(sleeve, hand);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  body.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skinMat);
  face.castShadow = true;
  head.add(face);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hair.rotation.x = -0.45;
  head.add(hair);

  // Layered expressive eyes (warm sclera + brown iris + dark pupil + bright specular catchlight!)
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf6f1e6 });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x452b1b });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0e14 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const browMat = new THREE.MeshBasicMaterial({ color: npc.id === 'ba_sau' ? 0x9ca3af : 0x1c1714 });
  const cheekMat = new THREE.MeshBasicMaterial({
    color: 0xe08575,
    transparent: true,
    opacity: npc.id === 'be_lan' ? 0.42 : 0.24,
  });
  for (const ex of [-0.062, 0.062]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.031, 8, 8), eyeWhiteMat);
    sclera.position.set(ex, 0.024, 0.153);
    sclera.scale.set(1.08, 0.86, 0.56);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), irisMat);
    iris.position.set(ex, 0.024, 0.165);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), pupilMat);
    pupil.position.set(ex, 0.024, 0.175);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 5), catchlightMat);
    glint.position.set(ex + 0.007, 0.031, 0.181);
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.032, 8), cheekMat);
    cheek.position.set(ex * 1.48, -0.022, 0.154);
    cheek.rotation.y = ex < 0 ? -0.42 : 0.42;
    head.add(sclera, iris, pupil, glint, cheek);
  }
  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.017, 0.015), browMat);
  leftBrow.position.set(-0.062, 0.08, 0.166);
  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.017, 0.015), browMat);
  rightBrow.position.set(0.062, 0.08, 0.166);
  // Subtle sculpted nose bridge & tip
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.021, 7, 7), skinMat);
  nose.scale.set(0.85, 1.15, 1.0);
  nose.position.set(0, -0.014, 0.179);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.02, 0.016),
    new THREE.MeshBasicMaterial({ color: 0x8c3f38 })
  );
  mouth.position.set(0, -0.066, 0.164);
  head.add(leftBrow, rightBrow, nose, mouth);

  // Subtle laugh/worry lines on Bà Sáu's forehead & silver hair bun under headscarf
  if (npc.id === 'ba_sau') {
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x9d7559, transparent: true, opacity: 0.5 });
    for (const ly of [0.105, 0.12]) {
      const wrinkle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.006, 0.01), lineMat);
      wrinkle.position.set(0, ly, 0.158);
      head.add(wrinkle);
    }
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), hairMat);
    bun.position.set(0, 0.02, -0.185);
    head.add(bun);
  }

  if (npc.hatType === 'conical') {
    const nonLa = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.22, 14),
      new THREE.MeshStandardMaterial({ color: 0xead69d, roughness: 0.78 })
    );
    nonLa.position.y = 0.2;
    nonLa.castShadow = true;
    head.add(nonLa);
  } else if (npc.hatType === 'cap') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    cap.position.y = 0.06;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.03, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 })
    );
    visor.position.set(0, 0.1, 0.16);
    head.add(cap, visor);
  } else if (npc.hatType === 'helmet') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45 })
    );
    helmet.position.y = 0.05;
    head.add(helmet);
  } else if (npc.hatType === 'scarf') {
    // Traditional highland head-wrap headscarf framing face + cozy shoulder wrap
    const wrapMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.8 });
    const neckScarf = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.042, 6, 12), wrapMat);
    neckScarf.rotation.x = Math.PI / 2;
    neckScarf.position.y = -0.15;
    const headWrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.184, 0.034, 6, 14, Math.PI * 1.15),
      new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.78 })
    );
    headWrap.rotation.z = -0.22;
    headWrap.position.set(0, 0.075, -0.02);
    head.add(neckScarf, headWrap);
  }

  // Character-specific rain accessories & liveliness props
  let umbrella: THREE.Group | undefined;
  let stool: THREE.Group | undefined;

  const umbrellaColors: Partial<Record<string, number>> = {
    thay_minh: 0x2563eb,
    co_huong: 0xb45309,
    y_ta_mai: 0x0f766e,
    bac_lam: 0x334155,
  };
  const umbColor = umbrellaColors[npc.id];
  if (umbColor !== undefined) {
    umbrella = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
    );
    shaft.position.y = 0.04;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.66, 0.26, 10, 1, true),
      new THREE.MeshStandardMaterial({
        color: umbColor,
        roughness: 0.3,
        metalness: 0.08,
        side: THREE.DoubleSide,
      })
    );
    canopy.position.y = 0.44;
    canopy.castShadow = true;
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    tip.position.y = 0.58;
    umbrella.add(shaft, canopy, tip);
    umbrella.position.set(0.02, -0.34, 0.08);
    umbrella.rotation.x = 0.25;
    leftArm.add(umbrella);
    leftArm.rotation.x = -0.38;
  }

  // Bà Sáu rests gently on a low wooden porch stool when idle
  if (npc.id === 'ba_sau') {
    stool = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.86 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.36), sMat);
    top.position.y = 0.36;
    stool.add(top);
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.13, 0.13]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), sMat);
        leg.position.set(lx, 0.18, lz);
        stool.add(leg);
      }
    }
    stool.position.set(0, 0, -0.08);
    root.add(stool);
  }

  const markerMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshStandardMaterial({
      color: npc.isWitness ? 0xfacc15 : 0x38bdf8,
      emissive: npc.isWitness ? 0xf59e0b : 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    })
  );
  markerMesh.position.y = 2.15 * npc.scale + 0.18;
  root.add(markerMesh);

  // Subtle emerald ground halo indicating a witness whose memory is already heard
  const doneRing = new THREE.Mesh(
    new THREE.RingGeometry(0.48 * npc.scale, 0.57 * npc.scale, 18),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  doneRing.rotation.x = -Math.PI / 2;
  doneRing.position.y = 0.04;
  doneRing.visible = false;
  root.add(doneRing);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    markerMesh,
    doneRing,
    umbrella,
    stool,
    leftBrow,
    rightBrow,
    mouth,
    currentExpression: 'neutral',
  };
}

export function createLanternPost(): { group: THREE.Group; light: THREE.PointLight } {
  const group = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.07, 2.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.8 })
  );
  post.position.y = 1.25;
  group.add(post);

  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.36, 8),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    })
  );
  lantern.position.y = 2.48;
  group.add(lantern);

  const light = new THREE.PointLight(0xffb84d, 0, 11, 1.8);
  light.position.y = 2.45;
  group.add(light);
  return { group, light };
}

export function createFloodGaugePost(): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 64, 256);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 64, 70);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 70, 64, 70);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 140, 64, 116);
  ctx.fillStyle = '#0f172a';
  for (let y = 20; y < 250; y += 20) {
    ctx.fillRect(0, y, 22, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 2.3, 0.24),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })
  );
  post.position.y = 1.15;
  g.add(post);
  return g;
}

/**
 * Builds an interactive info sign board for embedded Consequence / Solution sites.
 */
export function createInteractiveSiteMarker(kind: 'consequence' | 'solution'): THREE.Group {
  const g = new THREE.Group();
  const isCons = kind === 'consequence';
  const colorHex = isCons ? 0xef4444 : 0x22c55e;
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  post.position.y = 0.75;
  g.add(post);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.06, 6, 18),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.75 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  const iconShape = isCons
    ? new THREE.OctahedronGeometry(0.24, 0)
    : new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const beacon = new THREE.Mesh(
    iconShape,
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    })
  );
  beacon.position.y = 1.65;
  g.add(beacon);

  return g;
}
