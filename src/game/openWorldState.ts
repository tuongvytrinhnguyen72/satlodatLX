import {
  FINAL_DANGER_SIGNS,
  FINAL_EVACUATION_PEOPLE,
  LOUDSPEAKER_POINT,
  MEMORY_SCENARIOS,
  SHELTER_POINT,
  VILLAGE_NPCS,
  WITNESS_ORDER,
  type ItemId,
  type TimeOfDay,
  type WitnessId,
} from './villageData';
import {
  DAY_CYCLE_SEC,
  PREP_TASK_DEFS,
  clampMeter,
  createInitialPrepTasks,
  getCompletedWarningLinksCount,
  getDayPhaseFromTimer,
  getTaskChainStep,
  syncPrepTasksUnlocks,
  type ActiveSuddenEvent,
  type DayPhase,
  type PrepTaskId,
  type TaskProgressRecord,
} from './gameplayLoop';

export const STORAGE_KEY = 'ky_uc_duoi_chan_doi_v1';

export type GameMode =
  | 'title'
  | 'present'
  | 'memory_intro'
  | 'memory'
  | 'memory_lesson'
  | 'final_chapter'
  | 'final_summary'
  | 'post_storm';

export interface SavedPlayerPose {
  x: number;
  z: number;
  yaw: number;
}

export interface MemoryRecord {
  witnessId: WitnessId;
  completed: boolean;
  choicesMade: string[];
  hadInjury: boolean;
  savedNeighbor: boolean;
  earlyWarning: boolean;
  finalRisk: number;
  keptKeepsake?: boolean;
  lostKeepsake?: boolean;
  presentEchoes?: string[];
}

export interface ActiveMemoryState {
  witnessId: WitnessId;
  inspectedClues: string[];
  decisionIndex: 0 | 1 | 2; // 0=first pending, 1=second pending, 2=climax done
  activeDecisionId: string | null;
  risk: number;
  choicesMade: string[];
  hadInjury: boolean;
  savedNeighbor: boolean;
  earlyWarning: boolean;
  keptKeepsake?: boolean;
  lostKeepsake?: boolean;
  presentEchoes?: string[];
  climaxShown: boolean;
  specialGameDone?: boolean;
  lastOutcome: { title: string; text: string } | null;
  isReplay: boolean;
}

export interface FinalChapterState {
  stage: 'spot_signs' | 'activate_alarm' | 'evacuate' | 'last_rescue_choice' | 'climax';
  spottedSigns: string[];
  alarmActivated: boolean;
  evacuatedIds: string[];
  autoEvacuatedIds?: string[];
  followingId: string | null;
  rescueOrderScore: number; // bonus if elderly & child evacuated before others
  risk: number;
  elapsedSec: number;
  attemptedFinalRescue: boolean;
  finalRescueSuccess: boolean;
}

export interface FinalResultSummary {
  stars: 1 | 2 | 3;
  endingRank: 'legend' | 'safe' | 'narrow' | 'lesson';
  savedCount: number;
  totalCount: number;
  reactionSec: number;
  priorityFollowed: boolean;
  hadInjury: boolean;
  preparedness: number;
  trust: number;
  warningLinksDone: number;
  memoryHighlights: string[];
  prepHighlights: string[];
  verdictTitle: string;
  verdictText: string;
}

export interface OpenWorldGameState {
  mode: GameMode;
  timeOfDay: TimeOfDay;
  savedPresentPose: SavedPlayerPose;
  talkedNpcs: string[];
  talkedChoiceIds: string[];
  completedMemories: Record<WitnessId, MemoryRecord | null>;
  collectedClues: string[];
  inspectedConsequences: string[];
  appliedSolutions: string[];
  inventory: ItemId[];
  playerInjured: boolean;
  hasEvacuationMap: boolean;
  // New gameplay loop state
  dayNumber: number;
  dayElapsedSec: number;
  dayPhase: DayPhase;
  preparedness: number;
  trust: number;
  prepTasks: Record<PrepTaskId, TaskProgressRecord>;
  activeEvent: ActiveSuddenEvent | null;
  eventCooldownSec: number;
  resolvedEventCount: number;
  activeMemory: ActiveMemoryState | null;
  finalChapter: FinalChapterState | null;
  finalSummary: FinalResultSummary | null;
  finalChapterCompleted: boolean;
  landslidePresentVisible: boolean;
}

