import type { MissionId } from './missions';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'explore';

export type SlopeVisualMode = 'landslide' | 'reinforced';

export interface GameStateSnapshot {
  phase: GamePhase;
  missionId: MissionId;
  safety: number;
  slopeMode: SlopeVisualMode;
  landslideTriggered: boolean;
  barrierDeployed: boolean;
  cordonDeployed: boolean;
  completedMissions: MissionId[];
  wrongAttempts: number;
  hintsUsed: number;
}

export function clampSafety(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createInitialGameState(startPhase: GamePhase = 'title'): GameStateSnapshot {
  return {
    phase: startPhase,
    missionId: 1,
    safety: 100,
    slopeMode: 'landslide',
    landslideTriggered: false,
    barrierDeployed: false,
    cordonDeployed: false,
    completedMissions: [],
    wrongAttempts: 0,
    hintsUsed: 0,
  };
}

export function applySafetyDelta(currentSafety: number, delta: number): number {
  return clampSafety(currentSafety + delta);
}

export function markMissionCompleted(
  state: GameStateSnapshot,
  missionId: MissionId
): GameStateSnapshot {
  const completed = state.completedMissions.includes(missionId)
    ? state.completedMissions
    : [...state.completedMissions, missionId];

  return {
    ...state,
    completedMissions: completed,
    landslideTriggered: missionId >= 1 ? true : state.landslideTriggered,
    barrierDeployed: missionId >= 3 ? true : state.barrierDeployed,
    cordonDeployed: missionId >= 4 ? true : state.cordonDeployed,
    slopeMode: missionId >= 5 ? 'reinforced' : state.slopeMode,
  };
}

export function advanceMission(state: GameStateSnapshot): GameStateSnapshot {
  const withCurrentDone = markMissionCompleted(state, state.missionId);
  if (state.missionId >= 5) {
    return {
      ...withCurrentDone,
      phase: 'victory',
      slopeMode: 'reinforced',
    };
  }
  return {
    ...withCurrentDone,
    missionId: (state.missionId + 1) as MissionId,
  };
}

export function getSafetyLabel(safety: number): string {
  if (safety >= 80) return 'An toàn tốt';
  if (safety >= 50) return 'Cần cẩn trọng';
  return 'Nguy hiểm cao';
}

export function getSafetyBadgeTitle(safety: number): string {
  if (safety >= 90) return 'Chỉ Huy An Toàn Xuất Sắc';
  if (safety >= 70) return 'Chiến Binh An Toàn Đèo Cao Xứ Lạng';
  return 'Người Vượt Đèo Kiên Cường';
}
