import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { soundEngine } from '../audio/soundEngine';
import {
  LookGlide,
  SafeKeyboardInput,
  createInitialCharacterState,
  stepCharacterController,
  type CharacterPhysicsState,
  type ControllerInput,
  type WorldCollisionData,
} from '../game/characterController';
import {
  CONSEQUENCE_SITES,
  FINAL_DANGER_SIGNS,
  FINAL_EVACUATION_PEOPLE,
  HAZARD_CLUES,
  LOUDSPEAKER_POINT,
  MEMORY_SCENARIOS,
  SOLUTION_SITES,
  VILLAGE_AABBS,
  VILLAGE_BOUNDS,
  VILLAGE_BUILDINGS,
  VILLAGE_CIRCLES,
  VILLAGE_NPCS,
  getStreamCenterZ,
  getVillageHeight,
  isWaterAt,
  type NpcId,
  type TimeOfDay,
  type WitnessId,
} from '../game/villageData';
import type { GameMode } from '../game/openWorldState';
import {
  PREP_TASK_DEFS,
  SUDDEN_EVENTS,
  type ActiveSuddenEvent,
  type PrepTaskId,
  type TaskProgressRecord,
} from '../game/gameplayLoop';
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
  type StudentRig,
} from './proceduralModels';
import {
  createCargoTruck,
  createFloodGaugePost,
  createInteractiveSiteMarker,
  createLanternPost,
  createNpcRig,
  createSchoolCourtyardProps,
  createStoneStairs,
  createStreamBridge,
  createVillageBuilding,
  setNpcExpression,
  type NpcRig,
} from './villageBuilder';
import {
  SKY_PALETTES,
  createCirclingBirds,
  createFoamStreamTexture,
  createLushGroundTexture,
  createMultiLayerMountains,
  createSkyDome,
  createValleyMist,
} from './villageAtmosphere';
import {
  buildDenseForestInstanced,
  buildGroundDetails,
  buildHillsideErosionDetails,
  buildStorytellingProps,
  buildVillageRoadsAndPuddles,
} from './villageArtPass';
import {
  FirstPersonHands,
  type HandCharacterId,
  type HeldPropKind,
} from './firstPersonHands';
import { buildMemoryVignettes, type MemoryVignettesHandle } from './memorySceneProps';
import { buildVillageWeatherFx, type WeatherFxHandle } from './villageWeatherFx';
import { buildVillageNightDetails, type NightDetailsHandle } from './villageNightDetails';

export type CameraMode = 'third' | 'first';

export interface ProjectedMarker {
  id: string;
  label: string;
  subLabel?: string;
  x: number;
  y: number;
  color: string;
  opacity?: number;
  completed?: boolean;
  isActivePrompt?: boolean;
  kind:
    | 'npc'
    | 'clue'
    | 'memory_clue'
    | 'final_sign'
    | 'alarm'
    | 'shelter'
    | 'consequence'
    | 'solution'
    | 'prep_task'
    | 'sudden_event';
}

export interface LiveSceneTelemetry {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraYaw: number;
  cameraMode: CameraMode;
  pointerLocked: boolean;
  crosshairFocused: boolean;
  state: CharacterPhysicsState['state'];
  nearbyPrompt: NearbyPrompt | null;
  markers: ProjectedMarker[];
  npcPositions: Array<{ id: NpcId; x: number; z: number; isWitness: boolean; completed: boolean }>;
}

export interface NearbyPrompt {
  kind:
    | 'npc'
    | 'clue'
    | 'memory_clue'
    | 'final_sign'
    | 'alarm'
    | 'consequence'
    | 'solution'
    | 'prep_task'
    | 'sudden_event';
  id: string;
  label: string;
  keyHint: string;
}

export interface VillageSceneSyncParams {
  mode: GameMode;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  activeWitness: WitnessId | null;
  completedMemories: Record<WitnessId, boolean>;
  collectedClues: string[];
  inspectedConsequences: string[];
  appliedSolutions: string[];
  inspectedMemoryClues: string[];
  spottedFinalSigns: string[];
  alarmActivated: boolean;
  followingEvacId: string | null;
  evacuatedIds: string[];
  landslideVisible: boolean;
  reinforcedVisible: boolean;
  frozen: boolean;
  stormSlowdown: boolean;
  speedBonus: number;
  hasFlashlight: boolean;
  hasFirstAid?: boolean;
  hasEvacuationMap?: boolean;
  equippedProp?: HeldPropKind;
  playerInjured?: boolean;
  reducedCameraMotion?: boolean;
  prepTasks?: Record<PrepTaskId, TaskProgressRecord>;
  activeEvent?: ActiveSuddenEvent | null;
  powerOutageActive?: boolean;
  activeNpcId?: NpcId | null;
  trackedWitnessId?: WitnessId | null;
}

export interface VillageSceneCallbacks {
  onInteract?: (prompt: NearbyPrompt) => void;
  onJournalToggle?: () => void;
  onInventoryToggle?: () => void;
  onMuteToggle?: () => void;
  onCameraToggle?: () => void;
  onThunder?: () => void;
  onTelemetry?: (t: LiveSceneTelemetry) => void;
}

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

const TIME_PRESETS: Record<
  TimeOfDay,
  {
    bg: number;
    fogDensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    dirColor: number;
    dirInt: number;
    rainOpacity: number;
    waterMud: number;
  }
> = {
  morning: {
    bg: 0x9ec0d6,
    fogDensity: 0.011,
    hemiSky: 0xd9eeff,
    hemiGround: 0x4b5c3e,
    hemiInt: 1.15,
    dirColor: 0xfff7e6,
    dirInt: 1.95,
    rainOpacity: 0.0,
    waterMud: 0.0,
  },
  afternoon: {
    bg: 0x070e1b,
    fogDensity: 0.025,
    hemiSky: 0x263b59,
    hemiGround: 0x090c10,
    hemiInt: 0.28,
    dirColor: 0x5c7ca6,
    dirInt: 0.34,
    rainOpacity: 0.42,
    waterMud: 0.3,
  },
  dusk: {
    bg: 0x050a14,
    fogDensity: 0.03,
    hemiSky: 0x1e2f4a,
    hemiGround: 0x07090d,
    hemiInt: 0.22,
    dirColor: 0x4d698c,
    dirInt: 0.24,
    rainOpacity: 0.48,
    waterMud: 0.6,
  },
  storm: {
    bg: 0x03060d,
    fogDensity: 0.036,
    hemiSky: 0x16263d,
    hemiGround: 0x05070a,
    hemiInt: 0.16,
    dirColor: 0x3b587a,
    dirInt: 0.18,
    rainOpacity: 0.72,
    waterMud: 1.0,
  },
  after_storm: {
    bg: 0x96c0d9,
    fogDensity: 0.009,
    hemiSky: 0xe3f4ff,
    hemiGround: 0x446338,
    hemiInt: 1.28,
    dirColor: 0xfff4d6,
    dirInt: 2.25,
    rainOpacity: 0.0,
    waterMud: 0.0,
  },
};

// Small safe patrol waypoints around each villager's home base (keeps interaction spot close & zero wall clipping)
const NPC_PATROL_ROUTES: Partial<Record<NpcId, Array<[number, number]>>> = {
  truong_thon: [
    [-8.2, -11.4],
    [-11.2, -11.2],
    [-10.0, -9.8],
    [-6.6, -10.8],
  ],
  thay_minh: [
    [-18.5, -11.2],
    [-16.2, -11.4],
    [-17.4, -12.6],
  ],
  co_huong: [
    [-1.8, 7.5],
    [-1.4, 9.2],
    [-2.4, 6.2],
  ],
  y_ta_mai: [
    [-14.5, 4.5],
    [-14.2, 6.2],
    [-15.2, 3.0],
  ],
  bac_lam: [
    [22.0, -4.2],
    [19.8, -4.2],
    [23.2, -3.5],
  ],
  be_lan: [
    [-4.2, 15.8],
    [-5.8, 16.4],
    [-3.1, 16.6],
    [-4.6, 14.9],
  ],
};

