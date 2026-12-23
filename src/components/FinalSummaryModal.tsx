import { ArrowRight, BookOpen, RotateCcw, Star } from 'lucide-react';
import { MEMORY_SCENARIOS, WITNESS_ORDER } from '../game/villageData';
import type { FinalResultSummary } from '../game/openWorldState';

interface FinalSummaryModalProps {
  summary: FinalResultSummary;
  onContinuePostStorm: () => void;
  onReplayFinalChapter: () => void;
  onOpenJournal: () => void;
}

const RANK_LABELS: Record<FinalResultSummary['endingRank'], string> = {
  legend: 'Kết cục 1/4 · Xuất sắc nhất',
  safe: 'Kết cục 2/4 · An toàn',
  narrow: 'Kết cục 3/4 · Sát nút',
  lesson: 'Kết cục 4/4 · Rút kinh nghiệm',
};

export function FinalSummaryModal({
  summary,
  onContinuePostStorm,
  onReplayFinalChapter,
  onOpenJournal,
}: FinalSummaryModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="panel-scroll max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-amber-400/60 bg-[#101824] p-6 text-slate-100 shadow-2xl">
        <div className="text-center">
          <div className="text-xs font-semibold text-amber-300">
            {RANK_LABELS[summary.endingRank]} · Đêm mưa trở lại
          </div>
          <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">{summary.verdictTitle}</h2>

          {/* Star rating */}
          <div className="mt-3 flex items-center justify-center gap-2">
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`h-8 w-8 ${
                  idx <= summary.stars
                    ? 'fill-amber-400 text-amber-300'
                    : 'text-slate-600'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>

          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-200 leading-relaxed">
            {summary.verdictText}
          </p>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-slate-700/70 py-3 text-center">
            <div>
              <div className="text-[11px] text-slate-400">Người an toàn</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-emerald-400">
                {summary.savedCount}/{summary.totalCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Chuẩn bị / Niềm tin</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-sky-300">
                {summary.preparedness} / {summary.trust}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Mắt xích đã sửa</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-amber-300">
                {summary.warningLinksDone}/4
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Thời gian phản ứng</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">
                {summary.reactionSec}s
              </div>
            </div>
          </div>
        </div>

        {/* Memory choice echoes */}
        {summary.memoryHighlights.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <h3 className="text-xs font-semibold text-amber-300">Hệ quả các quyết định trong ký ức</h3>
            {summary.memoryHighlights.map((line, i) => (
              <div key={i} className="rounded-lg bg-slate-900/75 px-3 py-2 text-xs text-slate-200">
                • {line}
              </div>
            ))}
          </div>
        )}

        {/* Present-day prep recap */}
        {summary.prepHighlights.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <h3 className="text-xs font-semibold text-emerald-300">Kết quả chuẩn bị trước mưa lớn</h3>
            <div className="grid sm:grid-cols-2 gap-1.5">
              {summary.prepHighlights.map((line, i) => (
                <div key={i} className="rounded-lg bg-slate-900/75 px-3 py-1.5 text-[11px] text-slate-200">
                  {line}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* All 4 lessons recap */}
        <div className="mt-4 space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-300">4 bài học an toàn sạt lở</h3>
          {WITNESS_ORDER.map((wid) => {
            const sc = MEMORY_SCENARIOS[wid];
            return (
              <div key={wid} className="rounded-lg bg-slate-900/60 px-3 py-2 text-[11px]">
                <span className="font-bold text-amber-300">{sc.lessonTitle}: </span>
                <span className="text-slate-300">{sc.lessonText}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onContinuePostStorm}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
          >
            <span>Dạo chơi bản sau mưa</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onReplayFinalChapter}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-400/70 bg-amber-500/20 px-4 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Chơi lại chương cuối</span>
          </button>
          <button
            type="button"
            onClick={onOpenJournal}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Mở Nhật ký</span>
          </button>
        </div>
      </div>
    </div>
  );
}
