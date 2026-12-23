import * as THREE from 'three';

export type HandCharacterId = 'hero' | 'ba_sau' | 'be_lan' | 'co_huong' | 'thay_minh' | 'anh_tai';

/**
 * Held props rendered strictly inside the right hand ONLY when explicitly equipped by the player.
 * Note: Black cylindrical flashlight & attached SpotLights have been removed completely from all characters.
 */
export type HeldPropKind =
  | 'none'
  | 'lantern'
  | 'raincoat_pack'
  | 'first_aid'
  | 'whistle'
  | 'map'
  | 'paper_boat'
  | 'attendance_book'
  | 'gong_striker'
  | 'steering_wheel';

export interface HandProfile {
  label: string;
  sleeveColor: number;
  cuffColor: number;
  cuffInnerColor: number;
  skinColor: number;
  skinShadeColor: number;
  nailTint: number;
  scale: number;
  thinness: number; // < 1 slimmer/older, > 1 sturdier
  isRaincoat: boolean;
  sleeveRoughness: number;
  hasKnuckleAge: boolean;
}

const HAND_PROFILES: Record<HandCharacterId, HandProfile> = {
  hero: {
    label: 'Học sinh (Áo mưa vàng)',
    sleeveColor: 0xeab308,
    cuffColor: 0xca8a04,
    cuffInnerColor: 0x713f12,
    skinColor: 0xe7bc98,
    skinShadeColor: 0xc99370,
    nailTint: 0xf7e1d4,
    scale: 1.0,
    thinness: 0.96,
    isRaincoat: true,
    sleeveRoughness: 0.44,
    hasKnuckleAge: false,
  },
  ba_sau: {
    label: 'Bà Sáu (Áo nâu tay gầy)',
    sleeveColor: 0x6b4423,
    cuffColor: 0x4d2f16,
    cuffInnerColor: 0x2c1b0d,
    skinColor: 0xd4a682,
    skinShadeColor: 0xa07454,
    nailTint: 0xe8d0be,
    scale: 0.94,
    thinness: 0.78,
    isRaincoat: false,
    sleeveRoughness: 0.92,
    hasKnuckleAge: true,
  },
  be_lan: {
    label: 'Bé Lan (Tay nhỏ áo hồng)',
    sleeveColor: 0xec4899,
    cuffColor: 0xdb2777,
    cuffInnerColor: 0x831843,
    skinColor: 0xf3c8ad,
    skinShadeColor: 0xdba587,
    nailTint: 0xfbe5d9,
    scale: 0.82,
    thinness: 0.88,
    isRaincoat: false,
    sleeveRoughness: 0.84,
    hasKnuckleAge: false,
  },
  co_huong: {
    label: 'Cô Hương (Áo xanh)',
    sleeveColor: 0x2563eb,
    cuffColor: 0x1d4ed8,
    cuffInnerColor: 0x1e3a8a,
    skinColor: 0xe8bc9a,
    skinShadeColor: 0xc89572,
    nailTint: 0xf7dfd3,
    scale: 0.95,
    thinness: 0.9,
    isRaincoat: false,
    sleeveRoughness: 0.84,
    hasKnuckleAge: false,
  },
  thay_minh: {
    label: 'Thầy Minh (Áo xanh)',
    sleeveColor: 0x0284c7,
    cuffColor: 0x0369a1,
    cuffInnerColor: 0x0c4a6e,
    skinColor: 0xe0b08c,
    skinShadeColor: 0xba8866,
    nailTint: 0xf2d9c9,
    scale: 1.04,
    thinness: 1.02,
    isRaincoat: false,
    sleeveRoughness: 0.82,
    hasKnuckleAge: false,
  },
  anh_tai: {
    label: 'Anh Tài (Áo khoác xám)',
    sleeveColor: 0x64748b,
    cuffColor: 0x475569,
    cuffInnerColor: 0x1e293b,
    skinColor: 0xd8a47f,
    skinShadeColor: 0xb17f5d,
    nailTint: 0xebd1be,
    scale: 1.08,
    thinness: 1.12,
    isRaincoat: true,
    sleeveRoughness: 0.58,
    hasKnuckleAge: false,
  },
};

interface FingerRig {
  basePivot: THREE.Group;
  midPivot: THREE.Group;
  distalPivot: THREE.Group | null;
  restRotX: number;
  restRotZ: number;
  isThumb: boolean;
}

interface ArmRig {
  root: THREE.Group;
  sleeveMesh: THREE.Mesh;
  cuffMesh: THREE.Mesh;
  cuffInnerMesh: THREE.Mesh;
  handGroup: THREE.Group;
  wristMesh: THREE.Mesh;
  palmGroup: THREE.Group;
  knuckleBumps: THREE.Mesh[];
  fingers: FingerRig[]; // [thumb, index, middle, ring, pinky]
  propAnchor: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
}

export interface HandsUpdateParams {
  dt: number;
  elapsed: number;
  moveState: 'idle' | 'walk' | 'sprint' | 'airborne' | 'frozen';
  walkPhase: number;
  yawDelta: number;
  pitchDelta: number;
  landImpulse: number;
  jumpImpulse: number;
  rainOpacity: number;
  carrying: boolean;
  reducedMotion: boolean;
  tremble?: number;
}