export function createDefaultGameState(startMode: GameMode = 'title'): OpenWorldGameState {
  const completedMemories = {
    ba_sau: null,
    thay_minh: null,
    anh_tai: null,
    be_lan: null,
  };
  return {
    mode: startMode,
    timeOfDay: 'afternoon',
    savedPresentPose: { x: -4.0, z: 1.5, yaw: Math.PI },
    talkedNpcs: [],
    talkedChoiceIds: [],
    completedMemories,
    collectedClues: [],
    inspectedConsequences: [],
    appliedSolutions: [],
    inventory: [],
    playerInjured: false,
    hasEvacuationMap: false,
    dayNumber: 1,
    dayElapsedSec: 0,
    dayPhase: 'afternoon',
    preparedness: 16,
    trust: 35,
    prepTasks: createInitialPrepTasks(completedMemories),
    activeEvent: null,
    eventCooldownSec: 26,
    resolvedEventCount: 0,
    activeMemory: null,
    finalChapter: null,
    finalSummary: null,
    finalChapterCompleted: false,
    landslidePresentVisible: false,
  };
}

export function getCompletedMemoryCount(state: OpenWorldGameState): number {
  return WITNESS_ORDER.filter((id) => state.completedMemories[id]?.completed).length;
}

export function allMemoriesCompleted(state: OpenWorldGameState): boolean {
  return getCompletedMemoryCount(state) === WITNESS_ORDER.length;
}

export function startMemoryState(
  state: OpenWorldGameState,
  witnessId: WitnessId,
  currentPlayerPose: SavedPlayerPose,
  isReplay = false
): OpenWorldGameState {
  const scenario = MEMORY_SCENARIOS[witnessId];
  return {
    ...state,
    mode: 'memory_intro',
    timeOfDay: scenario.timeOfDay,
    savedPresentPose: isReplay ? state.savedPresentPose : currentPlayerPose,
    activeMemory: {
      witnessId,
      inspectedClues: [],
      decisionIndex: 0,
      activeDecisionId: null,
      risk: scenario.initialRisk,
      choicesMade: [],
      hadInjury: false,
      savedNeighbor: false,
      earlyWarning: false,
      keptKeepsake: false,
      lostKeepsake: false,
      presentEchoes: [],
      climaxShown: false,
      lastOutcome: null,
      isReplay,
    },
  };
}

export function completeActiveMemory(state: OpenWorldGameState): OpenWorldGameState {
  const mem = state.activeMemory;
  if (!mem) return state;

  const scenario = MEMORY_SCENARIOS[mem.witnessId];
  const record: MemoryRecord = {
    witnessId: mem.witnessId,
    completed: true,
    choicesMade: mem.choicesMade,
    hadInjury: mem.hadInjury,
    savedNeighbor: mem.savedNeighbor,
    earlyWarning: mem.earlyWarning,
    finalRisk: Math.round(mem.risk),
    keptKeepsake: Boolean(mem.keptKeepsake),
    lostKeepsake: Boolean(mem.lostKeepsake),
    presentEchoes: mem.presentEchoes ?? [],
  };

  const nextInventory = [...state.inventory];
  const npc = VILLAGE_NPCS.find((n) => n.id === mem.witnessId);
  if (npc?.rewardItem && !nextInventory.includes(npc.rewardItem)) {
    nextInventory.push(npc.rewardItem);
  }

  const nextTalked = state.talkedNpcs.includes(mem.witnessId)
    ? state.talkedNpcs
    : [...state.talkedNpcs, mem.witnessId];

  const completedMemories = {
    ...state.completedMemories,
    [mem.witnessId]: record,
  };

  const completedCount = WITNESS_ORDER.filter((id) => completedMemories[id]?.completed).length;
  const nextTime: TimeOfDay = state.finalChapterCompleted
    ? 'after_storm'
    : completedCount >= 3
    ? 'dusk'
    : completedCount >= 1
    ? 'afternoon'
    : 'morning';

  const trustBonus = (mem.savedNeighbor ? 8 : 0) + (mem.earlyWarning ? 5 : 0);
  const nextPrepTasks = syncPrepTasksUnlocks(state.prepTasks, completedMemories);

  return {
    ...state,
    mode: 'memory_lesson',
    timeOfDay: nextTime,
    talkedNpcs: nextTalked,
    completedMemories,
    prepTasks: nextPrepTasks,
    trust: clampMeter(state.trust + trustBonus),
    preparedness: clampMeter(state.preparedness + (mem.earlyWarning ? 4 : 2)),
    inventory: nextInventory,
    playerInjured: mem.hadInjury ? true : state.playerInjured,
    hasEvacuationMap: mem.witnessId === 'thay_minh' ? true : state.hasEvacuationMap,
    landslidePresentVisible: scenario.triggerLandslideAtEnd ? true : state.landslidePresentVisible,
  };
}

