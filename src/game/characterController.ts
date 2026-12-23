// Pure 3D Character Controller following SKILL_b425eccc.md guidelines:
// - Uses KeyboardEvent.code (immune to Vietnamese Telex/VNI IME & Caps Lock)
// - Clears held keys on window blur / document hidden
// - Normalizes diagonal input
// - Projects movement along camera yaw on XZ plane
// - Frame-rate independent exponential damping
// - Safe dt clamping
// - Uphill/mud terrain speed modulation
// - Axis-separated AABB wall-sliding + circle push-out + corner unstuck passes
// - Heightmap grounding with jump & coyote time
// - Clear actor state machine & LookGlide camera smoothing

export const PLAYER_RADIUS_M = 0.34;
export const WALK_SPEED_MPS = 4.2;
export const SPRINT_SPEED_MPS = 7.4; // ~1.76× walk
export const MUD_WALK_SPEED_MPS = 3.2;
export const GRAVITY_MPS2 = 18.0;
export const JUMP_VELOCITY_MPS = 6.2;
export const COYOTE_TIME_S = 0.10;

export type CharacterState = 'idle' | 'walk' | 'sprint' | 'airborne' | 'frozen';

export interface AabbObstacle {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
}

export interface CircleObstacle {
  id: string;
  x: number;
  z: number;
  r: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ControllerInput {
  moveFwd: number;   // [-1, 1]
  moveRight: number; // [-1, 1]
  sprint: boolean;
  jumpPressed: boolean;
}

export interface CharacterPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  yaw: number;
  grounded: boolean;
  coyoteTimer: number;
  state: CharacterState;
  walkPhase: number;
  distanceMoved: number;
}

export interface WorldCollisionData {
  aabbs: AabbObstacle[];
  circles: CircleObstacle[];
  bounds: WorldBounds;
  getGroundHeight: (x: number, z: number) => number;
  isMudOrWater?: (x: number, z: number) => boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function damp(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function dampAngleShortest(cur: number, target: number, lambda: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
  return cur + diff * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

export function createInitialCharacterState(x: number, z: number, y: number, yaw = Math.PI): CharacterPhysicsState {
  return {
    x,
    y,
    z,
    vx: 0,
    vz: 0,
    vy: 0,
    yaw,
    grounded: true,
    coyoteTimer: COYOTE_TIME_S,
    state: 'idle',
    walkPhase: 0,
    distanceMoved: 0,
  };
}

/**
 * Resolve X axis movement against AABB obstacles while holding Z fixed
 * so character glides smoothly along walls.
 */
export function resolveAabbAxisX(
  nextX: number,
  curZ: number,
  radius: number,
  aabbs: AabbObstacle[]
): number {
  let x = nextX;
  for (let i = 0; i < aabbs.length; i++) {
    const b = aabbs[i];
    if (curZ + radius > b.minZ && curZ - radius < b.maxZ) {
      if (x + radius > b.minX && x - radius < b.maxX) {
        const pushLeft = b.minX - radius;
        const pushRight = b.maxX + radius;
        x = Math.abs(x - pushLeft) < Math.abs(x - pushRight) ? pushLeft : pushRight;
      }
    }
  }
  return x;
}

/**
 * Resolve Z axis movement against AABB obstacles using resolved X.
 */
export function resolveAabbAxisZ(
  resolvedX: number,
  nextZ: number,
  radius: number,
  aabbs: AabbObstacle[]
): number {
  let z = nextZ;
  for (let i = 0; i < aabbs.length; i++) {
    const b = aabbs[i];
    if (resolvedX + radius > b.minX && resolvedX - radius < b.maxX) {
      if (z + radius > b.minZ && z - radius < b.maxZ) {
        const pushFront = b.minZ - radius;
        const pushBack = b.maxZ + radius;
        z = Math.abs(z - pushFront) < Math.abs(z - pushBack) ? pushFront : pushBack;
      }
    }
  }
  return z;
}

/**
 * Multi-pass unstuck helper when circular push-out nudges into an AABB corner.
 */
export function pushOutOfObstacles(
  px: number,
  pz: number,
  radius: number,
  aabbs: AabbObstacle[],
  circles: CircleObstacle[],
  maxPasses = 2
): { x: number; z: number } {
  let x = px;
  let z = pz;

  for (let pass = 0; pass < maxPasses; pass++) {
    // Push out of circles
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const distSq = dx * dx + dz * dz;
      const minDist = radius + c.r;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = minDist - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          x += minDist;
        }
      }
    }

    // Push out of AABBs (shallowest axis)
    for (let i = 0; i < aabbs.length; i++) {
      const b = aabbs[i];
      const nearX = clamp(x, b.minX, b.maxX);
      const nearZ = clamp(z, b.minZ, b.maxZ);
      const dx = x - nearX;
      const dz = z - nearZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          const dMinX = Math.abs(x - b.minX);
          const dMaxX = Math.abs(b.maxX - x);
          const dMinZ = Math.abs(z - b.minZ);
          const dMaxZ = Math.abs(b.maxZ - z);
          const m = Math.min(dMinX, dMaxX, dMinZ, dMaxZ);
          if (m === dMinX) x = b.minX - radius;
          else if (m === dMaxX) x = b.maxX + radius;
          else if (m === dMinZ) z = b.minZ - radius;
          else z = b.maxZ + radius;
        }
      }
    }
  }

  return { x, z };
}

