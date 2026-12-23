import assert from 'node:assert/strict';
import {
  PLAYER_RADIUS_M,
  createInitialCharacterState,
  dampAngleShortest,
  stepCharacterController,
  type WorldCollisionData,
} from './characterController.ts';
import {
  completeActiveMemory,
  computeFinalSummary,
  createDefaultGameState,
  createInitialFinalChapter,
  startMemoryState,
} from './openWorldState.ts';

const flatWorld: WorldCollisionData = {
  aabbs: [{ id: 'wall', minX: 6, maxX: 8, minZ: -10, maxZ: 10 }],
  circles: [{ id: 'tree', x: -3, z: 0, r: 0.5 }],
  bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
  getGroundHeight: () => 0,
};

// 1. Diagonal speed equals cardinal speed
let straight = createInitialCharacterState(0, 0, 0, Math.PI);
let diag = createInitialCharacterState(0, 0, 0, Math.PI);
for (let i = 0; i < 30; i++) {
  straight = stepCharacterController(straight, { moveFwd: 1, moveRight: 0, sprint: false, jumpPressed: false }, 0, 0.03, flatWorld);
  diag = stepCharacterController(diag, { moveFwd: 1, moveRight: 1, sprint: false, jumpPressed: false }, 0, 0.03, flatWorld);
}
const ratio = diag.distanceMoved / straight.distanceMoved;
assert.ok(Math.abs(ratio - 1) < 0.02, `Diagonal speed ratio should be ~1.0, got ${ratio}`);

// 2. Axis-separated wall sliding prevents walking through AABB while allowing Z glide
let slider = createInitialCharacterState(5.5, 0, 0, Math.PI);
for (let i = 0; i < 40; i++) {
  slider = stepCharacterController(slider, { moveFwd: 1, moveRight: 1, sprint: true, jumpPressed: false }, 0, 0.03, flatWorld);
}
assert.ok(slider.x <= 6 - PLAYER_RADIUS_M + 0.01, `Player penetrated AABB wall: x=${slider.x}`);
assert.ok(slider.z < -1.0, `Player failed to slide smoothly along wall Z: z=${slider.z}`);

// 3. Frozen state resets horizontal velocity immediately
const frozen = stepCharacterController(straight, { moveFwd: 1, moveRight: 1, sprint: true, jumpPressed: true }, 0, 0.03, flatWorld, { frozen: true });
assert.equal(frozen.vx, 0);
assert.equal(frozen.vz, 0);
assert.equal(frozen.state, 'frozen');

// 4. Shortest angle damping crosses +-PI smoothly
const wrapped = dampAngleShortest(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.05);
assert.ok(Math.abs(wrapped) > 2.9, `Expected shortest-arc wrap near +-PI, got ${wrapped}`);

// 5. Memory enter/complete saves present pose & rewards item
let state = createDefaultGameState('present');
state = startMemoryState(state, 'ba_sau', { x: 10.5, z: -4.8, yaw: 0.4 });
assert.equal(state.mode, 'memory_intro');
assert.equal(state.savedPresentPose.x, 10.5);
state = completeActiveMemory(state);
assert.equal(state.completedMemories.ba_sau?.completed, true);
assert.ok(state.inventory.includes('den_pin'));

// 6. Final chapter 3-star calculation
const fc = createInitialFinalChapter();
fc.alarmActivated = true;
fc.evacuatedIds = ['ba_sau', 'be_lan', 'bac_lam', 'anh_tai'];
fc.rescueOrderScore = 1;
fc.elapsedSec = 82;
const summary = computeFinalSummary(fc, state);
assert.equal(summary.stars, 3);

console.log('All characterController & openWorldState checks passed!');
