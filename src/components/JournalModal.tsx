import { useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Navigation,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CONSEQUENCE_SITES,
  EMERGENCY_ITEMS,
  HAZARD_CLUES,
  MEMORY_SCENARIOS,
  SOLUTION_SITES,
  VILLAGE_NPCS,
  WARNING_CHAIN_TIMELINE,
  WITNESS_LOCATION_HINTS,
  WITNESS_ORDER,
  type NpcId,
  type WitnessId,
} from '../game/villageData';
import {
  getActiveObjective,
  getCompletedMemoryCount,
  type OpenWorldGameState,
} from '../game/openWorldState';
import {
  PREP_TASK_DEFS,
  getCompletedWarningLinksCount,
  getTaskChainStep,
} from '../game/gameplayLoop';
import type { EquippableItemId } from '../game/equippedItems';

interface JournalModalProps {
  initialTab?: 'quests' | 'lessons' | 'clues' | 'impact' | 'bag';
  state: OpenWorldGameState;
  equippedItem?: EquippableItemId | null;
  onToggleEquipItem?: (itemId: EquippableItemId) => void;
  reducedCameraMotion?: boolean;
  onToggleReducedCameraMotion?: () => void;
  onReplayMemory: (witnessId: WitnessId) => void;
  onResetProgress: () => void;
  onClose: () => void;
  playerX?: number;
  playerZ?: number;
  npcPositions?: Array<{ id: NpcId; x: number; z: number }>;
  trackedWitnessId?: WitnessId | null;
  onTrackWitness?: (witnessId: WitnessId) => void;
  onClearTrack?: () => void;
}

