import { AlertTriangle, Backpack, BookOpen, Check, Clock, Compass, Eye, ShieldCheck, User, Users, Volume2, VolumeX } from 'lucide-react';
import { Minimap } from './Minimap';
import { QuickHotbar } from './QuickHotbar';
import type { EquippableItemId, EquippableItemMeta } from '../game/equippedItems';
import type { CameraMode, LiveSceneTelemetry, NearbyPrompt } from '../three/VillageScene';
import type { QuestObjectiveTarget } from '../game/openWorldState';
import type { TimeOfDay } from '../game/villageData';
import {
  DAY_CYCLE_SEC,
  SUDDEN_EVENTS,
  getDayPhaseLabel,
  type ActiveSuddenEvent,
  type DayPhase,
} from '../game/gameplayLoop';

interface VillageHudProps {
  telemetry: LiveSceneTelemetry;
  objective: QuestObjectiveTarget;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  collectedClues: string[];
  inspectedConsequences?: string[];
  appliedSolutions?: string[];
  hasEvacuationMap: boolean;
  muted: boolean;
  riskPercent: number | null;
  riskLabel?: string;
  followingName?: string | null;
  isMemory?: boolean;
  showPresentMeters?: boolean;
  dayNumber?: number;
  dayElapsedSec?: number;
  dayPhase?: DayPhase;
  preparedness?: number;
  trust?: number;
  activeEvent?: ActiveSuddenEvent | null;
  hotbarItems?: EquippableItemMeta[];
  equippedItem?: EquippableItemId | null;
  onToggleEquipItem?: (id: EquippableItemId) => void;
  onHolsterItem?: () => void;
  onOpenJournal: () => void;
  onOpenBag: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onInteract: (prompt: NearbyPrompt) => void;
  isTrackingWitness?: boolean;
  onClearTrack?: () => void;
}

const TIME_LABELS: Record<TimeOfDay, string> = {
  morning: 'Buổi sáng',
  afternoon: 'Buổi chiều',
  dusk: 'Chập tối',
  storm: 'Đêm mưa bão',
  after_storm: 'Sau cơn mưa',
};