/**
 * Step character physics safely using camera yaw, terrain heightmap & collision.
 */
export function stepCharacterController(
  state: CharacterPhysicsState,
  input: ControllerInput,
  cameraYaw: number,
  rawDt: number,
  world: WorldCollisionData,
  options: {
    frozen?: boolean;
    stormSlowdown?: boolean;
    speedBonus?: number;
  } = {}
): CharacterPhysicsState {
  const dt = clamp(rawDt, 0.0001, 0.05);

  if (options.frozen) {
    return {
      ...state,
      vx: 0,
      vz: 0,
      state: 'frozen',
    };
  }

  // Normalize diagonal input so W+D is never 1.41× faster
  const rawLen = Math.hypot(input.moveFwd, input.moveRight);
  const nFwd = rawLen > 0 ? clamp(input.moveFwd / Math.max(1, rawLen), -1, 1) : 0;
  const nRight = rawLen > 0 ? clamp(input.moveRight / Math.max(1, rawLen), -1, 1) : 0;
  const moveMag = Math.min(1, rawLen);

  // Project onto XZ plane based on Three.js camera yaw (forward = -Z at yaw = 0)
  const sinY = Math.sin(cameraYaw);
  const cosY = Math.cos(cameraYaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  const dirX = fwdX * nFwd + rightX * nRight;
  const dirZ = fwdZ * nFwd + rightZ * nRight;

  // Slope check ahead for realistic uphill resistance
  const curGround = world.getGroundHeight(state.x, state.z);
  let uphillFactor = 1.0;
  if (moveMag > 0.01) {
    const sampleDist = 0.65;
    const aheadGround = world.getGroundHeight(state.x + dirX * sampleDist, state.z + dirZ * sampleDist);
    const slopeAhead = (aheadGround - curGround) / sampleDist;
    if (slopeAhead > 0) {
      uphillFactor = clamp(1 - slopeAhead * 0.68, 0.45, 1.0);
    } else if (slopeAhead < -0.1) {
      uphillFactor = clamp(1 - slopeAhead * 0.14, 1.0, 1.12);
    }
  }

  const inMud = world.isMudOrWater ? world.isMudOrWater(state.x, state.z) : false;
  const baseWalk = options.stormSlowdown || inMud ? MUD_WALK_SPEED_MPS : WALK_SPEED_MPS;
  const baseSprint = options.stormSlowdown || inMud ? SPRINT_SPEED_MPS * 0.82 : SPRINT_SPEED_MPS;
  const bonus = options.speedBonus ?? 1.0;
  const maxSpeed = (input.sprint ? baseSprint : baseWalk) * uphillFactor * bonus;

  const targetVx = dirX * maxSpeed;
  const targetVz = dirZ * maxSpeed;

  const accelLambda = moveMag > 0.01 ? 14 : 16;
  const vx = damp(state.vx, targetVx, accelLambda, dt);
  const vz = damp(state.vz, targetVz, accelLambda, dt);

  const dx = vx * dt;
  const dz = vz * dt;

  // Axis-separated AABB wall-sliding
  const xAfterAabb = resolveAabbAxisX(state.x + dx, state.z, PLAYER_RADIUS_M, world.aabbs);
  const zAfterAabb = resolveAabbAxisZ(xAfterAabb, state.z + dz, PLAYER_RADIUS_M, world.aabbs);

  // Circle push-out & multi-pass corner unstuck
  const unstuck = pushOutOfObstacles(
    xAfterAabb,
    zAfterAabb,
    PLAYER_RADIUS_M,
    world.aabbs,
    world.circles,
    2
  );

  // Final world bounds clamp
  const x = clamp(unstuck.x, world.bounds.minX + PLAYER_RADIUS_M, world.bounds.maxX - PLAYER_RADIUS_M);
  const z = clamp(unstuck.z, world.bounds.minZ + PLAYER_RADIUS_M, world.bounds.maxZ - PLAYER_RADIUS_M);

  // Vertical grounding, coyote time & jump
  const groundY = world.getGroundHeight(x, z);
  let y = state.y;
  let vy = state.vy;
  let grounded = state.grounded;
  let coyoteTimer = grounded ? COYOTE_TIME_S : Math.max(0, state.coyoteTimer - dt);

  if (input.jumpPressed && coyoteTimer > 0) {
    vy = JUMP_VELOCITY_MPS;
    grounded = false;
    coyoteTimer = 0;
  }

  if (grounded) {
    // Smoothly hug terrain heightmap when walking across slopes/ramps/bridges
    y = damp(y, groundY, 18, dt);
    if (y - groundY > 0.35 && vy <= 0) {
      grounded = false;
    } else {
      vy = 0;
    }
  } else {
    vy -= GRAVITY_MPS2 * dt;
    y += vy * dt;
    if (y <= groundY) {
      y = groundY;
      vy = 0;
      grounded = true;
      coyoteTimer = COYOTE_TIME_S;
    }
  }

  // Smooth shortest-angle body rotation only while moving
  const horizSpeed = Math.hypot(x - state.x, z - state.z) / dt;
  let yaw = state.yaw;
  if (moveMag > 0.05) {
    const targetYaw = Math.atan2(dirX, dirZ);
    yaw = dampAngleShortest(yaw, targetYaw, 14, dt);
  }

  // Walk cycle phase scaled to speed
  const walkPhase =
    horizSpeed > 0.25 ? state.walkPhase + horizSpeed * dt * 2.55 : state.walkPhase;

  let nextState: CharacterState = 'idle';
  if (!grounded && y > groundY + 0.18) {
    nextState = 'airborne';
  } else if (horizSpeed > 0.35) {
    nextState = input.sprint && moveMag > 0.2 ? 'sprint' : 'walk';
  }

  return {
    x,
    y,
    z,
    vx,
    vz,
    vy,
    yaw,
    grounded,
    coyoteTimer,
    state: nextState,
    walkPhase,
    distanceMoved: state.distanceMoved + Math.hypot(x - state.x, z - state.z),
  };
}

/**
 * Keyboard manager using KeyboardEvent.code with automatic blur/visibility clearing.
 */
export class SafeKeyboardInput {
  private pressed = new Set<string>();
  private jumpQueued = false;
  private onInteract?: () => void;
  private onJournal?: () => void;
  private onInventory?: () => void;
  private onMute?: () => void;
  private onCameraToggle?: () => void;

  constructor(callbacks?: {
    onInteract?: () => void;
    onJournal?: () => void;
    onInventory?: () => void;
    onMute?: () => void;
    onCameraToggle?: () => void;
  }) {
    this.onInteract = callbacks?.onInteract;
    this.onJournal = callbacks?.onJournal;
    this.onInventory = callbacks?.onInventory;
    this.onMute = callbacks?.onMute;
    this.onCameraToggle = callbacks?.onCameraToggle;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  public setCallbacks(callbacks: {
    onInteract?: () => void;
    onJournal?: () => void;
    onInventory?: () => void;
    onMute?: () => void;
    onCameraToggle?: () => void;
  }): void {
    this.onInteract = callbacks.onInteract;
    this.onJournal = callbacks.onJournal;
    this.onInventory = callbacks.onInventory;
    this.onMute = callbacks.onMute;
    this.onCameraToggle = callbacks.onCameraToggle;
  }

  private isTyping(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.isTyping(e.target)) return;

    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.code === 'Space') {
        this.jumpQueued = true;
      } else if (e.code === 'KeyE') {
        this.onInteract?.();
      } else if (e.code === 'KeyJ') {
        this.onJournal?.();
      } else if (e.code === 'KeyI' || e.code === 'KeyB') {
        this.onInventory?.();
      } else if (e.code === 'KeyM') {
        this.onMute?.();
      } else if (e.code === 'KeyV') {
        this.onCameraToggle?.();
      }
    }

    this.pressed.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.pressed.delete(e.code);
  };

  private handleBlur = (): void => {
    this.pressed.clear();
    this.jumpQueued = false;
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.pressed.clear();
      this.jumpQueued = false;
    }
  };

  public clear(): void {
    this.pressed.clear();
    this.jumpQueued = false;
  }

  public sample(): ControllerInput {
    const fwd =
      (this.pressed.has('KeyW') || this.pressed.has('ArrowUp') ? 1 : 0) -
      (this.pressed.has('KeyS') || this.pressed.has('ArrowDown') ? 1 : 0);
    const right =
      (this.pressed.has('KeyD') || this.pressed.has('ArrowRight') ? 1 : 0) -
      (this.pressed.has('KeyA') || this.pressed.has('ArrowLeft') ? 1 : 0);
    const sprint = this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
    const jumpPressed = this.jumpQueued;
    this.jumpQueued = false;
    return { moveFwd: fwd, moveRight: right, sprint, jumpPressed };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }
}