function makeFabricTexture(isRaincoat: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ececec';
  ctx.fillRect(0, 0, 128, 128);

  if (isRaincoat) {
    // Subtle waterproof ripstop grid + soft diagonal fold creases
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 128; i += 8) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30,28,24,0.12)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.quadraticCurveTo(64, 42, 128, 22);
    ctx.moveTo(0, 82);
    ctx.quadraticCurveTo(58, 70, 128, 92);
    ctx.stroke();
  } else {
    // Warm woven cotton grain
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(55,44,34,0.11)' : 'rgba(255,252,248,0.08)';
      ctx.fillRect(0, y, 128, 2);
    }
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? 'rgba(55,44,34,0.08)' : 'rgba(255,252,248,0.05)';
      ctx.fillRect(x, 0, 2, 128);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeFabricBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? '#9c9c9c' : '#686868';
    ctx.fillRect(0, y, 64, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8f5f2';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle pore & warm capillary tonal variation
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 128;
    const y = (Math.sin(i * 78.233) * 19341.123 % 1 + 1) % 1 * 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(175,112,84,0.06)' : 'rgba(255,244,235,0.09)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  // Fine horizontal skin crease bands across knuckles/joints
  ctx.strokeStyle = 'rgba(130,82,58,0.16)';
  ctx.lineWidth = 1.4;
  for (const y of [32, 64, 92]) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.quadraticCurveTo(64, y + (y === 64 ? 4 : -2), 118, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#fffaf5'); // free nail edge tip
  grad.addColorStop(0.18, '#f5d7ca');
  grad.addColorStop(0.75, '#eabca8');
  grad.addColorStop(1.0, '#f7e6de'); // pale lunula base
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeEvacMapTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2e5c5';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#7c5d3c';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 176);

  // Subtle paper fold lines
  ctx.strokeStyle = 'rgba(110,82,52,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(128, 8);
  ctx.lineTo(128, 184);
  ctx.moveTo(8, 96);
  ctx.lineTo(248, 96);
  ctx.stroke();

  // Stream curve
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(20, 140);
  ctx.bezierCurveTo(85, 118, 150, 160, 236, 132);
  ctx.stroke();

  // Evacuation safe green route
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 7;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.moveTo(46, 122);
  ctx.lineTo(116, 84);
  ctx.lineTo(168, 44);
  ctx.stroke();
  ctx.setLineDash([]);

  // Shelter house marker
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(156, 30, 30, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('NVH', 157, 47);

  // Landslide red danger zone
  ctx.fillStyle = 'rgba(220,38,38,0.68)';
  ctx.beginPath();
  ctx.arc(198, 86, 24, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a rounded fingernail plate geometry curving gently over the distal phalanx.
 */
function createNailPlateGeometry(radius: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const w = radius * 0.62;
  const l = radius * 0.86;
  shape.moveTo(-w * 0.72, -l * 0.48);
  shape.quadraticCurveTo(0, -l * 0.68, w * 0.72, -l * 0.48);
  shape.quadraticCurveTo(w, 0, w * 0.78, l * 0.46);
  shape.quadraticCurveTo(0, l * 0.72, -w * 0.78, l * 0.46);
  shape.quadraticCurveTo(-w, 0, -w * 0.72, -l * 0.48);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0022,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0006,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  // Subtle transverse curve so nail hugs the rounded fingertip
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setY(i, y - (x * x) / (radius * 2.4));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an origami folded paper boat (composite hull + central peak + upturned bow/stern).
 */
export function buildOrigamiBoatGroup(scale = 1, tint = 0xf8fafc): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const creaseMat = new THREE.MeshStandardMaterial({
    color: tint === 0xf8fafc ? 0xe2e8f0 : 0xfde68a,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  // Tapered boat hull using ExtrudeGeometry diamond-boat side profile
  const hullVerts = new Float32Array([
    // Port side upper -> keel
    -0.08, 0.02, 0,   0, 0.014, 0.04,    -0.055, -0.018, 0.018,
    0, 0.014, 0.04,   0.055, -0.018, 0.018, -0.055, -0.018, 0.018,
    0, 0.014, 0.04,   0.08, 0.02, 0,     0.055, -0.018, 0.018,
    // Starboard side upper -> keel
    -0.08, 0.02, 0,   -0.055, -0.018, -0.018, 0, 0.014, -0.04,
    0, 0.014, -0.04,  -0.055, -0.018, -0.018, 0.055, -0.018, -0.018,
    0, 0.014, -0.04,  0.055, -0.018, -0.018, 0.08, 0.02, 0,
    // Flat bottom
    -0.055, -0.018, 0.018, 0.055, -0.018, 0.018, 0.055, -0.018, -0.018,
    -0.055, -0.018, 0.018, 0.055, -0.018, -0.018, -0.055, -0.018, -0.018,
    // Bow triangle close
    -0.08, 0.02, 0, -0.055, -0.018, 0.018, -0.055, -0.018, -0.018,
    // Stern triangle close
    0.08, 0.02, 0, 0.055, -0.018, -0.018, 0.055, -0.018, 0.018,
  ]);
  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.BufferAttribute(hullVerts, 3));
  hullGeo.computeVertexNormals();
  g.add(new THREE.Mesh(hullGeo, mat));

  // Center folded sail peak (triangular tent ridge)
  const peakVerts = new Float32Array([
    -0.044, 0.01, 0,   0.0, 0.068, 0,   0.0, 0.01, 0.026,
    0.044, 0.01, 0,    0.0, 0.01, 0.026, 0.0, 0.068, 0,
    -0.044, 0.01, 0,   0.0, 0.01, -0.026, 0.0, 0.068, 0,
    0.044, 0.01, 0,    0.0, 0.068, 0,    0.0, 0.01, -0.026,
  ]);
  const peakGeo = new THREE.BufferGeometry();
  peakGeo.setAttribute('position', new THREE.BufferAttribute(peakVerts, 3));
  peakGeo.computeVertexNormals();
  g.add(new THREE.Mesh(peakGeo, creaseMat));

  g.scale.setScalar(scale);
  return g;
}

export class FirstPersonHands {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;

  private root = new THREE.Group();
  private leftArm: ArmRig;
  private rightArm: ArmRig;

  private sleeveMat: THREE.MeshStandardMaterial;
  private cuffMat: THREE.MeshStandardMaterial;
  private cuffInnerMat: THREE.MeshStandardMaterial;
  private skinMat: THREE.MeshStandardMaterial;
  private knuckleMat: THREE.MeshStandardMaterial;
  private nailMat: THREE.MeshStandardMaterial;
  private coatTex: THREE.CanvasTexture;
  private clothTex: THREE.CanvasTexture;
  private fabricBumpTex: THREE.CanvasTexture;
  private skinTex: THREE.CanvasTexture;
  private nailTex: THREE.CanvasTexture;
  private mapTex: THREE.CanvasTexture;

  private profileId: HandCharacterId = 'hero';
  private heldProp: HeldPropKind = 'none';
  private propMeshes: Record<Exclude<HeldPropKind, 'none'>, THREE.Group>;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;
  private warmBounce: THREE.PointLight;

  // Dynamic smoothing & animation state
  private swayYaw = 0;
  private swayPitch = 0;
  private curBobX = 0;
  private curBobY = 0;
  private landDip = 0;
  private reachTimer = 0;
  private twoHandTimer = 0;
  private carryBlend = 0;
  private idleRainTimer = 0;
  private wipeTimer = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(56, Math.max(0.5, aspect), 0.05, 6);
    this.camera.position.set(0, 0, 0);

    // Balanced studio-style viewmodel lighting tinted gently by world weather
    this.fillLight = new THREE.HemisphereLight(0xb8d0ea, 0x3b352c, 1.05);
    this.keyLight = new THREE.DirectionalLight(0xffe5c2, 1.38);
    this.keyLight.position.set(1.2, 2.4, 1.5);
    this.warmBounce = new THREE.PointLight(0xffb454, 0.45, 4.0, 1.6);
    this.warmBounce.position.set(-0.5, -0.35, 0.35);
    this.scene.add(this.fillLight, this.keyLight, this.warmBounce);

    this.coatTex = makeFabricTexture(true);
    this.clothTex = makeFabricTexture(false);
    this.fabricBumpTex = makeFabricBumpTexture();
    this.skinTex = makeSkinTexture();
    this.nailTex = makeNailTexture();
    this.mapTex = makeEvacMapTexture();

    this.sleeveMat = new THREE.MeshStandardMaterial({
      color: HAND_PROFILES.hero.sleeveColor,
      map: this.coatTex,
      bumpMap: this.fabricBumpTex,
      bumpScale: 0.008,
      roughness: 0.44,
      metalness: 0.05,
      flatShading: false,
    });
    this.cuffMat = new THREE.MeshStandardMaterial({
      color: HAND_PROFILES.hero.cuffColor,
      bumpMap: this.fabricBumpTex,
      bumpScale: 0.01,
      roughness: 0.62,
      metalness: 0.04,
      flatShading: false,
    });
    this.cuffInnerMat = new THREE.MeshStandardMaterial({
      color: HAND_PROFILES.hero.cuffInnerColor,
      roughness: 0.92,
      side: THREE.BackSide,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      color: HAND_PROFILES.hero.skinColor,
      map: this.skinTex,
      roughness: 0.72,
      metalness: 0.01,
      flatShading: false,
    });
    this.knuckleMat = new THREE.MeshStandardMaterial({
      color: HAND_PROFILES.hero.skinShadeColor,
      map: this.skinTex,
      roughness: 0.78,
      metalness: 0.01,
      flatShading: false,
    });
    this.nailMat = new THREE.MeshStandardMaterial({
      color: HAND_PROFILES.hero.nailTint,
      map: this.nailTex,
      roughness: 0.24,
      metalness: 0.06,
      flatShading: false,
    });

    this.leftArm = this.buildArm('left');
    this.rightArm = this.buildArm('right');

    // Held props anchored cleanly inside the RIGHT hand palm, tucked low-right
    this.propMeshes = {
      lantern: this.buildLanternProp(),
      raincoat_pack: this.buildRaincoatPackProp(),
      first_aid: this.buildFirstAidProp(),
      whistle: this.buildWhistleProp(),
      map: this.buildMapProp(),
      paper_boat: this.buildPaperBoatProp(),
      attendance_book: this.buildAttendanceBookProp(),
      gong_striker: this.buildGongStrikerProp(),
      steering_wheel: this.buildSteeringWheelProp(),
    };
    Object.values(this.propMeshes).forEach((g) => {
      g.visible = false;
      this.rightArm.propAnchor.add(g);
    });

    this.root.add(this.leftArm.root, this.rightArm.root);
    this.scene.add(this.root);
    this.setProfile('hero');
    this.setHeldProp('none');
  }

  private buildArm(side: 'left' | 'right'): ArmRig {
    const sign = side === 'left' ? -1 : 1;
    const root = new THREE.Group();

    // Positioned cleanly in lower corners so center crosshair stays 100% unobstructed
    const basePos = new THREE.Vector3(sign * 0.36, -0.32, -0.45);
    const baseRot = new THREE.Euler(0.22, sign * -0.17, sign * 0.14);
    root.position.copy(basePos);
    root.rotation.copy(baseRot);

    // Sculpted forearm sleeve using LatheGeometry (soft taper + gentle fabric gathers near cuff)
    const sleevePoints: THREE.Vector2[] = [
      new THREE.Vector2(0.052, -0.2),   // cuff junction
      new THREE.Vector2(0.059, -0.175), // gathered fold
      new THREE.Vector2(0.055, -0.14),  // crease dip
      new THREE.Vector2(0.062, -0.07),  // mid-forearm bulge
      new THREE.Vector2(0.068, 0.02),   // upper forearm
      new THREE.Vector2(0.076, 0.12),
      new THREE.Vector2(0.084, 0.22),   // toward shoulder
    ];
    const sleeveGeo = new THREE.LatheGeometry(sleevePoints, 16);
    sleeveGeo.rotateX(Math.PI / 2);
    const sleeveMesh = new THREE.Mesh(sleeveGeo, this.sleeveMat);
    sleeveMesh.position.set(0, -0.018, 0.16);
    root.add(sleeveMesh);

    // Folded cuff collar hem
    const cuffPts: THREE.Vector2[] = [
      new THREE.Vector2(0.044, -0.022),
      new THREE.Vector2(0.058, -0.02),
      new THREE.Vector2(0.061, -0.004),
      new THREE.Vector2(0.056, 0.022),
      new THREE.Vector2(0.048, 0.022),
    ];
    const cuffGeo = new THREE.LatheGeometry(cuffPts, 16);
    cuffGeo.rotateX(Math.PI / 2);
    const cuffMesh = new THREE.Mesh(cuffGeo, this.cuffMat);
    cuffMesh.position.set(0, -0.017, -0.032);
    root.add(cuffMesh);

    // Dark recessed sleeve interior so wrist cleanly emerges from inside the cuff
    const innerGeo = new THREE.CylinderGeometry(0.046, 0.052, 0.07, 14, 1, true);
    innerGeo.rotateX(Math.PI / 2);
    const cuffInnerMesh = new THREE.Mesh(innerGeo, this.cuffInnerMat);
    cuffInnerMesh.position.set(0, -0.017, -0.012);
    root.add(cuffInnerMesh);

    // Hand container emerging naturally from cuff recess
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.014, -0.052);
    root.add(handGroup);

    // Smooth tapered oval wrist
    const wristGeo = new THREE.CylinderGeometry(0.033, 0.039, 0.07, 12);
    wristGeo.rotateX(Math.PI / 2);
    wristGeo.scale(1.08, 0.78, 1.0);
    const wristMesh = new THREE.Mesh(wristGeo, this.skinMat);
    wristMesh.position.set(0, 0, -0.01);
    handGroup.add(wristMesh);

    // Sculpted beveled palm
    const palmGroup = new THREE.Group();
    palmGroup.position.set(0, 0.002, -0.068);
    palmGroup.rotation.z = sign * -0.44;
    palmGroup.rotation.x = 0.06;
    handGroup.add(palmGroup);

    const palmShape = new THREE.Shape();
    palmShape.moveTo(-0.038, -0.042);
    palmShape.lineTo(0.038, -0.042);
    palmShape.quadraticCurveTo(0.049, 0.004, 0.044, 0.044);
    palmShape.quadraticCurveTo(0.022, 0.054, 0.0, 0.056);
    palmShape.quadraticCurveTo(-0.024, 0.054, -0.044, 0.043);
    palmShape.quadraticCurveTo(-0.05, 0.004, -0.038, -0.042);
    const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
      depth: 0.021,
      bevelEnabled: true,
      bevelThickness: 0.0085,
      bevelSize: 0.006,
      bevelSegments: 3,
      curveSegments: 10,
    });
    palmGeo.rotateX(-Math.PI / 2);
    palmGeo.translate(0, -0.0105, 0);
    const palmMesh = new THREE.Mesh(palmGeo, this.skinMat);
    palmGroup.add(palmMesh);

    // Thenar thumb mound on inner palm edge
    const thenarGeo = new THREE.SphereGeometry(0.023, 10, 8);
    thenarGeo.scale(0.82, 0.68, 1.38);
    const thenar = new THREE.Mesh(thenarGeo, this.skinMat);
    thenar.position.set(-sign * 0.035, -0.006, 0.016);
    palmGroup.add(thenar);

    // Hypothenar heel pad on pinky side
    const hypoGeo = new THREE.SphereGeometry(0.018, 8, 8);
    hypoGeo.scale(0.76, 0.65, 1.4);
    const hypo = new THREE.Mesh(hypoGeo, this.skinMat);
    hypo.position.set(sign * 0.032, -0.006, 0.012);
    palmGroup.add(hypo);

    // Subtle dorsal metacarpal tendon lines on back of hand
    const knuckleBumps: THREE.Mesh[] = [];
    for (const tx of [-0.03, -0.009, 0.013, 0.032]) {
      const tendon = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0032, 0.046, 3, 6),
        this.knuckleMat
      );
      tendon.rotation.x = Math.PI / 2;
      tendon.position.set(sign * tx, 0.016, -0.014);
      palmGroup.add(tendon);
    }

    // 5 articulated fingers: thumb (2 phalanges), index/middle/ring/pinky (3 phalanges + knuckles + curved fingernails)
    const fingerSpecs: Array<{
      isThumb: boolean;
      x: number;
      z: number;
      len1: number;
      len2: number;
      len3: number;
      r: number;
      rotY: number;
      restX: number;
      restZ: number;
    }> = [
      // Thumb (2 phalanges)
      { isThumb: true, x: -sign * 0.045, z: -0.004, len1: 0.034, len2: 0.025, len3: 0, r: 0.0112, rotY: sign * 0.66, restX: 0.24, restZ: sign * 0.22 },
      // Index (3 phalanges)
      { isThumb: false, x: -sign * 0.031, z: -0.052, len1: 0.031, len2: 0.021, len3: 0.017, r: 0.0092, rotY: sign * 0.08, restX: 0.22, restZ: 0 },
      // Middle (3 phalanges)
      { isThumb: false, x: -sign * 0.009, z: -0.056, len1: 0.035, len2: 0.024, len3: 0.019, r: 0.0097, rotY: 0, restX: 0.24, restZ: 0 },
      // Ring (3 phalanges)
      { isThumb: false, x: sign * 0.013, z: -0.053, len1: 0.032, len2: 0.022, len3: 0.017, r: 0.0091, rotY: -sign * 0.06, restX: 0.28, restZ: 0 },
      // Pinky (3 phalanges)
      { isThumb: false, x: sign * 0.033, z: -0.044, len1: 0.024, len2: 0.017, len3: 0.014, r: 0.0078, rotY: -sign * 0.14, restX: 0.34, restZ: 0 },
    ];

    const fingers: FingerRig[] = fingerSpecs.map((spec) => {
      const basePivot = new THREE.Group();
      basePivot.position.set(spec.x, 0.001, spec.z);
      basePivot.rotation.set(-spec.restX, spec.rotY, spec.restZ);
      palmGroup.add(basePivot);

      // MCP knuckle sphere
      const mcp = new THREE.Mesh(new THREE.SphereGeometry(spec.r * 1.08, 9, 8), this.knuckleMat);
      basePivot.add(mcp);
      knuckleBumps.push(mcp);

      // Proximal phalanx
      const seg1Geo = new THREE.CylinderGeometry(spec.r * 0.89, spec.r * 1.01, spec.len1, 10);
      seg1Geo.rotateX(Math.PI / 2);
      const seg1 = new THREE.Mesh(seg1Geo, this.skinMat);
      seg1.position.set(0, 0, -spec.len1 * 0.5);
      basePivot.add(seg1);

      // Middle / PIP joint
      const midPivot = new THREE.Group();
      midPivot.position.set(0, 0, -spec.len1);
      midPivot.rotation.x = -spec.restX * 0.65;
      basePivot.add(midPivot);

      const pip = new THREE.Mesh(new THREE.SphereGeometry(spec.r * 0.94, 8, 8), this.knuckleMat);
      midPivot.add(pip);
      knuckleBumps.push(pip);

      const seg2Geo = new THREE.CylinderGeometry(spec.r * 0.78, spec.r * 0.89, spec.len2, 10);
      seg2Geo.rotateX(Math.PI / 2);
      const seg2 = new THREE.Mesh(seg2Geo, this.skinMat);
      seg2.position.set(0, 0, -spec.len2 * 0.5);
      midPivot.add(seg2);

      let distalPivot: THREE.Group | null = null;
      let tipParent: THREE.Group = midPivot;
      let tipLen = spec.len2;
      let tipRadius = spec.r * 0.78;

      if (!spec.isThumb && spec.len3 > 0) {
        distalPivot = new THREE.Group();
        distalPivot.position.set(0, 0, -spec.len2);
        distalPivot.rotation.x = -spec.restX * 0.48;
        midPivot.add(distalPivot);

        const dip = new THREE.Mesh(new THREE.SphereGeometry(spec.r * 0.8, 8, 7), this.knuckleMat);
        distalPivot.add(dip);
        knuckleBumps.push(dip);

        const seg3Geo = new THREE.CylinderGeometry(spec.r * 0.68, spec.r * 0.78, spec.len3, 10);
        seg3Geo.rotateX(Math.PI / 2);
        const seg3 = new THREE.Mesh(seg3Geo, this.skinMat);
        seg3.position.set(0, 0, -spec.len3 * 0.5);
        distalPivot.add(seg3);

        tipParent = distalPivot;
        tipLen = spec.len3;
        tipRadius = spec.r * 0.68;
      }

      // Rounded fingertip pad
      const tipGeo = new THREE.SphereGeometry(tipRadius, 9, 8);
      tipGeo.scale(1.0, 0.88, 1.08);
      const tip = new THREE.Mesh(tipGeo, this.skinMat);
      tip.position.set(0, 0, -tipLen);
      tipParent.add(tip);

      // Curved glossy fingernail plate on top of distal phalanx
      const nail = new THREE.Mesh(createNailPlateGeometry(tipRadius * 1.15), this.nailMat);
      nail.position.set(0, tipRadius * 0.78, -tipLen + tipRadius * 0.25);
      tipParent.add(nail);

      return {
        basePivot,
        midPivot,
        distalPivot,
        restRotX: spec.restX,
        restRotZ: spec.restZ,
        isThumb: spec.isThumb,
      };
    });

    // Prop anchor positioned snugly inside lower palm, away from screen center
    const propAnchor = new THREE.Group();
    propAnchor.position.set(-sign * 0.014, -0.022, -0.026);
    palmGroup.add(propAnchor);

    return {
      root,
      sleeveMesh,
      cuffMesh,
      cuffInnerMesh,
      handGroup,
      wristMesh,
      palmGroup,
      knuckleBumps,
      fingers,
      propAnchor,
      basePos,
      baseRot,
    };
  }

  /**
   * Compact brass & warm-amber glass safety lantern (NO black cylinder, NO scene SpotLight).
   */
  private buildLanternProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.008, 0.02, -0.032);
    g.rotation.set(-0.18, 0.16, 0.36);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.34, metalness: 0.72 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42, metalness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.95,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.92,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.024, 12), brassMat);
    base.position.y = -0.038;
    const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.028, 0.068, 12), glassMat);
    const wick = new THREE.Mesh(
      new THREE.SphereGeometry(0.011, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfffbeb })
    );
    wick.position.y = -0.004;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.041, 0.028, 12), copperMat);
    cap.position.y = 0.044;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.014, 10), brassMat);
    lid.position.y = 0.062;
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0032, 6, 16, Math.PI), brassMat);
    bail.position.y = 0.06;

    // 4 protective brass wire ribs around glass globe
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.072, 5), brassMat);
      rib.position.set(Math.cos(a) * 0.033, 0, Math.sin(a) * 0.033);
      g.add(rib);
    }

    g.add(base, globe, wick, cap, lid, bail);
    return g;
  }

  /**
   * Compact folded yellow reflective raincoat pouch.
   */
  private buildRaincoatPackProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.012, 0.018, -0.028);
    g.rotation.set(-0.48, 0.2, 0.34);

    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48, metalness: 0.06 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.55 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.082, 0.044), yellowMat);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.034, 0.047), yellowMat);
    flap.position.y = 0.026;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.049), stripeMat);
    stripe.position.y = 0.004;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.012), strapMat);
    clasp.position.set(0, 0.01, 0.025);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0038, 6, 12), strapMat);
    loop.position.set(0.045, 0.036, 0);

    g.add(body, flap, stripe, clasp, loop);
    return g;
  }

  private buildFirstAidProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.014, 0.012, -0.03);
    g.rotation.set(-0.18, 0.22, 0.36);

    const caseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.46, metalness: 0.04 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.076, 0.048), caseMat);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.01, 0.05), trimMat);
    rim.position.y = 0.012;
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.013, 0.006), trimMat);
    h.position.set(0, -0.006, 0.026);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.042, 0.006), trimMat);
    v.position.set(0, -0.006, 0.026);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0045, 6, 12, Math.PI), handleMat);
    handle.position.y = 0.038;

    g.add(box, rim, h, v, handle);
    return g;
  }

  /**
   * Sculpted metallic safety whistle with bright red wrist lanyard.
   */
  private buildWhistleProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.01, 0.018, -0.034);
    g.rotation.set(-0.15, 0.28, 0.38);

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.26, metalness: 0.85 });
    const cordMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.72 });

    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.026, 14), metalMat);
    chamber.rotation.z = Math.PI / 2;
    const mouthpiece = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.044), metalMat);
    mouthpiece.position.set(0, 0.01, 0.026);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0022, 6, 12), metalMat);
    ring.position.set(0, -0.002, -0.026);
    const lanyard = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0028, 6, 16), cordMat);
    lanyard.rotation.y = Math.PI / 2;
    lanyard.position.set(0, -0.018, -0.044);

    g.add(chamber, mouthpiece, ring, lanyard);
    return g;
  }

  private buildMapProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.024, 0.022, -0.026);
    g.rotation.set(-0.78, 0.14, 0.36);

    // Slightly curved parchment sheet so it feels tactile and natural
    const sheetGeo = new THREE.PlaneGeometry(0.15, 0.115, 8, 2);
    const pos = sheetGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, -Math.sin(((x + 0.075) / 0.15) * Math.PI) * 0.012);
    }
    sheetGeo.computeVertexNormals();
    const sheet = new THREE.Mesh(
      sheetGeo,
      new THREE.MeshStandardMaterial({ map: this.mapTex, roughness: 0.88, side: THREE.DoubleSide })
    );
    g.add(sheet);
    return g;
  }

  private buildPaperBoatProp(): THREE.Group {
    const g = buildOrigamiBoatGroup(0.75, 0xf8fafc);
    g.position.set(-0.022, 0.026, -0.036);
    g.rotation.set(-0.28, 0.38, 0.3);
    return g;
  }

  private buildAttendanceBookProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.03, 0.02, -0.028);
    g.rotation.set(-0.75, 0.15, 0.36);
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.125, 0.165, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.65 })
    );
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.114, 0.152, 0.016),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.9 })
    );
    pages.position.x = 0.004;
    g.add(cover, pages);
    return g;
  }

  private buildGongStrikerProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.01, 0.0, -0.02);
    g.rotation.set(0.1, 0.08, 0.38);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.013, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c3d24, roughness: 0.85 })
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.z = -0.055;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 })
    );
    knob.position.z = -0.17;
    g.add(rod, knob);
    return g;
  }

  private buildSteeringWheelProp(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(-0.15, 0.01, -0.07);
    g.rotation.set(-0.45, 0.12, 0.36);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.28 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 8, 22), rimMat);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.014), rimMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 12), rimMat);
    hub.rotation.x = Math.PI / 2;
    g.add(rim, spoke, hub);
    return g;
  }

  public setProfile(id: HandCharacterId): void {
    if (this.profileId === id && this.sleeveMat.color.getHex() === HAND_PROFILES[id].sleeveColor) {
      return;
    }
    this.profileId = id;
    const p = HAND_PROFILES[id];
    this.sleeveMat.color.setHex(p.sleeveColor);
    this.sleeveMat.map = p.isRaincoat ? this.coatTex : this.clothTex;
    this.sleeveMat.needsUpdate = true;
    this.cuffMat.color.setHex(p.cuffColor);
    this.cuffInnerMat.color.setHex(p.cuffInnerColor);
    this.skinMat.color.setHex(p.skinColor);
    this.knuckleMat.color.setHex(p.skinShadeColor);
    this.nailMat.color.setHex(p.nailTint);

    for (const arm of [this.leftArm, this.rightArm]) {
      arm.root.scale.setScalar(p.scale);
      arm.handGroup.scale.set(p.thinness, p.thinness, 1.0);
      arm.sleeveMesh.scale.set(p.thinness * 0.94 + 0.06, p.thinness * 0.94 + 0.06, 1.0);
      arm.cuffMesh.scale.set(p.thinness * 0.94 + 0.06, p.thinness * 0.94 + 0.06, 1.0);
      arm.cuffInnerMesh.scale.set(p.thinness * 0.94 + 0.06, p.thinness * 0.94 + 0.06, 1.0);
      // Slightly accentuate knuckles for older hands (Bà Sáu)
      const kScale = p.hasKnuckleAge ? 1.12 : 1.0;
      for (const kb of arm.knuckleBumps) {
        kb.scale.setScalar(kScale);
      }
    }
  }

  public setHeldProp(prop: HeldPropKind): void {
    if (this.heldProp === prop) return;
    this.heldProp = prop;
    (Object.keys(this.propMeshes) as Array<Exclude<HeldPropKind, 'none'>>).forEach((k) => {
      this.propMeshes[k].visible = k === prop;
    });
  }

  public getHeldProp(): HeldPropKind {
    return this.heldProp;
  }

  public triggerReach(): void {
    this.reachTimer = 0.56;
  }

  public triggerTwoHandAction(): void {
    this.twoHandTimer = 0.85;
  }

  public setWeatherTint(skyHex: number, groundHex: number, dirHex: number, dirInt: number, warmGlow: number): void {
    this.fillLight.color.setHex(skyHex);
    this.fillLight.groundColor.setHex(groundHex);
    this.fillLight.intensity = THREE.MathUtils.clamp(0.75 + dirInt * 0.25, 0.72, 1.28);
    this.keyLight.color.setHex(dirHex);
    this.keyLight.intensity = THREE.MathUtils.clamp(dirInt * 0.78, 0.65, 1.55);
    this.warmBounce.intensity = THREE.MathUtils.clamp(warmGlow * 0.38, 0.16, 0.9);
  }

  public resize(aspect: number): void {
    this.camera.aspect = Math.max(0.5, aspect);
    this.camera.updateProjectionMatrix();
  }

  public update(params: HandsUpdateParams): void {
    const {
      dt,
      elapsed,
      moveState,
      walkPhase,
      yawDelta,
      pitchDelta,
      landImpulse,
      jumpImpulse,
      rainOpacity,
      carrying,
      reducedMotion,
      tremble = 0,
    } = params;

    const p = HAND_PROFILES[this.profileId];
    const motionScale = reducedMotion ? 0.22 : 1.0;
    const vibX = tremble > 0.01 && !reducedMotion ? Math.sin(elapsed * 44) * 0.006 * tremble : 0;
    const vibY = tremble > 0.01 && !reducedMotion ? Math.cos(elapsed * 52) * 0.005 * tremble : 0;

    // Rain wetness sheen on sleeves (never alters nail/skin roughness contrast)
    const wetness = THREE.MathUtils.clamp((rainOpacity - 0.05) / 0.4, 0, 1);
    this.sleeveMat.roughness = THREE.MathUtils.lerp(p.sleeveRoughness, 0.28, wetness);
    this.sleeveMat.metalness = THREE.MathUtils.lerp(p.isRaincoat ? 0.06 : 0.02, 0.18, wetness);

    this.reachTimer = Math.max(0, this.reachTimer - dt);
    this.twoHandTimer = Math.max(0, this.twoHandTimer - dt);
    this.carryBlend = THREE.MathUtils.damp(this.carryBlend, carrying ? 1 : 0, 6, dt);

    const outdoorsRaining = rainOpacity >= 0.1 && moveState === 'idle';
    if (outdoorsRaining && this.reachTimer <= 0 && this.twoHandTimer <= 0 && !carrying && this.wipeTimer <= 0) {
      this.idleRainTimer += dt;
      if (this.idleRainTimer >= 5.5) {
        this.wipeTimer = 1.25;
        this.idleRainTimer = -4.5;
      }
    } else if (!outdoorsRaining || moveState !== 'idle') {
      this.idleRainTimer = Math.min(this.idleRainTimer, 0);
    }
    this.wipeTimer = Math.max(0, this.wipeTimer - dt);

    // Smooth inertia lag from mouse look
    const targetSwayYaw = THREE.MathUtils.clamp(yawDelta * 0.42, -0.05, 0.05) * motionScale;
    const targetSwayPitch = THREE.MathUtils.clamp(pitchDelta * 0.42, -0.042, 0.042) * motionScale;
    this.swayYaw = THREE.MathUtils.damp(this.swayYaw, targetSwayYaw, 9, dt);
    this.swayPitch = THREE.MathUtils.damp(this.swayPitch, targetSwayPitch, 9, dt);

    const dipTarget = (-landImpulse * 0.052 + jumpImpulse * 0.03) * motionScale;
    this.landDip = THREE.MathUtils.damp(this.landDip, dipTarget, 12, dt);

    const isMoving = moveState === 'walk' || moveState === 'sprint';
    const isSprint = moveState === 'sprint';
    const swingFreq = isMoving ? Math.sin(walkPhase) : 0;
    const swingBob = isMoving ? Math.abs(Math.cos(walkPhase)) : 0;

    const bobAmpX = (isSprint ? 0.02 : 0.011) * motionScale;
    const bobAmpY = (isSprint ? 0.026 : 0.014) * motionScale;
    const breathe = Math.sin(elapsed * 2.0) * 0.0045;

    this.curBobX = THREE.MathUtils.damp(this.curBobX, isMoving ? swingFreq * bobAmpX : 0, 12, dt);
    this.curBobY = THREE.MathUtils.damp(this.curBobY, isMoving ? swingBob * bobAmpY : breathe, 12, dt);

    const reachW = this.reachTimer > 0 ? Math.sin((1 - this.reachTimer / 0.56) * Math.PI) : 0;
    const twoHandW = this.twoHandTimer > 0 ? Math.sin((1 - this.twoHandTimer / 0.85) * Math.PI) : 0;
    const wipeT = this.wipeTimer > 0 ? 1 - this.wipeTimer / 1.25 : 0;
    const wipeW = this.wipeTimer > 0 ? Math.sin(wipeT * Math.PI) : 0;
    const steering = this.heldProp === 'steering_wheel' ? 1 : 0;

    // --- LEFT ARM (always empty, relaxed low-left) ---
    const lSwing = isMoving ? swingFreq * (isSprint ? 0.044 : 0.026) * motionScale : 0;
    const lPos = this.leftArm.root.position;
    lPos.set(
      this.leftArm.basePos.x + vibX + this.curBobX * 0.78 - this.swayYaw + twoHandW * 0.1 + this.carryBlend * 0.11 + wipeW * 0.22 + steering * 0.1,
      this.leftArm.basePos.y + vibY - this.curBobY + this.landDip + this.swayPitch + twoHandW * 0.08 + this.carryBlend * 0.05 + wipeW * 0.34 + steering * 0.05,
      this.leftArm.basePos.z + lSwing - twoHandW * 0.15 - this.carryBlend * 0.07 + wipeW * 0.07 - steering * 0.04
    );
    this.leftArm.root.rotation.set(
      this.leftArm.baseRot.x + (isMoving ? swingFreq * (isSprint ? 0.18 : 0.09) * motionScale : 0) + twoHandW * 0.26 + this.carryBlend * 0.14 + wipeW * 0.62 + steering * 0.16,
      this.leftArm.baseRot.y + this.swayYaw * 1.5 - twoHandW * 0.22 - this.carryBlend * 0.14 + Math.sin(wipeT * Math.PI * 2) * wipeW * 0.4 - steering * 0.14,
      this.leftArm.baseRot.z - twoHandW * 0.32 - wipeW * 0.5 - steering * 0.18
    );

    // --- RIGHT ARM (tucked low-right; never pulls toward center crosshair even when holding an item) ---
    const rSwing = isMoving ? -swingFreq * (isSprint ? 0.044 : 0.026) * motionScale : 0;
    const holdBoostY = this.heldProp !== 'none' ? 0.024 : 0;
    const holdBoostX = this.heldProp !== 'none' ? 0.012 : 0;
    const rPos = this.rightArm.root.position;
    rPos.set(
      this.rightArm.basePos.x + vibX + this.curBobX * 0.78 - this.swayYaw + holdBoostX - reachW * 0.09 - twoHandW * 0.1 - this.carryBlend * 0.11 - steering * 0.06,
      this.rightArm.basePos.y + vibY + this.curBobY * 0.85 + this.landDip + this.swayPitch + holdBoostY + reachW * 0.065 + twoHandW * 0.08 + this.carryBlend * 0.05,
      this.rightArm.basePos.z + rSwing - reachW * 0.2 - twoHandW * 0.15 - this.carryBlend * 0.07 - steering * 0.04
    );
    this.rightArm.root.rotation.set(
      this.rightArm.baseRot.x + (isMoving ? -swingFreq * (isSprint ? 0.18 : 0.09) * motionScale : 0) - reachW * 0.2 + twoHandW * 0.26 + this.carryBlend * 0.14,
      this.rightArm.baseRot.y + this.swayYaw * 1.5 + reachW * 0.15 + twoHandW * 0.22 + this.carryBlend * 0.14,
      this.rightArm.baseRot.z + twoHandW * 0.32
    );

    // 3-phalanx finger articulation
    const rGrip = this.heldProp !== 'none' ? 0.68 : Math.max(twoHandW * 0.82, this.carryBlend * 0.6);
    const lGrip = Math.max(twoHandW * 0.82, this.carryBlend * 0.6);

    this.rightArm.fingers.forEach((f, idx) => {
      const reachOpen = idx === 0 ? -0.14 : -0.22;
      const curl = f.restRotX + (reachW > 0.01 ? reachOpen * reachW : rGrip * 0.56);
      f.basePivot.rotation.x = THREE.MathUtils.damp(f.basePivot.rotation.x, -curl, 14, dt);
      f.midPivot.rotation.x = THREE.MathUtils.damp(f.midPivot.rotation.x, -curl * 0.72, 14, dt);
      if (f.distalPivot) {
        f.distalPivot.rotation.x = THREE.MathUtils.damp(f.distalPivot.rotation.x, -curl * 0.52, 14, dt);
      }
    });

    this.leftArm.fingers.forEach((f, idx) => {
      const wipeFlat = wipeW > 0.01 ? (idx === 0 ? 0.1 : -0.18) * wipeW : 0;
      const curl = f.restRotX + lGrip * 0.56 + wipeFlat;
      f.basePivot.rotation.x = THREE.MathUtils.damp(f.basePivot.rotation.x, -curl, 14, dt);
      f.midPivot.rotation.x = THREE.MathUtils.damp(f.midPivot.rotation.x, -curl * 0.72, 14, dt);
      if (f.distalPivot) {
        f.distalPivot.rotation.x = THREE.MathUtils.damp(f.distalPivot.rotation.x, -curl * 0.52, 14, dt);
      }
    });
  }

  public dispose(): void {
    this.coatTex.dispose();
    this.clothTex.dispose();
    this.fabricBumpTex.dispose();
    this.skinTex.dispose();
    this.nailTex.dispose();
    this.mapTex.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
  }
}
