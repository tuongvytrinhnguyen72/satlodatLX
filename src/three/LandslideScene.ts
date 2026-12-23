import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GamePhase, SlopeVisualMode } from '../game/gameState';
import type { MissionId } from '../game/missions';
import { createSceneTextures, type SceneTextures } from './proceduralTextures';
import {
  buildBranchingTreeTemplate,
  createAngularRockGeometry,
  createBambooClump,
  createKilometerPost,
  createRainGaugePillar,
  createReflectiveBarrier,
  createSafetyCordon,
  createStudentCharacter,
  createUprootedTree,
  createWarningSign,
  getPositiveSlopeHeight,
  getRoadY,
  type StudentRig,
} from './proceduralModels';

export type CameraPresetId = 'title' | 'overview' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'explore';

export type BadEndingType = 'landslide_hit' | 'edge_collapse' | 'electric_shock';

export interface SceneCallbacks {
  onThunder?: () => void;
}

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  title: {
    position: new THREE.Vector3(-13.8, 7.6, 15.6),
    target: new THREE.Vector3(0.4, 1.4, -1.5),
  },
  overview: {
    position: new THREE.Vector3(-12.5, 9.6, 18.2),
    target: new THREE.Vector3(0.4, 0.2, -0.8),
  },
  m1: {
    // Frame hero, Hung, positive slope signs & rolling pebbles clearly above bottom dock
    position: new THREE.Vector3(-4.8, 5.2, 12.6),
    target: new THREE.Vector3(-0.2, 0.6, -2.8),
  },
  m2: {
    // Frame both hero (yellow) & NPC Hung (blue) with full landslide mass visible behind them
    position: new THREE.Vector3(-9.6, 3.6, 9.4),
    target: new THREE.Vector3(-1.8, 0.1, -0.6),
  },
  m3: {
    // Frame landslide debris blocking road + cracked negative edge & bent guardrail above dock
    position: new THREE.Vector3(0.8, 5.4, 14.5),
    target: new THREE.Vector3(3.8, -0.8, 1.8),
  },
  m4: {
    // Frame tilted utility pole, sagging power lines & overflowing muddy puddle above dock
    position: new THREE.Vector3(3.8, 4.4, 10.6),
    target: new THREE.Vector3(8.8, 0.4, -1.2),
  },
  m5: {
    // Wide commanding view showing whole slope / gabion wall / reforested green hillside
    position: new THREE.Vector3(-10.8, 8.2, 17.6),
    target: new THREE.Vector3(1.2, 0.8, -2.8),
  },
  explore: {
    position: new THREE.Vector3(-13.5, 8.2, 15.8),
    target: new THREE.Vector3(0.5, 1.0, -1.0),
  },
};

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

