import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceMission,
  applySafetyDelta,
  clampSafety,
  createInitialGameState,
  getSafetyBadgeTitle,
  getSafetyLabel,
} from './gameState';

test('safety score clamps strictly between 0 and 100', () => {
  assert.equal(clampSafety(120), 100);
  assert.equal(clampSafety(-15), 0);
  assert.equal(applySafetyDelta(85, -10), 75);
  assert.equal(applySafetyDelta(5, -20), 0);
});

test('mission progression advances sequentially from 1 to 5 and enters victory', () => {
  let state = createInitialGameState('playing');
  assert.equal(state.missionId, 1);
  assert.equal(state.slopeMode, 'landslide');
  assert.equal(state.landslideTriggered, false);

  state = advanceMission(state); // completes 1 -> moves to 2
  assert.equal(state.missionId, 2);
  assert.equal(state.landslideTriggered, true);

  state = advanceMission(state); // completes 2 -> moves to 3
  assert.equal(state.missionId, 3);

  state = advanceMission(state); // completes 3 -> moves to 4
  assert.equal(state.missionId, 4);
  assert.equal(state.barrierDeployed, true);

  state = advanceMission(state); // completes 4 -> moves to 5
  assert.equal(state.missionId, 5);
  assert.equal(state.cordonDeployed, true);

  state = advanceMission(state); // completes 5 -> victory & reinforced slope
  assert.equal(state.phase, 'victory');
  assert.equal(state.slopeMode, 'reinforced');
  assert.deepEqual(state.completedMissions, [1, 2, 3, 4, 5]);
});

test('safety labels and badge titles map cleanly to ranges', () => {
  assert.equal(getSafetyLabel(90), 'An toàn tốt');
  assert.equal(getSafetyLabel(65), 'Cần cẩn trọng');
  assert.equal(getSafetyLabel(30), 'Nguy hiểm cao');
  assert.equal(getSafetyBadgeTitle(95), 'Chỉ Huy An Toàn Xuất Sắc');
  assert.equal(getSafetyBadgeTitle(75), 'Chiến Binh An Toàn Đèo Cao Xứ Lạng');
});
