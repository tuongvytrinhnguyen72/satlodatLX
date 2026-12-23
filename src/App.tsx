import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { VillageScene, type CameraMode, type LiveSceneTelemetry, type NearbyPrompt } from './three/VillageScene';
import {
  CONSEQUENCE_SITES,
  EMERGENCY_ITEMS,
  FINAL_DANGER_SIGNS,
  FINAL_EVACUATION_PEOPLE,
  HAZARD_CLUES,
  MEMORY_SCENARIOS,
  SHELTER_POINT,
  SOLUTION_SITES,
  VILLAGE_NPCS,
  WITNESS_LOCATION_HINTS,
  type ConsequenceSite,
  type ItemId,
  type MemoryChoice,
  type NpcDefinition,
  type SolutionSite,
  type WitnessId,
} from './game/villageData';
import {
  allMemoriesCompleted,
  clearSavedGame,
  completeActiveMemory,
  computeFinalSummary,
  createDefaultGameState,
  createInitialFinalChapter,
  getActiveObjective,
  loadGameFromStorage,
  saveGameToStorage,
  startMemoryState,
  type OpenWorldGameState,
} from './game/openWorldState';
import { TitleOverlay } from './components/TitleOverlay';
import { VillageHud } from './components/VillageHud';
import { DialoguePanel } from './components/DialoguePanel';
import { JournalModal } from './components/JournalModal';
import { SiteInfoModal } from './components/SiteInfoModal';
import {
  MemoryDecisionModal,
  MemoryIntroCard,
  MemoryLessonModal,
} from './components/MemoryOverlay';
import { FinalSummaryModal } from './components/FinalSummaryModal';
import { MobileControls } from './components/MobileControls';
import { ActionMiniGameModal, type FinalSignCheckSpec } from './components/ActionMiniGameModal';
import {
  MemorySpecialGame,
  type MemorySpecialGameOutcome,
} from './components/MemorySpecialGame';
import {
  DAY_CYCLE_SEC,
  PREP_TASK_DEFS,
  SUDDEN_EVENTS,
  clampMeter,
  getCompletedWarningLinksCount,
  getDayPhaseFromTimer,
  getNpcDialogueChoices,
  getPendingPersuasionTask,
  phaseToTimeOfDay,
  type ChainPersuadeOption,
  type ChainPriorityOption,
  type DialogueChoiceOption,
  type PrepTaskDef,
  type PrepTaskId,
  type SuddenEventDef,
  type TaskQuality,
} from './game/gameplayLoop';
import {
  getEquippableMeta,
  getOwnedEquippableItems,
  itemToHeldProp,
  type EquippableItemId,
} from './game/equippedItems';

const EMPTY_TELEMETRY: LiveSceneTelemetry = {
  playerX: -4,
  playerZ: 1.5,
  playerYaw: Math.PI,
  cameraYaw: 0,
  cameraMode: 'third',
  pointerLocked: false,
  crosshairFocused: false,
  state: 'idle',
  nearbyPrompt: null,
  markers: [],
  npcPositions: [],
};