/**
 * LookGlide camera yaw/pitch smoother with inertial glide.
 */
export class LookGlide {
  public yaw: number;
  public pitch: number;
  private targetYaw: number;
  private targetPitch: number;
  private minPitch: number;
  private maxPitch: number;

  constructor(initialYaw = 0, initialPitch = 0.42, minPitch = 0.14, maxPitch = 1.18) {
    this.yaw = initialYaw;
    this.pitch = initialPitch;
    this.targetYaw = initialYaw;
    this.targetPitch = initialPitch;
    this.minPitch = minPitch;
    this.maxPitch = maxPitch;
  }

  public addDelta(dYaw: number, dPitch: number): void {
    this.targetYaw += dYaw;
    this.targetPitch = clamp(this.targetPitch + dPitch, this.minPitch, this.maxPitch);
  }

  public setImmediate(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.targetYaw = yaw;
    this.pitch = clamp(pitch, this.minPitch, this.maxPitch);
    this.targetPitch = this.pitch;
  }

  public setTarget(yaw: number, pitch: number): void {
    this.targetYaw = yaw;
    this.targetPitch = clamp(pitch, this.minPitch, this.maxPitch);
  }

  public update(dt: number): void {
    this.yaw = dampAngleShortest(this.yaw, this.targetYaw, 14, dt);
    this.pitch = damp(this.pitch, this.targetPitch, 14, dt);
  }
}