export class VillageScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: SceneTextures;
  private isSoftwareGl: boolean;
  private callbacks: VillageSceneCallbacks;
  private keyboard: SafeKeyboardInput;
  private look = new LookGlide(0, 0.38, 0.16, 1.05);

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private resizeObserver: ResizeObserver;
  private telemetryTimer = 0;

  // Player & Controls
  private hero!: StudentRig;
  private playerState: CharacterPhysicsState;
  private touchInput: ControllerInput = { moveFwd: 0, moveRight: 0, sprint: false, jumpPressed: false };
  private cameraDistance = 10.5;
  private cameraMode: CameraMode = 'third';
  private fpPitch = -0.06;
  private fpTargetPitch = -0.06;
  private draggingLook = false;
  private isPointerLocked = false;
  private crosshairFocused = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private shakeTrauma = 0;
  private fpHands!: FirstPersonHands;
  private memoryVignettes!: MemoryVignettesHandle;
  private weatherFx!: WeatherFxHandle;
  private prevGrounded = true;
  private prevVy = 0;
  private landImpulse = 0;
  private jumpImpulse = 0;
  private prevLookYaw = 0;
  private prevFpPitch = -0.06;
  private curCamFov = 56;
  private fpRoll = 0;

  // Weather, Sky & Practical Atmospheric Lighting
  private fog: THREE.FogExp2;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private bounceFillLight: THREE.DirectionalLight;
  private lightningLight: THREE.DirectionalLight;
  private skyUniforms!: ReturnType<typeof createSkyDome>['uniforms'];
  private mistMaterials: THREE.MeshBasicMaterial[] = [];
  private mistItems: ReturnType<typeof createValleyMist>['items'] = [];
  private birdsGroup!: THREE.Group;
  private birdsList: ReturnType<typeof createCirclingBirds>['birds'] = [];
  private warmLights: THREE.PointLight[] = [];
  private truckHeadlights: THREE.SpotLight[] = [];
  private nightDetails!: NightDetailsHandle;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bloomEnabled = false;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private ambienceTimer = 0;
  private _lightPosScratch = new THREE.Vector3();
  private _lightRanks: Array<{ light: THREE.PointLight; distSq: number; idx: number }> = [];
  private lushGroundTex!: THREE.CanvasTexture;
  private foamCleanTex!: THREE.CanvasTexture;
  private foamMudTex!: THREE.CanvasTexture;
  private lightningTimer = 11.0;
  private lightningPhase = 0; // soft non-strobing swell curve
  private lightningDuration = 0.85;
  private lightningActive = false;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainMat!: THREE.LineBasicMaterial;
  private rainCount = 1100;
  private rainbowMesh!: THREE.Mesh;

  // Water & Dynamic Environment
  private streamWaterMat!: THREE.MeshStandardMaterial;
  private streamWaterMesh!: THREE.Mesh;
  private puddleMat!: THREE.MeshStandardMaterial;
  private landslideGroup = new THREE.Group();
  private landslideProgress = 0;
  private landslideTarget = 0;
  private landslideBasePos = new THREE.Vector3(16, 6.2, -23.0);
  private landslideEndPos = new THREE.Vector3(15.5, 1.4, -12.8);
  private rollingPebbles!: THREE.InstancedMesh;
  private pebbleStates: Array<{ x: number; z: number; speed: number; scale: number; phase: number }> = [];
  private gabionWallGroup = new THREE.Group();
  private saplingsGroup = new THREE.Group();
  private gabionProgress = 0;
  private saplingProgress = 0;
  private drainageCloggedGroup = new THREE.Group();
  private drainageCleanGroup = new THREE.Group();
  private speakerBeaconMat!: THREE.MeshStandardMaterial;
  private rainGaugeScreenMat!: THREE.MeshStandardMaterial;
  private rainGaugeBeaconMat!: THREE.MeshStandardMaterial;
  private bulletinGlowMat!: THREE.MeshStandardMaterial;

  // Unlockable Present-Day Changes (after each witness memory or applying solutions!)
  private baSauLanterns = new THREE.Group();
  private schoolWarningTape = new THREE.Group();
  private passBarrier = new THREE.Group();
  private powerPoleCordon = new THREE.Group();
  private streamFloodGauge = new THREE.Group();

  // Entities
  private npcRigs = new Map<
    NpcId,
    {
      rig: NpcRig;
      baseX: number;
      baseZ: number;
      curX: number;
      curZ: number;
      yaw: number;
      routeIdx: number;
      waitTimer: number;
      walkPhase: number;
    }
  >();
  private clueMeshes = new Map<string, THREE.Group>();
  private consequenceMeshes = new Map<string, THREE.Group>();
  private solutionMeshes = new Map<string, THREE.Group>();
  private memoryClueMeshes = new Map<string, THREE.Mesh>();
  private finalSignMeshes = new Map<string, THREE.Mesh>();
  private prepTaskMeshes = new Map<PrepTaskId, THREE.Group>();
  private eventBeaconGroup = new THREE.Group();
  private guideTrailGroup = new THREE.Group();
  private guideChevrons: THREE.Mesh[] = [];
  private guideTargetRing!: THREE.Mesh;
  private swayGroups: Array<{ group: THREE.Group; phase: number; amp: number }> = [];

  // Synced state snapshot
  private syncParams: VillageSceneSyncParams = {
    mode: 'title',
    timeOfDay: 'afternoon',
    cameraMode: 'third',
    activeWitness: null,
    completedMemories: { ba_sau: false, thay_minh: false, anh_tai: false, be_lan: false },
    collectedClues: [],
    inspectedConsequences: [],
    appliedSolutions: [],
    inspectedMemoryClues: [],
    spottedFinalSigns: [],
    alarmActivated: false,
    followingEvacId: null,
    evacuatedIds: [],
    landslideVisible: false,
    reinforcedVisible: false,
    frozen: true,
    stormSlowdown: false,
    speedBonus: 1,
    hasFlashlight: false,
    hasFirstAid: false,
    hasEvacuationMap: false,
    equippedProp: 'none',
    playerInjured: false,
    reducedCameraMotion: false,
    activeEvent: null,
    powerOutageActive: false,
    trackedWitnessId: null,
  };

  private collisionWorld: WorldCollisionData;
  private latestPrompt: NearbyPrompt | null = null;

  // Scratch math objects (zero GC in loop)
  private readonly _dummy = new THREE.Object3D();
  private readonly _vec = new THREE.Vector3();
  private readonly _targetColor = new THREE.Color();
  private readonly _camGoal = new THREE.Vector3();
  private readonly _lookTarget = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: VillageSceneCallbacks = {}) {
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
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(TIME_PRESETS.afternoon.bg);
    this.fog = new THREE.FogExp2(TIME_PRESETS.afternoon.bg, TIME_PRESETS.afternoon.fogDensity);
    this.scene.fog = this.fog;

    // Procedural GLSL Gradient Sky Dome
    const sky = createSkyDome();
    this.skyUniforms = sky.uniforms;
    this.scene.add(sky.mesh);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    // CRITICAL: Keep RoomEnvironment studio IBL very low at night so dark blue-black rain & amber pools pop!
    this.scene.environmentIntensity = 0.13;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.14, 280);
    // Start directly framed across wet puddles toward Bà Sáu's glowing rainy porch on first frame
    this.camera.position.set(7.6, 2.05, -0.5);
    this.camera.lookAt(10.6, 1.85, -7.2);
    this.fpHands = new FirstPersonHands(width / height);

    // Rich warm/cool nocturnal atmospheric lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x263b59, 0x090c10, 0.28);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0x5c7ca6, 0.34);
    this.dirLight.position.set(-24, 38, 22);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -45;
    this.dirLight.shadow.camera.right = 45;
    this.dirLight.shadow.camera.top = 45;
    this.dirLight.shadow.camera.bottom = -45;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 120;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.03;
    this.scene.add(this.dirLight);

    // Subtle cool moon bounce fill light opposite key for sculptural silhouette depth
    this.bounceFillLight = new THREE.DirectionalLight(0x4b6e9e, 0.14);
    this.bounceFillLight.position.set(28, 16, -22);
    this.scene.add(this.bounceFillLight);

    this.lightningLight = new THREE.DirectionalLight(0xc9e4ff, 0);
    this.lightningLight.position.set(22, 42, -28);
    this.scene.add(this.lightningLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createSceneTextures(maxAniso);
    this.lushGroundTex = createLushGroundTexture(maxAniso);
    this.foamCleanTex = createFoamStreamTexture(maxAniso, false);
    this.foamMudTex = createFoamStreamTexture(maxAniso, true);

    this.collisionWorld = {
      aabbs: VILLAGE_AABBS,
      circles: VILLAGE_CIRCLES,
      bounds: VILLAGE_BOUNDS,
      getGroundHeight: getVillageHeight,
      isMudOrWater: isWaterAt,
    };

    const startX = -4.0;
    const startZ = 1.5;
    this.playerState = createInitialCharacterState(startX, startZ, getVillageHeight(startX, startZ), Math.PI);

    // Build entire enriched village world
    this.buildTerrain();
    this.buildDistantKarstRidges();
    this.buildStreamAndBridge();
    this.buildPassRoadAndProps();
    this.buildBuildingsAndCourtyard();
    this.buildTerracedPaddies();
    this.buildLandslideAndPebbles();
    this.buildReinforcedSlope();
    this.buildUnlockableWorldChanges();
    this.buildConsequenceAndSolutionSites();
    this.buildVegetation();

    // Pure visual art pass layers (zero collision/gameplay changes)
    buildVillageRoadsAndPuddles(this.scene);
    buildGroundDetails(this.scene);
    buildHillsideErosionDetails(this.scene, this.textures);
    buildDenseForestInstanced(this.scene);
    const storyProps = buildStorytellingProps(this.scene);
    this.warmLights.push(...storyProps.warmLights);

    this.buildAtmosphereExtras();
    this.buildNpcs();
    this.buildHazardClues();
    this.buildDynamicMarkers();
    this.buildPlayer();
    this.memoryVignettes = buildMemoryVignettes(this.scene);
    this.weatherFx = buildVillageWeatherFx(this.scene);
    this.nightDetails = buildVillageNightDetails(this.scene, this.textures);
    this.buildRainSystem();
    this.buildRainbow();

    // Adaptive lightweight bloom strictly on real GPU (never on software WebGL)
    if (!this.isSoftwareGl) {
      try {
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.28, 0.42, 0.9);
        this.composer.addPass(this.bloomPass);
        this.bloomEnabled = true;
      } catch {
        this.composer = null;
        this.bloomPass = null;
        this.bloomEnabled = false;
      }
    }

    // Safe Keyboard Input (SKILL_b425eccc.md)
    this.keyboard = new SafeKeyboardInput({
      onInteract: () => {
        if (this.latestPrompt && !this.syncParams.frozen) {
          this.triggerInteract();
        }
      },
      onJournal: () => this.callbacks.onJournalToggle?.(),
      onInventory: () => this.callbacks.onInventoryToggle?.(),
      onMute: () => this.callbacks.onMuteToggle?.(),
      onCameraToggle: () => this.callbacks.onCameraToggle?.(),
    });

    this.bindPointerCameraEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.tick();
  }

  private bindPointerCameraEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private requestFpPointerLock(): void {
    const dom = this.renderer.domElement;
    if (document.pointerLockElement === dom) return;
    if (typeof dom.requestPointerLock === 'function') {
      try {
        const res = dom.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Gracefully fall back to drag-look inside restricted iframes
          });
        }
      } catch {
        // Ignore security/sandbox pointer lock rejections
      }
    }
  }

  private exitFpPointerLock(): void {
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  private onPointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.draggingLook = false;
    this.emitTelemetry();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.syncParams.mode === 'title' || this.syncParams.frozen) return;
    if (this.cameraMode === 'first' && e.button === 0) {
      if (this.isPointerLocked) {
        // Light interaction on left-click while locked (never combat/attack)
        if (this.crosshairFocused && this.latestPrompt) {
          this.triggerInteract();
        }
        return;
      }
      // Request Pointer Lock on left-click; keep drag fallback if iframe declines lock
      this.requestFpPointerLock();
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.syncParams.mode === 'title' || this.syncParams.frozen) return;
    if (this.cameraMode === 'first' && this.isPointerLocked) {
      const mx = THREE.MathUtils.clamp(e.movementX || 0, -120, 120);
      const my = THREE.MathUtils.clamp(e.movementY || 0, -120, 120);
      this.look.addDelta(-mx * 0.0028, 0);
      this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch - my * 0.0024, -0.88, 0.88);
      return;
    }
    if (!this.draggingLook) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.cameraMode === 'first') {
      this.look.addDelta(-dx * 0.0052, 0);
      this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch - dy * 0.0042, -0.88, 0.88);
    } else {
      this.look.addDelta(-dx * 0.0055, dy * 0.0045);
    }
  };

  private onPointerUp = (): void => {
    this.draggingLook = false;
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (this.cameraMode === 'first') return;
    this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + e.deltaY * 0.01, 5.2, 21.0);
  };

  public addTouchLookDelta(dx: number, dy: number): void {
    if (this.cameraMode === 'first') {
      this.look.addDelta(-dx * 0.0068, 0);
      this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch - dy * 0.0052, -0.88, 0.88);
    } else {
      this.look.addDelta(-dx * 0.007, dy * 0.005);
    }
  }

  public setCameraMode(mode: CameraMode): void {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    // Switching camera view always resets first-person hands to empty
    this.fpHands.setHeldProp('none');
    if (mode === 'first') {
      // Align FP look toward character facing smoothly
      this.fpTargetPitch = -0.04;
      this.fpPitch = -0.04;
      this.prevFpPitch = -0.04;
      this.prevLookYaw = this.playerState.yaw + Math.PI;
      this.look.setImmediate(this.playerState.yaw + Math.PI, this.look.pitch);
    } else {
      this.exitFpPointerLock();
      this.crosshairFocused = false;
      this.camera.fov = 56;
      this.curCamFov = 56;
      this.camera.updateProjectionMatrix();
    }
    this.emitTelemetry();
  }

  public setTouchMove(moveRight: number, moveFwd: number, sprint = false): void {
    this.touchInput.moveRight = moveRight;
    this.touchInput.moveFwd = moveFwd;
    this.touchInput.sprint = sprint;
  }

  public triggerTouchJump(): void {
    this.touchInput.jumpPressed = true;
  }

  public triggerHandAction(kind: 'reach' | 'two_hand'): void {
    if (kind === 'two_hand') {
      this.fpHands.triggerTwoHandAction();
    } else {
      this.fpHands.triggerReach();
    }
  }

  public triggerInteract(): void {
    if (this.latestPrompt) {
      const k = this.latestPrompt.kind;
      if (k === 'alarm' || k === 'solution' || k === 'final_sign') {
        this.triggerHandAction('two_hand');
      } else {
        this.triggerHandAction('reach');
      }
      this.callbacks.onInteract?.(this.latestPrompt);
    }
  }

  public setPlayerPose(x: number, z: number, yaw = Math.PI): void {
    const y = getVillageHeight(x, z);
    this.playerState = createInitialCharacterState(x, z, y, yaw);
    this.hero.root.position.set(x, y, z);
    this.hero.root.rotation.y = yaw;
    this.keyboard.clear();
  }

  public getPlayerPose(): { x: number; z: number; yaw: number } {
    return {
      x: this.playerState.x,
      z: this.playerState.z,
      yaw: this.playerState.yaw,
    };
  }

  public triggerLandslideShake(): void {
    this.shakeTrauma = 1.0;
    this.landslideTarget = 1;
  }

  public clearKeys(): void {
    this.keyboard.clear();
  }

  public syncState(params: Partial<VillageSceneSyncParams>): void {
    const prevWitness = this.syncParams.activeWitness;
    this.syncParams = {
      ...this.syncParams,
      ...params,
      completedMemories: {
        ...this.syncParams.completedMemories,
        ...(params.completedMemories ?? {}),
      },
    };

    // Sync camera mode if changed via React prop
    if (params.cameraMode && params.cameraMode !== this.cameraMode) {
      this.setCameraMode(params.cameraMode);
    }

    // Switching witness/memory resets held prop to empty immediately
    if (prevWitness !== this.syncParams.activeWitness) {
      this.fpHands.setHeldProp('none');
    }

    // Automatically release pointer lock whenever UI modal / dialogue / title freezes control
    if (this.syncParams.frozen || this.syncParams.mode === 'title') {
      this.exitFpPointerLock();
    }

    // Update landslide target
    this.landslideTarget = this.syncParams.landslideVisible ? 1 : 0;

    // Update rain gauge & safety props
    const earlyWarningOn =
      this.syncParams.reinforcedVisible ||
      this.syncParams.timeOfDay === 'after_storm' ||
      this.syncParams.appliedSolutions.includes('sol_early_warning');
    this.rainGaugeScreenMat.map = earlyWarningOn ? this.textures.rainGaugeSafeMap : this.textures.rainGaugeDangerMap;
    this.rainGaugeScreenMat.emissive.setHex(earlyWarningOn ? 0x22c55e : 0xef4444);
    this.rainGaugeScreenMat.needsUpdate = true;
    this.rainGaugeBeaconMat.color.setHex(earlyWarningOn ? 0x22c55e : 0xef4444);
    this.rainGaugeBeaconMat.emissive.setHex(earlyWarningOn ? 0x22c55e : 0xef4444);

    // Toggle present-day changes unlocked by completing witness memories OR applying solutions!
    const inPresent = this.syncParams.mode === 'present' || this.syncParams.mode === 'post_storm' || this.syncParams.mode === 'final_chapter';
    const sol = this.syncParams.appliedSolutions;
    this.baSauLanterns.visible = inPresent && Boolean(this.syncParams.completedMemories.ba_sau);
    this.schoolWarningTape.visible = inPresent && Boolean(this.syncParams.completedMemories.thay_minh);
    this.passBarrier.visible = inPresent && (Boolean(this.syncParams.completedMemories.anh_tai) || sol.includes('sol_barrier'));
    this.powerPoleCordon.visible = inPresent && sol.includes('sol_barrier');
    this.streamFloodGauge.visible = inPresent && (Boolean(this.syncParams.completedMemories.be_lan) || sol.includes('sol_early_warning'));
    this.drainageCloggedGroup.visible = !sol.includes('sol_drainage');
    this.drainageCleanGroup.visible = sol.includes('sol_drainage');
    if (this.bulletinGlowMat) {
      this.bulletinGlowMat.emissiveIntensity = sol.includes('sol_evac_plan') ? 0.65 : 0.08;
    }

    // Hide/show collectible clues
    for (const [id, mesh] of this.clueMeshes.entries()) {
      mesh.visible = inPresent && !this.syncParams.collectedClues.includes(id);
    }

    // Consequence & Solution site markers visible in present & post-storm explore modes
    const showInfoSites = this.syncParams.mode === 'present' || this.syncParams.mode === 'post_storm';
    for (const [id, grp] of this.consequenceMeshes.entries()) {
      grp.visible = showInfoSites;
      const done = this.syncParams.inspectedConsequences.includes(id);
      const beacon = grp.children[2] as THREE.Mesh | undefined;
      if (beacon && beacon.material instanceof THREE.MeshStandardMaterial) {
        beacon.material.emissiveIntensity = done ? 0.35 : 1.05;
        beacon.material.opacity = done ? 0.65 : 1.0;
        beacon.material.transparent = done;
      }
    }
    for (const [id, grp] of this.solutionMeshes.entries()) {
      grp.visible = showInfoSites;
      const applied = sol.includes(id);
      const beacon = grp.children[2] as THREE.Mesh | undefined;
      if (beacon && beacon.material instanceof THREE.MeshStandardMaterial) {
        beacon.material.color.setHex(applied ? 0x4ade80 : 0x22c55e);
        beacon.material.emissive.setHex(applied ? 0x16a34a : 0x22c55e);
        beacon.material.emissiveIntensity = applied ? 0.45 : 1.15;
      }
    }

    // Memory hotspot clue rings
    for (const [id, mesh] of this.memoryClueMeshes.entries()) {
      const memActive = this.syncParams.mode === 'memory' && this.syncParams.activeWitness !== null;
      const belongs = memActive && MEMORY_SCENARIOS[this.syncParams.activeWitness!].clueSpots.some((c) => c.id === id);
      mesh.visible = belongs && !this.syncParams.inspectedMemoryClues.includes(id);
    }

    // Final chapter danger signs
    for (const [id, mesh] of this.finalSignMeshes.entries()) {
      mesh.visible =
        this.syncParams.mode === 'final_chapter' &&
        !this.syncParams.spottedFinalSigns.includes(id);
    }

    // Prep task beacons visible during present mode when unlocked & incomplete
    const showPrep = this.syncParams.mode === 'present';
    for (const def of PREP_TASK_DEFS) {
      const grp = this.prepTaskMeshes.get(def.id);
      if (!grp) continue;
      const rec = this.syncParams.prepTasks?.[def.id];
      const shouldShow =
        showPrep &&
        rec &&
        (rec.status === 'available' || rec.status === 'in_progress');
      grp.visible = Boolean(shouldShow);
      const orb = grp.children[1] as THREE.Mesh | undefined;
      if (orb && orb.material instanceof THREE.MeshStandardMaterial) {
        const isWarn = rec?.status === 'in_progress' && rec.partialWet;
        orb.material.color.setHex(isWarn ? 0x38bdf8 : def.isWarningLink ? 0xfacc15 : 0x2dd4bf);
        orb.material.emissive.setHex(isWarn ? 0x0284c7 : def.isWarningLink ? 0xf59e0b : 0x14b8a6);
      }
    }

    // Urgent sudden event beacon
    const ev = this.syncParams.activeEvent;
    if (showPrep && ev) {
      const evDef = SUDDEN_EVENTS.find((e) => e.kind === ev.kind);
      if (evDef) {
        this.eventBeaconGroup.visible = true;
        this.eventBeaconGroup.position.set(evDef.x, getVillageHeight(evDef.x, evDef.z), evDef.z);
      } else {
        this.eventBeaconGroup.visible = false;
      }
    } else {
      this.eventBeaconGroup.visible = false;
    }

    // Swap player raincoat tint to reflect controlling a witness during memory
    if (prevWitness !== this.syncParams.activeWitness) {
      const heroCoatMat = this.hero.body.userData.coatMat as THREE.MeshStandardMaterial | undefined;
      if (heroCoatMat) {
        if (this.syncParams.activeWitness) {
          const wNpc = VILLAGE_NPCS.find((n) => n.id === this.syncParams.activeWitness);
          heroCoatMat.color.setHex(wNpc ? wNpc.coatColor : 0xf5c518);
        } else {
          heroCoatMat.color.setHex(0xf5c518); // Player A signature yellow raincoat
        }
      }
    }

    // Reset NPC positions back to village spots when leaving final chapter
    if (this.syncParams.mode !== 'final_chapter') {
      for (const npc of VILLAGE_NPCS) {
        const entry = this.npcRigs.get(npc.id);
        if (entry && !this.syncParams.evacuatedIds.includes(npc.id)) {
          entry.curX = npc.x;
          entry.curZ = npc.z;
          entry.rig.root.position.set(npc.x, getVillageHeight(npc.x, npc.z), npc.z);
        }
      }
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.fpHands.resize(width / height);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
  }

  private buildTerrain(): void {
    const size = 128;
    const segs = 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colGrass = new THREE.Color(0x445d31);
    const colHighGrass = new THREE.Color(0x344d28);
    const colClay = new THREE.Color(0x823e21);
    const colRoad = new THREE.Color(0x7d4c32);
    const colAsphalt = new THREE.Color(0x282d35);
    const colRiverbed = new THREE.Color(0x4a4035);
    const colTerrace = new THREE.Color(0x4d7330);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getVillageHeight(x, z);
      pos.setY(i, y);

      // Paint terrain surface semantically by zone
      tmp.copy(colGrass);
      const sDist = Math.abs(z - getStreamCenterZ(x));
      if (sDist < 4.1) {
        tmp.lerp(colRiverbed, Math.max(0, 1 - sDist / 4.1));
      } else if (Math.abs(x + 32) < 3.8) {
        tmp.copy(colAsphalt);
      } else if (z < -13 && x > 2 && x < 34) {
        // Cracked clay landslide hillside!
        const scarT = Math.min(1, (-13 - z) / 10);
        tmp.lerp(colClay, 0.55 + scarT * 0.42);
      } else if (x > 14 && x < 38 && z > 5 && z < 19) {
        tmp.copy(colTerrace);
      } else if (y > 4.2) {
        tmp.copy(colHighGrass);
      }

      // Main village packed-dirt footpath cross connecting landmarks
      const onMainEW = Math.abs(z - 0) < 2.1 && x > -29 && x < 24;
      const onSchoolPath = Math.abs(x + 8.5) < 1.9 && z > -14 && z < 1;
      const onBridgePath = Math.abs(x - 0) < 1.9 && z > -1 && z < 26;
      const onHillPath = Math.abs(z + 4.8) < 1.6 && x > -8 && x < 23;
      if (onMainEW || onSchoolPath || onBridgePath || onHillPath) {
        tmp.lerp(colRoad, 0.72);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this.lushGroundTex,
      vertexColors: true,
      roughness: 0.42, // rain-slick damp earth catching warm tungsten pools cleanly
      metalness: 0.06,
      bumpMap: this.textures.slopeClayBump,
      bumpScale: 0.16,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildDistantKarstRidges(): void {
    this.scene.add(createMultiLayerMountains());
  }

  private buildStreamAndBridge(): void {
    // Winding stream ribbon geometry following getStreamCenterZ(x)
    const segX = 64;
    const width = 6.2;
    const geo = new THREE.PlaneGeometry(108, width, segX, 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const zOff = pos.getZ(i);
      const z = getStreamCenterZ(x) + zOff;
      pos.setZ(i, z);
      pos.setY(i, 0.36);
    }
    geo.computeVertexNormals();

    this.streamWaterMat = new THREE.MeshStandardMaterial({
      map: this.foamCleanTex,
      roughness: 0.14,
      metalness: 0.34,
      transparent: true,
      opacity: 0.9,
    });
    this.streamWaterMesh = new THREE.Mesh(geo, this.streamWaterMat);
    this.streamWaterMesh.receiveShadow = true;
    this.scene.add(this.streamWaterMesh);

    // Bridge at center village crossing (X = 0)
    const { group: bridge, bridgeLights } = createStreamBridge();
    bridge.position.set(0, 0, getStreamCenterZ(0));
    this.scene.add(bridge);
    this.warmLights.push(...bridgeLights);

    // Riverbank rounded boulders & lush reeds along stream banks
    const rng = mulberry32(808);
    const boulderMat = new THREE.MeshStandardMaterial({
      map: this.textures.rockMap,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.2,
      roughness: 0.85,
      flatShading: true,
    });
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8 });
    for (let x = -34; x <= 34; x += 4.2) {
      if (Math.abs(x) < 3.6) continue;
      for (const side of [-1, 1]) {
        const z = getStreamCenterZ(x) + side * (3.1 + rng() * 1.4);
        const y = getVillageHeight(x, z);
        if (rng() > 0.35) {
          const rock = new THREE.Mesh(createAngularRockGeometry(0.45 + rng() * 0.55, 200 + Math.floor(rng() * 500)), boulderMat);
          rock.position.set(x + (rng() - 0.5) * 1.6, y + 0.08, z);
          rock.scale.set(1.2, 0.72, 1.0);
          rock.castShadow = true;
          rock.receiveShadow = true;
          this.scene.add(rock);
        }
        if (rng() > 0.25) {
          const reedGrp = new THREE.Group();
          for (let r = 0; r < 5; r++) {
            const h = 0.85 + rng() * 0.48;
            const bladeGeo = new THREE.PlaneGeometry(0.08, h, 1, 3);
            bladeGeo.translate(0, h * 0.5, 0);
            const bp = bladeGeo.attributes.position as THREE.BufferAttribute;
            for (let vi = 0; vi < bp.count; vi++) {
              const py = bp.getY(vi);
              const t = py / h;
              bp.setX(vi, bp.getX(vi) * (1 - t * 0.82));
              bp.setZ(vi, t * t * 0.14);
            }
            bladeGeo.computeVertexNormals();
            const blade = new THREE.Mesh(bladeGeo, reedMat);
            blade.position.set((rng() - 0.5) * 0.55, 0, (rng() - 0.5) * 0.55);
            blade.rotation.y = rng() * Math.PI * 2;
            blade.rotation.x = 0.08 + rng() * 0.18;
            reedGrp.add(blade);
          }
          reedGrp.position.set(x + (rng() - 0.5) * 2.2, y - 0.06, z + side * 0.5);
          this.scene.add(reedGrp);
        }
      }
    }

    // Muddy puddle near QL4A pass crossing
    this.puddleMat = new THREE.MeshStandardMaterial({
      map: this.textures.mudWaterMap,
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20), this.puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(-30.5, getVillageHeight(-30.5, 9.5) + 0.05, 9.5);
    this.scene.add(puddle);
  }

  private buildPassRoadAndProps(): void {
    // Reuse original QL4A props: yellow warning sign, Km15 milestone, digital rain gauge, utility pole
    const warnSign = createWarningSign(this.textures);
    warnSign.position.set(-28.6, getVillageHeight(-28.6, -15.5), -15.5);
    warnSign.rotation.y = Math.PI * 0.42;
    this.scene.add(warnSign);

    const kmPost = createKilometerPost(this.textures);
    kmPost.position.set(-28.6, getVillageHeight(-28.6, 2.5), 2.5);
    kmPost.rotation.y = Math.PI * 0.5;
    this.scene.add(kmPost);

    const { group: rgGroup, screenMat, beaconMat } = createRainGaugePillar(this.textures);
    rgGroup.position.set(-29.0, getVillageHeight(-29.0, -10.5), -10.5);
    rgGroup.rotation.y = Math.PI * 0.45;
    this.rainGaugeScreenMat = screenMat;
    this.rainGaugeBeaconMat = beaconMat;
    this.scene.add(rgGroup);

    // Steel roadside guardrail along outer steep edge of QL4A pass road
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.72 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.5 });
    for (let z = -22; z <= 18; z += 4.5) {
      const rx = -35.6;
      const ry = getVillageHeight(rx, z);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), postMat);
      post.position.set(rx, ry + 0.45, z);
      this.scene.add(post);
      if (z < 18) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 4.6), railMat);
        const ryNext = getVillageHeight(rx, z + 4.5);
        rail.position.set(rx, (ry + ryNext) * 0.5 + 0.74, z + 2.25);
        // Subtle dent near collapsed edge consequence site
        if (Math.abs(z - 5) < 5) {
          rail.rotation.z = 0.22;
          rail.position.x -= 0.18;
        }
        this.scene.add(rail);
      }
    }

    // Leaning concrete utility pole
    const poleGrp = new THREE.Group();
    const px = -28.6;
    const pz = 9.0;
    poleGrp.position.set(px, getVillageHeight(px, pz), pz);
    poleGrp.rotation.x = 0.14;
    poleGrp.rotation.z = -0.18;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 6.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.86 })
    );
    shaft.position.y = 3.1;
    shaft.castShadow = true;
    poleGrp.add(shaft);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.7 })
    );
    arm.position.y = 5.7;
    poleGrp.add(arm);
    this.scene.add(poleGrp);

    // Sagging hazard wire dipping toward puddle
    const wirePts = [
      new THREE.Vector3(-28.4, getVillageHeight(-28.4, 9.0) + 5.5, 9.0),
      new THREE.Vector3(-29.8, getVillageHeight(-29.8, 9.5) + 0.9, 9.5),
      new THREE.Vector3(-31.2, getVillageHeight(-31.2, 10.2) + 0.15, 10.2),
    ];
    const wireGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 14, 0.035, 5, false);
    this.scene.add(new THREE.Mesh(wireGeo, new THREE.MeshBasicMaterial({ color: 0x111827 })));

    // Anh Tài's blue cargo truck with forward SpotLight headlights
    const { group: truck, headlights } = createCargoTruck();
    truck.position.set(-32.7, getVillageHeight(-32.7, -2.5), -2.5);
    this.scene.add(truck);
    this.truckHeadlights.push(...headlights);
  }

  private buildBuildingsAndCourtyard(): void {
    for (const b of VILLAGE_BUILDINGS) {
      const { group, warmLights } = createVillageBuilding(b, this.textures);
      group.position.set(b.x, getVillageHeight(b.x, b.z), b.z);
      this.scene.add(group);
      this.warmLights.push(...warmLights);
    }

    const { flagpole, loudspeaker, speakerBeaconMat, archGate, bulletinBoard } = createSchoolCourtyardProps();
    flagpole.position.set(-14, getVillageHeight(-14, -12.6), -12.6);
    loudspeaker.position.set(LOUDSPEAKER_POINT.x, getVillageHeight(LOUDSPEAKER_POINT.x, LOUDSPEAKER_POINT.z), LOUDSPEAKER_POINT.z);
    archGate.position.set(-8.5, getVillageHeight(-8.5, -5.0), -5.0);
    bulletinBoard.position.set(-12.6, getVillageHeight(-12.6, -13.6), -13.6);
    const boardMesh = bulletinBoard.children[2] as THREE.Mesh | undefined;
    if (boardMesh && boardMesh.material instanceof THREE.MeshStandardMaterial) {
      boardMesh.material.emissive = new THREE.Color(0x22c55e);
      boardMesh.material.emissiveIntensity = 0.08;
      this.bulletinGlowMat = boardMesh.material;
    }
    this.speakerBeaconMat = speakerBeaconMat;
    this.scene.add(flagpole, loudspeaker, archGate, bulletinBoard, createStoneStairs());
  }

  private buildTerracedPaddies(): void {
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x4b7078,
      roughness: 0.08,
      metalness: 0.62,
      transparent: true,
      opacity: 0.82,
    });
    const riceMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.82 });
    for (let step = 0; step < 4; step++) {
      const zCenter = 7.2 + step * 3.1;
      const y = getVillageHeight(25, zCenter) + 0.08;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.25, 2.5), waterMat);
      strip.position.set(26, y, zCenter);
      strip.receiveShadow = true;
      this.scene.add(strip);

      // Rice edge bund
      const bund = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.32, 0.45), riceMat);
      bund.position.set(26, y + 0.08, zCenter + 1.35);
      this.scene.add(bund);
    }
  }

  private buildLandslideAndPebbles(): void {
    // Reused dynamic landslide mass from original game
    const mudMat = new THREE.MeshStandardMaterial({
      map: this.textures.slopeClayMap,
      bumpMap: this.textures.slopeClayBump,
      bumpScale: 0.35,
      roughness: 0.65,
    });
    const rockMat = new THREE.MeshStandardMaterial({
      map: this.textures.rockMap,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.25,
      roughness: 0.8,
      flatShading: true,
    });

    const moundSpecs: Array<[number, number, number, number, number, number]> = [
      [0, 0.7, 0, 4.2, 1.8, 3.6],
      [-2.6, 0.4, 1.2, 2.6, 1.2, 2.4],
      [2.5, 0.5, 1.0, 2.8, 1.3, 2.6],
      [0.3, 0.3, 2.6, 3.6, 1.0, 2.2],
    ];
    moundSpecs.forEach(([x, y, z, sx, sy, sz], i) => {
      const m = new THREE.Mesh(createAngularRockGeometry(1, 900 + i * 17), mudMat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      m.receiveShadow = true;
      this.landslideGroup.add(m);
    });

    const rng = mulberry32(414);
    for (let i = 0; i < 14; i++) {
      const r = 0.4 + rng() * 0.65;
      const rock = new THREE.Mesh(createAngularRockGeometry(r, 940 + i * 13), rockMat);
      rock.position.set((rng() - 0.5) * 7.2, 0.2 + rng() * 1.3, (rng() - 0.4) * 5.2);
      rock.castShadow = true;
      this.landslideGroup.add(rock);
    }

    const uTree = createUprootedTree(this.textures, 131, 0x3b6132);
    uTree.position.set(-1.5, 1.2, 1.2);
    uTree.rotation.set(1.25, 0.3, -0.5);
    uTree.scale.setScalar(0.85);
    this.landslideGroup.add(uTree);

    this.landslideGroup.position.copy(this.landslideBasePos);
    this.scene.add(this.landslideGroup);

    // Rolling pebbles warning on Đồi Nà Pèn
    const pebbleCount = 26;
    const pGeo = createAngularRockGeometry(0.16, 515);
    const pMat = new THREE.MeshStandardMaterial({ map: this.textures.rockMap, roughness: 0.85, flatShading: true });
    this.rollingPebbles = new THREE.InstancedMesh(pGeo, pMat, pebbleCount);
    this.rollingPebbles.frustumCulled = false;
    for (let i = 0; i < pebbleCount; i++) {
      this.pebbleStates.push({
        x: 9.0 + rng() * 15.0,
        z: -24.0 + rng() * 9.0,
        speed: 1.8 + rng() * 2.4,
        scale: 0.6 + rng() * 0.85,
        phase: rng() * Math.PI * 2,
      });
    }
    this.scene.add(this.rollingPebbles);
  }

  private buildReinforcedSlope(): void {
    // 1. Gabion retaining wall (shown when sol_gabion applied OR post-storm calm!)
    const gabionMat = new THREE.MeshStandardMaterial({
      map: this.textures.gabionMap,
      bumpMap: this.textures.gabionBump,
      bumpScale: 0.22,
      roughness: 0.78,
      metalness: 0.18,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(24, 2.2, 1.3), gabionMat);
    wall.position.set(15.5, getVillageHeight(15.5, -13.5) + 0.8, -13.5);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.gabionWallGroup.add(wall);
    // Drainage weep pipes through gabion wall
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });
    for (let px = 6; px <= 24; px += 4.5) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.65, 8), pipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, getVillageHeight(15.5, -13.5) + 0.25, -13.5);
      this.gabionWallGroup.add(pipe);
    }
    this.gabionWallGroup.visible = false;
    this.scene.add(this.gabionWallGroup);

    // 2. Young native saplings on Đồi Nà Pèn slope (shown when sol_reforest applied OR post-storm calm!)
    const spots: Array<[number, number]> = [
      [6.5, -16.2],
      [9.5, -17.5],
      [12.5, -18.2],
      [16.0, -19.0],
      [19.5, -18.4],
      [22.5, -17.5],
      [25.5, -16.5],
    ];
    spots.forEach(([sx, sz], i) => {
      const sap = createUprootedTree(this.textures, 1400 + i * 19, 0x4ca144);
      sap.position.set(sx, getVillageHeight(sx, sz) - 0.15, sz);
      sap.scale.setScalar(0.92);
      this.saplingsGroup.add(sap);
    });
    this.saplingsGroup.visible = false;
    this.scene.add(this.saplingsGroup);
  }

  private buildUnlockableWorldChanges(): void {
    // 1. After Bà Sáu's memory: glowing lantern shortcut behind her house
    const lanternSpots: Array<[number, number]> = [
      [6.5, -6.2],
      [3.5, -6.5],
      [0.2, -7.2],
      [-3.5, -8.5],
    ];
    for (const [lx, lz] of lanternSpots) {
      const { group: l, light } = createLanternPost();
      l.position.set(lx, getVillageHeight(lx, lz), lz);
      this.baSauLanterns.add(l);
      this.warmLights.push(light);
    }
    this.baSauLanterns.visible = false;
    this.scene.add(this.baSauLanterns);

    // 2. After Thầy Minh's memory: warning cordon behind school
    const schoolCordon = createSafetyCordon();
    schoolCordon.position.set(4.5, getVillageHeight(4.5, -14.5), -14.5);
    this.schoolWarningTape.add(schoolCordon);
    this.schoolWarningTape.visible = false;
    this.scene.add(this.schoolWarningTape);

    // 3. After Anh Tài's memory or sol_barrier: reflective barrier + 10m cordon around utility pole
    const { group: bGrp } = createReflectiveBarrier();
    bGrp.position.set(-29.5, getVillageHeight(-29.5, 4.5), 4.5);
    this.passBarrier.add(bGrp);
    this.passBarrier.visible = false;
    this.scene.add(this.passBarrier);

    const poleCordon = createSafetyCordon();
    poleCordon.position.set(-27.2, getVillageHeight(-27.2, 9.5), 9.5);
    poleCordon.scale.setScalar(1.35);
    this.powerPoleCordon.add(poleCordon);
    this.powerPoleCordon.visible = false;
    this.scene.add(this.powerPoleCordon);

    // 4. After Bé Lan's memory or sol_early_warning: flood gauge post beside bridge
    const gauge = createFloodGaugePost();
    gauge.position.set(-2.6, getVillageHeight(-2.6, 17.5), 17.5);
    this.streamFloodGauge.add(gauge);
    this.streamFloodGauge.visible = false;
    this.scene.add(this.streamFloodGauge);

    // 5. Drainage channel beside school stairs (clogged red mud vs cleared clean water!)
    const dx = -10.8;
    const dz = -7.6;
    const dy = getVillageHeight(dx, dz);
    const channelFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.34, 4.8),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 })
    );
    channelFrame.position.set(dx, dy - 0.04, dz);
    channelFrame.receiveShadow = true;
    this.scene.add(channelFrame);

    const mudFill = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.24, 4.5),
      new THREE.MeshStandardMaterial({ color: 0x7c4829, roughness: 0.92 })
    );
    mudFill.position.set(dx, dy + 0.08, dz);
    const debrisRock = new THREE.Mesh(
      createAngularRockGeometry(0.28, 303),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85, flatShading: true })
    );
    debrisRock.position.set(dx, dy + 0.22, dz - 0.6);
    this.drainageCloggedGroup.add(mudFill, debrisRock);
    this.scene.add(this.drainageCloggedGroup);

    const cleanFlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.14, 4.6),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.3, transparent: true, opacity: 0.82 })
    );
    cleanFlow.position.set(dx, dy + 0.06, dz);
    this.drainageCleanGroup.add(cleanFlow);
    this.drainageCleanGroup.visible = false;
    this.scene.add(this.drainageCleanGroup);
  }

  private buildConsequenceAndSolutionSites(): void {
    // 6 embedded Consequence sites (with subtle physical damage clues!)
    for (const site of CONSEQUENCE_SITES) {
      const m = createInteractiveSiteMarker('consequence');
      m.position.set(site.x, getVillageHeight(site.x, site.z), site.z);
      this.scene.add(m);
      this.consequenceMeshes.set(site.id, m);
    }

    // Mud spill prop on school path consequence
    const mudPatch = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 14),
      new THREE.MeshStandardMaterial({ color: 0x7c4829, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    mudPatch.rotation.x = -Math.PI / 2;
    mudPatch.position.set(-2.2, getVillageHeight(-2.2, -7.2) + 0.04, -7.2);
    this.scene.add(mudPatch);

    // Silt mound on paddy edge consequence
    const siltMound = new THREE.Mesh(
      createAngularRockGeometry(1.1, 712),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9, flatShading: true })
    );
    siltMound.scale.set(2.2, 0.45, 1.5);
    siltMound.position.set(19.2, getVillageHeight(19.2, 8.6) + 0.12, 8.6);
    this.scene.add(siltMound);

    // 6 embedded Solution sites
    for (const site of SOLUTION_SITES) {
      const m = createInteractiveSiteMarker('solution');
      m.position.set(site.x, getVillageHeight(site.x, site.z), site.z);
      this.scene.add(m);
      this.solutionMeshes.set(site.id, m);
    }
  }

  private buildAtmosphereExtras(): void {
    const mist = createValleyMist();
    this.mistMaterials = mist.materials;
    this.mistItems = mist.items;
    this.scene.add(mist.group);

    const birdSet = createCirclingBirds();
    this.birdsGroup = birdSet.group;
    this.birdsList = birdSet.birds;
    this.scene.add(this.birdsGroup);
  }

  private buildVegetation(): void {
    const spots: Array<[number, number, number, number]> = [
      [1.5, -3.2, 1.15, 0.2],
      [-12.0, 0.5, 1.1, 1.1],
      [-11.5, 14.5, 1.0, 2.0],
      [11.5, 15.0, 1.05, 0.8],
      [-23, -24, 1.2, 0.4],
      [-18, -26, 1.15, 1.6],
      [-9, -27, 1.25, 2.4],
      [4, -22, 1.1, 0.9],
      [10, -26, 1.2, 1.8],
      [22, -25, 1.15, 0.3],
      [28, -22, 1.2, 2.1],
      [34, -14, 1.1, 1.3],
      [-25, 14, 1.05, 0.6],
      [-19, 26, 1.1, 1.5],
      [8, 28, 1.15, 2.5],
      [22, 29, 1.05, 0.4],
      [34, 24, 1.1, 1.2],
      [-37, -14, 1.2, 0.7],
      [-37, 8, 1.15, 2.2],
      [36, -3, 1.08, 1.9],
      [-22, -16, 1.18, 0.8],
      [-2, -24, 1.25, 1.7],
      [15, -28, 1.22, 2.5],
      [-37, -24, 1.3, 1.2],
      [37, 12, 1.15, 0.6],
      [-10, 28, 1.18, 2.1],
      [1, 29, 1.12, 0.9],
      [14, 28, 1.22, 1.4],
    ];

    const tmpl = buildBranchingTreeTemplate(444);
    const barkMat = new THREE.MeshStandardMaterial({ map: this.textures.barkMap, roughness: 0.9 });
    const cardGeo = new THREE.PlaneGeometry(1.22, 1.22);
    const leafMat = new THREE.MeshStandardMaterial({
      map: this.textures.leafSprigMap,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.62,
    });

    const totalLeaves = spots.length * tmpl.leafLocalMatrices.length;
    const leafInst = new THREE.InstancedMesh(cardGeo, leafMat, totalLeaves);
    const tints = [0x88a878, 0x6f9462, 0x9ab385, 0x5c8052].map((h) => new THREE.Color(h));
    const rng = mulberry32(919);
    const matTemp = new THREE.Matrix4();
    const worldMat = new THREE.Matrix4();
    let cursor = 0;

    spots.forEach(([x, z, s, rotY], idx) => {
      const y = getVillageHeight(x, z);
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      holder.rotation.y = rotY;
      // Subtle warning lean for trees near the cracked hill!
      if (z < -14 && x > 2 && x < 24) {
        holder.rotation.x = 0.16;
      }
      const wood = new THREE.Mesh(tmpl.woodGeo, barkMat);
      wood.scale.setScalar(s);
      wood.castShadow = true;
      holder.add(wood);
      this.scene.add(holder);
      this.swayGroups.push({ group: holder, phase: idx * 0.7, amp: 0.032 });

      worldMat.compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(holder.rotation),
        new THREE.Vector3(s, s, s)
      );
      tmpl.leafLocalMatrices.forEach((lm) => {
        matTemp.multiplyMatrices(worldMat, lm);
        leafInst.setMatrixAt(cursor, matTemp);
        leafInst.setColorAt(cursor, tints[Math.floor(rng() * tints.length)]);
        cursor++;
      });
    });
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafInst.computeBoundingSphere();
    this.scene.add(leafInst);

    // Bamboo groves flanking stream & terrace
    const bambooSpots: Array<[number, number]> = [
      [15, 2],
      [33, 14],
      [-15, 23],
      [10, 22],
      [3, -15],
      [-22, 23],
      [24, 24],
    ];
    bambooSpots.forEach(([bx, bz], i) => {
      const b = createBambooClump(this.textures, 650 + i * 29);
      b.position.set(bx, getVillageHeight(bx, bz) - 0.1, bz);
      this.scene.add(b);
      this.swayGroups.push({ group: b, phase: i * 1.1, amp: 0.055 });
    });

    // Multi-lobe leafy shrubs framing village yards & footpaths
    const shrubMats = [
      new THREE.MeshStandardMaterial({ color: 0x355c27, roughness: 0.86, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x456e30, roughness: 0.82, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x2d4e21, roughness: 0.88, flatShading: true }),
    ];
    const shrubSpots: Array<[number, number, number]> = [
      [-1.5, -1.5, 0.55],
      [6.8, -1.8, 0.65],
      [13.8, -5.2, 0.6],
      [-15.5, 1.5, 0.55],
      [-14.5, 9.2, 0.6],
      [-3.5, 11.2, 0.62],
      [9.5, 12.2, 0.65],
      [-17.2, -9.8, 0.55],
      [-1.8, -11.5, 0.58],
      [18.8, -2.5, 0.6],
      [25.5, -1.2, 0.62],
      [-24.2, -4.5, 0.68],
      [-24.2, 5.2, 0.64],
      [3.2, 16.0, 0.55],
    ];
    shrubSpots.forEach(([sx, sz, s], i) => {
      const bushGrp = new THREE.Group();
      const lobes: Array<[number, number, number, number]> = [
        [0, s * 0.34, 0, s * 0.68],
        [-s * 0.48, s * 0.24, s * 0.22, s * 0.48],
        [s * 0.44, s * 0.26, -s * 0.18, s * 0.5],
      ];
      lobes.forEach(([lx, ly, lz, lr], li) => {
        const lobe = new THREE.Mesh(
          new THREE.IcosahedronGeometry(lr, 1),
          shrubMats[(i + li) % shrubMats.length]
        );
        lobe.scale.set(1.15, 0.72, 1.05);
        lobe.position.set(lx, ly, lz);
        lobe.castShadow = true;
        lobe.receiveShadow = true;
        bushGrp.add(lobe);
      });
      bushGrp.position.set(sx, getVillageHeight(sx, sz), sz);
      bushGrp.rotation.y = i * 0.85;
      this.scene.add(bushGrp);
    });
  }

  private buildNpcs(): void {
    for (const npc of VILLAGE_NPCS) {
      const rig = createNpcRig(npc, this.textures);
      const y = getVillageHeight(npc.x, npc.z);
      rig.root.position.set(npc.x, y, npc.z);
      rig.root.rotation.y = npc.yaw;
      this.scene.add(rig.root);
      this.npcRigs.set(npc.id, {
        rig,
        baseX: npc.x,
        baseZ: npc.z,
        curX: npc.x,
        curZ: npc.z,
        yaw: npc.yaw,
        routeIdx: 0,
        waitTimer: 1.5 + (npc.x & 3) * 0.8,
        walkPhase: Math.abs(npc.x + npc.z),
      });
    }
  }

  private buildHazardClues(): void {
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    for (const clue of HAZARD_CLUES) {
      const g = new THREE.Group();
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 6, 18), ringMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.08;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), ringMat);
      orb.position.y = 0.85;
      g.add(baseRing, orb);
      g.position.set(clue.x, getVillageHeight(clue.x, clue.z), clue.z);
      this.scene.add(g);
      this.clueMeshes.set(clue.id, g);
    }
  }

  private buildDynamicMarkers(): void {
    const memMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    for (const wid of Object.keys(MEMORY_SCENARIOS) as WitnessId[]) {
      for (const cs of MEMORY_SCENARIOS[wid].clueSpots) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 22), memMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(cs.x, getVillageHeight(cs.x, cs.z) + 0.14, cs.z);
        ring.visible = false;
        this.scene.add(ring);
        this.memoryClueMeshes.set(cs.id, ring);
      }
    }

    const finMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.9,
    });
    for (const s of FINAL_DANGER_SIGNS) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.4, 8), finMat);
      cone.rotation.x = Math.PI;
      cone.position.set(s.x, getVillageHeight(s.x, s.z) + 1.4, s.z);
      cone.visible = false;
      this.scene.add(cone);
      this.finalSignMeshes.set(s.id, cone);
    }

    // Present-day prep task beacons (4 warning chain links + 2 prep tasks)
    for (const def of PREP_TASK_DEFS) {
      const g = new THREE.Group();
      const baseColor = def.isWarningLink ? 0xfacc15 : 0x2dd4bf;
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 1.0,
        transparent: true,
        opacity: 0.9,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 24), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
      orb.position.y = 1.45;
      g.add(ring, orb);
      g.position.set(def.x, getVillageHeight(def.x, def.z), def.z);
      g.visible = false;
      this.scene.add(g);
      this.prepTaskMeshes.set(def.id, g);
    }

    // Urgent sudden event beacon (bright red rotating diamond + tall vertical ring)
    const evMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.92,
    });
    const evRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.11, 8, 26), evMat);
    evRing.rotation.x = Math.PI / 2;
    evRing.position.y = 0.18;
    const evCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 6), evMat);
    evCone.rotation.x = Math.PI;
    evCone.position.y = 2.1;
    this.eventBeaconGroup.add(evRing, evCone);
    this.eventBeaconGroup.visible = false;
    this.scene.add(this.eventBeaconGroup);

    // 3D wayfinding chevron trail pointing toward the witness selected in Nhật ký
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.42);
    chevShape.lineTo(0.46, -0.22);
    chevShape.lineTo(0.24, -0.28);
    chevShape.lineTo(0, 0.06);
    chevShape.lineTo(-0.24, -0.28);
    chevShape.lineTo(-0.46, -0.22);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);
    chevGeo.rotateX(-Math.PI / 2);
    const chevMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(chevGeo, chevMat.clone());
      m.visible = false;
      m.renderOrder = 3;
      this.guideChevrons.push(m);
      this.guideTrailGroup.add(m);
    }
    this.guideTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.92, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.guideTargetRing.rotation.x = -Math.PI / 2;
    this.guideTargetRing.visible = false;
    this.guideTargetRing.renderOrder = 3;
    this.guideTrailGroup.add(this.guideTargetRing);
    this.scene.add(this.guideTrailGroup);
  }

  private buildPlayer(): void {
    this.hero = createStudentCharacter(this.textures, 'hero_yellow');
    // Save reference to coat material for smooth swap during memory roleplay
    this.hero.body.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.LatheGeometry) {
        this.hero.body.userData.coatMat = obj.material;
      }
    });
    this.hero.root.position.set(this.playerState.x, this.playerState.y, this.playerState.z);
    this.hero.root.rotation.y = this.playerState.yaw;
    this.scene.add(this.hero.root);
  }

  private buildRainSystem(): void {
    this.rainPositions = new Float32Array(this.rainCount * 6);
    const rng = mulberry32(314);
    for (let i = 0; i < this.rainCount; i++) {
      const x = (rng() - 0.5) * 90;
      const y = rng() * 28;
      const z = (rng() - 0.5) * 84;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x + 0.22;
      this.rainPositions[idx + 4] = y - 1.1;
      this.rainPositions[idx + 5] = z + 0.14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe0f2,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private buildRainbow(): void {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, 'rgba(239,68,68,0)');
    g.addColorStop(0.18, 'rgba(239,68,68,0.45)');
    g.addColorStop(0.32, 'rgba(249,115,22,0.42)');
    g.addColorStop(0.46, 'rgba(250,204,21,0.42)');
    g.addColorStop(0.60, 'rgba(34,197,94,0.42)');
    g.addColorStop(0.75, 'rgba(59,130,246,0.4)');
    g.addColorStop(0.88, 'rgba(139,92,246,0.38)');
    g.addColorStop(1.0, 'rgba(139,92,246,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.TorusGeometry(42, 4.5, 8, 48, Math.PI);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rainbowMesh = new THREE.Mesh(geo, mat);
    this.rainbowMesh.position.set(10, 8, -42);
    this.rainbowMesh.visible = false;
    this.scene.add(this.rainbowMesh);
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

    this.updateWeather(dt);
    this.updatePlayer(dt);
    this.updateNpcs(dt);
    this.updateLandslideAndEnvironment(dt);
    this.memoryVignettes.update(this.syncParams.activeWitness, this.syncParams.mode, this.elapsed, dt);
    this.updateCamera(dt);
    this.updateFirstPersonHands(dt);
    this.updateNearbyPrompt();

    // Rolling FPS safety guard: disable composer bloom if GPU drops below 35 FPS
    if (this.bloomEnabled) {
      this.fpsAccum += dt;
      this.fpsFrames++;
      if (this.fpsAccum >= 2.2) {
        const avgFps = this.fpsFrames / this.fpsAccum;
        if (avgFps < 34) {
          this.bloomEnabled = false;
        }
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }
    }

    this.renderer.clear();
    if (this.bloomEnabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    if (this.cameraMode === 'first' && this.syncParams.mode !== 'title') {
      this.renderer.clearDepth();
      this.renderer.render(this.fpHands.scene, this.fpHands.camera);
    }

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.085) {
      this.telemetryTimer = 0;
      this.emitTelemetry();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateWeather(dt: number): void {
    const preset = TIME_PRESETS[this.syncParams.timeOfDay];
    const skyPal = SKY_PALETTES[this.syncParams.timeOfDay];
    const inMemory = this.syncParams.mode === 'memory' || this.syncParams.mode === 'memory_intro';
    const k = 1 - Math.exp(-2.0 * (this.isSoftwareGl ? Math.max(dt, 0.25) : dt));

    // Past memory shift: deeper indigo night, heavier rain, stronger localized tungsten lamp pools
    const memBgTint = inMemory ? 0x050a14 : preset.bg;
    const targetFogDensity = preset.fogDensity + (inMemory ? 0.006 : 0);
    const targetHemiInt = preset.hemiInt * (inMemory ? 0.72 : 1.0);
    const targetDirInt = preset.dirInt * (inMemory ? 0.7 : 1.0);
    const targetRainOp = Math.min(0.82, preset.rainOpacity + (inMemory ? 0.3 : 0));
    const isBrightDay = this.syncParams.timeOfDay === 'morning' || this.syncParams.timeOfDay === 'after_storm';
    const targetExposure = inMemory
      ? 0.96
      : this.syncParams.timeOfDay === 'storm'
      ? 0.98
      : this.syncParams.timeOfDay === 'dusk'
      ? 1.0
      : this.syncParams.timeOfDay === 'afternoon'
      ? 1.02
      : 1.12;
    const targetEnvInt = inMemory
      ? 0.06
      : this.syncParams.timeOfDay === 'storm'
      ? 0.08
      : this.syncParams.timeOfDay === 'dusk'
      ? 0.1
      : this.syncParams.timeOfDay === 'afternoon'
      ? 0.13
      : 0.72;

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(this.renderer.toneMappingExposure, targetExposure, k);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(this.scene.environmentIntensity, targetEnvInt, k);

    this._targetColor.setHex(memBgTint);
    (this.scene.background as THREE.Color).lerp(this._targetColor, k);
    this.fog.color.lerp(this._targetColor, k);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFogDensity, k);

    // Update procedural GLSL Sky Dome palette
    this._targetColor.setHex(inMemory ? 0x030710 : skyPal.zenith);
    this.skyUniforms.uZenith.value.lerp(this._targetColor, k);
    this._targetColor.setHex(inMemory ? 0x0c1729 : skyPal.horizon);
    this.skyUniforms.uHorizon.value.lerp(this._targetColor, k);
    this._targetColor.setHex(inMemory ? 0x04070d : skyPal.ground);
    this.skyUniforms.uGround.value.lerp(this._targetColor, k);
    this._targetColor.setHex(inMemory ? 0x3b5878 : skyPal.sunColor);
    this.skyUniforms.uSunColor.value.lerp(this._targetColor, k);
    this.skyUniforms.uSunDir.value.set(-0.65, inMemory ? 0.14 : skyPal.sunElev, 0.55).normalize();

    this._targetColor.setHex(inMemory ? 0x1d314d : preset.hemiSky);
    this.hemiLight.color.lerp(this._targetColor, k);
    this._targetColor.setHex(inMemory ? 0x070a0f : preset.hemiGround);
    this.hemiLight.groundColor.lerp(this._targetColor, k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, targetHemiInt, k);

    this._targetColor.setHex(inMemory ? 0x4b6e94 : preset.dirColor);
    this.dirLight.color.lerp(this._targetColor, k);
    this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, targetDirInt, k);

    // Soft opposite cool moon fill light scaled down at night so shadows stay deep blue-black
    const fillTarget = isBrightDay ? 0.5 : inMemory || this.syncParams.timeOfDay === 'storm' ? 0.08 : 0.14;
    this.bounceFillLight.intensity = THREE.MathUtils.lerp(this.bounceFillLight.intensity, fillTarget, k);

    // Warm practical PointLights: cap dynamic active lights to closest sources & boost golden tungsten pools!
    const darkFactor = inMemory
      ? 1.9
      : this.syncParams.timeOfDay === 'storm'
      ? 1.65
      : this.syncParams.timeOfDay === 'dusk'
      ? 1.48
      : this.syncParams.timeOfDay === 'afternoon'
      ? 1.32
      : 0.14;
    const outageDim = this.syncParams.powerOutageActive ? 0.2 : 1.0;

    if (this._lightRanks.length !== this.warmLights.length) {
      this._lightRanks = this.warmLights.map((light, idx) => ({ light, distSq: 0, idx }));
    }
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    for (let i = 0; i < this._lightRanks.length; i++) {
      const item = this._lightRanks[i];
      item.light.getWorldPosition(this._lightPosScratch);
      const dx = this._lightPosScratch.x - camX;
      const dy = this._lightPosScratch.y - camY;
      const dz = this._lightPosScratch.z - camZ;
      item.distSq = dx * dx + dy * dy + dz * dz;
    }
    this._lightRanks.sort((a, b) => a.distSq - b.distSq);
    const maxActiveLights = this.isSoftwareGl ? 6 : 8;
    for (let i = 0; i < this._lightRanks.length; i++) {
      const item = this._lightRanks[i];
      let targetInt = 0;
      if (i < maxActiveLights) {
        let flick = 1.0;
        if (item.idx % 4 === 1 && outageDim > 0.4) {
          const w = Math.sin(this.elapsed * 12.5 + item.idx) * Math.sin(this.elapsed * 4.3 + item.idx * 0.7);
          flick = w > 0.72 ? 0.56 : 0.96 + Math.sin(this.elapsed * 2.9 + item.idx) * 0.04;
        }
        const rangeFade = Math.max(0.32, Math.min(1, 1 - Math.sqrt(item.distSq) / 48));
        targetInt = darkFactor * 10.5 * outageDim * flick * rangeFade;
      }
      item.light.intensity = THREE.MathUtils.lerp(item.light.intensity, targetInt, k * 2.2);
    }

    for (const beam of this.truckHeadlights) {
      beam.intensity = THREE.MathUtils.lerp(beam.intensity, darkFactor * 10.5, k * 1.4);
    }

    // Drifting valley mist wisps (deep cool slate at night, never milky grey-white!)
    for (const mMat of this.mistMaterials) {
      this._targetColor.setHex(inMemory ? 0x0a1322 : skyPal.mistColor);
      mMat.color.lerp(this._targetColor, k);
      mMat.opacity = THREE.MathUtils.lerp(mMat.opacity, skyPal.mistOpacity + (inMemory ? 0.04 : 0), k);
    }
    for (const mi of this.mistItems) {
      mi.mesh.position.x = mi.baseX + Math.sin(this.elapsed * 0.12 * mi.speed + mi.phase) * 6.5;
    }

    // Circling mountain birds during calm daylight
    const calmBirds = this.syncParams.timeOfDay !== 'storm' && !inMemory;
    this.birdsGroup.visible = calmBirds;
    if (calmBirds) {
      for (const b of this.birdsList) {
        b.pivot.rotation.y += b.speed * dt;
        const flap = Math.sin(this.elapsed * 6.0 + b.phase) * 0.48;
        b.lWing.rotation.z = flap;
        b.rWing.rotation.z = -flap;
      }
    }

    // Stream water turns muddy & surges in storm / Bé Lan memory, with moving white foam!
    const isMuddy = preset.waterMud > 0.45 || inMemory;
    const desiredMap = isMuddy ? this.foamMudTex : this.foamCleanTex;
    if (this.streamWaterMat.map !== desiredMap) {
      this.streamWaterMat.map = desiredMap;
      this.streamWaterMat.needsUpdate = true;
    }
    const flowSpeed = isMuddy ? 0.98 : 0.36;
    this.foamMudTex.offset.x -= flowSpeed * dt;
    this.foamCleanTex.offset.x -= 0.28 * dt;
    const targetWaterY = isMuddy ? 0.72 : 0.36;
    this.streamWaterMesh.position.y = THREE.MathUtils.lerp(this.streamWaterMesh.position.y, targetWaterY - 0.36, k);

    // Rainbow visible after the storm!
    this.rainbowMesh.visible = this.syncParams.timeOfDay === 'after_storm';

    // Gentle distant lightning swell + low thunder (never harsh strobing!)
    const canThunder =
      inMemory ||
      this.syncParams.timeOfDay === 'storm' ||
      this.syncParams.timeOfDay === 'dusk' ||
      this.syncParams.timeOfDay === 'afternoon';
    if (canThunder) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0 && !this.lightningActive) {
        this.lightningActive = true;
        this.lightningPhase = 0;
        const intense = inMemory || this.syncParams.timeOfDay === 'storm';
        this.lightningTimer = intense ? 8.5 + Math.random() * 8.0 : 14.0 + Math.random() * 11.0;
        this.callbacks.onThunder?.();
      }
    }
    if (this.lightningActive) {
      this.lightningPhase += dt / this.lightningDuration;
      if (this.lightningPhase >= 1) {
        this.lightningActive = false;
        this.lightningLight.intensity = 0;
      } else {
        // Soft smooth bell curve swell (no harsh strobe flash)
        const env = Math.sin(this.lightningPhase * Math.PI);
        const softPulse = env * env * 1.45;
        this.lightningLight.intensity = softPulse;
      }
    } else {
      this.lightningLight.intensity = THREE.MathUtils.lerp(this.lightningLight.intensity, 0, k * 2);
    }

    // Far-field wind-slanted rain particles
    this.rainMat.opacity = THREE.MathUtils.lerp(this.rainMat.opacity, targetRainOp, k);
    this.rainLines.visible = this.rainMat.opacity > 0.025;
    if (this.rainLines.visible) {
      const gust = 1.0 + Math.sin(this.elapsed * 0.55) * 0.25;
      const arr = this.rainPositions;
      const fall = (26 + targetRainOp * 12) * dt;
      const windX = 5.4 * gust * dt;
      const windZ = 1.6 * gust * dt;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        arr[idx] += windX;
        arr[idx + 1] -= fall;
        arr[idx + 2] += windZ;
        if (arr[idx + 1] < 0) {
          arr[idx + 1] = 26;
          arr[idx] = this.playerState.x + (Math.random() - 0.5) * 76;
          arr[idx + 2] = this.playerState.z + (Math.random() - 0.5) * 68;
        }
        arr[idx + 3] = arr[idx] + 0.24 * gust;
        arr[idx + 4] = arr[idx + 1] - (1.1 + targetRainOp * 0.5);
        arr[idx + 5] = arr[idx + 2] + 0.14;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    // Layered FX: near slanted rain, puddle/stream ripples, eave drips, road runoff, hero boot splashes
    const playerMoving = this.playerState.state === 'walk' || this.playerState.state === 'sprint';
    const rainStrength = this.rainMat.opacity / 0.45;
    this.weatherFx.update({
      dt,
      elapsed: this.elapsed,
      rainStrength,
      playerX: this.playerState.x,
      playerZ: this.playerState.z,
      playerMoving,
      playerSprint: this.playerState.state === 'sprint',
      playerY: this.playerState.y,
      playerYaw: this.playerState.yaw,
      streamOffsetY: this.streamWaterMesh.position.y,
    });

    this.nightDetails.update({
      dt,
      elapsed: this.elapsed,
      darkFactor,
      rainStrength,
      outageFactor: outageDim,
    });

    // Throttled spatial Web Audio ambience update (roof vs foliage rain, stream, frogs, distant rumble)
    this.ambienceTimer += dt;
    if (this.ambienceTimer >= 0.2) {
      const stepDt = this.ambienceTimer;
      this.ambienceTimer = 0;
      let minBldgDist = 99;
      for (const b of VILLAGE_BUILDINGS) {
        const dx = Math.max(0, Math.abs(this.playerState.x - b.x) - b.w * 0.5);
        const dz = Math.max(0, Math.abs(this.playerState.z - b.z) - b.d * 0.5);
        const d = Math.hypot(dx, dz);
        if (d < minBldgDist) minBldgDist = d;
      }
      const roofProximity = Math.max(0, 1 - minBldgDist / 6.0);
      const streamDist = Math.abs(this.playerState.z - getStreamCenterZ(this.playerState.x));
      const tensionLevel = inMemory
        ? 0.72
        : this.syncParams.timeOfDay === 'storm'
        ? 0.58
        : this.syncParams.timeOfDay === 'dusk'
        ? 0.24
        : 0.05;
      soundEngine.updateVillageAmbience({
        rainIntensity: Math.min(1.1, rainStrength * 0.9),
        roofProximity,
        streamDist,
        darkFactor,
        tensionLevel,
        dt: stepDt,
      });
    }
  }

  private updatePlayer(dt: number): void {
    const kb = this.keyboard.sample();
    const combinedInput: ControllerInput = {
      moveFwd: Math.abs(this.touchInput.moveFwd) > 0.05 ? this.touchInput.moveFwd : kb.moveFwd,
      moveRight: Math.abs(this.touchInput.moveRight) > 0.05 ? this.touchInput.moveRight : kb.moveRight,
      sprint: kb.sprint || this.touchInput.sprint,
      jumpPressed: kb.jumpPressed || this.touchInput.jumpPressed,
    };
    this.touchInput.jumpPressed = false;

    const isCarrying =
      this.syncParams.mode === 'final_chapter' && Boolean(this.syncParams.followingEvacId);
    const effectiveSpeedBonus = this.syncParams.speedBonus * (isCarrying ? 0.84 : 1.0);

    this.playerState = stepCharacterController(
      this.playerState,
      combinedInput,
      this.look.yaw,
      dt,
      this.collisionWorld,
      {
        frozen: this.syncParams.frozen || this.syncParams.mode === 'title',
        stormSlowdown: this.syncParams.stormSlowdown,
        speedBonus: effectiveSpeedBonus,
      }
    );

    // Track jump launch & landing impact impulses for immersive FP camera & hands lag
    if (this.prevGrounded && !this.playerState.grounded && this.playerState.vy > 1.0) {
      this.jumpImpulse = 1.0;
    }
    if (!this.prevGrounded && this.playerState.grounded) {
      this.landImpulse = THREE.MathUtils.clamp(Math.abs(this.prevVy) / 6.5, 0.35, 1.25);
    }
    this.prevGrounded = this.playerState.grounded;
    this.prevVy = this.playerState.vy;
    this.jumpImpulse = Math.max(0, this.jumpImpulse - dt * 4.2);
    this.landImpulse = Math.max(0, this.landImpulse - dt * 4.8);

    this.hero.root.position.set(this.playerState.x, this.playerState.y, this.playerState.z);
    this.hero.root.rotation.y = this.playerState.yaw;

    // Limb animation & swaying backpack mapped directly to character controller state
    const isMoving = this.playerState.state === 'walk' || this.playerState.state === 'sprint';
    const isSprint = this.playerState.state === 'sprint';
    const swing = isMoving ? Math.sin(this.playerState.walkPhase) : 0;
    const amp = isSprint ? 0.72 : 0.48;
    this.hero.leftLeg.rotation.x = swing * amp;
    this.hero.rightLeg.rotation.x = -swing * amp;
    this.hero.leftArm.rotation.x = -swing * amp * 0.85;
    this.hero.rightArm.rotation.x = swing * amp * 0.85;
    this.hero.body.position.y = isMoving
      ? Math.abs(swing) * (isSprint ? 0.08 : 0.045)
      : Math.sin(this.elapsed * 2.2) * 0.018;
    this.hero.backpack.rotation.z = isMoving
      ? swing * (isSprint ? 0.09 : 0.05)
      : Math.sin(this.elapsed * 1.4) * 0.01;
    this.hero.backpack.rotation.x = isMoving ? 0.06 + Math.abs(swing) * 0.07 : 0.02;
  }

  private updateNpcs(dt: number): void {
    const isEvac = this.syncParams.mode === 'final_chapter';
    const isPresentLike = this.syncParams.mode === 'present' || this.syncParams.mode === 'post_storm';
    for (const npc of VILLAGE_NPCS) {
      const entry = this.npcRigs.get(npc.id);
      if (!entry) continue;

      // Hide NPC being roleplayed inside their own memory
      if (this.syncParams.mode === 'memory' && this.syncParams.activeWitness === npc.id) {
        entry.rig.root.visible = false;
        continue;
      }
      entry.rig.root.visible = true;

      let moving = false;
      let sitting = false;
      let skipping = false;

      // Handle evacuating villager following player in final chapter!
      if (isEvac && this.syncParams.followingEvacId === npc.id) {
        const dx = this.playerState.x - entry.curX;
        const dz = this.playerState.z - entry.curZ;
        const dist = Math.hypot(dx, dz);
        if (dist > 2.1) {
          const step = Math.min(dist - 1.9, 6.2 * dt);
          entry.curX += (dx / dist) * step;
          entry.curZ += (dz / dist) * step;
          entry.yaw = Math.atan2(dx, dz);
          moving = true;
        }
      } else if (isEvac && this.syncParams.evacuatedIds.includes(npc.id)) {
        // Safely gathered at Nhà văn hóa courtyard
        const slotIdx = this.syncParams.evacuatedIds.indexOf(npc.id);
        const sx = -14.5 + slotIdx * 2.2;
        const sz = -13.2;
        const dSlot = Math.hypot(sx - entry.curX, sz - entry.curZ);
        if (dSlot > 0.2) moving = true;
        entry.curX = THREE.MathUtils.lerp(entry.curX, sx, dt * 3);
        entry.curZ = THREE.MathUtils.lerp(entry.curZ, sz, dt * 3);
      } else {
        const dPlayer = Math.hypot(this.playerState.x - entry.curX, this.playerState.z - entry.curZ);
        const route = NPC_PATROL_ROUTES[npc.id];

        // Bà Sáu sits peacefully on her porch stool when idle in present mode
        if (npc.id === 'ba_sau' && isPresentLike && dPlayer >= 3.6) {
          sitting = true;
        }

        if (dPlayer < 4.4) {
          // Turn warmly to face the player when nearby
          const targetYaw = Math.atan2(this.playerState.x - entry.curX, this.playerState.z - entry.curZ);
          const diff = Math.atan2(Math.sin(targetYaw - entry.yaw), Math.cos(targetYaw - entry.yaw));
          entry.yaw += diff * Math.min(1, dt * 5.0);
        } else if (isPresentLike && route && route.length > 1) {
          if (entry.waitTimer > 0) {
            entry.waitTimer -= dt;
          } else {
            const [tx, tz] = route[entry.routeIdx];
            const dx = tx - entry.curX;
            const dz = tz - entry.curZ;
            const dist = Math.hypot(dx, dz);
            const speed = npc.id === 'be_lan' ? 1.55 : npc.id === 'truong_thon' ? 1.05 : 0.78;
            if (dist < 0.22) {
              entry.routeIdx = (entry.routeIdx + 1) % route.length;
              entry.waitTimer = npc.id === 'be_lan' ? 0.6 + Math.random() * 1.4 : 2.0 + Math.random() * 3.0;
            } else {
              entry.curX += (dx / dist) * Math.min(dist, speed * dt);
              entry.curZ += (dz / dist) * Math.min(dist, speed * dt);
              const tYaw = Math.atan2(dx, dz);
              const diff = Math.atan2(Math.sin(tYaw - entry.yaw), Math.cos(tYaw - entry.yaw));
              entry.yaw += diff * Math.min(1, dt * 4.5);
              moving = true;
              if (npc.id === 'be_lan') skipping = true;
            }
          }
        }
      }

      const groundY = getVillageHeight(entry.curX, entry.curZ);
      entry.rig.root.position.set(entry.curX, groundY, entry.curZ);
      entry.rig.root.rotation.y = entry.yaw;

      // Living idle, breathing, look-around, walk & sit animations
      const tSeed = this.elapsed + npc.x * 0.7 + npc.z * 0.4;
      if (entry.rig.stool) {
        entry.rig.stool.visible = sitting || (npc.id === 'ba_sau' && isPresentLike);
      }

      if (moving) {
        entry.walkPhase += dt * (skipping ? 9.5 : 5.4);
        const s = Math.sin(entry.walkPhase);
        entry.rig.leftLeg.rotation.x = s * (skipping ? 0.65 : 0.42);
        entry.rig.rightLeg.rotation.x = -s * (skipping ? 0.65 : 0.42);
        const hop = skipping ? Math.abs(Math.sin(entry.walkPhase)) * 0.16 : Math.abs(s) * 0.032;
        entry.rig.body.position.y = THREE.MathUtils.lerp(entry.rig.body.position.y, hop, Math.min(1, dt * 12));
        if (!entry.rig.umbrella) {
          entry.rig.leftArm.rotation.x = -s * 0.36;
        }
        if (npc.id !== 'truong_thon') {
          entry.rig.rightArm.rotation.x = s * 0.36;
        }
        entry.rig.head.rotation.y = Math.sin(tSeed * 0.8) * 0.12;
      } else if (sitting) {
        entry.rig.body.position.y = THREE.MathUtils.lerp(entry.rig.body.position.y, -0.22 + Math.sin(tSeed * 1.9) * 0.01, Math.min(1, dt * 6));
        entry.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(entry.rig.leftLeg.rotation.x, -1.18, Math.min(1, dt * 6));
        entry.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(entry.rig.rightLeg.rotation.x, -1.18, Math.min(1, dt * 6));
        entry.rig.leftArm.rotation.x = -0.32;
        entry.rig.rightArm.rotation.x = -0.32;
        entry.rig.head.rotation.y = Math.sin(tSeed * 0.55) * 0.32;
      } else {
        // Soft breathing & occasional glance around
        entry.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(entry.rig.leftLeg.rotation.x, 0, Math.min(1, dt * 6));
        entry.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(entry.rig.rightLeg.rotation.x, 0, Math.min(1, dt * 6));
        entry.rig.body.position.y = Math.sin(tSeed * 2.0) * 0.018;
        if (!entry.rig.umbrella) {
          entry.rig.leftArm.rotation.x = Math.sin(tSeed * 1.3) * 0.06;
        }
        if (npc.id !== 'truong_thon') {
          entry.rig.rightArm.rotation.x = -Math.sin(tSeed * 1.3) * 0.06;
        }
        entry.rig.head.rotation.y = Math.sin(tSeed * 0.65) * 0.28 * Math.max(0, Math.sin(tSeed * 0.2));
      }

      // Expressive close-up NPC reactions & conversational look-at nodding
      const isConversing = this.syncParams.activeNpcId === npc.id;
      const doneMem = npc.isWitness && Boolean(this.syncParams.completedMemories[npc.id as WitnessId]);
      if (this.syncParams.timeOfDay === 'after_storm' || doneMem) {
        setNpcExpression(entry.rig, 'relieved');
      } else if (this.syncParams.timeOfDay === 'storm' || this.syncParams.timeOfDay === 'dusk' || isConversing) {
        setNpcExpression(entry.rig, npc.id === 'ba_sau' || npc.id === 'bac_lam' ? 'tired' : 'worried');
      } else {
        setNpcExpression(entry.rig, 'neutral');
      }
      if (isConversing) {
        const targetYaw = Math.atan2(this.playerState.x - entry.curX, this.playerState.z - entry.curZ);
        const diff = Math.atan2(Math.sin(targetYaw - entry.yaw), Math.cos(targetYaw - entry.yaw));
        entry.yaw += diff * Math.min(1, dt * 7.5);
        entry.rig.head.rotation.y = THREE.MathUtils.lerp(entry.rig.head.rotation.y, 0, Math.min(1, dt * 7));
        entry.rig.head.rotation.x = Math.sin(this.elapsed * 3.1) * 0.09 + 0.04;
        if (!entry.rig.umbrella) {
          entry.rig.leftArm.rotation.x = -0.22 + Math.sin(this.elapsed * 2.4) * 0.1;
        }
        if (npc.id !== 'truong_thon') {
          entry.rig.rightArm.rotation.x = -0.3 + Math.cos(this.elapsed * 2.7) * 0.12;
        }
      } else {
        entry.rig.head.rotation.x = THREE.MathUtils.lerp(entry.rig.head.rotation.x, 0, Math.min(1, dt * 5));
      }

      // Subtle floating diamond & emerald ground halo for completed witnesses
      const done = npc.isWitness && Boolean(this.syncParams.completedMemories[npc.id as WitnessId]);
      const showMarker =
        this.syncParams.mode === 'present' &&
        (npc.isWitness || npc.id === 'truong_thon');
      entry.rig.markerMesh.visible = showMarker;
      entry.rig.doneRing.visible = this.syncParams.mode === 'present' && done;
      if (showMarker) {
        const mMat = entry.rig.markerMesh.material as THREE.MeshStandardMaterial;
        mMat.color.setHex(done ? 0x4ade80 : npc.isWitness ? 0xfacc15 : 0x38bdf8);
        mMat.emissive.setHex(done ? 0x16a34a : npc.isWitness ? 0xf59e0b : 0x0284c7);
        mMat.emissiveIntensity = done ? 0.45 : 0.95;
        entry.rig.markerMesh.scale.setScalar(done ? 0.68 : 1.0);
        entry.rig.markerMesh.rotation.y = this.elapsed * (done ? 0.8 : 1.8);
        entry.rig.markerMesh.position.y = 2.15 * npc.scale + 0.24 + Math.sin(this.elapsed * 2.8 + npc.z) * 0.08;
      }
    }
  }

  private updateLandslideAndEnvironment(dt: number): void {
    const slideDt = this.isSoftwareGl ? Math.max(dt, 0.22) : dt;
    this.landslideProgress = THREE.MathUtils.damp(this.landslideProgress, this.landslideTarget, 2.8, slideDt);
    const ease = this.landslideProgress * this.landslideProgress * (3 - 2 * this.landslideProgress);
    this.landslideGroup.position.lerpVectors(this.landslideBasePos, this.landslideEndPos, ease);
    this.landslideGroup.rotation.x = ease * 0.24;

    // Gabion retaining wall & saplings grow in cleanly when applied as solutions OR post-storm calm
    const sol = this.syncParams.appliedSolutions;
    const targetGab = this.syncParams.reinforcedVisible || sol.includes('sol_gabion') ? 1 : 0;
    this.gabionProgress = THREE.MathUtils.damp(this.gabionProgress, targetGab, 3.0, dt);
    this.gabionWallGroup.visible = this.gabionProgress > 0.04;
    if (this.gabionWallGroup.visible) {
      this.gabionWallGroup.scale.set(1, Math.max(0.05, this.gabionProgress), 1);
    }

    const targetSap = this.syncParams.reinforcedVisible || sol.includes('sol_reforest') ? 1 : 0;
    this.saplingProgress = THREE.MathUtils.damp(this.saplingProgress, targetSap, 2.8, dt);
    this.saplingsGroup.visible = this.saplingProgress > 0.04;
    if (this.saplingsGroup.visible) {
      this.saplingsGroup.scale.setScalar(Math.max(0.08, this.saplingProgress));
    }

    // Rolling pebbles during storm or final chapter
    const showPebbles = this.syncParams.timeOfDay === 'storm' || this.syncParams.mode === 'final_chapter';
    this.rollingPebbles.visible = showPebbles;
    if (showPebbles) {
      for (let i = 0; i < this.pebbleStates.length; i++) {
        const p = this.pebbleStates[i];
        p.z += p.speed * dt;
        if (p.z > -12.8) p.z = -25.0;
        const py = getVillageHeight(p.x, p.z) + 0.14;
        this._dummy.position.set(p.x, py, p.z);
        this._dummy.rotation.set(this.elapsed * 4.5 + p.phase, p.phase, 0);
        this._dummy.scale.setScalar(p.scale);
        this._dummy.updateMatrix();
        this.rollingPebbles.setMatrixAt(i, this._dummy.matrix);
      }
      this.rollingPebbles.instanceMatrix.needsUpdate = true;
    }

    // Speaker siren flash during final chapter
    const alarmFlash = this.syncParams.alarmActivated && Math.sin(this.elapsed * 9) > 0;
    this.speakerBeaconMat.emissiveIntensity = alarmFlash ? 3.2 : 0.35;

    // Gentle tree sway
    const windAmp = this.syncParams.timeOfDay === 'storm' ? 1.8 : 0.65;
    for (const s of this.swayGroups) {
      s.group.rotation.z = Math.sin(this.elapsed * 1.9 + s.phase) * s.amp * windAmp;
    }

    // Animate glowing collectible orbs, hotspot rings, and consequence/solution beacons
    for (const g of this.clueMeshes.values()) {
      if (g.visible) {
        g.children[1].rotation.y = this.elapsed * 2.2;
        g.children[1].position.y = 0.82 + Math.sin(this.elapsed * 3.0) * 0.12;
      }
    }
    for (const g of this.consequenceMeshes.values()) {
      if (g.visible && g.children[2]) {
        g.children[2].rotation.y = this.elapsed * 1.9;
        g.children[2].position.y = 1.65 + Math.sin(this.elapsed * 2.8) * 0.1;
      }
    }
    for (const g of this.solutionMeshes.values()) {
      if (g.visible && g.children[2]) {
        g.children[2].rotation.y = -this.elapsed * 1.7;
        g.children[2].position.y = 1.65 + Math.sin(this.elapsed * 2.5 + 1.0) * 0.1;
      }
    }
    for (const ring of this.memoryClueMeshes.values()) {
      if (ring.visible) {
        const s = 0.92 + Math.sin(this.elapsed * 4.2) * 0.12;
        ring.scale.set(s, s, 1);
      }
    }
    for (const cone of this.finalSignMeshes.values()) {
      if (cone.visible) {
        cone.rotation.y = this.elapsed * 2.4;
        cone.position.y = getVillageHeight(cone.position.x, cone.position.z) + 1.5 + Math.sin(this.elapsed * 4) * 0.2;
      }
    }
    for (const grp of this.prepTaskMeshes.values()) {
      if (grp.visible && grp.children[1]) {
        grp.children[1].rotation.y = this.elapsed * 2.1;
        grp.children[1].position.y = 1.42 + Math.sin(this.elapsed * 3.1) * 0.14;
      }
    }
    if (this.eventBeaconGroup.visible && this.eventBeaconGroup.children[1]) {
      this.eventBeaconGroup.children[1].rotation.y = this.elapsed * 3.6;
      this.eventBeaconGroup.children[1].position.y = 2.05 + Math.sin(this.elapsed * 5.2) * 0.22;
    }

    // Update 3D ground chevron trail guiding toward the tracked witness from Nhật ký
    const trackedId = this.syncParams.trackedWitnessId;
    const allowGuide =
      trackedId !== null &&
      trackedId !== undefined &&
      (this.syncParams.mode === 'present' || this.syncParams.mode === 'post_storm');
    const trackedEntry = allowGuide ? this.npcRigs.get(trackedId) : undefined;
    if (trackedEntry && trackedEntry.rig.root.visible) {
      const tx = trackedEntry.curX;
      const tz = trackedEntry.curZ;
      const dx = tx - this.playerState.x;
      const dz = tz - this.playerState.z;
      const dist = Math.hypot(dx, dz);
      const ty = getVillageHeight(tx, tz) + 0.12;
      this.guideTargetRing.visible = true;
      this.guideTargetRing.position.set(tx, ty, tz);
      const ringScale = 0.96 + Math.sin(this.elapsed * 4.5) * 0.12;
      this.guideTargetRing.scale.set(ringScale, ringScale, 1);

      if (dist > 3.8) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        // Shape nose points along -Z after rotateX(-PI/2), so align -Z with (dirX, dirZ)
        const angleY = Math.atan2(-dirX, -dirZ);
        const startD = 1.9;
        const maxTrailD = Math.min(dist - 1.5, 16.5);
        const span = Math.max(0.1, maxTrailD - startD);
        const flowOffset = (this.elapsed * 0.65) % 1;
        const count = this.guideChevrons.length;
        for (let i = 0; i < count; i++) {
          const m = this.guideChevrons[i];
          const phase = ((i + flowOffset) % count) / count;
          const along = startD + phase * span;
          const cx = this.playerState.x + dirX * along;
          const cz = this.playerState.z + dirZ * along;
          const cy = getVillageHeight(cx, cz) + 0.18 + Math.sin(this.elapsed * 4.5 + i) * 0.03;
          m.visible = along <= maxTrailD;
          m.position.set(cx, cy, cz);
          m.rotation.y = angleY;
          const edgeFade = Math.sin(phase * Math.PI);
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.25 + edgeFade * 0.7;
          const sc = 0.85 + edgeFade * 0.28;
          m.scale.setScalar(sc);
        }
      } else {
        for (const m of this.guideChevrons) m.visible = false;
      }
    } else {
      this.guideTargetRing.visible = false;
      for (const m of this.guideChevrons) m.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    if (this.syncParams.mode === 'title') {
      this.hero.root.visible = false;
      // Low-angle rainy night establishing glide right over glistening wet puddles toward Bà Sáu's warm lit porch!
      // Porch sits right-center of frame so the left-side TitleOverlay stays totally clear & legible.
      const sway = Math.sin(this.elapsed * 0.22);
      this._camGoal.set(
        7.55 + sway * 1.25,
        2.02 + Math.cos(this.elapsed * 0.17) * 0.12,
        -0.55 + Math.sin(this.elapsed * 0.14) * 0.45
      );
      this._lookTarget.set(10.65, 1.88, -7.15);
      this.camera.position.lerp(this._camGoal, 1 - Math.exp(-1.6 * dt));
      this.camera.lookAt(this._lookTarget);
      return;
    }

    this.look.update(dt);
    this.fpPitch = THREE.MathUtils.damp(this.fpPitch, this.fpTargetPitch, 14, dt);

    if (this.cameraMode === 'first') {
      // First-Person View: hide player mesh, immersive head-bob, roll tilt, jump/land dip & subtle sprint FOV
      this.hero.root.visible = false;
      const reduced = Boolean(this.syncParams.reducedCameraMotion);
      const motionScale = reduced ? 0.18 : 1.0;
      const moving = this.playerState.state === 'walk' || this.playerState.state === 'sprint';
      const isSprint = this.playerState.state === 'sprint';

      const targetFov = isSprint ? 54 + (reduced ? 0.8 : 4.5) : 54;
      this.curCamFov = THREE.MathUtils.damp(this.curCamFov, targetFov, 7, dt);
      if (Math.abs(this.camera.fov - this.curCamFov) > 0.02) {
        this.camera.fov = this.curCamFov;
        this.camera.updateProjectionMatrix();
      }

      const bobAmp = isSprint ? 0.068 : 0.036;
      const bobY = moving ? Math.abs(Math.sin(this.playerState.walkPhase)) * bobAmp * motionScale : 0;
      const bobSide = moving ? Math.sin(this.playerState.walkPhase * 0.5) * (isSprint ? 0.028 : 0.015) * motionScale : 0;
      const dipY = (-this.landImpulse * 0.12 + this.jumpImpulse * 0.045) * motionScale;
      const eyeY = this.playerState.y + 1.58 + bobY + dipY;

      const rightX = Math.cos(this.look.yaw);
      const rightZ = -Math.sin(this.look.yaw);
      this.camera.position.set(
        this.playerState.x + rightX * bobSide,
        eyeY,
        this.playerState.z + rightZ * bobSide
      );

      if (this.shakeTrauma > 0.01) {
        const amt = this.shakeTrauma * this.shakeTrauma * (reduced ? 0.08 : 0.22);
        this.camera.position.x += (Math.random() - 0.5) * amt;
        this.camera.position.y += (Math.random() - 0.5) * amt;
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.15);
      }

      const cosP = Math.cos(this.fpPitch);
      const fwdX = -Math.sin(this.look.yaw) * cosP;
      const fwdY = Math.sin(this.fpPitch);
      const fwdZ = -Math.cos(this.look.yaw) * cosP;
      this._lookTarget.set(
        this.camera.position.x + fwdX * 10,
        this.camera.position.y + fwdY * 10,
        this.camera.position.z + fwdZ * 10
      );
      this.camera.lookAt(this._lookTarget);

      // Very gentle stride roll tilt
      const targetRoll = moving ? Math.sin(this.playerState.walkPhase) * (isSprint ? 0.018 : 0.009) * motionScale : 0;
      this.fpRoll = THREE.MathUtils.damp(this.fpRoll, targetRoll, 10, dt);
      this.camera.rotateZ(this.fpRoll);
      return;
    }

    // Third-Person Orbit View — smoother follow lag & balanced framing FOV (56°)
    this.hero.root.visible = true;
    const isSprintThird = this.playerState.state === 'sprint';
    const thirdFov = isSprintThird ? 59 : 56;
    this.curCamFov = THREE.MathUtils.damp(this.curCamFov, thirdFov, 5.0, dt);
    if (Math.abs(this.camera.fov - this.curCamFov) > 0.02) {
      this.camera.fov = this.curCamFov;
      this.camera.updateProjectionMatrix();
    }

    const hSin = Math.sin(this.playerState.yaw);
    const hCos = Math.cos(this.playerState.yaw);

    const cosP = Math.cos(this.look.pitch);
    const sinP = Math.sin(this.look.pitch);
    const offsetX = Math.sin(this.look.yaw) * cosP * this.cameraDistance;
    const offsetZ = Math.cos(this.look.yaw) * cosP * this.cameraDistance;
    const offsetY = sinP * this.cameraDistance + 1.65;

    const lead = isSprintThird ? 0.55 : this.playerState.state === 'walk' ? 0.25 : 0;
    this._camGoal.set(
      this.playerState.x + offsetX,
      Math.max(getVillageHeight(this.playerState.x + offsetX, this.playerState.z + offsetZ) + 1.2, this.playerState.y + offsetY),
      this.playerState.z + offsetZ
    );
    this._lookTarget.set(
      this.playerState.x + hSin * lead,
      this.playerState.y + 1.38,
      this.playerState.z + hCos * lead
    );

    // Softer exponential follow damping gives cinematic camera lag when rotating/running
    const k = 1 - Math.exp(-7.4 * dt);
    this.camera.position.lerp(this._camGoal, k);

    if (this.shakeTrauma > 0.01) {
      const amt = this.shakeTrauma * this.shakeTrauma * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * amt;
      this.camera.position.y += (Math.random() - 0.5) * amt;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.15);
    }

    this.camera.lookAt(this._lookTarget);
  }

  private updateFirstPersonHands(dt: number): void {
    if (this.cameraMode !== 'first' || this.syncParams.mode === 'title') return;

    // Swap sleeve & hand proportions according to active witness in memory!
    let profile: HandCharacterId = 'hero';
    if (this.syncParams.mode === 'memory' && this.syncParams.activeWitness) {
      profile = this.syncParams.activeWitness;
    }
    this.fpHands.setProfile(profile);

    // Hands default to empty ('none'); show right-hand prop ONLY when explicitly equipped by player
    const held: HeldPropKind = this.syncParams.equippedProp ?? 'none';
    const tremble = this.syncParams.mode === 'memory' && this.syncParams.activeWitness === 'ba_sau' ? 0.85 : 0;
    this.fpHands.setHeldProp(held);

    // Tint viewmodel lighting gently to match rainy-dusk / storm / morning world
    const preset = TIME_PRESETS[this.syncParams.timeOfDay];
    const warmGlow = this.syncParams.timeOfDay === 'storm' || this.syncParams.timeOfDay === 'dusk' ? 1.0 : this.syncParams.timeOfDay === 'afternoon' ? 0.65 : 0.25;
    this.fpHands.setWeatherTint(preset.hemiSky, preset.hemiGround, preset.dirColor, preset.dirInt, warmGlow);

    // Compute frame-to-frame camera rotation deltas for smooth lag sway
    const rawYawDiff = Math.atan2(Math.sin(this.look.yaw - this.prevLookYaw), Math.cos(this.look.yaw - this.prevLookYaw));
    const yawDelta = rawYawDiff / Math.max(0.008, dt * 60);
    const pitchDelta = (this.fpPitch - this.prevFpPitch) / Math.max(0.008, dt * 60);
    this.prevLookYaw = this.look.yaw;
    this.prevFpPitch = this.fpPitch;

    const carrying = this.syncParams.mode === 'final_chapter' && Boolean(this.syncParams.followingEvacId);

    this.fpHands.update({
      dt,
      elapsed: this.elapsed,
      moveState: this.playerState.state,
      walkPhase: this.playerState.walkPhase,
      yawDelta,
      pitchDelta,
      landImpulse: this.landImpulse,
      jumpImpulse: this.jumpImpulse,
      rainOpacity: this.rainMat.opacity,
      carrying,
      reducedMotion: Boolean(this.syncParams.reducedCameraMotion),
      tremble,
    });
  }

  private updateNearbyPrompt(): void {
    const px = this.playerState.x;
    const pz = this.playerState.z;
    const isFp = this.cameraMode === 'first' && this.syncParams.mode !== 'title';

    const rayOrigin = this._camGoal.copy(this.camera.position);
    const rayDir = this._lookTarget;
    if (isFp) {
      this.camera.getWorldDirection(rayDir);
    }

    let best: { score: number; prompt: NearbyPrompt; aimed: boolean } | null = null;
    const consider = (tx: number, tyOffset: number, tz: number, maxD: number, radius: number, prompt: NearbyPrompt) => {
      const distXZ = Math.hypot(px - tx, pz - tz);
      if (isFp) {
        const reach = maxD + 1.4;
        if (distXZ > reach) return;
        const ty = getVillageHeight(tx, tz) + tyOffset;
        const vx = tx - rayOrigin.x;
        const vy = ty - rayOrigin.y;
        const vz = tz - rayOrigin.z;
        const proj = vx * rayDir.x + vy * rayDir.y + vz * rayDir.z;
        if (proj < 0.25 || proj > reach + 0.6) return;
        const perpSq = Math.max(0, vx * vx + vy * vy + vz * vz - proj * proj);
        const perp = Math.sqrt(perpSq);
        if (perp <= radius) {
          // Prefer exact crosshair alignment over sheer proximity
          const score = perp * 2.4 + proj * 0.22;
          if (!best || score < best.score) {
            best = { score, prompt, aimed: true };
          }
        }
        return;
      }

      if (distXZ <= maxD && (!best || distXZ < best.score)) {
        best = { score: distXZ, prompt, aimed: false };
      }
    };

    if (this.syncParams.mode === 'present' || this.syncParams.mode === 'post_storm') {
      for (const npc of VILLAGE_NPCS) {
        const entry = this.npcRigs.get(npc.id);
        if (!entry) continue;
        consider(entry.curX, 1.15 * npc.scale, entry.curZ, 3.8, 0.92, {
          kind: 'npc',
          id: npc.id,
          label: `Nói chuyện với ${npc.name}`,
          keyHint: 'E',
        });
      }
      for (const clue of HAZARD_CLUES) {
        if (this.syncParams.collectedClues.includes(clue.id)) continue;
        consider(clue.x, 0.85, clue.z, 3.0, 0.82, {
          kind: 'clue',
          id: clue.id,
          label: `Ghi chép: ${clue.label}`,
          keyHint: 'E',
        });
      }
      for (const site of CONSEQUENCE_SITES) {
        consider(site.x, 1.1, site.z, 3.4, 1.05, {
          kind: 'consequence',
          id: site.id,
          label: `Xem hậu quả: ${site.title}`,
          keyHint: 'E',
        });
      }
      for (const site of SOLUTION_SITES) {
        const applied = this.syncParams.appliedSolutions.includes(site.id);
        consider(site.x, 1.1, site.z, 3.4, 1.05, {
          kind: 'solution',
          id: site.id,
          label: applied ? `Đã áp dụng: ${site.title}` : `Giải pháp: ${site.title}`,
          keyHint: 'E',
        });
      }
      if (this.syncParams.mode === 'present') {
        for (const def of PREP_TASK_DEFS) {
          const rec = this.syncParams.prepTasks?.[def.id];
          if (!rec || (rec.status !== 'available' && rec.status !== 'in_progress')) continue;
          consider(def.x, 1.25, def.z, 4.0, 1.2, {
            kind: 'prep_task',
            id: def.id,
            label: rec.partialWet ? `${def.actionLabel} (Ướt)` : def.actionLabel,
            keyHint: 'E',
          });
        }
        if (this.syncParams.activeEvent) {
          const evDef = SUDDEN_EVENTS.find((e) => e.kind === this.syncParams.activeEvent!.kind);
          if (evDef) {
            consider(evDef.x, 1.4, evDef.z, 4.8, 1.35, {
              kind: 'sudden_event',
              id: evDef.kind,
              label: `Xử lý gấp: ${evDef.title}`,
              keyHint: 'E',
            });
          }
        }
      }
    } else if (this.syncParams.mode === 'memory' && this.syncParams.activeWitness) {
      const scenario = MEMORY_SCENARIOS[this.syncParams.activeWitness];
      for (const cs of scenario.clueSpots) {
        if (this.syncParams.inspectedMemoryClues.includes(cs.id)) continue;
        consider(cs.x, 0.65, cs.z, 3.6, 1.1, {
          kind: 'memory_clue',
          id: cs.id,
          label: `Kiểm tra: ${cs.label}`,
          keyHint: 'E',
        });
      }
    } else if (this.syncParams.mode === 'final_chapter') {
      for (const s of FINAL_DANGER_SIGNS) {
        if (this.syncParams.spottedFinalSigns.includes(s.id)) continue;
        consider(s.x, 1.25, s.z, 4.0, 1.15, {
          kind: 'final_sign',
          id: s.id,
          label: `Xác nhận: ${s.label}`,
          keyHint: 'E',
        });
      }
      if (!this.syncParams.alarmActivated) {
        consider(LOUDSPEAKER_POINT.x, 1.35, LOUDSPEAKER_POINT.z, 4.2, 1.1, {
          kind: 'alarm',
          id: 'loudspeaker',
          label: 'Bật loa cảnh báo sơ tán toàn bản!',
          keyHint: 'E',
        });
      }
      if (this.syncParams.alarmActivated && !this.syncParams.followingEvacId) {
        for (const p of FINAL_EVACUATION_PEOPLE) {
          if (this.syncParams.evacuatedIds.includes(p.id)) continue;
          const entry = this.npcRigs.get(p.id);
          if (!entry) continue;
          consider(entry.curX, 1.1, entry.curZ, 3.8, 0.95, {
            kind: 'npc',
            id: p.id,
            label: `Dẫn ${p.name} sơ tán`,
            keyHint: 'E',
          });
        }
      }
    }

    this.latestPrompt = best ? (best as { prompt: NearbyPrompt }).prompt : null;
    this.crosshairFocused = best ? (best as { aimed: boolean }).aimed : false;
  }

  private projectToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    this._vec.set(x, y, z).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: (this._vec.x * 0.5 + 0.5) * w,
      y: (-this._vec.y * 0.5 + 0.5) * h,
      visible: this._vec.z < 1 && this._vec.z > -1,
    };
  }

  private emitTelemetry(): void {
    if (!this.callbacks.onTelemetry) return;
    const markers: ProjectedMarker[] = [];

    if (this.syncParams.mode === 'present' || this.syncParams.mode === 'post_storm') {
      for (const npc of VILLAGE_NPCS) {
        const entry = this.npcRigs.get(npc.id);
        if (!entry || !entry.rig.root.visible) continue;
        const dist = Math.hypot(this.playerState.x - entry.curX, this.playerState.z - entry.curZ);
        const isTracked = this.syncParams.trackedWitnessId === npc.id;
        if (!isTracked && dist > 18) continue;
        if (isTracked && dist > 80) continue;
        const p = this.projectToScreen(entry.curX, getVillageHeight(entry.curX, entry.curZ) + 2.38 * npc.scale, entry.curZ);
        if (p.visible) {
          const done = npc.isWitness && Boolean(this.syncParams.completedMemories[npc.id as WitnessId]);
          const fade = isTracked ? 1 : dist <= 9 ? 1 : Math.max(0.18, 1 - (dist - 9) / 9);
          markers.push({
            id: npc.id,
            label: isTracked ? `${npc.name} · ${Math.round(dist)}m` : npc.name,
            x: p.x,
            y: p.y,
            opacity: fade,
            completed: done,
            color: isTracked ? '#fde047' : done ? '#4ade80' : npc.isWitness ? '#facc15' : '#7dd3fc',
            kind: 'npc',
          });
        }
      }
      for (const site of CONSEQUENCE_SITES) {
        const dist = Math.hypot(this.playerState.x - site.x, this.playerState.z - site.z);
        if (dist > 22) continue;
        const p = this.projectToScreen(site.x, getVillageHeight(site.x, site.z) + 2.2, site.z);
        if (p.visible) {
          const done = this.syncParams.inspectedConsequences.includes(site.id);
          markers.push({
            id: site.id,
            label: site.category,
            subLabel: done ? 'Đã ghi nhận' : 'Hậu quả',
            x: p.x,
            y: p.y,
            color: done ? '#fca5a5' : '#f87171',
            kind: 'consequence',
          });
        }
      }
      for (const site of SOLUTION_SITES) {
        const dist = Math.hypot(this.playerState.x - site.x, this.playerState.z - site.z);
        if (dist > 22) continue;
        const p = this.projectToScreen(site.x, getVillageHeight(site.x, site.z) + 2.2, site.z);
        if (p.visible) {
          const applied = this.syncParams.appliedSolutions.includes(site.id);
          markers.push({
            id: site.id,
            label: site.category,
            subLabel: applied ? 'Đã triển khai' : 'Giải pháp',
            x: p.x,
            y: p.y,
            color: applied ? '#86efac' : '#4ade80',
            kind: 'solution',
          });
        }
      }
      if (this.syncParams.mode === 'present') {
        for (const def of PREP_TASK_DEFS) {
          const rec = this.syncParams.prepTasks?.[def.id];
          if (!rec || (rec.status !== 'available' && rec.status !== 'in_progress')) continue;
          const dist = Math.hypot(this.playerState.x - def.x, this.playerState.z - def.z);
          if (dist > 28) continue;
          const p = this.projectToScreen(def.x, getVillageHeight(def.x, def.z) + 2.15, def.z);
          if (p.visible) {
            const isBroadZone = def.id === 'stream_watch' || def.id === 'crack_survey';
            markers.push({
              id: `prep_${def.id}`,
              label: isBroadZone ? `Khu vực: ${def.shortLabel}` : def.shortLabel,
              subLabel: rec.status === 'in_progress' ? 'Đang dở' : def.isWarningLink ? 'Cảnh báo' : 'Chuẩn bị',
              x: p.x,
              y: p.y,
              color: rec.partialWet ? '#38bdf8' : def.isWarningLink ? '#facc15' : '#2dd4bf',
              kind: 'prep_task',
            });
          }
        }
        if (this.syncParams.activeEvent) {
          const evDef = SUDDEN_EVENTS.find((e) => e.kind === this.syncParams.activeEvent!.kind);
          if (evDef) {
            const p = this.projectToScreen(evDef.x, getVillageHeight(evDef.x, evDef.z) + 2.7, evDef.z);
            if (p.visible) {
              markers.push({
                id: `event_${evDef.kind}`,
                label: evDef.title,
                subLabel: `${Math.ceil(this.syncParams.activeEvent.remainingSec)}s`,
                x: p.x,
                y: p.y,
                color: '#ef4444',
                kind: 'sudden_event',
              });
            }
          }
        }
      }
    } else if (this.syncParams.mode === 'memory' && this.syncParams.activeWitness) {
      for (const cs of MEMORY_SCENARIOS[this.syncParams.activeWitness].clueSpots) {
        if (this.syncParams.inspectedMemoryClues.includes(cs.id)) continue;
        const p = this.projectToScreen(cs.x, getVillageHeight(cs.x, cs.z) + 1.6, cs.z);
        if (p.visible) {
          markers.push({ id: cs.id, label: cs.label, x: p.x, y: p.y, color: '#ef4444', kind: 'memory_clue' });
        }
      }
    } else if (this.syncParams.mode === 'final_chapter') {
      for (const s of FINAL_DANGER_SIGNS) {
        if (this.syncParams.spottedFinalSigns.includes(s.id)) continue;
        const p = this.projectToScreen(s.x, getVillageHeight(s.x, s.z) + 2.6, s.z);
        if (p.visible) {
          markers.push({ id: s.id, label: s.label, x: p.x, y: p.y, color: '#f97316', kind: 'final_sign' });
        }
      }
    }

    const npcPositions = VILLAGE_NPCS.map((n) => {
      const e = this.npcRigs.get(n.id);
      return {
        id: n.id,
        x: e ? e.curX : n.x,
        z: e ? e.curZ : n.z,
        isWitness: n.isWitness,
        completed: n.isWitness ? Boolean(this.syncParams.completedMemories[n.id as WitnessId]) : false,
      };
    });

    this.callbacks.onTelemetry({
      playerX: this.playerState.x,
      playerZ: this.playerState.z,
      playerYaw: this.playerState.yaw,
      cameraYaw: this.look.yaw,
      cameraMode: this.cameraMode,
      pointerLocked: this.isPointerLocked,
      crosshairFocused: this.crosshairFocused,
      state: this.playerState.state,
      nearbyPrompt: this.latestPrompt,
      markers,
      npcPositions,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.keyboard.dispose();
    this.exitFpPointerLock();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('wheel', this.onWheel);
    this.textures.disposeAll();
    this.lushGroundTex?.dispose();
    this.foamCleanTex?.dispose();
    this.foamMudTex?.dispose();
    this.fpHands.dispose();
    this.memoryVignettes.dispose();
    this.weatherFx.dispose();
    this.nightDetails?.dispose();
    this.composer?.dispose();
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
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