export function createInitialFinalChapter(state?: OpenWorldGameState): FinalChapterState {
  const prep = state?.preparedness ?? 0;
  const links = state ? getCompletedWarningLinksCount(state.prepTasks) : 0;
  // Good preparation lowers initial risk dramatically
  const initialRisk = Math.max(12, Math.round(42 - links * 5 - prep * 0.14));
  return {
    stage: 'spot_signs',
    spottedSigns: [],
    alarmActivated: false,
    evacuatedIds: [],
    autoEvacuatedIds: [],
    followingId: null,
    rescueOrderScore: 0,
    risk: initialRisk,
    elapsedSec: 0,
    attemptedFinalRescue: false,
    finalRescueSuccess: false,
  };
}

export function computeFinalSummary(
  fc: FinalChapterState,
  state: OpenWorldGameState
): FinalResultSummary {
  const totalCount = FINAL_EVACUATION_PEOPLE.length;
  const savedCount = Math.min(totalCount, fc.evacuatedIds.length);
  const priorityFollowed = fc.rescueOrderScore >= 1;
  const reactionSec = Math.round(fc.elapsedSec);
  const warningLinksDone = getCompletedWarningLinksCount(state.prepTasks);

  let points = savedCount * 2;
  if (fc.alarmActivated) points += 2;
  if (priorityFollowed) points += 1;
  if (reactionSec <= 95) points += 1;
  if (state.preparedness >= 65) points += 2;
  else if (state.preparedness >= 40) points += 1;
  if (state.trust >= 65) points += 2;
  else if (state.trust >= 45) points += 1;
  if (warningLinksDone >= 4) points += 2;

  let stars: 1 | 2 | 3 = 1;
  let endingRank: FinalResultSummary['endingRank'] = 'lesson';
  let verdictTitle = 'Bài học đắt giá';
  let verdictText = 'Đêm mưa đến nhanh hơn dự tính và sự chuẩn bị chưa kịp hoàn thiện. Hãy xem lại Chuỗi cảnh báo và chơi lại chương cuối để cải thiện kết quả!';

  if (savedCount >= 4 && fc.alarmActivated && fc.risk < 88 && (points >= 14 || (state.preparedness >= 60 && reactionSec <= 120))) {
    stars = 3;
    endingRank = 'legend';
    verdictTitle = 'Huyền thoại Nà Pèn';
    verdictText =
      'Cả 4 mắt xích cảnh báo cùng niềm tin bà con đã giúp bản làng chủ động hoàn toàn. Mọi người đều an toàn trước khi sườn đồi trượt xuống!';
  } else if (savedCount >= 4 || (savedCount >= 3 && fc.alarmActivated && fc.risk < 92)) {
    stars = savedCount >= 4 ? 3 : 2;
    endingRank = 'safe';
    verdictTitle = 'Đêm bình an';
    verdictText =
      'Bạn đã vận dụng tốt kiến thức từ các nhân chứng và sự chuẩn bị ở hiện tại để đưa bà con lên nơi cao an toàn kịp thời.';
  } else if (savedCount >= 2) {
    stars = 2;
    endingRank = 'narrow';
    verdictTitle = 'Vượt qua trong gang tấc';
    verdictText =
      'Dù còn lúng túng và mất thêm thời gian giữa mưa lớn, bạn vẫn cứu được nhiều người. Nếu nâng mức chuẩn bị và niềm tin cao hơn, bà con sẽ tự sơ tán nhanh hơn rất nhiều.';
  }

  // Personalize summary with witness memory echoes & present-day repairs
  const memoryHighlights: string[] = [];
  for (const wid of WITNESS_ORDER) {
    const rec = state.completedMemories[wid];
    if (!rec?.completed) continue;
    const sc = MEMORY_SCENARIOS[wid];
    const echo = rec.presentEchoes && rec.presentEchoes.length > 0 ? rec.presentEchoes[rec.presentEchoes.length - 1] : null;
    memoryHighlights.push(
      echo
        ? `${sc.timeStamp} · ${sc.storyTitle}: ${echo}`
        : `${sc.timeStamp} · ${sc.storyTitle}: ${rec.savedNeighbor ? 'Đã ưu tiên hỗ trợ người khác.' : 'Đã ưu tiên giữ an toàn bản thân.'}`
    );
  }

  const prepHighlights: string[] = [];
  for (const def of PREP_TASK_DEFS) {
    const p = state.prepTasks[def.id];
    if (!p || p.status === 'locked' || p.status === 'available') {
      prepHighlights.push(`${def.shortLabel}: Chưa hoàn thành`);
    } else if (p.status === 'in_progress') {
      prepHighlights.push(`${def.shortLabel}: Làm dở dang${p.partialWet ? ' (bị mưa làm nặng thêm)' : ''}`);
    } else if (p.quality === 'good') {
      prepHighlights.push(`${def.shortLabel}: Làm tốt (+hiệu quả cao trong đêm bão)`);
    } else if (p.quality === 'poor') {
      prepHighlights.push(`${def.shortLabel}: Hoàn thành chưa chuẩn (tốn thêm thời gian)`);
    } else {
      prepHighlights.push(`${def.shortLabel}: Đã hoàn thành`);
    }
  }

  return {
    stars,
    endingRank,
    savedCount,
    totalCount,
    reactionSec,
    priorityFollowed,
    hadInjury: state.playerInjured,
    preparedness: state.preparedness,
    trust: state.trust,
    warningLinksDone,
    memoryHighlights,
    prepHighlights,
    verdictTitle,
    verdictText,
  };
}