export function VillageHud({
  telemetry,
  objective,
  timeOfDay,
  cameraMode,
  collectedClues,
  inspectedConsequences = [],
  appliedSolutions = [],
  hasEvacuationMap,
  muted,
  riskPercent,
  riskLabel = 'Nguy cơ',
  followingName,
  isMemory = false,
  showPresentMeters = false,
  dayNumber = 1,
  dayElapsedSec = 0,
  dayPhase = 'afternoon',
  preparedness = 0,
  trust = 0,
  activeEvent = null,
  hotbarItems = [],
  equippedItem = null,
  onToggleEquipItem,
  onHolsterItem,
  onOpenJournal,
  onOpenBag,
  onToggleCamera,
  onToggleMute,
  onInteract,
  isTrackingWitness = false,
  onClearTrack,
}: VillageHudProps) {
  const activeEventDef = activeEvent
    ? SUDDEN_EVENTS.find((e) => e.kind === activeEvent.kind) ?? null
    : null;
  const eventDistM = activeEventDef
    ? Math.round(Math.hypot(activeEventDef.x - telemetry.playerX, activeEventDef.z - telemetry.playerZ))
    : 0;
  const dayPct = Math.min(100, Math.max(0, (dayElapsedSec / DAY_CYCLE_SEC) * 100));
  const isRiskMode = riskPercent !== null;

  // Directional compass bearing toward current objective (relative to camera forward)
  const dx = objective.x - telemetry.playerX;
  const dz = objective.z - telemetry.playerZ;
  const distM = Math.round(Math.hypot(dx, dz));
  // World forward direction of camera at yaw: (-sinY, -cosY)
  const angleToTarget = Math.atan2(dx, dz);
  const relAngleDeg = ((-angleToTarget + telemetry.cameraYaw) * 180) / Math.PI + 180;

  const vignetteStrength = isMemory ? 0.68 : timeOfDay === 'storm' ? 0.56 : timeOfDay === 'dusk' ? 0.44 : timeOfDay === 'afternoon' ? 0.36 : 0.16;

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Subtle atmospheric edge vignette & cool-night shadow framing (pure CSS, zero WebGL cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transition-opacity duration-700"
        style={{
          background: `radial-gradient(ellipse at center, rgba(6,10,18,0) 48%, rgba(4,8,16,${vignetteStrength}) 100%)`,
        }}
      />
      {/* Ultra-light film grain visible subtly inside past memories */}
      {isMemory && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 opacity-[0.06] mix-blend-overlay"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.9'/%3E%3C/svg%3E")`,
          }}
        />
      )}

      {/* Dynamic First-Person Center Crosshair & [E] Aim Prompt */}
      {cameraMode === 'first' && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
          <div
            className={`flex items-center justify-center rounded-full border-2 transition-all duration-150 ${
              telemetry.crosshairFocused && telemetry.nearbyPrompt
                ? 'h-8 w-8 border-amber-300 bg-amber-400/15 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                : telemetry.pointerLocked
                ? 'h-4 w-4 border-white/85 bg-white/10'
                : 'h-3.5 w-3.5 border-white/55 bg-white/10'
            }`}
            aria-hidden="true"
          >
            <div
              className={`rounded-full transition-all duration-150 ${
                telemetry.crosshairFocused && telemetry.nearbyPrompt
                  ? 'h-1.5 w-1.5 bg-amber-300'
                  : 'h-1 w-1 bg-white/95'
              }`}
            />
          </div>

          {telemetry.crosshairFocused && telemetry.nearbyPrompt && (
            <div className="mt-2.5 flex items-center gap-1.5 rounded-md border border-amber-400/80 bg-[#0f1724]/92 px-2.5 py-1 text-xs font-bold text-amber-100 shadow-lg whitespace-nowrap">
              <span className="flex h-4 w-4 items-center justify-center rounded bg-amber-400 font-mono text-[10px] font-extrabold text-slate-950">
                {telemetry.nearbyPrompt.keyHint}
              </span>
              <span>{telemetry.nearbyPrompt.label}</span>
            </div>
          )}

          {!telemetry.pointerLocked && !telemetry.crosshairFocused && (
            <div className="mt-3 rounded bg-[#0f1724]/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-200/90 whitespace-nowrap">
              Nhấn chuột trái để khóa tâm
            </div>
          )}
        </div>
      )}

      {/* Screen-space projected NPC / hotspot labels (compact & proximity-fading) */}
      {telemetry.markers.map((m) => (
        <div
          key={m.id}
          className="absolute -translate-x-1/2 -translate-y-full text-center transition-opacity duration-150"
          style={{
            left: m.x,
            top: m.y,
            opacity: m.opacity ?? 1,
          }}
        >
          <div
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold shadow"
            style={{
              backgroundColor: 'rgba(11, 18, 30, 0.78)',
              color: m.color,
              border: `1px solid ${m.color}55`,
              whiteSpace: 'nowrap',
            }}
          >
            {m.completed && (
              <span
                className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500/90 text-slate-950"
                aria-label="Đã nghe kể"
              >
                <Check className="h-2 w-2 stroke-[3]" aria-hidden="true" />
              </span>
            )}
            <span>{m.label}</span>
            {m.subLabel && m.kind !== 'npc' && (
              <span className="font-normal text-slate-300/90">· {m.subLabel}</span>
            )}
          </div>
        </div>
      ))}

      {/* Top-Left: Objective Tracker + Risk Bar (inside memory / final chapter) */}
      <div className="fixed left-3 top-3 sm:left-4 sm:top-4 max-w-[min(360px,62vw)] space-y-2">
        <div
          className={`rounded-lg border px-3.5 py-2.5 shadow-lg ${
            isTrackingWitness
              ? 'border-amber-400/80 bg-[#1a1812]/92'
              : 'border-slate-600/80 bg-[#101824]/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-amber-300">{TIME_LABELS[timeOfDay]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums truncate">{objective.progressText}</span>
            </div>
            {isTrackingWitness && onClearTrack && (
              <button
                type="button"
                onClick={onClearTrack}
                className="pointer-events-auto shrink-0 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
              >
                Hủy
              </button>
            )}
          </div>
          <div className="mt-1 flex items-start gap-2 text-xs sm:text-sm font-semibold text-white leading-snug">
            <Compass
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: objective.color, transform: `rotate(${relAngleDeg}deg)` }}
              aria-hidden="true"
            />
            <span>
              {objective.label}{' '}
              <span className="font-mono text-xs font-normal text-slate-300 tabular-nums">
                ({distM}m)
              </span>
            </span>
          </div>
        </div>

        {followingName && (
          <div className="rounded-lg border border-emerald-500/60 bg-emerald-950/90 px-3 py-1.5 text-xs font-semibold text-emerald-200 shadow">
            Đang dẫn: {followingName} → Lên Nhà văn hóa!
          </div>
        )}

        {isRiskMode && (
          <div className="rounded-lg border border-red-500/60 bg-[#1b1218]/92 px-3.5 py-2 shadow-lg">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-red-300">{riskLabel}</span>
              <span className="font-mono tabular-nums text-white">{Math.round(riskPercent)}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${Math.min(100, Math.max(0, riskPercent))}%`,
                  backgroundColor:
                    riskPercent >= 75 ? '#ef4444' : riskPercent >= 45 ? '#f59e0b' : '#22c55e',
                }}
              />
            </div>
          </div>
        )}

        {showPresentMeters && !isRiskMode && (
          <div className="rounded-lg border border-slate-600/80 bg-[#101824]/92 px-3 py-2 text-[11px] shadow-lg space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-slate-200">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Buổi {dayNumber} · {getDayPhaseLabel(dayPhase)}
              </span>
              <span className="font-mono text-slate-400 tabular-nums">{Math.round(dayPct)}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${dayPct}%`,
                  backgroundColor:
                    dayPhase === 'night' ? '#ef4444' : dayPhase === 'dusk' ? '#f59e0b' : '#38bdf8',
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                    Chuẩn bị
                  </span>
                  <span className="font-mono text-white tabular-nums">{preparedness}</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${preparedness}%` }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3 text-sky-400" aria-hidden="true" />
                    Niềm tin
                  </span>
                  <span className="font-mono text-white tabular-nums">{trust}</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-sky-400" style={{ width: `${trust}%` }} />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeEvent && activeEventDef && !isRiskMode && (
          <div className="rounded-lg border border-red-500/80 bg-[#2a1216]/95 px-3 py-2 text-xs text-red-100 shadow-lg">
            <div className="flex items-center justify-between gap-2 font-bold">
              <span className="inline-flex items-center gap-1 text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Sự cố bất ngờ ({eventDistM}m)
              </span>
              <span className="font-mono text-amber-300 tabular-nums">
                {Math.ceil(activeEvent.remainingSec)}s
              </span>
            </div>
            <div className="mt-0.5 font-semibold text-white">{activeEventDef.title}</div>
          </div>
        )}
      </div>

      {/* Top-Right: Minimap + Compact Controls */}
      <div className="pointer-events-auto fixed right-3 top-3 sm:right-4 sm:top-4 flex flex-col items-end gap-2">
        <div className="hidden sm:block">
          <Minimap
            telemetry={telemetry}
            objective={objective}
            collectedClues={collectedClues}
            inspectedConsequences={inspectedConsequences}
            appliedSolutions={appliedSolutions}
            hasEvacuationMap={hasEvacuationMap}
            isMemory={isRiskMode && !followingName && timeOfDay !== 'after_storm'}
            isFinal={Boolean(followingName) || riskLabel.includes('Bản làng')}
            isTrackingWitness={isTrackingWitness}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCamera}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-[#101824]/92 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            title="Đổi góc nhìn thứ nhất / thứ ba (V)"
          >
            {cameraMode === 'first' ? (
              <Eye className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            ) : (
              <User className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{cameraMode === 'first' ? 'Thứ 1 (V)' : 'Thứ 3 (V)'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenJournal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-[#101824]/92 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            title="Mở Nhật ký (J)"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">Nhật ký (J)</span>
          </button>
          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-600/80 bg-[#101824]/92 px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            title="Mở Túi đồ (I)"
          >
            <Backpack className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span className="hidden sm:inline">Túi</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="rounded-lg border border-slate-600/80 bg-[#101824]/92 p-1.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-300" />}
          </button>
        </div>
      </div>

      {/* Bottom-Center: Context Interaction Prompt (Third-Person or non-crosshair fallback) */}
      {telemetry.nearbyPrompt && !(cameraMode === 'first' && telemetry.crosshairFocused) && (
        <div className="pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={() => onInteract(telemetry.nearbyPrompt!)}
            className="inline-flex items-center gap-2.5 rounded-lg border border-amber-400/80 bg-[#101824]/95 px-4 py-2.5 text-sm font-bold text-white shadow-xl transition-colors hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded bg-amber-400 font-mono text-xs font-extrabold text-slate-950">
              {telemetry.nearbyPrompt.keyHint}
            </span>
            <span>{telemetry.nearbyPrompt.label}</span>
          </button>
        </div>
      )}

      {/* Compact Hotbar (Ô đồ nhanh) — click or press 1–5 to equip, X/0 to holster */}
      {hotbarItems.length > 0 && onToggleEquipItem && onHolsterItem && (
        <QuickHotbar
          items={hotbarItems}
          equippedItem={equippedItem}
          onToggleEquip={onToggleEquipItem}
          onHolster={onHolsterItem}
        />
      )}

      {/* Subtle desktop keybind hint */}
      {!telemetry.nearbyPrompt && (
        <div className="hidden md:block fixed bottom-3 left-1/2 -translate-x-1/2 rounded-md bg-[#101824]/75 px-3 py-1 text-[11px] text-slate-300 whitespace-nowrap">
          {cameraMode === 'first'
            ? 'WASD di chuyển · Shift chạy · Space nhảy · 1–5 lấy đồ · X cất · E tương tác · V đổi góc nhìn · J nhật ký'
            : 'WASD / Mũi tên di chuyển · Shift chạy · Space nhảy · Kéo chuột xoay · 1–5 lấy đồ · V đổi góc nhìn · E tương tác'}
        </div>
      )}
    </div>
  );
}
