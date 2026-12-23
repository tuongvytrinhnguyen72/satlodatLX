import * as THREE from 'three';
import { getVillageHeight, getStreamCenterZ, type WitnessId } from '../game/villageData';
import { buildOrigamiBoatGroup } from './firstPersonHands';

export interface MemoryVignettesHandle {
  update: (activeWitness: WitnessId | null, mode: string, elapsed: number, dt: number) => void;
  dispose: () => void;
}

/**
 * Lightweight procedural 3D set-dressing that appears ONLY during the corresponding
 * witness memory roleplay (17:40 → 19:15 → 21:03 → 22:47). Zero impact on collisions or FPS.
 */
export function buildMemoryVignettes(scene: THREE.Scene): MemoryVignettesHandle {
  const root = new THREE.Group();
  scene.add(root);

  const byWitness: Record<WitnessId, THREE.Group> = {
    be_lan: new THREE.Group(),
    thay_minh: new THREE.Group(),
    ba_sau: new THREE.Group(),
    anh_tai: new THREE.Group(),
  };
  (Object.keys(byWitness) as WitnessId[]).forEach((k) => {
    byWitness[k].visible = false;
    root.add(byWitness[k]);
  });

  // --- 17:40 BÉ LAN: Origami paper boat, red slipper, jumping fish, distant schoolteacher silhouette ---
  const lanGrp = byWitness.be_lan;
  const boat = buildOrigamiBoatGroup(2.6, 0xf8fafc);
  const boatBaseZ = getStreamCenterZ(-1.2);
  boat.position.set(-1.2, 0.44, boatBaseZ);
  lanGrp.add(boat);

  // Small pink slipper caught near bank rock
  const slipperGrp = new THREE.Group();
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.68 });
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.3), soleMat);
  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.6 })
  );
  strap.position.set(0, 0.018, 0.02);
  slipperGrp.add(sole, strap);
  slipperGrp.position.set(-0.6, getVillageHeight(-0.6, 18.2) + 0.04, 18.2);
  slipperGrp.rotation.y = 0.6;
  lanGrp.add(slipperGrp);

  // Jumping fish in sudden muddy surge (composite body + tail fin)
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.58 });
  const fishes: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const fg = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), fishMat);
    fBody.scale.set(1.9, 0.72, 0.48);
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 3), fishMat);
    fTail.rotation.z = Math.PI / 2;
    fTail.scale.set(1, 1, 0.3);
    fTail.position.x = -0.14;
    fg.add(fBody, fTail);
    const fx = -2.8 + i * 1.45;
    const fz = getStreamCenterZ(fx) + (i % 2 === 0 ? -0.55 : 0.45);
    fg.position.set(fx, 0.45, fz);
    lanGrp.add(fg);
    fishes.push({ mesh: fg, baseX: fx, baseZ: fz, phase: i * 1.6 });
  }

  // Cameo villager figure with limbs, shoulders & hair cap
  const makeSilhouette = (coatColor: number, scale = 1.0): THREE.Group => {
    const g = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.8 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.84 });
    const legGeo = new THREE.CylinderGeometry(0.068 * scale, 0.062 * scale, 0.54 * scale, 7);
    const lLeg = new THREE.Mesh(legGeo, pantsMat);
    lLeg.position.set(-0.09 * scale, 0.27 * scale, 0);
    const rLeg = new THREE.Mesh(legGeo, pantsMat);
    rLeg.position.set(0.09 * scale, 0.27 * scale, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.23 * scale, 0.68 * scale, 9), coatMat);
    body.position.y = 0.88 * scale;
    const armGeo = new THREE.CapsuleGeometry(0.055 * scale, 0.36 * scale, 3, 6);
    const lArm = new THREE.Mesh(armGeo, coatMat);
    lArm.position.set(-0.24 * scale, 0.92 * scale, 0);
    lArm.rotation.z = 0.14;
    const rArm = new THREE.Mesh(armGeo, coatMat);
    rArm.position.set(0.24 * scale, 0.92 * scale, 0);
    rArm.rotation.z = -0.14;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.165 * scale, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xe6b894, roughness: 0.74 })
    );
    head.position.y = 1.42 * scale;
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.172 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hair.position.y = 1.44 * scale;
    g.add(lLeg, rLeg, body, lArm, rArm, head, hair);
    return g;
  };
  const lanCameo = makeSilhouette(0x0284c7, 0.95);
  lanCameo.position.set(-7.5, getVillageHeight(-7.5, -2.5), -2.5);
  lanGrp.add(lanCameo);

  // --- 19:15 THẦY MINH & CÔ HƯƠNG: Attendance desk, book, med box, 2 sheltering pupils, Bé Lan cameo ---
  const schoolGrp = byWitness.thay_minh;
  const deskWood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
  const desk = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.65), deskWood);
  top.position.y = 0.78;
  desk.add(top);
  for (const lx of [-0.46, 0.46]) {
    for (const lz of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), deskWood);
      leg.position.set(lx, 0.38, lz);
      desk.add(leg);
    }
  }
  // Attendance book & small first-aid box resting on desk
  const attBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.04, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 })
  );
  attBook.position.set(-0.22, 0.84, 0.05);
  attBook.rotation.y = 0.14;
  const medBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  medBox.position.set(0.24, 0.89, -0.04);
  const cross = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.03, 0.015),
    new THREE.MeshStandardMaterial({ color: 0xdc2626 })
  );
  cross.position.set(0.24, 0.9, 0.055);
  desk.add(attBook, medBox, cross);
  desk.position.set(-10.8, getVillageHeight(-10.8, -13.2), -13.2);
  schoolGrp.add(desk);

  // Two sheltering pupils near school porch
  const pupil1 = makeSilhouette(0xfbbf24, 0.74);
  pupil1.position.set(-12.2, getVillageHeight(-12.2, -13.4), -13.4);
  const pupil2 = makeSilhouette(0x38bdf8, 0.7);
  pupil2.position.set(-13.0, getVillageHeight(-13.0, -13.0), -13.0);
  schoolGrp.add(pupil1, pupil2);

  // Cameo: Bé Lan running past south courtyard
  const schoolCameo = makeSilhouette(0xec4899, 0.72);
  schoolCameo.position.set(-1.5, getVillageHeight(-1.5, 4.5), 4.5);
  schoolGrp.add(schoolCameo);

  // --- 21:03 BÀ SÁU: Warm dinner tray + steaming pot, pacing cat, photo box, iron warning gong ---
  const baGrp = byWitness.ba_sau;
  const tray = new THREE.Group();
  const trayDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.44, 0.04, 16),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.65, roughness: 0.35 })
  );
  trayDisc.position.y = 0.04;
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.16, 0.2, 12),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.72, roughness: 0.28 })
  );
  pot.position.set(-0.08, 0.16, -0.05);
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
  const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.07, 10), bowlMat);
  bowl1.position.set(0.18, 0.1, 0.08);
  const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.07, 10), bowlMat);
  bowl2.position.set(0.08, 0.1, 0.2);
  tray.add(trayDisc, pot, bowl1, bowl2);
  const trayLight = new THREE.PointLight(0xffb454, 1.4, 5.5, 1.6);
  trayLight.position.set(0, 0.65, 0);
  tray.add(trayLight);
  tray.position.set(10.5, getVillageHeight(10.5, -5.6), -5.6);
  baGrp.add(tray);

  // Restless calico cat near Bà Sáu's door (composite rounded shape, zero box placeholder!)
  const cat = new THREE.Group();
  const catBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 })
  );
  catBody.scale.set(0.92, 0.9, 1.45);
  catBody.position.y = 0.15;
  const catHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 })
  );
  catHead.position.set(0, 0.25, 0.19);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 4), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  earL.position.set(-0.058, 0.34, 0.19);
  const earR = earL.clone();
  earR.position.x = 0.058;
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.14, -0.18),
        new THREE.Vector3(0.04, 0.24, -0.25),
        new THREE.Vector3(0.02, 0.34, -0.22),
      ]),
      8,
      0.022,
      5,
      false
    ),
    new THREE.MeshStandardMaterial({ color: 0xd97706 })
  );
  cat.add(catBody, catHead, earL, earR, tail);
  cat.position.set(9.1, getVillageHeight(9.1, -5.8), -5.8);
  baGrp.add(cat);

  // Hanging iron warning gong at yard corner
  const gongStand = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4f3522, roughness: 0.88 });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), poleMat);
  p1.position.set(-0.55, 1.1, 0);
  const p2 = p1.clone();
  p2.position.x = 0.55;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.12), poleMat);
  bar.position.y = 2.1;
  const gongDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.78, roughness: 0.32 })
  );
  gongDisc.rotation.x = Math.PI / 2;
  gongDisc.position.set(0, 1.48, 0);
  gongStand.add(p1, p2, bar, gongDisc);
  gongStand.position.set(6.8, getVillageHeight(6.8, -5.2), -5.2);
  baGrp.add(gongStand);

  // Cameo flashlight silhouette: Thầy Minh / Cô Hương moving toward Nhà văn hóa
  const baCameo = makeSilhouette(0x0284c7, 0.96);
  baCameo.position.set(-4.0, getVillageHeight(-4.0, -7.8), -7.8);
  baGrp.add(baCameo);

  // --- 22:47 ANH TÀI: Red-cross medicine crate, warning road branch, flashing hazard beacon ---
  const taiGrp = byWitness.anh_tai;
  const medCrate = new THREE.Group();
  const crateBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.48, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
  );
  crateBox.position.y = 0.24;
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.02), redMat);
  c1.position.set(0, 0.24, 0.27);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.02), redMat);
  c2.position.set(0, 0.24, 0.27);
  medCrate.add(crateBox, c1, c2);
  medCrate.position.set(-30.0, getVillageHeight(-30.0, 0.4), 0.4);
  taiGrp.add(medCrate);

  // Fallen warning branch pulled across QL4A lane
  const branch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.14, 3.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 })
  );
  branch.rotation.z = Math.PI / 2;
  branch.position.set(-31.5, getVillageHeight(-31.5, 4.4) + 0.16, 4.4);
  branch.rotation.y = 0.25;
  taiGrp.add(branch);

  // Flashing amber warning beacon near rockfall
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), beaconMat);
  beacon.position.set(-29.2, getVillageHeight(-29.2, 4.6) + 0.55, 4.6);
  taiGrp.add(beacon);

  return {
    update(activeWitness, mode, elapsed, dt) {
      const inMem = mode === 'memory' && activeWitness !== null;
      (Object.keys(byWitness) as WitnessId[]).forEach((k) => {
        byWitness[k].visible = inMem && activeWitness === k;
      });
      if (!inMem) return;

      if (activeWitness === 'be_lan') {
        boat.position.x = -1.2 + Math.sin(elapsed * 0.45) * 0.9;
        boat.position.z = getStreamCenterZ(boat.position.x) + Math.sin(elapsed * 0.9) * 0.25;
        boat.rotation.z = Math.sin(elapsed * 3.0) * 0.18;
        boat.rotation.y = Math.cos(elapsed * 0.45) * 0.4;
        for (const f of fishes) {
          const hop = Math.max(0, Math.sin(elapsed * 4.2 + f.phase));
          f.mesh.position.y = 0.42 + hop * 0.55;
          f.mesh.rotation.x = Math.cos(elapsed * 4.2 + f.phase) * 0.7;
        }
        // Teacher cameo walks slowly along high road
        lanCameo.position.x = -7.5 + Math.sin(elapsed * 0.25) * 4.5;
        lanCameo.position.y = getVillageHeight(lanCameo.position.x, -2.5);
      } else if (activeWitness === 'thay_minh') {
        // Bé Lan cameo runs briskly south-to-north along yard edge
        schoolCameo.position.z = 5.5 - ((elapsed * 1.4) % 10);
        schoolCameo.position.y = getVillageHeight(schoolCameo.position.x, schoolCameo.position.z);
      } else if (activeWitness === 'ba_sau') {
        // Cat paces restlessly & gong sways in storm wind
        cat.position.x = 9.4 + Math.sin(elapsed * 2.4) * 0.6;
        cat.rotation.y = Math.cos(elapsed * 2.4) > 0 ? Math.PI / 2 : -Math.PI / 2;
        gongDisc.rotation.z = Math.sin(elapsed * 5.0) * 0.12;
        baCameo.position.x = -5.5 + Math.sin(elapsed * 0.5) * 3.0;
        baCameo.position.y = getVillageHeight(baCameo.position.x, -7.8);
      } else if (activeWitness === 'anh_tai') {
        beaconMat.emissiveIntensity = Math.sin(elapsed * 7.0) > 0 ? 2.6 : 0.3;
        void dt;
      }
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
    },
  };
}