const CAMERA_PREF_KEY = 'ky_uc_camera_pref_v1';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<VillageScene | null>(null);

  const savedRef = useRef<OpenWorldGameState | null>(null);
  if (savedRef.current === null && typeof window !== 'undefined') {
    savedRef.current = loadGameFromStorage();
  }

  const [gameState, setGameState] = useState<OpenWorldGameState>(() =>
    createDefaultGameState('title')
  );
  const stateRef = useRef(gameState);
  stateRef.current = gameState;

  const [telemetry, setTelemetry] = useState<LiveSceneTelemetry>(EMPTY_TELEMETRY);
  const [muted, setMuted] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Dialogue & modal states
  const [cameraMode, setCameraMode] = useState<CameraMode>('third');
  // Ephemeral held item — ALWAYS starts empty (null), never persisted, never auto-equipped on pickup
  const [equippedItem, setEquippedItem] = useState<EquippableItemId | null>(null);
  const [reducedCameraMotion, setReducedCameraMotion] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CAMERA_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [activeNpc, setActiveNpc] = useState<NpcDefinition | null>(null);
  const [activeConsequence, setActiveConsequence] = useState<ConsequenceSite | null>(null);
  const [activeSolution, setActiveSolution] = useState<SolutionSite | null>(null);
  const [dialogueLineIdx, setDialogueLineIdx] = useState(0);
  const [journalOpen, setJournalOpen] = useState(false);
  const [journalTab, setJournalTab] = useState<'quests' | 'lessons' | 'clues' | 'impact' | 'bag'>('quests');
  const [climaxBanner, setClimaxBanner] = useState<{ title: string; text: string } | null>(null);
  const [showFinalRescueModal, setShowFinalRescueModal] = useState(false);
  const [activePrepTask, setActivePrepTask] = useState<PrepTaskDef | null>(null);
  const [activePriorityTask, setActivePriorityTask] = useState<PrepTaskDef | null>(null);
  const [activeFinalSignCheck, setActiveFinalSignCheck] = useState<FinalSignCheckSpec | null>(null);
  const [activeEventModal, setActiveEventModal] = useState<SuddenEventDef | null>(null);
  const [showMemorySpecialGame, setShowMemorySpecialGame] = useState(false);
  const [trackedWitnessId, setTrackedWitnessId] = useState<WitnessId | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 3600);
  }, []);

  const toggleCameraMode = useCallback(() => {
    setEquippedItem(null);
    setCameraMode((prev) => {
      const next: CameraMode = prev === 'third' ? 'first' : 'third';
      showToast(next === 'first' ? 'Đã chuyển sang góc nhìn thứ nhất (tay trống · phím 1–5 lấy đồ · V thoát)' : 'Đã chuyển sang góc nhìn thứ ba');
      return next;
    });
  }, [showToast]);

  const handleToggleEquipItem = useCallback(
    (itemId: EquippableItemId) => {
      setEquippedItem((prev) => {
        if (prev === itemId) {
          showToast('Đã cất đồ về túi (hai tay trống).');
          return null;
        }
        const meta = getEquippableMeta(itemId);
        showToast(`Đã lấy ra: ${meta.name} (tay phải)`);
        return itemId;
      });
    },
    [showToast]
  );

  const handleHolsterItem = useCallback(() => {
    setEquippedItem((prev) => {
      if (prev) showToast('Đã cất đồ về túi (hai tay trống).');
      return null;
    });
  }, [showToast]);

  const toggleReducedCameraMotion = useCallback(() => {
    setReducedCameraMotion((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CAMERA_PREF_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      showToast(next ? 'Đã bật giảm rung camera' : 'Đã tắt giảm rung camera');
      return next;
    });
  }, [showToast]);

  const allDone = useMemo(() => allMemoriesCompleted(gameState), [gameState]);
  const objective = useMemo(() => getActiveObjective(gameState), [gameState]);

  const isTrackingWitness =
    trackedWitnessId !== null &&
    (gameState.mode === 'present' || gameState.mode === 'post_storm');

  const hudObjective = useMemo(() => {
    if (isTrackingWitness && trackedWitnessId) {
      const npc = VILLAGE_NPCS.find((n) => n.id === trackedWitnessId);
      if (npc) {
        const live = telemetry.npcPositions.find((p) => p.id === trackedWitnessId);
        return {
          label: `Chỉ đường tới ${npc.name} · ${WITNESS_LOCATION_HINTS[trackedWitnessId]}`,
          progressText: 'Đang chỉ đường',
          x: live ? live.x : npc.x,
          z: live ? live.z : npc.z,
          color: '#facc15',
        };
      }
    }
    return objective;
  }, [isTrackingWitness, trackedWitnessId, telemetry.npcPositions, objective]);

  const handleTrackWitness = useCallback(
    (witnessId: WitnessId) => {
      const npc = VILLAGE_NPCS.find((n) => n.id === witnessId);
      setTrackedWitnessId(witnessId);
      setJournalOpen(false);
      if (npc) {
        showToast(
          `Đang chỉ đường tới ${npc.name} (${WITNESS_LOCATION_HINTS[witnessId]}) — đi theo mũi tên vàng!`
        );
      }
    },
    [showToast]
  );

  const handleClearTrack = useCallback(() => {
    setTrackedWitnessId(null);
    showToast('Đã tắt chỉ đường.');
  }, [showToast]);

  const frozen =
    gameState.mode === 'title' ||
    gameState.mode === 'memory_intro' ||
    gameState.mode === 'memory_lesson' ||
    gameState.mode === 'final_summary' ||
    activeNpc !== null ||
    activeConsequence !== null ||
    activeSolution !== null ||
    journalOpen ||
    climaxBanner !== null ||
    showFinalRescueModal ||
    activePrepTask !== null ||
    activePriorityTask !== null ||
    activeFinalSignCheck !== null ||
    activeEventModal !== null ||
    showMemorySpecialGame ||
    Boolean(gameState.activeMemory?.activeDecisionId);

  // Persist present/post-storm progress to localStorage
  useEffect(() => {
    if (gameState.mode === 'present' || gameState.mode === 'post_storm') {
      saveGameToStorage(gameState);
    }
  }, [gameState]);

  // Mirror phase to body dataset for clean state checks
  useEffect(() => {
    document.body.dataset.state =
      gameState.mode === 'title'
        ? 'title'
        : gameState.mode === 'final_summary'
        ? 'gameover'
        : 'playing';
  }, [gameState.mode]);

  // Auto-open dialogue helpers & interactions
  const handleInteract = useCallback(
    (prompt: NearbyPrompt) => {
      const s = stateRef.current;
      soundEngine.unlock();

      if (prompt.kind === 'clue') {
        const clue = HAZARD_CLUES.find((c) => c.id === prompt.id);
        if (!clue || s.collectedClues.includes(clue.id)) return;
        soundEngine.playSuccess();
        setGameState((prev) => ({
          ...prev,
          collectedClues: [...prev.collectedClues, clue.id],
        }));
        showToast(`Đã ghi chép dấu hiệu: ${clue.label}`);
        return;
      }

      if (prompt.kind === 'consequence') {
        const site = CONSEQUENCE_SITES.find((c) => c.id === prompt.id);
        if (!site) return;
        soundEngine.playWarning();
        setGameState((prev) => ({
          ...prev,
          inspectedConsequences: prev.inspectedConsequences.includes(site.id)
            ? prev.inspectedConsequences
            : [...prev.inspectedConsequences, site.id],
        }));
        setActiveConsequence(site);
        sceneRef.current?.clearKeys();
        return;
      }

      if (prompt.kind === 'solution') {
        const site = SOLUTION_SITES.find((c) => c.id === prompt.id);
        if (!site) return;
        soundEngine.playGentleHint();
        setActiveSolution(site);
        sceneRef.current?.clearKeys();
        return;
      }

      if (prompt.kind === 'prep_task') {
        const def = PREP_TASK_DEFS.find((d) => d.id === prompt.id);
        if (!def) return;
        soundEngine.playGentleHint();
        setActivePrepTask(def);
        sceneRef.current?.clearKeys();
        return;
      }

      if (prompt.kind === 'sudden_event') {
        const evDef = SUDDEN_EVENTS.find((e) => e.kind === prompt.id);
        if (!evDef || !s.activeEvent) return;
        soundEngine.playWarning();
        setActiveEventModal(evDef);
        sceneRef.current?.clearKeys();
        return;
      }

      if (prompt.kind === 'memory_clue' && s.activeMemory) {
        const sc = MEMORY_SCENARIOS[s.activeMemory.witnessId];
        const spot = sc.clueSpots.find((c) => c.id === prompt.id);
        if (!spot || s.activeMemory.inspectedClues.includes(spot.id)) return;
        soundEngine.playWarning();
        showToast(spot.handBeat ? `${spot.observation} (${spot.handBeat})` : spot.observation);
        setGameState((prev) => {
          if (!prev.activeMemory) return prev;
          const nextClues = [...prev.activeMemory.inspectedClues, spot.id];
          const nextRisk = Math.min(100, prev.activeMemory.risk + spot.riskBoost);
          const dec1 = sc.decisions[0];
          const triggerD1 =
            prev.activeMemory.decisionIndex === 0 &&
            nextClues.length >= (dec1.triggerClueCount ?? sc.clueSpots.length);
          return {
            ...prev,
            activeMemory: {
              ...prev.activeMemory,
              inspectedClues: nextClues,
              risk: nextRisk,
              activeDecisionId: triggerD1 ? dec1.id : prev.activeMemory.activeDecisionId,
            },
          };
        });
        return;
      }

      if (prompt.kind === 'final_sign' && s.finalChapter) {
        const sign = FINAL_DANGER_SIGNS.find((fs) => fs.id === prompt.id);
        if (!sign || s.finalChapter.spottedSigns.includes(sign.id)) return;
        const specs: Record<string, Omit<FinalSignCheckSpec, 'id' | 'label'>> = {
          final_water: {
            prompt: 'Quan sát dòng nước ngay dưới cầu gỗ — dấu hiệu nào cho thấy sắp có sạt lở / lũ quét thượng nguồn?',
            correctOption: 'Nước bỗng đục ngầu màu đất, dâng nhanh, cuốn cành cây dù mưa mới nặng hạt.',
            wrongOption: 'Nước trong đều và rút chậm xuống mép sỏi.',
          },
          final_crack: {
            prompt: 'Soi đèn xuống sườn đồi sau trường — tình trạng nào cần lập tức báo động sơ tán?',
            correctOption: 'Vết nứt mở rộng nhanh, nước mưa chảy tuột vào khe và đất phía trên trũng xuống.',
            wrongOption: 'Mặt đất cỏ xanh khô ráo, không có khe nứt hay nước rỉ.',
          },
          final_road: {
            prompt: 'Nhìn lên vách ta-luy dương đường đèo QL4A — dấu hiệu nào buộc phải chặn xe ngay?',
            correctOption: 'Đá nhỏ rơi liên tục xuống mặt đường kèm bùn đỏ trượt ngang.',
            wrongOption: 'Mặt nhựa ướt đều do nước mưa, vách đá khô cứng không rơi vụn.',
          },
        };
        const spec = specs[sign.id] ?? {
          prompt: `Xác nhận dấu hiệu nguy hiểm thực tế tại điểm "${sign.label}".`,
          correctOption: sign.label,
          wrongOption: 'Tình hình hoàn toàn bình thường, không cần cảnh báo.',
        };
        soundEngine.playWarning();
        setActiveFinalSignCheck({ id: sign.id, label: sign.label, ...spec });
        sceneRef.current?.clearKeys();
        return;
      }

      if (prompt.kind === 'alarm' && s.finalChapter && !s.finalChapter.alarmActivated) {
        soundEngine.playLandslide();
        showToast('Loa cảnh báo đã vang toàn bản! Hãy đón Bà Sáu & Bé Lan (Ưu tiên 1) trước!');
        setGameState((prev) => {
          if (!prev.finalChapter) return prev;
          return {
            ...prev,
            finalChapter: {
              ...prev.finalChapter,
              alarmActivated: true,
              stage: 'evacuate',
              risk: Math.max(18, prev.finalChapter.risk - 6),
            },
          };
        });
        return;
      }

      if (prompt.kind === 'npc') {
        if (s.mode === 'final_chapter' && s.finalChapter?.stage === 'evacuate') {
          const person = FINAL_EVACUATION_PEOPLE.find((p) => p.id === prompt.id);
          if (person && !s.finalChapter.evacuatedIds.includes(person.id)) {
            soundEngine.playGentleHint();
            showToast(`${person.name} đang đi theo bạn — dẫn lên Nhà văn hóa!`);
            setGameState((prev) => {
              if (!prev.finalChapter) return prev;
              return {
                ...prev,
                finalChapter: {
                  ...prev.finalChapter,
                  followingId: person.id,
                },
              };
            });
          }
          return;
        }

        const npc = VILLAGE_NPCS.find((n) => n.id === prompt.id);
        if (npc) {
          soundEngine.playGentleHint();
          setActiveNpc(npc);
          setDialogueLineIdx(0);
          sceneRef.current?.clearKeys();
        }
      }
    },
    [showToast]
  );

  // Mount Three.js VillageScene ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const scene = new VillageScene(mount, {
      onInteract: (p) => handleInteract(p),
      onJournalToggle: () => {
        if (stateRef.current.mode === 'title') return;
        setJournalTab('quests');
        setJournalOpen((v) => !v);
      },
      onInventoryToggle: () => {
        if (stateRef.current.mode === 'title') return;
        setJournalTab('bag');
        setJournalOpen((v) => !v);
      },
      onMuteToggle: () => {
        soundEngine.unlock();
        setMuted((prev) => {
          const next = !prev;
          soundEngine.setMuted(next);
          return next;
        });
      },
      onCameraToggle: () => {
        if (stateRef.current.mode === 'title') return;
        toggleCameraMode();
      },
      onThunder: () => soundEngine.playThunder(),
      onTelemetry: (t) => {
        setTelemetry(t);
        const s = stateRef.current;

        // Check memory Decision 2 proximity trigger
        if (s.mode === 'memory' && s.activeMemory && !s.activeMemory.activeDecisionId) {
          const sc = MEMORY_SCENARIOS[s.activeMemory.witnessId];
          if (s.activeMemory.decisionIndex === 1) {
            const d2 = sc.decisions[1];
            const tgt = d2.triggerNear ?? SHELTER_POINT;
            if (Math.hypot(t.playerX - tgt.x, t.playerZ - tgt.z) <= (d2.triggerNear?.radius ?? 10)) {
              setGameState((prev) =>
                prev.activeMemory && prev.activeMemory.decisionIndex === 1 && !prev.activeMemory.activeDecisionId
                  ? { ...prev, activeMemory: { ...prev.activeMemory, activeDecisionId: d2.id } }
                  : prev
              );
            }
          }
        }

        // Check Final Chapter villager arrival at Nhà văn hóa shelter
        if (
          s.mode === 'final_chapter' &&
          s.finalChapter?.stage === 'evacuate' &&
          s.finalChapter.followingId
        ) {
          const distShelter = Math.hypot(t.playerX - SHELTER_POINT.x, t.playerZ - SHELTER_POINT.z);
          if (distShelter <= SHELTER_POINT.radius) {
            const arrivedId = s.finalChapter.followingId;
            const arrivedPerson = FINAL_EVACUATION_PEOPLE.find((p) => p.id === arrivedId);
            soundEngine.playSuccess();
            setGameState((prev) => {
              if (!prev.finalChapter || !prev.finalChapter.followingId) return prev;
              const nextEvac = prev.finalChapter.evacuatedIds.includes(arrivedId)
                ? prev.finalChapter.evacuatedIds
                : [...prev.finalChapter.evacuatedIds, arrivedId];
              const remainingP1 = FINAL_EVACUATION_PEOPLE.some(
                (p) => p.priority === 1 && !nextEvac.includes(p.id)
              );
              const bonus =
                arrivedPerson?.priority === 1 && remainingP1 === false
                  ? 1
                  : prev.finalChapter.rescueOrderScore;

              // Once 3+ people are safe, trigger high-risk last rescue choice!
              if (nextEvac.length === FINAL_EVACUATION_PEOPLE.length - 1) {
                setShowFinalRescueModal(true);
                return {
                  ...prev,
                  finalChapter: {
                    ...prev.finalChapter,
                    evacuatedIds: nextEvac,
                    followingId: null,
                    rescueOrderScore: bonus,
                    stage: 'last_rescue_choice',
                  },
                };
              }
              if (nextEvac.length >= FINAL_EVACUATION_PEOPLE.length) {
                const fin = {
                  ...prev.finalChapter,
                  evacuatedIds: nextEvac,
                  followingId: null,
                  rescueOrderScore: bonus,
                };
                return {
                  ...prev,
                  mode: 'final_summary',
                  timeOfDay: 'after_storm',
                  finalChapter: fin,
                  finalSummary: computeFinalSummary(fin, prev),
                  finalChapterCompleted: true,
                  landslidePresentVisible: true,
                };
              }
              showToast(`${arrivedPerson?.name ?? 'Người dân'} đã lên Nhà văn hóa an toàn! (${nextEvac.length}/${FINAL_EVACUATION_PEOPLE.length})`);
              return {
                ...prev,
                finalChapter: {
                  ...prev.finalChapter,
                  evacuatedIds: nextEvac,
                  followingId: null,
                  rescueOrderScore: bonus,
                },
              };
            });
          }
        }
      },
    });
    sceneRef.current = scene;

    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      scene.dispose();
      sceneRef.current = null;
      soundEngine.dispose();
    };
  }, [handleInteract, showToast, toggleCameraMode]);

  // Synchronize React state -> Three.js VillageScene & Rain audio
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.syncState({
      mode: gameState.mode,
      timeOfDay: gameState.timeOfDay,
      cameraMode,
      activeWitness: gameState.activeMemory?.witnessId ?? null,
      completedMemories: {
        ba_sau: Boolean(gameState.completedMemories.ba_sau?.completed),
        thay_minh: Boolean(gameState.completedMemories.thay_minh?.completed),
        anh_tai: Boolean(gameState.completedMemories.anh_tai?.completed),
        be_lan: Boolean(gameState.completedMemories.be_lan?.completed),
      },
      collectedClues: gameState.collectedClues,
      inspectedConsequences: gameState.inspectedConsequences,
      appliedSolutions: gameState.appliedSolutions,
      inspectedMemoryClues: gameState.activeMemory?.inspectedClues ?? [],
      spottedFinalSigns: gameState.finalChapter?.spottedSigns ?? [],
      alarmActivated: Boolean(gameState.finalChapter?.alarmActivated),
      followingEvacId: gameState.finalChapter?.followingId ?? null,
      evacuatedIds: gameState.finalChapter?.evacuatedIds ?? [],
      landslideVisible:
        gameState.landslidePresentVisible || Boolean(gameState.activeMemory?.climaxShown),
      reinforcedVisible: gameState.finalChapterCompleted && gameState.mode === 'post_storm',
      frozen,
      stormSlowdown: gameState.timeOfDay === 'storm' && !gameState.inventory.includes('ao_mua'),
      speedBonus: gameState.inventory.includes('coi_bao_dong') ? 1.12 : 1.0,
      hasFlashlight: gameState.inventory.includes('den_pin'),
      hasFirstAid: gameState.inventory.includes('tui_so_cuu'),
      hasEvacuationMap: gameState.hasEvacuationMap,
      equippedProp: cameraMode === 'first' ? itemToHeldProp(equippedItem) : 'none',
      playerInjured: gameState.playerInjured,
      reducedCameraMotion,
      prepTasks: gameState.prepTasks,
      activeEvent: gameState.activeEvent,
      powerOutageActive: gameState.activeEvent?.kind === 'power_outage',
      activeNpcId: activeNpc?.id ?? null,
      trackedWitnessId: isTrackingWitness ? trackedWitnessId : null,
    });

    const rainAmt =
      gameState.timeOfDay === 'storm'
        ? 0.9
        : gameState.timeOfDay === 'dusk'
        ? 0.35
        : gameState.timeOfDay === 'afternoon'
        ? 0.08
        : 0.0;
    soundEngine.setRainIntensity(rainAmt);
  }, [gameState, frozen, cameraMode, reducedCameraMotion, activeNpc, equippedItem, isTrackingWitness, trackedWitnessId]);

  const hotbarItems = useMemo(
    () => getOwnedEquippableItems(gameState.inventory, gameState.hasEvacuationMap),
    [gameState.inventory, gameState.hasEvacuationMap]
  );

  // Hotbar keyboard shortcuts (IME-safe KeyboardEvent.code: Digit1–Digit5 toggle slot, Digit0/KeyX holster)
  useEffect(() => {
    if (frozen || gameState.mode === 'title') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Digit0' || e.code === 'KeyX') {
        handleHolsterItem();
        return;
      }
      const match = /^Digit([1-5])$/.exec(e.code);
      if (match) {
        const idx = Number(match[1]) - 1;
        const item = hotbarItems[idx];
        if (item) {
          handleToggleEquipItem(item.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [frozen, gameState.mode, hotbarItems, handleToggleEquipItem, handleHolsterItem]);

  // Passive Risk Timer inside Memory or Final Chapter + trust auto-evacuation boost
  useEffect(() => {
    if (frozen) return;
    if (gameState.mode !== 'memory' && gameState.mode !== 'final_chapter') return;
    let autoEvacAccum = 0;
    const id = window.setInterval(() => {
      setGameState((prev) => {
        if (prev.mode === 'memory' && prev.activeMemory && !prev.activeMemory.activeDecisionId) {
          const sc = MEMORY_SCENARIOS[prev.activeMemory.witnessId];
          return {
            ...prev,
            activeMemory: {
              ...prev.activeMemory,
              risk: Math.min(100, prev.activeMemory.risk + sc.passiveRiskPerSec * 0.5),
            },
          };
        }
        if (prev.mode === 'final_chapter' && prev.finalChapter) {
          const links = getCompletedWarningLinksCount(prev.prepTasks);
          const riskRate = Math.max(0.14, 0.38 - links * 0.05);
          let nextFc = {
            ...prev.finalChapter,
            elapsedSec: prev.finalChapter.elapsedSec + 0.5,
            risk: Math.min(100, prev.finalChapter.risk + riskRate),
          };
          if (prev.trust >= 60 && nextFc.alarmActivated && nextFc.stage === 'evacuate') {
            autoEvacAccum += 0.5;
            if (autoEvacAccum >= 14) {
              autoEvacAccum = 0;
              const waiting = FINAL_EVACUATION_PEOPLE.find(
                (p) => !nextFc.evacuatedIds.includes(p.id) && p.id !== nextFc.followingId
              );
              if (waiting && nextFc.evacuatedIds.length < FINAL_EVACUATION_PEOPLE.length - 1) {
                nextFc = {
                  ...nextFc,
                  evacuatedIds: [...nextFc.evacuatedIds, waiting.id],
                  autoEvacuatedIds: [...(nextFc.autoEvacuatedIds ?? []), waiting.id],
                };
                showToast(`Nhờ niềm tin cao, ${waiting.name} đã tự sơ tán lên Nhà văn hóa!`);
              }
            }
          }
          return {
            ...prev,
            finalChapter: nextFc,
          };
        }
        return prev;
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [gameState.mode, frozen, showToast]);

  // Day-phase clock (afternoon -> dusk -> night) + Sudden live events in present mode
  useEffect(() => {
    if (frozen || gameState.mode !== 'present') return;
    const id = window.setInterval(() => {
      setGameState((prev) => {
        if (prev.mode !== 'present') return prev;
        let nextElapsed = prev.dayElapsedSec + 1;
        let nextDay = prev.dayNumber;
        let nextTasks = prev.prepTasks;
        let nextPrep = prev.preparedness;
        let nextTrust = prev.trust;
        let nextEvent = prev.activeEvent;
        let nextCooldown = Math.max(0, prev.eventCooldownSec - 1);

        if (nextElapsed >= DAY_CYCLE_SEC) {
          nextElapsed = 0;
          nextDay += 1;
          let wetAny = false;
          const rolled = { ...prev.prepTasks };
          for (const def of PREP_TASK_DEFS) {
            const rec = rolled[def.id];
            if (rec && rec.status === 'in_progress') {
              rolled[def.id] = { ...rec, partialWet: true };
              wetAny = true;
            }
          }
          nextTasks = rolled;
          if (wetAny) {
            nextPrep = clampMeter(nextPrep - 5);
            showToast(`Qua buổi mới (Buổi ${nextDay}): mưa đêm làm ướt việc làm dở, bao cát nặng hơn!`);
          } else {
            showToast(`Sang Buổi ${nextDay}: trời lại bắt đầu chiều mưa nhỏ — tiếp tục chuẩn bị!`);
          }
        }

        const nextPhase = getDayPhaseFromTimer(nextElapsed);

        if (nextEvent) {
          const rem = nextEvent.remainingSec - 1;
          if (rem <= 0) {
            const evDef = SUDDEN_EVENTS.find((e) => e.kind === nextEvent!.kind);
            if (evDef) {
              nextTrust = clampMeter(nextTrust - evDef.trustPenalty);
              showToast(`Bỏ lỡ sự cố "${evDef.title}" — Niềm tin bà con giảm ${evDef.trustPenalty}!`);
            }
            nextEvent = null;
            nextCooldown = 44;
          } else {
            nextEvent = { ...nextEvent, remainingSec: rem };
          }
        } else if (nextCooldown <= 0) {
          const pick = SUDDEN_EVENTS[Math.floor(Math.random() * SUDDEN_EVENTS.length)];
          nextEvent = {
            kind: pick.kind,
            remainingSec: pick.durationSec,
            maxSec: pick.durationSec,
          };
          nextCooldown = 52;
          soundEngine.playWarning();
          showToast(`Sự cố bất ngờ: ${pick.title} (${pick.durationSec}s)`);
        }

        return {
          ...prev,
          dayNumber: nextDay,
          dayElapsedSec: nextElapsed,
          dayPhase: nextPhase,
          timeOfDay: phaseToTimeOfDay(nextPhase),
          prepTasks: nextTasks,
          preparedness: nextPrep,
          trust: nextTrust,
          activeEvent: nextEvent,
          eventCooldownSec: nextCooldown,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameState.mode, frozen, showToast]);

  // --- Handlers ---
  const handleStartNew = useCallback(() => {
    soundEngine.unlock();
    clearSavedGame();
    setEquippedItem(null);
    setTrackedWitnessId(null);
    const fresh = createDefaultGameState('present');
    setGameState(fresh);
    sceneRef.current?.setPlayerPose(fresh.savedPresentPose.x, fresh.savedPresentPose.z, fresh.savedPresentPose.yaw);
    showToast('Chào mừng tới bản Nà Pèn! Hãy đi hỏi chuyện 4 nhân chứng về đêm sạt lở.');
  }, [showToast]);

  const handleContinueSaved = useCallback(() => {
    soundEngine.unlock();
    setEquippedItem(null);
    setTrackedWitnessId(null);
    const loaded = savedRef.current ?? loadGameFromStorage() ?? createDefaultGameState('present');
    setGameState(loaded);
    sceneRef.current?.setPlayerPose(loaded.savedPresentPose.x, loaded.savedPresentPose.z, loaded.savedPresentPose.yaw);
    showToast('Đã khôi phục tiến trình bản Nà Pèn của bạn.');
  }, [showToast]);

  // Title screen Enter/Space quick start shortcut
  useEffect(() => {
    if (gameState.mode !== 'title') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (savedRef.current) handleContinueSaved();
        else handleStartNew();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState.mode, handleContinueSaved, handleStartNew]);

  const handleEnterMemory = useCallback((witnessId: WitnessId) => {
    setEquippedItem(null);
    setTrackedWitnessId(null);
    setActiveNpc(null);
    setJournalOpen(false);
    setClimaxBanner(null);
    soundEngine.unlock();
    const pose = sceneRef.current?.getPlayerPose() ?? stateRef.current.savedPresentPose;
    setGameState((prev) =>
      startMemoryState(prev, witnessId, pose, Boolean(prev.completedMemories[witnessId]?.completed))
    );
  }, []);

  const handleBeginMemoryPlay = useCallback(() => {
    setEquippedItem(null);
    const mem = stateRef.current.activeMemory;
    if (!mem) return;
    const sc = MEMORY_SCENARIOS[mem.witnessId];
    sceneRef.current?.setPlayerPose(sc.startX, sc.startZ, sc.startYaw);
    setGameState((prev) => ({ ...prev, mode: 'memory' }));
    showToast(`Quan sát các vòng đỏ để nhận diện dấu hiệu trong ký ức của ${VILLAGE_NPCS.find((n) => n.id === mem.witnessId)?.name}.`);
  }, [showToast]);

  const handleMemoryChoice = useCallback(
    (choice: MemoryChoice) => {
      const s = stateRef.current;
      if (!s.activeMemory) return;
      const sc = MEMORY_SCENARIOS[s.activeMemory.witnessId];
      if (choice.riskDelta > 0) soundEngine.playWarning();
      else soundEngine.playSuccess();

      const nextRisk = Math.max(0, Math.min(100, s.activeMemory.risk + choice.riskDelta));
      const nextDecisionIdx = (s.activeMemory.decisionIndex + 1) as 0 | 1 | 2;
      const updated = {
        ...s.activeMemory,
        risk: nextRisk,
        decisionIndex: nextDecisionIdx,
        activeDecisionId: null,
        choicesMade: [...s.activeMemory.choicesMade, choice.id],
        hadInjury: s.activeMemory.hadInjury || Boolean(choice.setsInjury),
        savedNeighbor: s.activeMemory.savedNeighbor || Boolean(choice.savesNeighbor),
        earlyWarning: s.activeMemory.earlyWarning || Boolean(choice.earlyWarningBonus),
        keptKeepsake: s.activeMemory.keptKeepsake || Boolean(choice.keepsKeepsake),
        lostKeepsake: s.activeMemory.lostKeepsake || Boolean(choice.losesKeepsake),
        presentEchoes: [...(s.activeMemory.presentEchoes ?? []), choice.presentEcho],
        lastOutcome: { title: choice.outcomeTitle, text: choice.outcomeText },
      };

      showToast(`${choice.outcomeTitle}: ${choice.outcomeText}`);

      if (nextDecisionIdx >= 2) {
        if (sc.triggerLandslideAtEnd) {
          soundEngine.playLandslide();
          sceneRef.current?.triggerLandslideShake();
        }
        setGameState((prev) => ({
          ...prev,
          activeMemory: { ...updated, climaxShown: true },
        }));
        setClimaxBanner({ title: sc.climaxTitle, text: sc.climaxText });
      } else {
        setGameState((prev) => ({ ...prev, activeMemory: updated }));
        if (nextDecisionIdx === 1 && !s.activeMemory.specialGameDone) {
          setShowMemorySpecialGame(true);
        }
      }
    },
    [showToast]
  );

  const handleCompleteMemorySpecialGame = useCallback(
    (outcome: MemorySpecialGameOutcome) => {
      setShowMemorySpecialGame(false);
      if (outcome.riskDelta > 0) soundEngine.playWarning();
      else soundEngine.playSuccess();
      showToast(`${outcome.title}: ${outcome.text}`);
      setGameState((prev) => {
        if (!prev.activeMemory) return prev;
        return {
          ...prev,
          activeMemory: {
            ...prev.activeMemory,
            specialGameDone: true,
            risk: Math.max(0, Math.min(100, prev.activeMemory.risk + outcome.riskDelta)),
            hadInjury: prev.activeMemory.hadInjury || Boolean(outcome.hadInjury),
            savedNeighbor: prev.activeMemory.savedNeighbor || Boolean(outcome.savedNeighbor),
            earlyWarning: prev.activeMemory.earlyWarning || Boolean(outcome.earlyWarning),
            keptKeepsake: prev.activeMemory.keptKeepsake || Boolean(outcome.keptKeepsake),
            presentEchoes: [...(prev.activeMemory.presentEchoes ?? []), outcome.presentEcho],
          },
        };
      });
    },
    [showToast]
  );

  const handleFinishClimax = useCallback(() => {
    setEquippedItem(null);
    setClimaxBanner(null);
    soundEngine.playSuccess();
    setGameState((prev) => completeActiveMemory(prev));
  }, []);

  const handleReturnToPresent = useCallback(() => {
    setEquippedItem(null);
    const s = stateRef.current;
    sceneRef.current?.setPlayerPose(s.savedPresentPose.x, s.savedPresentPose.z, s.savedPresentPose.yaw);
    setGameState((prev) => ({
      ...prev,
      mode: prev.finalChapterCompleted ? 'post_storm' : 'present',
      activeMemory: null,
    }));
    showToast('Đã quay về hiện tại. Mở Nhật ký (J) để xem lại bài học hoặc chơi lại ký ức!');
  }, [showToast]);

  const handleStartFinalChapter = useCallback(() => {
    setEquippedItem(null);
    setTrackedWitnessId(null);
    setActiveNpc(null);
    setJournalOpen(false);
    soundEngine.unlock();
    soundEngine.playThunder();
    sceneRef.current?.triggerLandslideShake();
    const pose = sceneRef.current?.getPlayerPose() ?? stateRef.current.savedPresentPose;
    setGameState((prev) => ({
      ...prev,
      mode: 'final_chapter',
      timeOfDay: 'storm',
      savedPresentPose: pose,
      finalChapter: createInitialFinalChapter(prev),
    }));
    showToast('Đêm mưa lớn trở lại! Hãy kiểm tra nhanh 3 dấu hiệu sạt lở quanh bản!');
  }, [showToast]);

  const handleReplayFinalChapter = useCallback(() => {
    handleStartFinalChapter();
  }, [handleStartFinalChapter]);

  const handleConfirmFinalSign = useCallback(
    (signId: string, correct: boolean) => {
      if (!correct) return;
      setActiveFinalSignCheck(null);
      const sign = FINAL_DANGER_SIGNS.find((fs) => fs.id === signId);
      if (!sign) return;
      soundEngine.playWarning();
      setGameState((prev) => {
        if (!prev.finalChapter || prev.finalChapter.spottedSigns.includes(signId)) return prev;
        const nextSigns = [...prev.finalChapter.spottedSigns, signId];
        const doneSigns = nextSigns.length >= FINAL_DANGER_SIGNS.length;
        showToast(
          doneSigns
            ? 'Đã xác minh đủ 3 dấu hiệu! Chạy nhanh lên Nhà văn hóa bật loa cảnh báo!'
            : `Đã xác minh: ${sign.label} (${nextSigns.length}/${FINAL_DANGER_SIGNS.length})`
        );
        return {
          ...prev,
          finalChapter: {
            ...prev.finalChapter,
            spottedSigns: nextSigns,
            stage: doneSigns ? 'activate_alarm' : 'spot_signs',
          },
        };
      });
    },
    [showToast]
  );

  const handleCompletePrepTask = useCallback(
    (taskId: PrepTaskId, quality: TaskQuality) => {
      setActivePrepTask(null);
      const def = PREP_TASK_DEFS.find((d) => d.id === taskId);
      if (!def) return;
      if (quality === 'poor') soundEngine.playWarning();
      else soundEngine.playSuccess();

      const scale = quality === 'good' ? 1.0 : quality === 'ok' ? 0.65 : 0.35;
      const prepGain = Math.round(def.prepGainGood * scale);
      const trustGain = Math.round(def.trustGainGood * scale);

      // Warning links are 3-step chains: Step 1 (action) -> Step 2 (persuade NPC) -> Step 3 (priority)
      if (def.isWarningLink) {
        setGameState((prev) => {
          const cur = prev.prepTasks[taskId];
          return {
            ...prev,
            prepTasks: {
              ...prev.prepTasks,
              [taskId]: {
                ...cur,
                status: 'in_progress',
                quality,
                attempts: (cur?.attempts ?? 0) + 1,
                partialWet: false,
                chainStep: 1,
              },
            },
            preparedness: clampMeter(prev.preparedness + prepGain),
            trust: clampMeter(prev.trust + trustGain),
          };
        });
        showToast(
          `Xong Bước 1/3 (${def.shortLabel})! Bước tiếp: gặp ${def.persuadeNpcLabel} để thuyết phục (+${prepGain} Chuẩn bị)`
        );
        return;
      }

      const solMap: Partial<Record<PrepTaskId, string>> = {
        drainage: 'sol_drainage',
      };
      const mappedSol = solMap[taskId];

      setGameState((prev) => {
        const cur = prev.prepTasks[taskId];
        const nextSolutions =
          mappedSol && !prev.appliedSolutions.includes(mappedSol)
            ? [...prev.appliedSolutions, mappedSol]
            : prev.appliedSolutions;
        return {
          ...prev,
          prepTasks: {
            ...prev.prepTasks,
            [taskId]: {
              status: quality === 'poor' ? 'poor' : 'done',
              quality,
              attempts: (cur?.attempts ?? 0) + 1,
              partialWet: false,
              chainStep: 3,
            },
          },
          preparedness: clampMeter(prev.preparedness + prepGain),
          trust: clampMeter(prev.trust + trustGain),
          appliedSolutions: nextSolutions,
        };
      });
      const label = quality === 'good' ? 'Làm rất tốt' : quality === 'ok' ? 'Hoàn thành ổn' : 'Chưa chuẩn';
      showToast(`${def.shortLabel}: ${label} (+${prepGain} Chuẩn bị, +${trustGain} Niềm tin)`);
    },
    [showToast]
  );

  const handleResolveChainPersuasion = useCallback(
    (task: PrepTaskDef, opt: ChainPersuadeOption) => {
      soundEngine.playGentleHint();
      setActiveNpc(null);
      setGameState((prev) => {
        const cur = prev.prepTasks[task.id];
        return {
          ...prev,
          prepTasks: {
            ...prev.prepTasks,
            [task.id]: {
              ...cur,
              status: 'in_progress',
              chainStep: 2,
              npcPersuaded: true,
            },
          },
          trust: clampMeter(prev.trust + opt.trustDelta),
          preparedness: clampMeter(prev.preparedness + opt.prepDelta),
        };
      });
      showToast(`${task.persuadeNpcLabel}: “${opt.reply}”`);
      setActivePriorityTask(task);
    },
    [showToast]
  );

  const handleCompleteChainPriority = useCallback(
    (task: PrepTaskDef, opt: ChainPriorityOption) => {
      setActivePriorityTask(null);
      soundEngine.playSuccess();
      const solMap: Partial<Record<PrepTaskId, string>> = {
        stream_watch: 'sol_early_warning',
        pass_barrier: 'sol_barrier',
        drainage: 'sol_drainage',
      };
      const mappedSol = solMap[task.id];
      setGameState((prev) => {
        const cur = prev.prepTasks[task.id];
        const nextSolutions =
          mappedSol && !prev.appliedSolutions.includes(mappedSol)
            ? [...prev.appliedSolutions, mappedSol]
            : prev.appliedSolutions;
        const nextState: OpenWorldGameState = {
          ...prev,
          prepTasks: {
            ...prev.prepTasks,
            [task.id]: {
              ...cur,
              status: cur?.quality === 'poor' ? 'poor' : 'done',
              chainStep: 3,
              priorityChoiceId: opt.id,
            },
          },
          preparedness: clampMeter(prev.preparedness + opt.prepDelta),
          trust: clampMeter(prev.trust + opt.trustDelta),
          appliedSolutions: nextSolutions,
        };
        saveGameToStorage(nextState);
        return nextState;
      });
      showToast(
        `Hoàn tất mắt xích ${task.shortLabel} (3/3)! ${opt.echo} (+${opt.prepDelta} Chuẩn bị, +${opt.trustDelta} Niềm tin)`
      );
    },
    [showToast]
  );

  const handlePausePrepTask = useCallback((taskId: PrepTaskId) => {
    setGameState((prev) => {
      const cur = prev.prepTasks[taskId];
      if (!cur || cur.status === 'done' || cur.status === 'poor') return prev;
      return {
        ...prev,
        prepTasks: {
          ...prev.prepTasks,
          [taskId]: { ...cur, status: 'in_progress' },
        },
      };
    });
  }, []);

  const handleCompleteSuddenEvent = useCallback(
    (eventKind: SuddenEventDef['kind'], success: boolean) => {
      setActiveEventModal(null);
      const evDef = SUDDEN_EVENTS.find((e) => e.kind === eventKind);
      if (!evDef) return;
      if (success) soundEngine.playSuccess();
      else soundEngine.playWarning();

      setGameState((prev) => ({
        ...prev,
        activeEvent: null,
        eventCooldownSec: 46,
        resolvedEventCount: prev.resolvedEventCount + (success ? 1 : 0),
        preparedness: clampMeter(prev.preparedness + (success ? evDef.prepReward : 0)),
        trust: clampMeter(prev.trust + (success ? evDef.trustReward : -evDef.trustPenalty)),
      }));
      showToast(
        success
          ? `Đã xử lý "${evDef.title}" (+${evDef.prepReward} Chuẩn bị, +${evDef.trustReward} Niềm tin)!`
          : `Xử lý chưa kịp "${evDef.title}" (-${evDef.trustPenalty} Niềm tin).`
      );
    },
    [showToast]
  );

  const handleDialogueChoice = useCallback((choice: DialogueChoiceOption) => {
    soundEngine.playGentleHint();
    setGameState((prev) => {
      if (prev.talkedChoiceIds.includes(choice.id)) return prev;
      return {
        ...prev,
        talkedChoiceIds: [...prev.talkedChoiceIds, choice.id],
        trust: clampMeter(prev.trust + choice.trustDelta),
        preparedness: clampMeter(prev.preparedness + (choice.prepDelta ?? 0)),
      };
    });
  }, []);

  const handleFinalLastRescueDecision = useCallback((goSaveLast: boolean) => {
    setShowFinalRescueModal(false);
    soundEngine.playLandslide();
    sceneRef.current?.triggerLandslideShake();
    setGameState((prev) => {
      if (!prev.finalChapter) return prev;
      const hasGear = prev.inventory.includes('den_pin') || prev.inventory.includes('tui_so_cuu');
      const savedAll = goSaveLast
        ? FINAL_EVACUATION_PEOPLE.map((p) => p.id)
        : prev.finalChapter.evacuatedIds;
      const fin = {
        ...prev.finalChapter,
        evacuatedIds: savedAll,
        followingId: null,
        attemptedFinalRescue: goSaveLast,
        finalRescueSuccess: goSaveLast,
        risk: Math.min(100, prev.finalChapter.risk + (goSaveLast ? (hasGear ? 12 : 28) : 0)),
      };
      const nextState: OpenWorldGameState = {
        ...prev,
        mode: 'final_summary',
        timeOfDay: 'after_storm',
        finalChapter: fin,
        finalChapterCompleted: true,
        landslidePresentVisible: true,
        playerInjured: prev.playerInjured || (goSaveLast && !hasGear),
        finalSummary: computeFinalSummary(fin, prev),
      };
      saveGameToStorage(nextState);
      return nextState;
    });
  }, []);

  const handleClaimMarketItem = useCallback((itemId: ItemId) => {
    soundEngine.playSuccess();
    setGameState((prev) => ({
      ...prev,
      inventory: prev.inventory.includes(itemId) ? prev.inventory : [...prev.inventory, itemId],
    }));
    showToast(`Đã nhận: ${EMERGENCY_ITEMS[itemId].name}`);
  }, [showToast]);

  const handleHealPlayer = useCallback(() => {
    soundEngine.playSuccess();
    setGameState((prev) => ({ ...prev, playerInjured: false }));
    showToast('Y tá Mai đã băng bó xong — bạn đã hồi phục hoàn toàn!');
  }, [showToast]);

  const handleApplySolution = useCallback(
    (site: SolutionSite) => {
      soundEngine.playSuccess();
      setGameState((prev) => ({
        ...prev,
        appliedSolutions: prev.appliedSolutions.includes(site.id)
          ? prev.appliedSolutions
          : [...prev.appliedSolutions, site.id],
        hasEvacuationMap: prev.hasEvacuationMap || site.id === 'sol_evac_plan',
      }));
      setActiveSolution(null);
      showToast(site.effectText);
    },
    [showToast]
  );

  const handleResetProgress = useCallback(() => {
    clearSavedGame();
    setEquippedItem(null);
    setTrackedWitnessId(null);
    setJournalOpen(false);
    setActiveNpc(null);
    setActiveConsequence(null);
    setActiveSolution(null);
    setCameraMode('third');
    const fresh = createDefaultGameState('present');
    setGameState(fresh);
    sceneRef.current?.setPlayerPose(fresh.savedPresentPose.x, fresh.savedPresentPose.z, fresh.savedPresentPose.yaw);
    showToast('Đã đặt lại tiến trình và bắt đầu lại tại bản Nà Pèn.');
  }, [showToast]);

  // Compute dialogue lines for active NPC dynamically
  const dialogueLines = useMemo(() => {
    if (!activeNpc) return [];
    if (gameState.finalChapterCompleted) return [activeNpc.postStormLine];
    if (activeNpc.isWitness) {
      const rec = gameState.completedMemories[activeNpc.id as WitnessId];
      if (rec?.completed && activeNpc.afterMemoryLine) {
        const echo = rec.presentEchoes && rec.presentEchoes.length > 0 ? rec.presentEchoes : null;
        return echo ? [activeNpc.afterMemoryLine, ...echo] : [activeNpc.afterMemoryLine];
      }
    }
    if (activeNpc.id === 'truong_thon' && allDone && !gameState.finalChapterCompleted) {
      return [
        'Cháu đã nghe đủ cả 4 nhân chứng và ghép trọn bức tranh đêm sạt lở rồi!',
        'Trời vừa chuyển mây đen dày đặc... một đợt mưa lớn mới đang kéo tới bản Nà Pèn! Cháu đã sẵn sàng dẫn bà con sơ tán chưa?',
      ];
    }
    return activeNpc.greetingLines;
  }, [activeNpc, gameState.completedMemories, gameState.finalChapterCompleted, allDone]);

  const activeScenario = gameState.activeMemory ? MEMORY_SCENARIOS[gameState.activeMemory.witnessId] : null;
  const activeDecision =
    activeScenario && gameState.activeMemory?.activeDecisionId
      ? activeScenario.decisions.find((d) => d.id === gameState.activeMemory!.activeDecisionId) ?? null
      : null;

  const followingName =
    gameState.finalChapter?.followingId
      ? FINAL_EVACUATION_PEOPLE.find((p) => p.id === gameState.finalChapter!.followingId)?.name ?? null
      : null;

  const showGameplayHud =
    gameState.mode === 'present' ||
    gameState.mode === 'memory' ||
    gameState.mode === 'final_chapter' ||
    gameState.mode === 'post_storm';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#101824] font-sans">
      {/* Isolated Three.js Canvas Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Title Screen */}
      {gameState.mode === 'title' && (
        <TitleOverlay
          hasSavedProgress={Boolean(savedRef.current)}
          onStart={handleStartNew}
          onContinue={handleContinueSaved}
        />
      )}

      {/* Main Open-World / Memory / Final Chapter HUD */}
      {showGameplayHud && !frozen && (
        <VillageHud
          telemetry={telemetry}
          objective={hudObjective}
          isTrackingWitness={isTrackingWitness}
          onClearTrack={handleClearTrack}
          timeOfDay={gameState.timeOfDay}
          cameraMode={cameraMode}
          collectedClues={gameState.collectedClues}
          inspectedConsequences={gameState.inspectedConsequences}
          appliedSolutions={gameState.appliedSolutions}
          hasEvacuationMap={gameState.hasEvacuationMap}
          muted={muted}
          riskPercent={
            gameState.mode === 'memory'
              ? gameState.activeMemory?.risk ?? 0
              : gameState.mode === 'final_chapter'
              ? gameState.finalChapter?.risk ?? 0
              : null
          }
          riskLabel={gameState.mode === 'final_chapter' ? 'Nguy cơ bản làng' : 'Nguy cơ'}
          followingName={followingName}
          isMemory={gameState.mode === 'memory'}
          showPresentMeters={gameState.mode === 'present'}
          dayNumber={gameState.dayNumber}
          dayElapsedSec={gameState.dayElapsedSec}
          dayPhase={gameState.dayPhase}
          preparedness={gameState.preparedness}
          trust={gameState.trust}
          activeEvent={gameState.activeEvent}
          hotbarItems={hotbarItems}
          equippedItem={equippedItem}
          onToggleEquipItem={handleToggleEquipItem}
          onHolsterItem={handleHolsterItem}
          onOpenJournal={() => {
            setJournalTab('quests');
            setJournalOpen(true);
          }}
          onOpenBag={() => {
            setJournalTab('bag');
            setJournalOpen(true);
          }}
          onToggleCamera={toggleCameraMode}
          onToggleMute={() => {
            soundEngine.unlock();
            setMuted((prev) => {
              const next = !prev;
              soundEngine.setMuted(next);
              return next;
            });
          }}
          onInteract={handleInteract}
        />
      )}

      {/* Touch controls for mobile/tablet */}
      <MobileControls
        visible={showGameplayHud && !frozen}
        hasPrompt={Boolean(telemetry.nearbyPrompt)}
        onMove={(r, f, sp) => sceneRef.current?.setTouchMove(r, f, sp)}
        onLookDelta={(dx, dy) => sceneRef.current?.addTouchLookDelta(dx, dy)}
        onInteract={() => sceneRef.current?.triggerInteract()}
        onJump={() => sceneRef.current?.triggerTouchJump()}
      />

      {/* NPC Dialogue Panel */}
      {activeNpc && (
        <DialoguePanel
          key={activeNpc.id}
          npc={activeNpc}
          lineIndex={dialogueLineIdx}
          lines={dialogueLines}
          memoryCompleted={
            activeNpc.isWitness
              ? Boolean(gameState.completedMemories[activeNpc.id as WitnessId]?.completed)
              : false
          }
          allMemoriesDone={allDone}
          finalDone={gameState.finalChapterCompleted}
          playerInjured={gameState.playerInjured}
          hasSupplyBonus={
            activeNpc.rewardItem && !gameState.inventory.includes(activeNpc.rewardItem) && !activeNpc.isWitness
              ? EMERGENCY_ITEMS[activeNpc.rewardItem].name
              : null
          }
          dialogueChoices={gameState.mode === 'present' ? getNpcDialogueChoices(activeNpc.id) : []}
          talkedChoiceIds={gameState.talkedChoiceIds}
          chainPersuasionTask={
            gameState.mode === 'present'
              ? getPendingPersuasionTask(activeNpc.id, gameState.prepTasks)
              : null
          }
          onResolveChainPersuasion={handleResolveChainPersuasion}
          onSelectChoice={handleDialogueChoice}
          onNext={() => setDialogueLineIdx((i) => i + 1)}
          onStartMemory={
            activeNpc.isWitness
              ? () => handleEnterMemory(activeNpc.id as WitnessId)
              : activeNpc.id === 'co_huong'
              ? () => handleEnterMemory('thay_minh')
              : undefined
          }
          onStartFinalChapter={handleStartFinalChapter}
          onHealPlayer={handleHealPlayer}
          onClaimItem={
            activeNpc.rewardItem ? () => handleClaimMarketItem(activeNpc.rewardItem!) : undefined
          }
          onClose={() => setActiveNpc(null)}
        />
      )}

      {/* Memory Intro Card */}
      {gameState.mode === 'memory_intro' && activeScenario && (
        <MemoryIntroCard scenario={activeScenario} onBegin={handleBeginMemoryPlay} />
      )}

      {/* Memory Active Decision Modal */}
      {gameState.mode === 'memory' && activeDecision && gameState.activeMemory && (
        <MemoryDecisionModal
          decision={activeDecision}
          risk={gameState.activeMemory.risk}
          onChoose={handleMemoryChoice}
        />
      )}

      {/* Memory Climax Banner */}
      {climaxBanner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-xl border border-red-500/70 bg-[#1a1116] p-6 text-center text-white shadow-2xl">
            <h3 className="text-2xl font-extrabold text-amber-300">{climaxBanner.title}</h3>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-200">
              {climaxBanner.text}
            </p>
            <button
              type="button"
              onClick={handleFinishClimax}
              className="mt-6 rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Xem bài học ký ức
            </button>
          </div>
        </div>
      )}

      {/* Memory Lesson Reward Card */}
      {gameState.mode === 'memory_lesson' && activeScenario && gameState.activeMemory && (
        <MemoryLessonModal
          scenario={activeScenario}
          savedNeighbor={gameState.activeMemory.savedNeighbor}
          hadInjury={gameState.activeMemory.hadInjury}
          finalRisk={gameState.activeMemory.risk}
          keptKeepsake={gameState.activeMemory.keptKeepsake}
          lostKeepsake={gameState.activeMemory.lostKeepsake}
          presentEchoes={gameState.activeMemory.presentEchoes}
          onReturn={handleReturnToPresent}
        />
      )}

      {/* Final Chapter High-Risk Last Rescue Choice */}
      {showFinalRescueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-xl border border-red-500/70 bg-[#19121a] p-6 text-slate-100 shadow-2xl">
            <div className="text-xs font-bold text-red-400">Quyết định cuối cùng · Nguy cơ cao</div>
            <h3 className="mt-1 text-xl font-extrabold text-white">
              Sườn đồi đang rung chuyển dữ dội!
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              3/4 người dân đã lên Nhà văn hóa an toàn. Người cuối cùng vẫn đang loay hoay cách sườn đồi không xa. Bạn chọn gì?
            </p>
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => handleFinalLastRescueDecision(true)}
                className="w-full rounded-lg border border-amber-400/70 bg-amber-500/20 p-3.5 text-left text-sm font-semibold text-amber-100 hover:bg-amber-500/30 cursor-pointer"
              >
                Phối hợp cùng đèn pin/còi báo động lao xuống gọi người cuối cùng cùng chạy lên!
              </button>
              <button
                type="button"
                onClick={() => handleFinalLastRescueDecision(false)}
                className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3.5 text-left text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Ở lại chốt cao bảo vệ đoàn người đã sơ tán, báo lực lượng cứu hộ hỗ trợ.
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Summary Modal (4 endings) */}
      {gameState.mode === 'final_summary' && gameState.finalSummary && (
        <FinalSummaryModal
          summary={gameState.finalSummary}
          onContinuePostStorm={() =>
            setGameState((prev) => ({
              ...prev,
              mode: 'post_storm',
              timeOfDay: 'after_storm',
            }))
          }
          onReplayFinalChapter={handleReplayFinalChapter}
          onOpenJournal={() => {
            setJournalTab('lessons');
            setJournalOpen(true);
          }}
        />
      )}

      {/* Present-day Prep Task / Priority Decision / Final Sign Check / Urgent Sudden Event */}
      {(activePrepTask || activePriorityTask || activeFinalSignCheck || activeEventModal) && (
        <ActionMiniGameModal
          task={activePrepTask}
          priorityTask={activePriorityTask}
          finalSignCheck={activeFinalSignCheck}
          partialWet={activePrepTask ? Boolean(gameState.prepTasks[activePrepTask.id]?.partialWet) : false}
          suddenEvent={activeEventModal}
          onCompleteTask={handleCompletePrepTask}
          onPauseTask={handlePausePrepTask}
          onChoosePriority={handleCompleteChainPriority}
          onConfirmFinalSign={handleConfirmFinalSign}
          onCompleteEvent={handleCompleteSuddenEvent}
          onClose={() => {
            setActivePrepTask(null);
            setActiveFinalSignCheck(null);
            setActiveEventModal(null);
          }}
        />
      )}

      {/* Unique Witness Memory Mini-Game */}
      {showMemorySpecialGame && gameState.mode === 'memory' && gameState.activeMemory && (
        <MemorySpecialGame
          witnessId={gameState.activeMemory.witnessId}
          onComplete={handleCompleteMemorySpecialGame}
        />
      )}

      {/* Consequence / Solution Interactive Modal */}
      {(activeConsequence || activeSolution) && (
        <SiteInfoModal
          consequence={activeConsequence}
          solution={activeSolution}
          solutionApplied={
            activeSolution ? gameState.appliedSolutions.includes(activeSolution.id) : false
          }
          onApplySolution={handleApplySolution}
          onClose={() => {
            setActiveConsequence(null);
            setActiveSolution(null);
          }}
        />
      )}

      {/* Journal Modal (J / I) */}
      {journalOpen && (
        <JournalModal
          initialTab={journalTab}
          state={gameState}
          equippedItem={equippedItem}
          onToggleEquipItem={handleToggleEquipItem}
          reducedCameraMotion={reducedCameraMotion}
          onToggleReducedCameraMotion={toggleReducedCameraMotion}
          onReplayMemory={(wid) => handleEnterMemory(wid)}
          onResetProgress={handleResetProgress}
          onClose={() => setJournalOpen(false)}
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          npcPositions={telemetry.npcPositions}
          trackedWitnessId={isTrackingWitness ? trackedWitnessId : null}
          onTrackWitness={handleTrackWitness}
          onClearTrack={handleClearTrack}
        />
      )}

      {/* Non-blocking Toast Banner */}
      {toastText && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-50 w-[min(460px,90vw)] -translate-x-1/2 rounded-lg border border-amber-400/70 bg-[#101824]/95 px-4 py-2.5 text-center text-xs sm:text-sm font-semibold text-amber-100 shadow-xl">
          {toastText}
        </div>
      )}
    </div>
  );
}