export interface QuestObjectiveTarget {
  label: string;
  progressText: string;
  x: number;
  z: number;
  color: string;
}

/**
 * Returns active quest text + compass waypoint for the HUD / directional arrow / minimap.
 */
export function getActiveObjective(state: OpenWorldGameState): QuestObjectiveTarget {
  if (state.mode === 'memory' && state.activeMemory) {
    const scenario = MEMORY_SCENARIOS[state.activeMemory.witnessId];
    const nextClue = scenario.clueSpots.find((c) => !state.activeMemory!.inspectedClues.includes(c.id));
    if (nextClue && state.activeMemory.decisionIndex === 0) {
      const actText = nextClue.act === 1 ? 'Hồi 1/3 · Việc thường ngày' : 'Hồi 2/3 · Dấu hiệu lạ';
      return {
        label: `[${scenario.timeStamp}] ${nextClue.label}`,
        progressText: `${actText} (${state.activeMemory.inspectedClues.length}/${scenario.clueSpots.length})`,
        x: nextClue.x,
        z: nextClue.z,
        color: nextClue.act === 1 ? '#38bdf8' : '#f59e0b',
      };
    }
    if (state.activeMemory.decisionIndex === 1) {
      const dec2 = scenario.decisions[1];
      const tgt = dec2.triggerNear ?? { x: -8.2, z: -12.0 };
      return {
        label: `[${scenario.timeStamp}] Đi tới: ${dec2.title}`,
        progressText: 'Hồi 3/3 · Quyết định tiếp theo',
        x: tgt.x,
        z: tgt.z,
        color: '#ef4444',
      };
    }
    return {
      label: `[${scenario.timeStamp}] Chạy lên vùng cao an toàn!`,
      progressText: 'Hồi 3/3 · Cao trào',
      x: SHELTER_POINT.x,
      z: SHELTER_POINT.z,
      color: '#22c55e',
    };
  }

  if (state.mode === 'final_chapter' && state.finalChapter) {
    const fc = state.finalChapter;
    if (fc.stage === 'spot_signs') {
      const nextSign = FINAL_DANGER_SIGNS.find((s) => !fc.spottedSigns.includes(s.id));
      if (nextSign) {
        return {
          label: `Nhận diện dấu hiệu: ${nextSign.label}`,
          progressText: `${fc.spottedSigns.length}/${FINAL_DANGER_SIGNS.length}`,
          x: nextSign.x,
          z: nextSign.z,
          color: '#f97316',
        };
      }
    }
    if (fc.stage === 'activate_alarm') {
      return {
        label: 'Chạy tới loa cảnh báo ở Nhà văn hóa để báo động cả bản!',
        progressText: 'Khẩn cấp',
        x: LOUDSPEAKER_POINT.x,
        z: LOUDSPEAKER_POINT.z,
        color: '#ef4444',
      };
    }
    if (fc.stage === 'evacuate') {
      if (fc.followingId) {
        return {
          label: 'Dẫn người dân lên Nhà văn hóa (điểm sơ tán cao)',
          progressText: `${fc.evacuatedIds.length}/${FINAL_EVACUATION_PEOPLE.length} người`,
          x: SHELTER_POINT.x,
          z: SHELTER_POINT.z,
          color: '#22c55e',
        };
      }
      const nextPerson = FINAL_EVACUATION_PEOPLE.find((p) => !fc.evacuatedIds.includes(p.id));
      if (nextPerson) {
        return {
          label: `Đón ${nextPerson.name} (${nextPerson.priorityLabel})`,
          progressText: `${fc.evacuatedIds.length}/${FINAL_EVACUATION_PEOPLE.length} người`,
          x: nextPerson.x,
          z: nextPerson.z,
          color: nextPerson.priority === 1 ? '#facc15' : '#38bdf8',
        };
      }
    }
    return {
      label: 'Tới Nhà văn hóa xử lý tình huống cuối',
      progressText: 'Sắp xong',
      x: SHELTER_POINT.x,
      z: SHELTER_POINT.z,
      color: '#ef4444',
    };
  }

  if (state.finalChapterCompleted) {
    return {
      label: 'Đi dạo tự do trong bản sau mưa · Mở Nhật ký (J) để chơi lại ký ức',
      progressText: 'Hoàn thành',
      x: -14,
      z: -12,
      color: '#4ade80',
    };
  }

  // Prioritize any unlocked warning-link chain currently in Step 2 (NPC persuasion)
  const pendingPersuade = PREP_TASK_DEFS.find(
    (d) => d.isWarningLink && getTaskChainStep(state.prepTasks[d.id]) === 1
  );
  if (pendingPersuade && pendingPersuade.persuadeNpcId) {
    const npc = VILLAGE_NPCS.find((n) => n.id === pendingPersuade.persuadeNpcId);
    if (npc) {
      return {
        label: `Mắt xích ${pendingPersuade.shortLabel}: Gặp ${npc.name} thuyết phục (Bước 2/3)`,
        progressText: `${getCompletedWarningLinksCount(state.prepTasks)}/4 mắt xích`,
        x: npc.x,
        z: npc.z,
        color: '#38bdf8',
      };
    }
  }

  const nextWitnessId = WITNESS_ORDER.find((id) => !state.completedMemories[id]?.completed);
  if (nextWitnessId) {
    const npc = VILLAGE_NPCS.find((n) => n.id === nextWitnessId)!;
    return {
      label: `Hỏi chuyện ${npc.name} (${npc.role})`,
      progressText: `${getCompletedMemoryCount(state)}/4 ký ức`,
      x: npc.x,
      z: npc.z,
      color: '#facc15',
    };
  }

  // After all 4 memories, nudge remaining unfinished warning links before final chapter
  const openChain = PREP_TASK_DEFS.find(
    (d) =>
      d.isWarningLink &&
      state.prepTasks[d.id]?.status !== 'locked' &&
      getTaskChainStep(state.prepTasks[d.id]) < 3
  );
  if (openChain) {
    return {
      label: `Sửa mắt xích ${openChain.shortLabel}: ${openChain.actionLabel} (Bước 1/3)`,
      progressText: `${getCompletedWarningLinksCount(state.prepTasks)}/4 mắt xích`,
      x: openChain.x,
      z: openChain.z,
      color: '#f59e0b',
    };
  }

  return {
    label: 'Gặp Trưởng thôn Hoàng để kích hoạt chương cuối "Đêm mưa trở lại"',
    progressText: '4/4 ký ức · Sẵn sàng!',
    x: -8.2,
    z: -11.4,
    color: '#ef4444',
  };
}