export function JournalModal({
  initialTab = 'quests',
  state,
  equippedItem = null,
  onToggleEquipItem,
  reducedCameraMotion = false,
  onToggleReducedCameraMotion,
  onReplayMemory,
  onResetProgress,
  onClose,
  playerX,
  playerZ,
  npcPositions = [],
  trackedWitnessId = null,
  onTrackWitness,
  onClearTrack,
}: JournalModalProps) {
  const [tab, setTab] = useState<'quests' | 'lessons' | 'clues' | 'impact' | 'bag'>(initialTab);
  const completedCount = getCompletedMemoryCount(state);
  const objective = getActiveObjective(state);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-600 bg-[#101824] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/80 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Nhật ký hành trình</h2>
            <p className="text-xs text-slate-400">
              Bản Nà Pèn · {completedCount}/4 ký ức · {state.collectedClues.length}/{HAZARD_CLUES.length} dấu hiệu
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Đóng nhật ký"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="flex flex-wrap gap-1 border-b border-slate-700/70 bg-slate-900/60 px-4 py-2">
          {[
            { id: 'quests', label: 'Nhiệm vụ', Icon: Compass },
            { id: 'lessons', label: `Ký ức (${completedCount}/4)`, Icon: BookOpen },
            { id: 'clues', label: `Dấu hiệu (${state.collectedClues.length}/${HAZARD_CLUES.length})`, Icon: ShieldAlert },
            {
              id: 'impact',
              label: `Hậu quả & Giải pháp (${state.inspectedConsequences.length + state.appliedSolutions.length}/${CONSEQUENCE_SITES.length + SOLUTION_SITES.length})`,
              Icon: ShieldCheck,
            },
            { id: 'bag', label: `Túi đồ (${state.inventory.length})`, Icon: Backpack },
          ].map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as typeof tab)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="panel-scroll flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'quests' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-400/40 bg-amber-500/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-300">
                    {trackedWitnessId
                      ? `Đang chỉ đường · ${VILLAGE_NPCS.find((n) => n.id === trackedWitnessId)?.name ?? ''}`
                      : `Mục tiêu hiện tại · ${objective.progressText}`}
                  </div>
                  {trackedWitnessId && onClearTrack && (
                    <button
                      type="button"
                      onClick={onClearTrack}
                      className="rounded border border-amber-400/50 bg-slate-900/60 px-2 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-slate-800 cursor-pointer"
                    >
                      Hủy chỉ đường
                    </button>
                  )}
                </div>
                <div className="mt-1 text-base font-bold text-white">
                  {trackedWitnessId
                    ? `Đi tới ${VILLAGE_NPCS.find((n) => n.id === trackedWitnessId)?.name ?? ''} (${WITNESS_LOCATION_HINTS[trackedWitnessId]})`
                    : objective.label}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-300">Tiến độ gặp 4 nhân chứng</h3>
                  <span className="text-[11px] text-slate-400">
                    Chọn &ldquo;Chỉ đường&rdquo; để bật mũi tên dẫn đường 3D &amp; bản đồ nhỏ
                  </span>
                </div>
                {WITNESS_ORDER.map((wid) => {
                  const npc = VILLAGE_NPCS.find((n) => n.id === wid)!;
                  const done = Boolean(state.completedMemories[wid]?.completed);
                  const isTracking = trackedWitnessId === wid;
                  const livePos = npcPositions.find((p) => p.id === wid);
                  const tx = livePos?.x ?? npc.x;
                  const tz = livePos?.z ?? npc.z;
                  const distM =
                    playerX !== undefined && playerZ !== undefined
                      ? Math.round(Math.hypot(tx - playerX, tz - playerZ))
                      : null;
                  const canGuide =
                    onTrackWitness &&
                    (state.mode === 'present' || state.mode === 'post_storm');

                  return (
                    <div
                      key={wid}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                        isTracking
                          ? 'border-amber-400/70 bg-amber-500/10'
                          : 'border-slate-700/60 bg-slate-900/35'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">{npc.name}</span>
                          <span className={`text-[11px] font-semibold ${done ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {done ? '· Hoàn thành' : '· Chưa nghe kể'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">{npc.role}</div>
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-sky-300">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>
                            {WITNESS_LOCATION_HINTS[wid]}
                            {distM !== null ? ` · cách ${distM}m` : ''}
                          </span>
                        </div>
                      </div>

                      {canGuide && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isTracking && onClearTrack) {
                              onClearTrack();
                            } else {
                              onTrackWitness(wid);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isTracking
                              ? 'border border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                              : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          }`}
                        >
                          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isTracking ? 'Hủy chỉ đường' : 'Chỉ đường'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Chuỗi cảnh báo (4 links) + 2 Prep tasks */}
              <div className="rounded-lg border border-slate-700 bg-slate-900/65 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-amber-300">
                    Chuỗi cảnh báo ({getCompletedWarningLinksCount(state.prepTasks)}/4 mắt xích)
                  </h3>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-emerald-300 font-semibold">Chuẩn bị: {state.preparedness}/100</span>
                    <span className="text-sky-300 font-semibold">Niềm tin: {state.trust}/100</span>
                  </div>
                </div>
                <div className="divide-y divide-slate-700/60">
                  {PREP_TASK_DEFS.map((def) => {
                    const rec = state.prepTasks[def.id];
                    const step = getTaskChainStep(rec);
                    const statusText =
                      rec?.status === 'locked'
                        ? 'Chưa mở'
                        : def.isWarningLink
                        ? step >= 3
                          ? rec?.quality === 'good'
                            ? 'Hoàn thành (Tốt)'
                            : 'Hoàn thành'
                          : `Bước ${step + 1}/3`
                        : rec?.status === 'done'
                        ? 'Hoàn thành'
                        : rec?.status === 'poor'
                        ? 'Chưa chuẩn'
                        : rec?.status === 'in_progress'
                        ? 'Đang làm dở'
                        : 'Chưa làm';
                    const statusColor =
                      (def.isWarningLink ? step >= 3 : rec?.status === 'done')
                        ? 'text-emerald-400'
                        : rec?.status === 'poor'
                        ? 'text-orange-300'
                        : rec?.status === 'locked'
                        ? 'text-slate-500'
                        : step > 0 || rec?.status === 'in_progress'
                        ? 'text-sky-300'
                        : 'text-amber-300';
                    return (
                      <div key={def.id} className="py-2.5 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-white">
                              {def.isWarningLink ? 'Mắt xích · ' : 'Chuẩn bị · '}
                              {def.shortLabel}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {rec?.status === 'locked'
                                ? 'Nghe ký ức nhân chứng để mở khóa'
                                : def.isWarningLink && step === 1
                                ? `Bước tiếp: Gặp ${def.persuadeNpcLabel} để thuyết phục`
                                : def.isWarningLink && step === 2
                                ? 'Bước tiếp: Chọn quyết định ưu tiên'
                                : def.zoneHint}
                            </div>
                          </div>
                          <span className={`font-semibold whitespace-nowrap ${statusColor}`}>
                            {statusText}
                          </span>
                        </div>
                        {def.isWarningLink && rec?.status !== 'locked' && (
                          <div className="flex flex-wrap gap-1.5 text-[10px]">
                            <span
                              className={`rounded px-2 py-0.5 font-semibold ${
                                step >= 1 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-amber-200'
                              }`}
                            >
                              {step >= 1 ? '✓ ' : ''}1. Thao tác
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 font-semibold ${
                                step >= 2
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : step === 1
                                  ? 'bg-sky-500/20 text-sky-200'
                                  : 'bg-slate-800 text-slate-500'
                              }`}
                            >
                              {step >= 2 ? '✓ ' : ''}2. Thuyết phục {def.persuadeNpcLabel}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 font-semibold ${
                                step >= 3
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : step === 2
                                  ? 'bg-sky-500/20 text-sky-200'
                                  : 'bg-slate-800 text-slate-500'
                              }`}
                            >
                              {step >= 3 ? '✓ ' : ''}3. Quyết định ưu tiên
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/60 pt-3">
                <button
                  type="button"
                  onClick={onResetProgress}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-400 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đặt lại toàn bộ tiến trình lưu</span>
                </button>

                {onToggleReducedCameraMotion && (
                  <button
                    type="button"
                    onClick={onToggleReducedCameraMotion}
                    className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      reducedCameraMotion
                        ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300'
                        : 'border-slate-600 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <span>Giảm rung camera</span>
                    <span className="font-mono text-[10px]">
                      {reducedCameraMotion ? 'BẬT' : 'TẮT'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'lessons' && (
            <div className="space-y-4">
              {/* Chronological night timeline: 17:40 → 22:47 */}
              <div className="rounded-lg border border-amber-500/40 bg-[#151d2c] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-amber-300">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span>Đêm đó đã xảy ra chuyện gì? (17:40 → 22:47)</span>
                  </h3>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {completedCount}/4 mắt xích
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 border-l-2 border-slate-700 pl-3.5">
                  {WARNING_CHAIN_TIMELINE.map((link) => {
                    const done = Boolean(state.completedMemories[link.witnessId]?.completed);
                    return (
                      <div key={link.witnessId} className="relative text-xs">
                        <span
                          className={`absolute -left-[20px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[#151d2c] ${
                            done ? 'bg-amber-400' : 'bg-slate-600'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-amber-300 tabular-nums">{link.timeStamp}</span>
                          <span className="font-semibold text-white">{link.title}</span>
                          <span className="text-slate-400">· {link.actorLabel}</span>
                        </div>
                        <p className="mt-0.5 text-slate-300 leading-relaxed">
                          {done
                            ? link.breakPoint
                            : 'Chưa mở khóa — tìm gặp nhân chứng để ghép mảnh này.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
                {completedCount === 4 && (
                  <p className="mt-3 rounded bg-emerald-950/50 px-3 py-2 text-xs text-emerald-200">
                    Đã ghép trọn 4 mảnh ký ức! Kẻng cảnh báo không vang kịp vì cả 4 mắt xích đều đứt: chưa tin trẻ nhỏ → mất sóng → mưa gió át kẻng → sạt đèo cắt đường. Hãy áp dụng cả 4 trong chương cuối cùng Trưởng thôn Hoàng!
                  </p>
                )}
              </div>

              {/* Individual memory cards + Replay button */}
              {WITNESS_ORDER.map((wid) => {
                const sc = MEMORY_SCENARIOS[wid];
                const rec = state.completedMemories[wid];
                const npc = VILLAGE_NPCS.find((n) => n.id === wid)!;
                return (
                  <div
                    key={wid}
                    className={`rounded-lg border p-4 ${
                      rec?.completed
                        ? 'border-emerald-500/40 bg-emerald-950/20'
                        : 'border-slate-700 bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-400">
                          <span className="font-mono text-amber-300">{sc.timeStamp}</span> · {npc.name} · {sc.storyTitle}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-white">
                          {rec?.completed ? sc.lessonTitle : 'Ký ức nhân chứng tại bản'}
                        </h3>
                        <div className="mt-1 text-[11px] text-slate-300">
                          {rec?.completed
                            ? 'Đã mở khóa mắt xích cảnh báo tương ứng'
                            : `Địa điểm thật: ${sc.chainLinkTitle}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onReplayMemory(wid)}
                        className="rounded-md bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                      >
                        {rec?.completed ? 'Chơi lại' : 'Vào ký ức'}
                      </button>
                    </div>
                    {rec?.completed ? (
                      <>
                        <p className="mt-2 text-sm text-slate-200 leading-relaxed">{sc.lessonText}</p>
                        {rec.presentEchoes && rec.presentEchoes.length > 0 && (
                          <div className="mt-2 space-y-0.5 text-xs text-amber-200/90">
                            {rec.presentEchoes.map((e, i) => (
                              <div key={i}>• {e}</div>
                            ))}
                          </div>
                        )}
                        <div className="mt-2 text-xs text-slate-400 tabular-nums">
                          Nguy cơ cuối ký ức: {rec.finalRisk}% · {rec.savedNeighbor ? 'Đã hỗ trợ người khác' : 'Ưu tiên thoát thân'}
                        </div>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-400">
                        Hãy tìm và hỏi chuyện {npc.name} trong bản để nhập vai ký ức này.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'clues' && (
            <div className="space-y-2.5">
              {HAZARD_CLUES.map((clue) => {
                const found = state.collectedClues.includes(clue.id);
                return (
                  <div
                    key={clue.id}
                    className={`rounded-lg border p-3.5 ${
                      found ? 'border-amber-500/40 bg-amber-950/20' : 'border-slate-700/80 bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {found ? clue.label : 'Dấu hiệu chưa khám phá'}
                      </span>
                      {found && <CheckCircle2 className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />}
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      {found ? clue.desc : 'Đi quanh làng để tìm các vòng sáng màu cam và nhấn E ghi chép.'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'impact' && (
            <div className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-red-300">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <span>Hậu quả sạt lở ({state.inspectedConsequences.length}/{CONSEQUENCE_SITES.length})</span>
                  </h3>
                </div>
                {CONSEQUENCE_SITES.map((site) => {
                  const found = state.inspectedConsequences.includes(site.id);
                  return (
                    <div
                      key={site.id}
                      className={`rounded-lg border p-3.5 ${
                        found ? 'border-red-500/45 bg-red-950/20' : 'border-slate-700/80 bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">
                          {site.title}
                        </span>
                        <span className={`text-[11px] font-semibold shrink-0 ${found ? 'text-red-300' : 'text-slate-400'}`}>
                          {found ? 'Đã ghi nhận' : 'Chưa xem'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {found ? site.impactSummary : `Khám phá điểm đánh dấu đỏ (${site.category}) trong bản làng để tìm hiểu hậu quả thực tế.`}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-300">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Giải pháp phòng chống ({state.appliedSolutions.length}/{SOLUTION_SITES.length})</span>
                  </h3>
                </div>
                {SOLUTION_SITES.map((site) => {
                  const applied = state.appliedSolutions.includes(site.id);
                  return (
                    <div
                      key={site.id}
                      className={`rounded-lg border p-3.5 ${
                        applied ? 'border-emerald-500/45 bg-emerald-950/20' : 'border-slate-700/80 bg-slate-900/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{site.title}</span>
                        <span className={`text-[11px] font-semibold shrink-0 ${applied ? 'text-emerald-400' : 'text-slate-400'}`}>
                          {applied ? 'Đã triển khai' : 'Chưa làm'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                        {applied ? site.effectText : `Tìm cột mốc xanh (${site.category}) và nhấn E để triển khai ngay trên bản đồ 3D.`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'bag' && (
            <div className="space-y-3">
              {state.playerInjured && (
                <div className="rounded-lg border border-red-500/50 bg-red-950/30 p-3 text-xs text-red-200">
                  Bạn đang có vết trầy xước nhẹ từ ký ức. Hãy ghé Trạm y tế gặp Y tá Mai để băng bó!
                </div>
              )}
              <div className="rounded-lg border border-slate-700/70 bg-slate-900/40 px-3 py-2 text-xs text-slate-300">
                Mặc định hai tay trống. Nhấn <strong className="text-amber-300">Lấy ra</strong> (hoặc phím <strong className="font-mono text-amber-300">1–5</strong>) để cầm vật ở tay phải; nhấn <strong className="text-amber-300">Cất đi</strong> (hoặc <strong className="font-mono text-amber-300">X</strong>) để cất về túi.
              </div>
              {state.hasEvacuationMap && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-3.5 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-emerald-300">
                        Sơ đồ thoát hiểm bản Nà Pèn
                        {equippedItem === 'ban_do' && (
                          <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            Đang cầm
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        Đã mở đường xanh hướng dẫn sơ tán trực tiếp trên minimap!
                      </div>
                    </div>
                    {onToggleEquipItem && (
                      <button
                        type="button"
                        onClick={() => onToggleEquipItem('ban_do')}
                        className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          equippedItem === 'ban_do'
                            ? 'bg-slate-700 text-slate-100 hover:bg-slate-600'
                            : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        }`}
                      >
                        {equippedItem === 'ban_do' ? 'Cất đi' : 'Lấy ra'}
                      </button>
                    )}
                  </div>
                </div>
              )}
              {state.inventory.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Túi đồ chưa có vật phẩm khẩn cấp. Hãy gặp Cô Hương ở tạp hóa hoặc hoàn thành ký ức của các nhân chứng để nhận đồ phòng thân.
                </p>
              ) : (
                state.inventory.map((id) => {
                  const item = EMERGENCY_ITEMS[id];
                  const isEquipped = equippedItem === id;
                  return (
                    <div
                      key={id}
                      className={`rounded-lg border p-3.5 ${
                        isEquipped
                          ? 'border-amber-400/70 bg-amber-500/10'
                          : 'border-slate-700 bg-slate-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-amber-300">{item.name}</span>
                            {isEquipped && (
                              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                Đang cầm
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{item.sourceLabel}</div>
                          <p className="mt-1 text-xs text-slate-300">{item.desc}</p>
                        </div>
                        {onToggleEquipItem && (
                          <button
                            type="button"
                            onClick={() => onToggleEquipItem(id)}
                            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              isEquipped
                                ? 'bg-slate-700 text-slate-100 hover:bg-slate-600'
                                : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                            }`}
                          >
                            {isEquipped ? 'Cất đi' : 'Lấy ra'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