export class LandslideScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: SceneTextures;
  private isSoftwareGl: boolean;
  private callbacks: SceneCallbacks;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private resizeObserver: ResizeObserver;

  // Lighting & Weather
  private fog: THREE.FogExp2;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private lightningLight: THREE.DirectionalLight;
  private lightningTimer = 8.5;
  private lightningIntensity = 0;
  private stormBlend = 0; // 0 = storm, 1 = clear/reinforced daylight

  // Dynamic Scene Groups & References
  private slopeMesh!: THREE.Mesh;
  private slopeMat!: THREE.MeshStandardMaterial;
  private ditchWaterMat!: THREE.MeshStandardMaterial;
  private overflowPuddleMat!: THREE.MeshStandardMaterial;
  private seepageMat!: THREE.MeshStandardMaterial;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainMat!: THREE.LineBasicMaterial;
  private rainCount = 900;

  // Landslide & Rocks
  private landslideGroup = new THREE.Group();
  private landslideTarget = 0; // 0 = poised on slope, 1 = crashed onto road
  private landslideProgress = 0;
  private landslideBasePos = new THREE.Vector3(1.4, 4.9, -7.2);
  private landslideEndPos = new THREE.Vector3(1.6, 0.25, -0.4);
  private rollingPebbles!: THREE.InstancedMesh;
  private pebbleStates: Array<{ x: number; z: number; speed: number; phase: number; scale: number }> = [];

  // Guardrail collapse animation (Mission 3 bad ending)
  private brokenRailGroup = new THREE.Group();
  private collapseProgress = 0;
  private collapseTarget = 0;

  // Electric spark FX (Mission 4 bad ending)
  private sparkGroup = new THREE.Group();
  private sparkLight!: THREE.PointLight;
  private sparkTimer = 0;
  private sparkBolts: THREE.Line[] = [];

  // Mission 3 & 4 safety props
  private barrierGroup!: THREE.Group;
  private barrierAmberMat!: THREE.MeshStandardMaterial;
  private barrierVisible = false;
  private cordonGroup!: THREE.Group;
  private cordonVisible = false;

  // Rain gauge screen swap
  private rainGaugeScreenMat!: THREE.MeshStandardMaterial;
  private rainGaugeBeaconMat!: THREE.MeshStandardMaterial;

  // Reinforced mode (Mission 5)
  private reinforcedGroup = new THREE.Group();
  private reforestProgress = 0;
  private reforestTarget = 0;

  // Swaying vegetation
  private swayGroups: Array<{ group: THREE.Group; phase: number; amp: number }> = [];

  // Characters
  private hero!: StudentRig;
  private hung!: StudentRig;
  private heroTargetPos = new THREE.Vector3(-2.6, 0, -0.6);
  private heroPos = new THREE.Vector3(-2.6, 0, -0.6);
  private heroYaw = Math.PI * 0.85;
  private heroState: 'idle' | 'retreat' | 'barrier' | 'cordon' | 'panic' | 'celebrate' = 'idle';
  private hungState: 'worried' | 'nod_clap' | 'hint' | 'celebrate' = 'worried';

  // Camera transition & shake
  private activeCameraGoal: CameraPreset | null = null;
  private cameraPhase: GamePhase = 'title';
  private shakeTrauma = 0;

  // Pre-allocated scratch math helpers (zero GC inside animation loop)
  private readonly _dummy = new THREE.Object3D();
  private readonly _vecA = new THREE.Vector3();
  private readonly _colorStormBg = new THREE.Color('#5a6774');
  private readonly _colorClearBg = new THREE.Color('#8fb1c8');
  private readonly _colorHemiStormSky = new THREE.Color('#b8cadb');
  private readonly _colorHemiClearSky = new THREE.Color('#dceeff');
  private readonly _colorHemiStormGround = new THREE.Color('#332922');
  private readonly _colorHemiClearGround = new THREE.Color('#475c38');
  private readonly _colorDirStorm = new THREE.Color('#d8e6f5');
  private readonly _colorDirClear = new THREE.Color('#fff3dc');

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // WebGL context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = this._colorStormBg.clone();
    this.fog = new THREE.FogExp2('#5a6774', 0.028);
    this.scene.fog = this.fog;

    // Zero-dependency studio environment map for metallic guardrails, wet asphalt & vinyl raincoats
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.15, 220);
    this.camera.position.copy(CAMERA_PRESETS.title.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 32;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minPolarAngle = 0.18;
    this.controls.target.copy(CAMERA_PRESETS.title.target);
    // Cancel automatic camera glide when user manually drags/rotates
    this.controls.addEventListener('start', () => {
      this.activeCameraGoal = null;
    });
    this.controls.update();

    // Lighting Rig: Overcast Storm (warm/cool balance + tight shadows)
    this.hemiLight = new THREE.HemisphereLight('#b8cadb', '#332922', 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight('#d8e6f5', 1.45);
    this.dirLight.position.set(-14, 22, 14);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -18;
    this.dirLight.shadow.camera.right = 18;
    this.dirLight.shadow.camera.top = 18;
    this.dirLight.shadow.camera.bottom = -18;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 55;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    // Subtle cool rim/lightning flash light from rear mountain ridge
    this.lightningLight = new THREE.DirectionalLight('#c9e4ff', 0);
    this.lightningLight.position.set(18, 28, -22);
    this.scene.add(this.lightningLight);

    this.textures = createSceneTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build World
    this.buildExtendedMountainBackdrop();
    this.buildPositiveSlope();
    this.buildDrainageDitch();
    this.buildAsphaltRoad();
    this.buildNegativeSlopeAndGuardrail();
    this.buildSafetyZoneProps();
    this.buildUtilityPoleAndPowerLines();
    this.buildDynamicLandslide();
    this.buildRollingPebbles();
    this.buildReinforcedEngineering();
    this.buildForestAndBamboo();
    this.buildCharacters();
    this.buildRainSystem();
    this.buildSparkFx();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.tick();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private buildExtendedMountainBackdrop(): void {
    // Distant Lạng Sơn karst ridges fading naturally into FogExp2 (no floating slab box!)
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x3b4846,
      roughness: 0.95,
      metalness: 0.0,
    });
    const ridgeSpecs: Array<[number, number, number, number, number, number]> = [
      [-28, 7, -34, 24, 18, 16],
      [-2, 11, -38, 28, 24, 18],
      [28, 9, -32, 26, 20, 16],
      [-34, 3, -8, 18, 12, 22],
      [34, 1, -6, 18, 11, 20],
    ];
    for (let i = 0; i < ridgeSpecs.length; i++) {
      const [x, y, z, sx, sy, sz] = ridgeSpecs[i];
      const geo = new THREE.IcosahedronGeometry(1.0, 2);
      const pos = geo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const vx = pos.getX(v);
        const vy = pos.getY(v);
        const vz = pos.getZ(v);
        const n = 0.85 + Math.sin(vx * 2.4 + i) * 0.14 + Math.cos(vz * 2.1 - vy * 1.6) * 0.12;
        pos.setXYZ(v, vx * n, vy * n, vz * n);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, ridgeMat);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      this.scene.add(mesh);
    }

    // Soft layered low mountain cloud sea far below the negative slope abyss (Z > 9)
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0x768594,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), cloudMat);
    cloudPlane.rotation.x = -Math.PI / 2;
    cloudPlane.position.set(0, -10.5, 30);
    this.scene.add(cloudPlane);
    const cloudPlane2 = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 60),
      new THREE.MeshBasicMaterial({ color: 0x62707e, transparent: true, opacity: 0.65, depthWrite: false })
    );
    cloudPlane2.rotation.x = -Math.PI / 2;
    cloudPlane2.position.set(0, -6.5, 34);
    this.scene.add(cloudPlane2);
  }

  private buildPositiveSlope(): void {
    // 25m × 7m positive slope (ta-luy dương): X ∈ [-12.5, +12.5], Z ∈ [-11, -4]
    // Slightly extended wings on X/Z back so edges sink seamlessly into misty hills
    const segX = 48;
    const segZ = 22;
    const geo = new THREE.PlaneGeometry(34, 11, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      // Shift Z so front toe sits at -3.95, back extends to -14.95
      const vz = pos.getZ(i) - 9.45;
      const vy = getPositiveSlopeHeight(vx, vz);
      pos.setXYZ(i, vx, vy, vz);
    }
    geo.computeVertexNormals();

    this.slopeMat = new THREE.MeshStandardMaterial({
      map: this.textures.slopeClayMap,
      bumpMap: this.textures.slopeClayBump,
      bumpScale: 0.28,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.04,
    });
    this.slopeMesh = new THREE.Mesh(geo, this.slopeMat);
    this.slopeMesh.receiveShadow = true;
    this.slopeMesh.castShadow = true;
    this.scene.add(this.slopeMesh);

    // Muddy seepage water streams trickling down the torn landslide scar
    this.seepageMat = new THREE.MeshStandardMaterial({
      map: this.textures.mudWaterMap,
      color: 0x8f6642,
      roughness: 0.14,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const seepagePaths = [0.1, 1.35, 2.75];
    for (const sx of seepagePaths) {
      const pts: THREE.Vector3[] = [];
      for (let step = 0; step <= 8; step++) {
        const z = -9.6 + step * 0.7;
        const x = sx + Math.sin(step * 0.9 + sx) * 0.22;
        pts.push(new THREE.Vector3(x, getPositiveSlopeHeight(x, z) + 0.06, z));
      }
      const stream = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.11, 5, false),
        this.seepageMat
      );
      stream.scale.set(1.6, 0.35, 1);
      this.scene.add(stream);
    }
  }

  private buildDrainageDitch(): void {
    // Longitudinal drainage ditch (25m × 1.5m): X ∈ [-12.5, +12.5], Z ∈ [-4.0, -2.5]
    const ditchGroup = new THREE.Group();
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x565c61, roughness: 0.82 });

    // Ditch channel angled along road slope
    const slopeAngleZ = Math.atan2(getRoadY(12.5) - getRoadY(-12.5), 25);
    const channelGroup = new THREE.Group();
    channelGroup.position.set(0, getRoadY(0), -3.25);
    channelGroup.rotation.z = slopeAngleZ;

    // Back wall, front curb, bottom slab
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(27, 0.18, 1.65), concreteMat);
    bottom.position.y = -0.34;
    bottom.receiveShadow = true;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(27, 0.6, 0.22), concreteMat);
    backWall.position.set(0, -0.02, -0.78);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(27, 0.42, 0.2), concreteMat);
    frontWall.position.set(0, -0.1, 0.74);
    channelGroup.add(bottom, backWall, frontWall);

    // Flowing muddy water plane (UV scrolled in animation loop!)
    this.ditchWaterMat = new THREE.MeshStandardMaterial({
      map: this.textures.mudWaterMap,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.18,
    });
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(26.8, 1.38), this.ditchWaterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -0.06;
    channelGroup.add(waterMesh);

    ditchGroup.add(channelGroup);
    this.scene.add(ditchGroup);

    // Overflowing muddy puddle spilling onto the asphalt near the clogged section & leaning utility pole
    this.overflowPuddleMat = new THREE.MeshStandardMaterial({
      map: this.textures.mudWaterMap,
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.24,
      transparent: true,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(3.1, 24), this.overflowPuddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.rotation.y = slopeAngleZ;
    puddle.scale.set(1.45, 0.72, 1);
    puddle.position.set(8.8, getRoadY(8.8) + 0.026, -0.8);
    this.scene.add(puddle);
  }

  private buildAsphaltRoad(): void {
    // 25m × 7m wet mountain pass road: X ∈ [-12.5, +12.5], Z ∈ [-2.5, +4.5]
    const slopeAngleZ = Math.atan2(getRoadY(12.5) - getRoadY(-12.5), 25);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      roughnessMap: this.textures.asphaltRoughness,
      color: 0xffffff,
      roughness: 0.26,
      metalness: 0.12,
    });
    const roadDeck = new THREE.Mesh(new THREE.BoxGeometry(27, 0.85, 7.0), roadMat);
    roadDeck.position.set(0, getRoadY(0) - 0.425, 1.0);
    roadDeck.rotation.z = slopeAngleZ;
    roadDeck.receiveShadow = true;
    this.scene.add(roadDeck);

    // Retaining rock sub-base underneath the asphalt road so side/below angles look solid
    const subBaseMat = new THREE.MeshStandardMaterial({
      map: this.textures.rockMap,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.2,
      color: 0x6f6860,
      roughness: 0.92,
    });
    const subBase = new THREE.Mesh(new THREE.BoxGeometry(27.2, 10.0, 9.5), subBaseMat);
    subBase.position.set(0, getRoadY(0) - 5.8, -0.2);
    subBase.rotation.z = slopeAngleZ;
    this.scene.add(subBase);

    // Safe zone painted shoulder edge subtle concrete curb at start (X: -12.5 to -2.5)
    const safePadMat = new THREE.MeshStandardMaterial({
      color: 0x3b484d,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const safePad = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.04, 2.2), safePadMat);
    safePad.position.set(-8.0, getRoadY(-8.0) + 0.015, 3.25);
    safePad.rotation.z = slopeAngleZ;
    safePad.receiveShadow = true;
    this.scene.add(safePad);
  }

  private buildNegativeSlopeAndGuardrail(): void {
    // Negative slope shoulder (ta-luy âm): Z ∈ [+4.5, +9.0] plunging steeply into misty valley
    const slopeAngleZ = Math.atan2(getRoadY(12.5) - getRoadY(-12.5), 25);
    const dropGeo = new THREE.PlaneGeometry(29, 9.5, 28, 10);
    dropGeo.rotateX(-Math.PI / 2);
    const dpos = dropGeo.attributes.position;
    for (let i = 0; i < dpos.count; i++) {
      const vx = dpos.getX(i);
      const t = Math.max(0, (dpos.getZ(i) + 4.75) / 9.5);
      // Erosion notch (xói hàm ếch) around X ∈ [1.8, 7.6]
      const notch = Math.max(0, 1 - Math.abs(vx - 4.8) / 3.2);
      const dropY = getRoadY(vx) - 0.1 - Math.pow(t, 1.35) * 11.5 - notch * Math.sin(t * Math.PI) * 1.1;
      dpos.setXYZ(i, vx, dropY, 4.45 + t * 8.5);
    }
    dropGeo.computeVertexNormals();
    const dropMesh = new THREE.Mesh(
      dropGeo,
      new THREE.MeshStandardMaterial({
        map: this.textures.slopeClayMap,
        bumpMap: this.textures.slopeClayBump,
        bumpScale: 0.25,
        color: 0x7b6959,
        roughness: 0.88,
      })
    );
    dropMesh.receiveShadow = true;
    this.scene.add(dropMesh);

    // Corrugated galvanized steel guardrail (hộ lan tôn sóng mạ kẽm) along Z = 4.35
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xbac3cd,
      roughness: 0.34,
      metalness: 0.78,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.7,
    });
    const addRailSegment = (parent: THREE.Group, x1: number, x2: number, y1: number, y2: number, zOff1: number, zOff2: number, tilt = 0) => {
      const len = Math.hypot(x2 - x1, y2 - y1, zOff2 - zOff1);
      const beamProfile = new THREE.Shape();
      // Corrugated W-beam cross section
      beamProfile.moveTo(0, -0.17);
      beamProfile.lineTo(0.05, -0.11);
      beamProfile.lineTo(0, 0);
      beamProfile.lineTo(0.05, 0.11);
      beamProfile.lineTo(0, 0.17);
      beamProfile.lineTo(-0.025, 0.17);
      beamProfile.lineTo(0.025, 0.11);
      beamProfile.lineTo(-0.025, 0);
      beamProfile.lineTo(0.025, -0.11);
      beamProfile.lineTo(-0.025, -0.17);
      beamProfile.closePath();

      const extrude = new THREE.ExtrudeGeometry(beamProfile, { depth: len, bevelEnabled: false });
      const beam = new THREE.Mesh(extrude, railMat);
      beam.castShadow = true;
      const start = new THREE.Vector3(x1, y1, zOff1);
      const end = new THREE.Vector3(x2, y2, zOff2);
      beam.position.copy(start);
      beam.lookAt(end);
      beam.rotateZ(tilt);
      parent.add(beam);
    };

    const staticRail = new THREE.Group();
    const postXs = [-11.5, -8.5, -5.5, -2.5, 0.5, 9.5, 11.8];
    for (const px of postXs) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.08), postMat);
      post.position.set(px, getRoadY(px) + 0.36, 4.35);
      post.castShadow = true;
      staticRail.add(post);
    }
    addRailSegment(staticRail, -12.2, 0.8, getRoadY(-12.2) + 0.62, getRoadY(0.8) + 0.62, 4.35, 4.35);
    addRailSegment(staticRail, 9.2, 12.2, getRoadY(9.2) + 0.62, getRoadY(12.2) + 0.62, 4.35, 4.35);
    this.scene.add(staticRail);

    // Bent & undermined guardrail section (X ∈ [0.8, 9.2]) that reacts to Mission 3 collapse!
    this.brokenRailGroup.position.set(5.0, getRoadY(5.0), 4.35);
    for (const localX of [-2.4, 0.0, 2.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.08), postMat);
      post.position.set(localX, 0.3 + (localX === 0 ? -0.14 : -0.04), localX === 0 ? 0.42 : 0.16);
      post.rotation.x = localX === 0 ? 0.58 : 0.32;
      post.rotation.z = localX === 0 ? -0.18 : 0.08;
      post.castShadow = true;
      this.brokenRailGroup.add(post);
    }
    addRailSegment(this.brokenRailGroup, -4.2, 0.0, 0.62, 0.42, 0.0, 0.48, 0.35);
    addRailSegment(this.brokenRailGroup, 0.0, 4.2, 0.42, 0.62, 0.48, 0.0, 0.25);
    this.brokenRailGroup.rotation.z = slopeAngleZ;
    this.scene.add(this.brokenRailGroup);

    // Mission 3 Reflective Warning Barrier (hidden until Mission 3 correct)
    const { group: barrier, amberMat } = createReflectiveBarrier();
    barrier.position.set(1.9, getRoadY(1.9), 2.95);
    barrier.visible = false;
    this.barrierGroup = barrier;
    this.barrierAmberMat = amberMat;
    this.scene.add(barrier);
  }

  private buildSafetyZoneProps(): void {
    // Yellow triangular warning sign "CHÚ Ý SẠT LỞ"
    const warnSign = createWarningSign(this.textures);
    warnSign.position.set(-9.4, getRoadY(-9.4), 3.6);
    warnSign.rotation.y = 0.28;
    this.scene.add(warnSign);

    // White-red kilometer post "QL4A - Km15"
    const kmPost = createKilometerPost(this.textures);
    kmPost.position.set(-6.8, getRoadY(-6.8), 3.85);
    kmPost.rotation.y = -0.25;
    this.scene.add(kmPost);

    // Digital rain gauge pillar "245mm - BÁO ĐỘNG ĐỎ"
    const { group: rgGroup, screenMat, beaconMat } = createRainGaugePillar(this.textures);
    rgGroup.position.set(-8.6, getRoadY(-8.6), -1.85);
    rgGroup.rotation.y = 0.45;
    this.rainGaugeScreenMat = screenMat;
    this.rainGaugeBeaconMat = beaconMat;
    this.scene.add(rgGroup);
  }

  private buildUtilityPoleAndPowerLines(): void {
    // Leaning concrete utility pole pushed by landslide soil near overflowing puddle
    const poleGroup = new THREE.Group();
    const px = 9.2;
    const pz = -2.85;
    poleGroup.position.set(px, getRoadY(px), pz);
    // Tilt noticeably toward the road/puddle
    poleGroup.rotation.x = 0.28;
    poleGroup.rotation.z = 0.22;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.86 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 });
    const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.22, metalness: 0.35 });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 6.4, 10), concreteMat);
    shaft.position.y = 3.1;
    shaft.castShadow = true;
    poleGroup.add(shaft);

    // Steel cross-arm
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 2.2), steelMat);
    arm.position.set(0, 5.7, 0);
    poleGroup.add(arm);

    // Ceramic insulators
    for (const iz of [-0.88, 0, 0.88]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.22, 8), insulatorMat);
      ins.position.set(0, 5.86, iz);
      poleGroup.add(ins);
    }
    this.scene.add(poleGroup);

    // Sagging power lines anchored realistically: distant pole/ridge on right, snapped wire into overflowing muddy puddle, and back anchor pole!
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.6 });
    const poleTopWorld = new THREE.Vector3(px - 1.28, getRoadY(px) + 5.1, pz + 1.55);
    const wireConfigs = [
      { end: new THREE.Vector3(17.5, getRoadY(12.5) + 4.2, -3.1), sag: 1.6 },
      { end: new THREE.Vector3(8.1, getRoadY(8.1) + 0.08, -0.55), sag: 0.85 }, // snapped wire dipping directly into overflowing muddy puddle!
      { end: new THREE.Vector3(3.6, getPositiveSlopeHeight(3.6, -4.5) + 0.25, -4.5), sag: 1.05 }, // snapped wire grounded on wet bank
    ];
    for (const wc of wireConfigs) {
      const mid = poleTopWorld.clone().lerp(wc.end, 0.5);
      mid.y -= wc.sag;
      const curve = new THREE.CatmullRomCurve3([poleTopWorld, mid, wc.end]);
      const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.028, 4, false), wireMat);
      this.scene.add(cable);
    }

    // Mission 4 10m Safety Cordon (hidden until Mission 4 correct)
    this.cordonGroup = createSafetyCordon();
    this.cordonGroup.position.set(8.6, getRoadY(8.6), -0.8);
    this.cordonGroup.visible = false;
    this.scene.add(this.cordonGroup);
  }

  private buildDynamicLandslide(): void {
    // Initially poised near upper slope scar; animates crashing onto road after Mission 1!
    const mudMat = new THREE.MeshStandardMaterial({
      map: this.textures.slopeClayMap,
      bumpMap: this.textures.slopeClayBump,
      bumpScale: 0.35,
      color: 0xffffff,
      roughness: 0.64,
      metalness: 0.06,
    });
    const rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.rockMap,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.32,
      color: 0xffffff,
      roughness: 0.78,
      flatShading: true,
    });

    // Main irregular mudflow lobes
    const moundSpecs: Array<[number, number, number, number, number, number]> = [
      [0, 0.55, 0, 2.8, 1.35, 2.4],
      [-1.5, 0.4, 0.8, 1.8, 0.95, 1.7],
      [1.4, 0.48, 0.7, 2.0, 1.05, 1.9],
      [0.2, 0.25, 1.8, 2.4, 0.72, 1.65],
      [-0.2, 1.0, -1.0, 2.3, 1.45, 2.0],
    ];
    for (let i = 0; i < moundSpecs.length; i++) {
      const [x, y, z, sx, sy, sz] = moundSpecs[i];
      const lobe = new THREE.Mesh(createAngularRockGeometry(1.0, 700 + i * 19), mudMat);
      lobe.position.set(x, y, z);
      lobe.scale.set(sx, sy, sz);
      lobe.castShadow = true;
      lobe.receiveShadow = true;
      this.landslideGroup.add(lobe);
    }

    // Angular polygonal boulders embedded in slide mass
    const rng = mulberry32(808);
    for (let i = 0; i < 16; i++) {
      const r = 0.28 + rng() * 0.48;
      const rock = new THREE.Mesh(createAngularRockGeometry(r, 810 + i * 11), rockMat);
      rock.position.set((rng() - 0.5) * 4.8, 0.15 + rng() * 1.15, (rng() - 0.4) * 3.8);
      rock.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.landslideGroup.add(rock);
    }

    // 3 Uprooted broken branching forest trees riding down the slide!
    const treeSpecs: Array<{ pos: [number, number, number]; rot: [number, number, number]; s: number; seed: number; tint: number }> = [
      { pos: [-1.1, 0.75, 0.9], rot: [1.18, 0.35, -0.45], s: 0.72, seed: 111, tint: 0x3b6132 },
      { pos: [1.25, 0.85, 0.55], rot: [1.32, -0.52, 0.65], s: 0.68, seed: 222, tint: 0x486e37 },
      { pos: [0.1, 1.15, -0.45], rot: [0.95, 0.12, -0.78], s: 0.62, seed: 333, tint: 0x325729 },
    ];
    for (const spec of treeSpecs) {
      const t = createUprootedTree(this.textures, spec.seed, spec.tint);
      t.position.set(...spec.pos);
      t.rotation.set(...spec.rot);
      t.scale.setScalar(spec.s);
      this.landslideGroup.add(t);
    }

    this.landslideGroup.position.copy(this.landslideBasePos);
    this.scene.add(this.landslideGroup);
  }

  private buildRollingPebbles(): void {
    // Small warning pebbles continuously rolling down the positive slope before landslide triggers
    const count = 24;
    const pebbleGeo = createAngularRockGeometry(0.11, 515);
    const pebbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.rockMap,
      roughness: 0.82,
      flatShading: true,
    });
    this.rollingPebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, count);
    this.rollingPebbles.frustumCulled = false;
    const rng = mulberry32(516);
    for (let i = 0; i < count; i++) {
      this.pebbleStates.push({
        x: -1.4 + rng() * 5.6,
        z: -8.8 + rng() * 5.0,
        speed: 1.5 + rng() * 1.9,
        phase: rng() * Math.PI * 2,
        scale: 0.65 + rng() * 0.9,
      });
    }
    this.scene.add(this.rollingPebbles);
  }

  private buildReinforcedEngineering(): void {
    // Gabion retaining wall (kè rọ đá) with weep holes (lỗ thoát nước ngầm) + reforested slope
    const gabionMat = new THREE.MeshStandardMaterial({
      map: this.textures.gabionMap,
      bumpMap: this.textures.gabionBump,
      bumpScale: 0.22,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.18,
    });
    const slopeAngleZ = Math.atan2(getRoadY(12.5) - getRoadY(-12.5), 25);

    const wallGroup = new THREE.Group();
    wallGroup.position.set(0, getRoadY(0), -4.15);
    wallGroup.rotation.z = slopeAngleZ;

    // 2 stepped courses of gabion stone baskets
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(24.5, 1.45, 0.95), gabionMat);
    tier1.position.set(0, 0.72, 0);
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(24.5, 1.35, 0.85), gabionMat);
    tier2.position.set(0, 2.08, -0.45);
    tier2.castShadow = true;
    tier2.receiveShadow = true;
    wallGroup.add(tier1, tier2);

    // Concrete cap beam & drainage weep holes (PVC pipes with clean water droplets)
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.4 });
    const waterTrickleMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, transparent: true, opacity: 0.75 });
    for (let x = -10; x <= 10; x += 2.5) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), pipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(x, 0.78, 0.45);
      wallGroup.add(pipe);
      const trickle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.65, 6), waterTrickleMat);
      trickle.position.set(x, 0.42, 0.56);
      wallGroup.add(trickle);
    }
    this.reinforcedGroup.add(wallGroup);

    // Protective reforested branching saplings/trees on the reinforced slope
    const saplingSpots: Array<[number, number, number]> = [
      [-6.5, -7.2, 0.78],
      [-3.5, -6.6, 0.84],
      [-0.8, -7.4, 0.88],
      [1.8, -6.8, 0.9],
      [4.2, -7.6, 0.84],
      [7.2, -6.9, 0.8],
      [-2.2, -9.2, 0.95],
      [0.6, -9.0, 0.98],
      [3.4, -9.2, 0.92],
      [5.8, -8.8, 0.88],
    ];
    saplingSpots.forEach(([sx, sz, sc], idx) => {
      const tree = createUprootedTree(this.textures, 1200 + idx * 17, idx % 2 === 0 ? 0x4ca144 : 0x3d8b3e);
      tree.position.set(sx, getPositiveSlopeHeight(sx, sz) - 0.12, sz);
      tree.scale.setScalar(sc);
      this.reinforcedGroup.add(tree);
      this.swayGroups.push({ group: tree, phase: idx * 0.7, amp: 0.035 });
    });

    this.reinforcedGroup.scale.set(1, 0.01, 1);
    this.reinforcedGroup.visible = false;
    this.scene.add(this.reinforcedGroup);
  }

  private buildForestAndBamboo(): void {
    // Upper ridge & flanking procedural branching trees via shared geometries + InstancedMesh leaves!
    const treePlacements: Array<[number, number, number, number]> = [
      [-11.2, -9.8, 1.08, 0.0],
      [-8.5, -10.4, 1.15, 0.8],
      [-5.6, -10.2, 0.96, 1.5],
      [-2.8, -10.6, 1.12, 2.1],
      [0.4, -10.8, 1.05, 0.4],
      [3.6, -10.6, 1.0, 1.8],
      [6.4, -10.2, 1.14, 2.7],
      [9.4, -9.9, 1.06, 0.9],
      [11.8, -9.2, 0.98, 2.4],
      [-10.4, -7.0, 0.88, 1.2],
      [10.8, -6.8, 0.92, 0.6],
    ];

    const tmpl = buildBranchingTreeTemplate(444);
    const barkMat = new THREE.MeshStandardMaterial({
      map: this.textures.barkMap,
      color: 0xffffff,
      roughness: 0.9,
    });
    const cardGeo = new THREE.PlaneGeometry(1.18, 1.18);
    const leafMat = new THREE.MeshStandardMaterial({
      map: this.textures.leafSprigMap,
      color: 0xffffff,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.62,
    });

    const totalLeaves = treePlacements.length * tmpl.leafLocalMatrices.length;
    const leafInst = new THREE.InstancedMesh(cardGeo, leafMat, totalLeaves);
    leafInst.receiveShadow = true;
    const tintColors = [
      new THREE.Color(0x88a878),
      new THREE.Color(0x6f9462),
      new THREE.Color(0x9ab385),
      new THREE.Color(0x5c8052),
    ];

    const rng = mulberry32(999);
    const matTemp = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();
    let leafCursor = 0;

    treePlacements.forEach(([x, z, s, rotY], idx) => {
      const y = getPositiveSlopeHeight(x, z);
      const treeHolder = new THREE.Group();
      treeHolder.position.set(x, y, z);
      treeHolder.rotation.y = rotY;
      // Subtle leaning forward toward road from storm wind & slope creep
      treeHolder.rotation.x = idx >= 3 && idx <= 5 ? 0.18 : 0.06;
      const wood = new THREE.Mesh(tmpl.woodGeo, barkMat);
      wood.scale.setScalar(s);
      wood.castShadow = true;
      wood.receiveShadow = true;
      treeHolder.add(wood);
      this.scene.add(treeHolder);
      this.swayGroups.push({ group: treeHolder, phase: idx * 0.65, amp: idx >= 3 && idx <= 5 ? 0.075 : 0.04 });

      // Populate instanced foliage cards aligned in world space
      worldMat.compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(treeHolder.rotation),
        new THREE.Vector3(s, s, s)
      );
      tmpl.leafLocalMatrices.forEach((localM) => {
        matTemp.multiplyMatrices(worldMat, localM);
        leafInst.setMatrixAt(leafCursor, matTemp);
        leafInst.setColorAt(leafCursor, tintColors[Math.floor(rng() * tintColors.length)]);
        leafCursor++;
      });
    });
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafInst.computeBoundingSphere();
    this.scene.add(leafInst);

    // Swaying Bamboo clumps along positive slope flanks
    const bambooSpots: Array<[number, number, number]> = [
      [-9.0, -5.8, 1.05],
      [-6.8, -5.2, 0.92],
      [6.4, -5.5, 1.02],
      [8.6, -6.2, 1.12],
      [-11.5, -5.6, 0.95],
    ];
    bambooSpots.forEach(([bx, bz, bs], idx) => {
      const clump = createBambooClump(this.textures, 600 + idx * 31);
      clump.position.set(bx, getPositiveSlopeHeight(bx, bz) - 0.1, bz);
      clump.scale.setScalar(bs);
      this.scene.add(clump);
      this.swayGroups.push({ group: clump, phase: idx * 1.1, amp: 0.085 });
    });

    // Highland Reeds (lau sậy) — slender darker olive tufts along ditch & slope toe
    const reedGeo = new THREE.PlaneGeometry(0.065, 0.92);
    reedGeo.translate(0, 0.46, 0);
    const reedMat = new THREE.MeshStandardMaterial({
      color: 0x455a2e,
      side: THREE.DoubleSide,
      roughness: 0.82,
    });
    const reedCount = 120;
    const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
    const rrng = mulberry32(777);
    for (let i = 0; i < reedCount; i++) {
      const rx = -12 + rrng() * 24;
      const rz = -4.25 + (rrng() - 0.5) * 0.72;
      const ry = getRoadY(rx) - 0.08;
      this._dummy.position.set(rx, ry, rz);
      this._dummy.rotation.set(0.25 + rrng() * 0.4, rrng() * Math.PI * 2, (rrng() - 0.5) * 0.45);
      this._dummy.scale.set(0.8 + rrng() * 0.5, 0.65 + rrng() * 0.65, 1);
      this._dummy.updateMatrix();
      reeds.setMatrixAt(i, this._dummy.matrix);
    }
    reeds.instanceMatrix.needsUpdate = true;
    reeds.computeBoundingSphere();
    this.scene.add(reeds);
  }

  private buildCharacters(): void {
    this.hero = createStudentCharacter(this.textures, 'hero_yellow');
    this.heroPos.set(-2.6, getRoadY(-2.6), -0.4);
    this.heroTargetPos.copy(this.heroPos);
    this.hero.root.position.copy(this.heroPos);
    this.hero.root.rotation.y = this.heroYaw;
    this.scene.add(this.hero.root);

    this.hung = createStudentCharacter(this.textures, 'hung_blue');
    const hx = -5.7;
    const hz = 2.65;
    this.hung.root.position.set(hx, getRoadY(hx), hz);
    this.hung.root.rotation.y = Math.PI * 0.38; // Facing landslide & hero
    this.scene.add(this.hung.root);
  }

  private buildRainSystem(): void {
    this.rainPositions = new Float32Array(this.rainCount * 6);
    const rng = mulberry32(314);
    for (let i = 0; i < this.rainCount; i++) {
      const x = (rng() - 0.5) * 44;
      const y = rng() * 22;
      const z = (rng() - 0.5) * 34;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x + 0.18;
      this.rainPositions[idx + 4] = y - 0.85;
      this.rainPositions[idx + 5] = z + 0.12;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe0f2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private buildSparkFx(): void {
    this.sparkGroup.position.set(8.2, getRoadY(8.2) + 0.45, -0.5);
    this.sparkLight = new THREE.PointLight(0x38bdf8, 0, 9, 2);
    this.sparkGroup.add(this.sparkLight);

    const boltMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc });
    for (let b = 0; b < 4; b++) {
      const pts = [
        new THREE.Vector3(0, 0.25, 0),
        new THREE.Vector3((b - 1.5) * 0.4, 0.1, 0.25),
        new THREE.Vector3((b - 1.5) * 0.7, -0.25, -0.2),
      ];
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), boltMat);
      this.sparkBolts.push(line);
      this.sparkGroup.add(line);
    }
    this.sparkGroup.visible = false;
    this.scene.add(this.sparkGroup);
  }

  // ---- PUBLIC CONTROL API ----

  public setCameraPreset(preset: CameraPresetId): void {
    const goal = CAMERA_PRESETS[preset];
    this.activeCameraGoal = {
      position: goal.position.clone(),
      target: goal.target.clone(),
    };
  }

  public syncState(params: {
    phase: GamePhase;
    missionId: MissionId;
    slopeMode: SlopeVisualMode;
    landslideTriggered: boolean;
    barrierDeployed: boolean;
    cordonDeployed: boolean;
  }): void {
    this.cameraPhase = params.phase;

    this.landslideTarget = params.landslideTriggered ? 1 : 0;
    if (params.slopeMode === 'reinforced') {
      this.reforestTarget = 1;
      this.rainGaugeScreenMat.map = this.textures.rainGaugeSafeMap;
      this.rainGaugeScreenMat.emissive.setHex(0x22c55e);
      this.rainGaugeScreenMat.emissiveMap = this.textures.rainGaugeSafeMap;
      this.rainGaugeScreenMat.emissiveIntensity = 0.45;
      this.rainGaugeBeaconMat.color.setHex(0x22c55e);
      this.rainGaugeBeaconMat.emissive.setHex(0x22c55e);
      this.ditchWaterMat.map = this.textures.cleanWaterMap;
      this.overflowPuddleMat.opacity = 0.12;
      this.seepageMat.opacity = 0.08;
      this.slopeMat.map = this.textures.slopeGreenMap;
    } else {
      this.reforestTarget = 0;
      this.rainGaugeScreenMat.map = this.textures.rainGaugeDangerMap;
      this.rainGaugeScreenMat.emissive.setHex(0xef4444);
      this.rainGaugeScreenMat.emissiveMap = this.textures.rainGaugeDangerMap;
      this.rainGaugeScreenMat.emissiveIntensity = 0.65;
      this.rainGaugeBeaconMat.color.setHex(0xef4444);
      this.rainGaugeBeaconMat.emissive.setHex(0xef4444);
      this.ditchWaterMat.map = this.textures.mudWaterMap;
      this.overflowPuddleMat.opacity = 0.86;
      this.seepageMat.opacity = 0.88;
      this.slopeMat.map = this.textures.slopeClayMap;
    }
    this.rainGaugeScreenMat.needsUpdate = true;
    this.ditchWaterMat.needsUpdate = true;
    this.slopeMat.needsUpdate = true;

    this.barrierVisible = params.barrierDeployed;
    this.barrierGroup.visible = this.barrierVisible;
    this.cordonVisible = params.cordonDeployed;
    this.cordonGroup.visible = this.cordonVisible;

    // Position hero thoughtfully for each mission
    if (params.phase === 'title') {
      this.heroTargetPos.set(-2.6, getRoadY(-2.6), -0.4);
      this.heroState = 'idle';
    } else if (params.phase === 'victory' || params.phase === 'explore') {
      this.heroTargetPos.set(-5.2, getRoadY(-5.2), 1.4);
      this.heroState = params.phase === 'victory' ? 'celebrate' : 'idle';
      this.hungState = params.phase === 'victory' ? 'celebrate' : 'worried';
    } else {
      if (params.missionId === 1) {
        this.heroTargetPos.set(params.landslideTriggered ? -5.0 : -1.8, getRoadY(-2.0), params.landslideTriggered ? 1.3 : -0.5);
        this.heroState = params.landslideTriggered ? 'retreat' : 'idle';
        this.hungState = 'worried';
      } else if (params.missionId === 2) {
        this.heroTargetPos.set(-4.3, getRoadY(-4.3), 1.85);
        this.heroState = 'idle';
      } else if (params.missionId === 3) {
        this.heroTargetPos.set(params.barrierDeployed ? -0.4 : -2.2, getRoadY(-1.2), 2.35);
        this.heroState = params.barrierDeployed ? 'barrier' : 'idle';
      } else if (params.missionId === 4) {
        this.heroTargetPos.set(params.cordonDeployed ? 5.2 : 4.2, getRoadY(4.8), 1.2);
        this.heroState = params.cordonDeployed ? 'cordon' : 'idle';
      } else if (params.missionId === 5) {
        this.heroTargetPos.set(-4.8, getRoadY(-4.8), 1.6);
        this.heroState = params.slopeMode === 'reinforced' ? 'celebrate' : 'idle';
        this.hungState = params.slopeMode === 'reinforced' ? 'celebrate' : 'worried';
      }
    }
  }

  public triggerHungReaction(state: 'worried' | 'nod_clap' | 'hint' | 'celebrate'): void {
    this.hungState = state;
  }

  public triggerLandslideAnimation(): void {
    this.landslideTarget = 1;
    this.shakeTrauma = Math.max(this.shakeTrauma, 0.65);
  }

  public triggerBadEnding(type: BadEndingType): void {
    this.heroState = 'panic';
    this.shakeTrauma = 1.0;
    if (type === 'landslide_hit') {
      this.landslideTarget = 1;
    } else if (type === 'edge_collapse') {
      this.collapseTarget = 1;
    } else if (type === 'electric_shock') {
      this.sparkTimer = 1.6;
      this.sparkGroup.visible = true;
    }
  }

  public resetVisuals(): void {
    this.landslideTarget = 0;
    this.landslideProgress = 0;
    this.collapseTarget = 0;
    this.collapseProgress = 0;
    this.sparkTimer = 0;
    this.sparkGroup.visible = false;
    this.reforestTarget = 0;
    this.reforestProgress = 0;
    this.stormBlend = 0;
    this.heroState = 'idle';
    this.hungState = 'worried';
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.updateWeatherAndLighting(dt);
    this.updateLandslideAndPebbles(dt);
    this.updateVegetationSway();
    this.updateCharacters(dt);
    this.updateWaterAndFx(dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateWeatherAndLighting(dt: number): void {
    // Smoothly blend storm (0) -> clear reinforced daylight (1)
    const weatherDt = this.isSoftwareGl ? Math.max(dt, 0.28) : dt;
    this.stormBlend = THREE.MathUtils.damp(this.stormBlend, this.reforestTarget, 2.2, weatherDt);

    const bgColor = this._colorStormBg.clone().lerp(this._colorClearBg, this.stormBlend);
    (this.scene.background as THREE.Color).copy(bgColor);
    this.fog.color.copy(bgColor);
    this.fog.density = THREE.MathUtils.lerp(0.028, 0.011, this.stormBlend);

    this.hemiLight.color.copy(this._colorHemiStormSky).lerp(this._colorHemiClearSky, this.stormBlend);
    this.hemiLight.groundColor.copy(this._colorHemiStormGround).lerp(this._colorHemiClearGround, this.stormBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 1.25, this.stormBlend);

    this.dirLight.color.copy(this._colorDirStorm).lerp(this._colorDirClear, this.stormBlend);
    this.dirLight.intensity = THREE.MathUtils.lerp(1.45, 2.25, this.stormBlend);

    // Subtle distant lightning during storm only
    if (this.stormBlend < 0.35) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningIntensity = 2.4;
        this.lightningTimer = 7.5 + Math.random() * 9.0;
        if (this.cameraPhase === 'playing') {
          this.callbacks.onThunder?.();
        }
      }
    }
    this.lightningIntensity = Math.max(0, this.lightningIntensity - dt * 5.2);
    this.lightningLight.intensity = this.lightningIntensity * (1 - this.stormBlend);

    // Rain particle streaks slanted by wind
    const rainStrength = 1 - this.stormBlend;
    this.rainMat.opacity = 0.42 * rainStrength;
    this.rainLines.visible = rainStrength > 0.03;
    if (this.rainLines.visible) {
      const posArr = this.rainPositions;
      const fallSpeed = 24.0 * dt;
      const windX = 4.6 * dt;
      const windZ = 1.6 * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        posArr[idx] += windX;
        posArr[idx + 1] -= fallSpeed;
        posArr[idx + 2] += windZ;
        if (posArr[idx + 1] < -2.5) {
          posArr[idx + 1] = 19.5;
          posArr[idx] = (Math.random() - 0.5) * 44;
          posArr[idx + 2] = (Math.random() - 0.5) * 34;
        }
        posArr[idx + 3] = posArr[idx] + 0.2;
        posArr[idx + 4] = posArr[idx + 1] - 0.92;
        posArr[idx + 5] = posArr[idx + 2] + 0.09;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
  }

  private updateLandslideAndPebbles(dt: number): void {
    // Dynamic Landslide Slide-Down Animation (uses fast snappy response even on software WebGL!)
    const slideDt = this.isSoftwareGl ? Math.max(dt, 0.22) : dt;
    const speed = this.landslideTarget > this.landslideProgress ? 3.2 : 5.5;
    this.landslideProgress = THREE.MathUtils.damp(this.landslideProgress, this.landslideTarget, speed, slideDt);
    const ease = this.landslideProgress * this.landslideProgress * (3 - 2 * this.landslideProgress);
    this.landslideGroup.position.lerpVectors(this.landslideBasePos, this.landslideEndPos, ease);
    this.landslideGroup.rotation.x = ease * 0.28;
    this.landslideGroup.scale.setScalar(0.92 + ease * 0.34);

    // Hide mud landslide mound cleanly when reinforced slope is shown
    const showLandslide = this.reforestProgress < 0.35;
    this.landslideGroup.visible = showLandslide;
    if (showLandslide && this.reforestProgress > 0.02) {
      this.landslideGroup.scale.multiplyScalar(1 - this.reforestProgress * 2.2);
    }

    // Small warning pebbles rolling down while landslide is still poised (Mission 1!)
    const showPebbles = this.landslideProgress < 0.4 && this.stormBlend < 0.4;
    this.rollingPebbles.visible = showPebbles;
    if (showPebbles) {
      for (let i = 0; i < this.pebbleStates.length; i++) {
        const p = this.pebbleStates[i];
        p.z += p.speed * dt;
        if (p.z > -3.4) {
          p.z = -9.1;
        }
        const py = getPositiveSlopeHeight(p.x, p.z) + 0.08;
        this._dummy.position.set(p.x, py, p.z);
        this._dummy.rotation.set(this.elapsed * 4.5 + p.phase, p.phase, this.elapsed * 2.2);
        this._dummy.scale.setScalar(p.scale);
        this._dummy.updateMatrix();
        this.rollingPebbles.setMatrixAt(i, this._dummy.matrix);
      }
      this.rollingPebbles.instanceMatrix.needsUpdate = true;
    }

    // Reinforced Gabion Wall & Reforestation Grow-In
    const reinDt = this.isSoftwareGl ? Math.max(dt, 0.35) : dt;
    this.reforestProgress = THREE.MathUtils.damp(this.reforestProgress, this.reforestTarget, 3.8, reinDt);
    this.reinforcedGroup.visible = this.reforestProgress > 0.04;
    if (this.reinforcedGroup.visible) {
      const clampedY = this.reforestProgress > 0.94 ? 1 : Math.max(0.05, this.reforestProgress);
      this.reinforcedGroup.scale.set(1, clampedY, 1);
    }

    // Guardrail collapse animation (Mission 3 bad ending)
    this.collapseProgress = THREE.MathUtils.damp(this.collapseProgress, this.collapseTarget, 3.0, dt);
    this.brokenRailGroup.position.y = getRoadY(5.0) - this.collapseProgress * 0.85;
    this.brokenRailGroup.rotation.x = this.collapseProgress * 0.55;
  }

  private updateVegetationSway(): void {
    const stormWind = THREE.MathUtils.lerp(1.0, 0.25, this.stormBlend);
    for (const s of this.swayGroups) {
      s.group.rotation.z = Math.sin(this.elapsed * 2.1 + s.phase) * s.amp * stormWind;
    }
  }

  private updateCharacters(dt: number): void {
    // Move hero smoothly toward target spot
    this.heroPos.x = THREE.MathUtils.damp(this.heroPos.x, this.heroTargetPos.x, 3.4, dt);
    this.heroPos.z = THREE.MathUtils.damp(this.heroPos.z, this.heroTargetPos.z, 3.4, dt);
    this.heroPos.y = getRoadY(this.heroPos.x);
    const dist = Math.hypot(this.heroTargetPos.x - this.heroPos.x, this.heroTargetPos.z - this.heroPos.z);
    const walking = dist > 0.12;

    this.hero.root.position.copy(this.heroPos);
    if (walking) {
      const targetYaw = Math.atan2(this.heroTargetPos.x - this.heroPos.x, this.heroTargetPos.z - this.heroPos.z);
      this.heroYaw = targetYaw;
    } else {
      this.heroYaw = Math.PI * 0.85;
    }
    this.hero.root.rotation.y = this.heroYaw;

    // Hero limb animations
    const walkWave = walking ? Math.sin(this.elapsed * 12) : 0;
    this.hero.leftLeg.rotation.x = walkWave * 0.55;
    this.hero.rightLeg.rotation.x = -walkWave * 0.55;

    if (this.heroState === 'panic') {
      // Arms raised covering head, body shivering
      this.hero.leftArm.rotation.x = -2.45;
      this.hero.rightArm.rotation.x = -2.45;
      this.hero.leftArm.rotation.z = -0.35;
      this.hero.rightArm.rotation.z = 0.35;
      this.hero.body.position.y = Math.abs(Math.sin(this.elapsed * 18)) * 0.05;
    } else if (this.heroState === 'celebrate') {
      this.hero.leftArm.rotation.x = -2.6 + Math.sin(this.elapsed * 7) * 0.25;
      this.hero.rightArm.rotation.x = -2.6 - Math.sin(this.elapsed * 7) * 0.25;
      this.hero.leftArm.rotation.z = 0.2;
      this.hero.rightArm.rotation.z = -0.2;
      this.hero.body.position.y = Math.abs(Math.sin(this.elapsed * 5)) * 0.1;
    } else {
      this.hero.leftArm.rotation.x = -walkWave * 0.45;
      this.hero.rightArm.rotation.x = walkWave * 0.45;
      this.hero.leftArm.rotation.z = 0;
      this.hero.rightArm.rotation.z = 0;
      this.hero.body.position.y = walking ? Math.abs(walkWave) * 0.045 : Math.sin(this.elapsed * 2.2) * 0.015;
    }

    // NPC Hung animations
    if (this.hungState === 'nod_clap' || this.hungState === 'celebrate') {
      this.hung.head.rotation.x = Math.sin(this.elapsed * 7) * 0.18;
      this.hung.leftArm.rotation.x = -1.25;
      this.hung.rightArm.rotation.x = -1.25;
      this.hung.leftArm.rotation.z = 0.35 + Math.sin(this.elapsed * 11) * 0.16;
      this.hung.rightArm.rotation.z = -0.35 - Math.sin(this.elapsed * 11) * 0.16;
    } else if (this.hungState === 'hint') {
      this.hung.head.rotation.x = 0.05;
      this.hung.rightArm.rotation.x = -1.1;
      this.hung.rightArm.rotation.z = -0.25;
      this.hung.leftArm.rotation.x = 0;
    } else {
      // Worried looking at landslide with subtle breathing
      this.hung.head.rotation.x = Math.sin(this.elapsed * 1.8) * 0.05;
      this.hung.head.rotation.y = Math.sin(this.elapsed * 1.2) * 0.18;
      this.hung.leftArm.rotation.x = -0.3;
      this.hung.rightArm.rotation.x = -0.3;
      this.hung.leftArm.rotation.z = 0.08;
      this.hung.rightArm.rotation.z = -0.08;
    }
  }

  private updateWaterAndFx(dt: number): void {
    // Scroll flowing muddy water textures smoothly
    const flowSpeed = THREE.MathUtils.lerp(0.65, 0.25, this.stormBlend);
    this.textures.mudWaterMap.offset.x -= flowSpeed * dt;
    this.textures.cleanWaterMap.offset.x -= 0.35 * dt;
    this.textures.mudWaterMap.offset.y = Math.sin(this.elapsed * 1.2) * 0.04;

    // Blinking warning beacon on Mission 3 barrier & rain gauge
    const blink = Math.sin(this.elapsed * 6.5) > 0 ? 2.2 : 0.35;
    if (this.barrierVisible) {
      this.barrierAmberMat.emissiveIntensity = blink;
    }
    this.rainGaugeBeaconMat.emissiveIntensity = this.stormBlend > 0.5 ? 0.5 : blink * 0.8;

    // Electric spark arc animation (Mission 4 bad ending)
    if (this.sparkTimer > 0) {
      this.sparkTimer -= dt;
      this.sparkGroup.visible = true;
      const flash = Math.random() > 0.25 ? 1 : 0.15;
      this.sparkLight.intensity = 10 * flash;
      this.sparkBolts.forEach((bolt) => {
        bolt.rotation.y = Math.random() * Math.PI * 2;
        bolt.visible = Math.random() > 0.3;
      });
      if (this.sparkTimer <= 0) {
        this.sparkGroup.visible = false;
        this.sparkLight.intensity = 0;
      }
    }
  }

  private updateCamera(dt: number): void {
    // Gentle orbiting showcase on Title screen
    if (this.cameraPhase === 'title' && this.activeCameraGoal) {
      const ang = Math.sin(this.elapsed * 0.16) * 0.22;
      this._vecA.set(
        Math.sin(ang) * 19.5 - 3.5,
        7.8 + Math.sin(this.elapsed * 0.25) * 0.45,
        Math.cos(ang) * 15.6
      );
      this.camera.position.lerp(this._vecA, 1 - Math.exp(-1.5 * dt));
      this.controls.target.lerp(CAMERA_PRESETS.title.target, 1 - Math.exp(-2.0 * dt));
    } else if (this.activeCameraGoal) {
      const camDt = this.isSoftwareGl ? Math.max(dt, 0.25) : dt;
      const k = 1 - Math.exp(-3.6 * camDt);
      this.camera.position.lerp(this.activeCameraGoal.position, k);
      this.controls.target.lerp(this.activeCameraGoal.target, k);
      if (
        this.camera.position.distanceTo(this.activeCameraGoal.position) < 0.08 &&
        this.controls.target.distanceTo(this.activeCameraGoal.target) < 0.08
      ) {
        this.activeCameraGoal = null;
      }
    }

    // Decaying trauma*trauma camera shake on heavy impacts
    if (this.shakeTrauma > 0.01) {
      const amt = this.shakeTrauma * this.shakeTrauma * 0.28;
      this.camera.position.x += (Math.random() - 0.5) * amt;
      this.camera.position.y += (Math.random() - 0.5) * amt;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.4);
    }

    this.controls.update();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.textures.disposeAll();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