export function saveGameToStorage(state: OpenWorldGameState): void {
  try {
    // Only persist stable present/post_storm progress (never trap player mid-modal)
    const persistedMode: GameMode = state.finalChapterCompleted
      ? 'post_storm'
      : 'present';
    const payload = {
      mode: persistedMode,
      timeOfDay: state.finalChapterCompleted ? 'after_storm' : state.timeOfDay,
      savedPresentPose: state.savedPresentPose,
      talkedNpcs: state.talkedNpcs,
      talkedChoiceIds: state.talkedChoiceIds,
      completedMemories: state.completedMemories,
      collectedClues: state.collectedClues,
      inspectedConsequences: state.inspectedConsequences,
      appliedSolutions: state.appliedSolutions,
      inventory: state.inventory,
      playerInjured: state.playerInjured,
      hasEvacuationMap: state.hasEvacuationMap,
      dayNumber: state.dayNumber,
      dayElapsedSec: state.dayElapsedSec,
      dayPhase: state.dayPhase,
      preparedness: state.preparedness,
      trust: state.trust,
      prepTasks: state.prepTasks,
      resolvedEventCount: state.resolvedEventCount,
      finalChapterCompleted: state.finalChapterCompleted,
      finalSummary: state.finalSummary,
      landslidePresentVisible: state.landslidePresentVisible,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function loadGameFromStorage(): OpenWorldGameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OpenWorldGameState>;
    if (!parsed || !parsed.completedMemories) return null;
    const base = createDefaultGameState(parsed.finalChapterCompleted ? 'post_storm' : 'present');
    const completedMemories = {
      ba_sau: parsed.completedMemories.ba_sau ?? null,
      thay_minh: parsed.completedMemories.thay_minh ?? null,
      anh_tai: parsed.completedMemories.anh_tai ?? null,
      be_lan: parsed.completedMemories.be_lan ?? null,
    };
    // Old saves without prepTasks seamlessly unlock tasks based on already-completed memories
    const initialTasks = parsed.prepTasks
      ? syncPrepTasksUnlocks(parsed.prepTasks, completedMemories)
      : createInitialPrepTasks(completedMemories);
    const savedElapsed = typeof parsed.dayElapsedSec === 'number' ? Math.max(0, Math.min(DAY_CYCLE_SEC, parsed.dayElapsedSec)) : 0;

    return {
      ...base,
      timeOfDay: parsed.timeOfDay ?? base.timeOfDay,
      savedPresentPose: parsed.savedPresentPose ?? base.savedPresentPose,
      talkedNpcs: Array.isArray(parsed.talkedNpcs) ? parsed.talkedNpcs : [],
      talkedChoiceIds: Array.isArray(parsed.talkedChoiceIds) ? parsed.talkedChoiceIds : [],
      completedMemories,
      collectedClues: Array.isArray(parsed.collectedClues) ? parsed.collectedClues : [],
      inspectedConsequences: Array.isArray(parsed.inspectedConsequences) ? parsed.inspectedConsequences : [],
      appliedSolutions: Array.isArray(parsed.appliedSolutions) ? parsed.appliedSolutions : [],
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      playerInjured: Boolean(parsed.playerInjured),
      hasEvacuationMap: Boolean(parsed.hasEvacuationMap),
      dayNumber: typeof parsed.dayNumber === 'number' ? parsed.dayNumber : 1,
      dayElapsedSec: savedElapsed,
      dayPhase: getDayPhaseFromTimer(savedElapsed),
      preparedness: typeof parsed.preparedness === 'number' ? clampMeter(parsed.preparedness) : 16 + getCompletedWarningLinksCount(initialTasks) * 4,
      trust: typeof parsed.trust === 'number' ? clampMeter(parsed.trust) : 35 + WITNESS_ORDER.filter((id) => completedMemories[id]?.completed).length * 8,
      prepTasks: initialTasks,
      resolvedEventCount: typeof parsed.resolvedEventCount === 'number' ? parsed.resolvedEventCount : 0,
      finalChapterCompleted: Boolean(parsed.finalChapterCompleted),
      finalSummary: parsed.finalSummary ?? null,
      landslidePresentVisible: Boolean(parsed.landslidePresentVisible),
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
