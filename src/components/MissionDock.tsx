import { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Send,
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import type { MissionConfig, QuizOption } from '../game/missions';
import type { EssayEvaluationResult } from '../game/essayEvaluator';

interface MissionDockProps {
  mission: MissionConfig;
  selectedOptionId: QuizOption['id'] | null;
  mcqFeedback: QuizOption | null;
  essayText: string;
  essayLoading: boolean;
  essayResult: EssayEvaluationResult | null;
  showManualChips: boolean;
  fullExplanationShown: boolean;
  onSelectOption: (option: QuizOption) => void;
  onRetryMcq: () => void;
  onNextMission: () => void;
  onEssayChange: (val: string) => void;
  onSubmitEssay: () => void;
  onRequestHint: () => void;
  onAppendChip: (chip: string) => void;
  onRevealFullExplanation: () => void;
}

export function MissionDock({
  mission,
  selectedOptionId,
  mcqFeedback,
  essayText,
  essayLoading,
  essayResult,
  showManualChips,
  fullExplanationShown,
  onSelectOption,
  onRetryMcq,
  onNextMission,
  onEssayChange,
  onSubmitEssay,
  onRequestHint,
  onAppendChip,
  onRevealFullExplanation,
}: MissionDockProps) {
  const [collapsed, setCollapsed] = useState(false);

  // Auto-expand when mission changes so user immediately sees the new challenge
  useEffect(() => {
    setCollapsed(false);
  }, [mission.id]);

  const showChips =
    mission.type === 'essay' &&
    Boolean(showManualChips || essayResult?.showChips) &&
    !fullExplanationShown &&
    essayResult?.status !== 'dung';

  return (
    <section
      aria-label={`Nhiệm vụ ${mission.id}: ${mission.shortTitle}`}
      className="fixed bottom-2.5 left-1/2 z-20 w-[min(940px,96vw)] -translate-x-1/2 pointer-events-none"
    >
      {/* Collapse/Expand Handle attached directly to top edge */}
      <div className="flex justify-center mb-1 pointer-events-auto">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1.5 rounded-t-lg border border-white/15 px-3.5 py-1 text-xs font-medium text-slate-200 hover:text-white cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.90)' }}
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hiện nhiệm vụ {mission.id}/5</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thu gọn để xem 3D</span>
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div
          className="panel-scroll max-h-[48vh] sm:max-h-[40vh] overflow-y-auto rounded-xl border border-white/15 p-3 sm:p-3.5 shadow-2xl pointer-events-auto"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
        >
          {/* Mission Heading Row (clean unboxed metadata, no pill soup) */}
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2">
            <h2 className="text-sm sm:text-base font-bold text-white">
              Nhiệm vụ {mission.id}: {mission.shortTitle}
            </h2>
            <span className="text-xs text-slate-300">{mission.locationLabel}</span>
          </div>

          {mission.type === 'mcq' ? (
            <>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-200 mb-3">
                {mission.prompt}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {mission.options?.map((opt) => {
                  const isSelected = selectedOptionId === opt.id;
                  const locked = mcqFeedback !== null;
                  let btnClass =
                    'border-white/15 bg-slate-800/95 text-slate-100 hover:bg-slate-700/95 hover:border-amber-300/60';
                  if (isSelected && opt.isCorrect) {
                    btnClass = 'border-[#22C55E] bg-[#22C55E] text-slate-950 font-semibold';
                  } else if (isSelected && !opt.isCorrect) {
                    btnClass = 'border-[#EF4444] bg-[#EF4444] text-white font-semibold';
                  } else if (locked) {
                    btnClass = 'border-white/10 bg-slate-800/50 text-slate-400';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={locked && !isSelected}
                      onClick={() => !locked && onSelectOption(opt)}
                      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs sm:text-[13px] leading-snug transition-colors min-h-[44px] ${
                        locked ? 'cursor-default' : 'cursor-pointer'
                      } ${btnClass}`}
                    >
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          isSelected && opt.isCorrect
                            ? 'text-slate-950'
                            : isSelected && !opt.isCorrect
                            ? 'text-white'
                            : 'text-amber-300'
                        }`}
                      >
                        {opt.id}.
                      </span>
                      <span>{opt.text}</span>
                    </button>
                  );
                })}
              </div>

              {mcqFeedback && (
                <div
                  className={`mt-3 rounded-lg border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    mcqFeedback.isCorrect
                      ? 'border-emerald-500/70 bg-emerald-950/80 text-emerald-100'
                      : 'border-red-500/70 bg-red-950/80 text-red-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm">
                    {mcqFeedback.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
                    )}
                    <div>
                      <div className="font-bold">{mcqFeedback.feedbackTitle}</div>
                      <p className="mt-0.5 leading-relaxed opacity-95">
                        {mcqFeedback.feedbackText}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {mcqFeedback.isCorrect ? (
                      <button
                        type="button"
                        onClick={onNextMission}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#22C55E] px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>
                          {mission.id === 5 ? 'Xem tổng kết' : 'Tiếp tục hành trình'}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onRetryMcq}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF4444] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-red-400 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>Thử lại tình huống này</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* MISSION 2: SMART NPC ESSAY WITH "HÙNG" */
            <div className="space-y-3">
              {/* Hung's Speech Bubble */}
              <div className="flex items-start gap-3 rounded-lg border border-sky-400/40 bg-sky-950/70 p-3">
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 40 40"
                  className="shrink-0 rounded-full bg-blue-600 p-1"
                  aria-hidden="true"
                >
                  <circle cx="20" cy="15" r="8" fill="#f1c7a4" />
                  <path d="M11 13 C11 6 29 6 29 13 C26 11 14 11 11 13 Z" fill="#1d4ed8" />
                  <path d="M7 36 C9 25 31 25 33 36 Z" fill="#2563eb" />
                  <circle cx="17" cy="15" r="1.4" fill="#0f172a" />
                  <circle cx="23" cy="15" r="1.4" fill="#0f172a" />
                  <path d="M16 19.5 Q20 17.5 24 19.5" stroke="#7c2d12" strokeWidth="1.5" fill="none" />
                </svg>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-sky-300 mb-0.5">
                    {mission.dialogueSpeaker} nói:
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-slate-100">
                    “{mission.dialogueText}”
                  </p>
                </div>
              </div>

              {/* 4-State Evaluation Cards */}
              {fullExplanationShown ? (
                <div className="rounded-lg border border-emerald-500/70 bg-emerald-950/85 p-3 text-xs sm:text-sm text-emerald-100">
                  <div className="font-bold text-emerald-300 mb-1">
                    Bạn Hùng giải thích trọn vẹn:
                  </div>
                  <p className="leading-relaxed">{mission.fullExplanation}</p>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={onNextMission}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#22C55E] px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                    >
                      <span>Tiếp tục hành trình</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                essayResult && (
                  <>
                    {/* STATUS 1: can_goi_y (LIGHT BLUE CARD #EFF6FF, border #3B82F6, text #1E40AF) */}
                    {essayResult.status === 'can_goi_y' && (
                      <div
                        className="rounded-lg border p-3 text-xs sm:text-sm"
                        style={{
                          backgroundColor: '#EFF6FF',
                          borderColor: '#3B82F6',
                          color: '#1E40AF',
                        }}
                      >
                        <div className="font-bold mb-1">{essayResult.title}</div>
                        <p className="leading-relaxed">{essayResult.feedback}</p>
                        {essayResult.canRevealFullExplanation && (
                          <div className="mt-2.5 flex justify-end">
                            <button
                              type="button"
                              onClick={onRevealFullExplanation}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                            >
                              <span>Nghe Hùng giải thích trọn vẹn &amp; Tiếp tục</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* STATUS 2: dung (GREEN CARD #22C55E) */}
                    {essayResult.status === 'dung' && (
                      <div className="rounded-lg border border-[#22C55E] bg-emerald-950/90 p-3 text-xs sm:text-sm text-emerald-100">
                        <div className="flex items-start justify-between gap-3 flex-col sm:flex-row sm:items-center">
                          <div className="flex items-start gap-2.5">
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#22C55E] mt-0.5" aria-hidden="true" />
                            <div>
                              <div className="font-bold text-emerald-300">{essayResult.title}</div>
                              {essayResult.positiveNote && (
                                <p className="mt-0.5 text-emerald-200">{essayResult.positiveNote}</p>
                              )}
                              <p className="mt-1 leading-relaxed">{essayResult.feedback}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={onNextMission}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#22C55E] px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>Tiếp tục hành trình</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STATUS 3: thieu_y (GREEN note for matched point + AMBER #F59E0B card, NO RED!) */}
                    {essayResult.status === 'thieu_y' && (
                      <div className="space-y-2">
                        {essayResult.positiveNote && (
                          <div className="rounded-lg border border-[#22C55E]/70 bg-emerald-950/80 px-3 py-2 text-xs sm:text-sm text-emerald-200 flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
                            <span>{essayResult.positiveNote}</span>
                          </div>
                        )}
                        <div className="rounded-lg border border-[#F59E0B] bg-amber-950/85 p-3 text-xs sm:text-sm text-amber-100">
                          <div className="font-bold text-amber-300 mb-0.5">{essayResult.title}</div>
                          <p className="leading-relaxed">{essayResult.feedback}</p>
                        </div>
                      </div>
                    )}

                    {/* STATUS 4: sai (RED CARD #EF4444 ONLY for explicit scientific misconceptions) */}
                    {essayResult.status === 'sai' && (
                      <div className="rounded-lg border border-[#EF4444] bg-red-950/85 p-3 text-xs sm:text-sm text-red-100">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="h-5 w-5 shrink-0 text-[#EF4444] mt-0.5" aria-hidden="true" />
                          <div>
                            <div className="font-bold text-red-200">{essayResult.title}</div>
                            <p className="mt-0.5 leading-relaxed">{essayResult.feedback}</p>
                            {essayResult.misconceptionNote && (
                              <p className="mt-1 text-red-200/90">{essayResult.misconceptionNote}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )
              )}

              {/* Quick-fill hint chips (shown ONLY when player clicks Hint or enters hint/incomplete/error state) */}
              {showChips && mission.hintChips && (
                <div className="flex flex-wrap gap-1.5">
                  {mission.hintChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => onAppendChip(chip)}
                      className="rounded-md border border-sky-400/50 bg-sky-900/60 px-2.5 py-1.5 text-[11px] sm:text-xs text-sky-100 hover:bg-sky-800/80 transition-colors cursor-pointer text-left"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              )}

              {/* Textarea + Action Row (hidden once completed/explained) */}
              {!fullExplanationShown && essayResult?.status !== 'dung' && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="hung-answer-input" className="sr-only">
                    Câu trả lời gửi cho bạn Hùng
                  </label>
                  <textarea
                    id="hung-answer-input"
                    rows={2}
                    value={essayText}
                    onChange={(e) => onEssayChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        onSubmitEssay();
                      }
                    }}
                    placeholder="Nhập câu trả lời của bạn (ví dụ: vì mưa lớn làm đất ngấm nước nặng và đồi núi dốc cao...)"
                    className="flex-1 resize-none rounded-lg border border-white/20 bg-slate-900 px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                  />
                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={essayLoading}
                      onClick={onSubmitEssay}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>{essayLoading ? 'Đang gửi...' : 'Gửi câu trả lời cho Hùng'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRequestHint}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-950 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-900 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Gợi ý</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
