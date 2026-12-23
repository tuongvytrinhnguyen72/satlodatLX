import { AlertTriangle, BookOpen, CheckCircle2, ArrowRight, Clock, Hand } from 'lucide-react';
import type {
  MemoryChoice,
  MemoryDecisionPoint,
  MemoryScenario,
} from '../game/villageData';

interface MemoryIntroCardProps {
  scenario: MemoryScenario;
  onBegin: () => void;
}

export function MemoryIntroCard({ scenario, onBegin }: MemoryIntroCardProps) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/95 px-6 text-center text-white">
      <div className="max-w-xl">
        <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-300">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{scenario.timeStamp} · Đêm sạt lở Bản Nà Pèn</span>
        </div>
        <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight [text-wrap:balance]">
          {scenario.storyTitle}
        </h2>
        <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-relaxed">
          {scenario.subtitle}.
        </p>
        <div className="mt-4 rounded-lg border border-slate-700/80 bg-slate-900/80 p-3.5 text-left text-xs sm:text-sm text-slate-200 space-y-1.5">
          <div className="flex items-start gap-2">
            <Hand className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{scenario.handsMoment}</span>
          </div>
          <div className="text-slate-400">
            Kỷ vật: <span className="font-semibold text-slate-200">{scenario.keepsakeName}</span>
          </div>
          <div className="text-sky-300/90">
            {scenario.cameoNote}
          </div>
        </div>
        <button
          type="button"
          onClick={onBegin}
          className="mt-7 inline-flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-sm sm:text-base font-bold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer whitespace-nowrap"
        >
          <span>Vào ký ức</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface MemoryDecisionModalProps {
  decision: MemoryDecisionPoint;
  risk: number;
  onChoose: (choice: MemoryChoice) => void;
}

export function MemoryDecisionModal({ decision, risk, onChoose }: MemoryDecisionModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl rounded-xl border border-amber-500/60 bg-[#111927] p-5 sm:p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>Quyết định đánh đổi</span>
          </span>
          <span className="font-mono tabular-nums text-red-300">Nguy cơ: {Math.round(risk)}%</span>
        </div>
        <h3 className="mt-2 text-xl font-bold text-white">{decision.title}</h3>
        <p className="mt-2 text-sm sm:text-base text-slate-200 leading-relaxed">{decision.prompt}</p>

        <div className="mt-5 space-y-2.5">
          {decision.choices.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onChoose(c)}
              className="flex w-full items-start gap-3 rounded-lg border border-slate-600 bg-slate-800/85 p-3.5 text-left transition-colors hover:border-amber-400 hover:bg-slate-800 cursor-pointer"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-700 font-mono text-xs font-bold text-amber-300">
                {String.fromCharCode(65 + idx)}
              </span>
              <span className="space-y-1">
                <span className="block text-sm font-semibold text-slate-100 leading-snug">{c.text}</span>
                <span className="block text-xs text-slate-400 leading-snug">{c.tradeoffHint}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface MemoryLessonModalProps {
  scenario: MemoryScenario;
  savedNeighbor: boolean;
  hadInjury: boolean;
  finalRisk: number;
  keptKeepsake?: boolean;
  lostKeepsake?: boolean;
  presentEchoes?: string[];
  onReturn: () => void;
}

export function MemoryLessonModal({
  scenario,
  savedNeighbor,
  hadInjury,
  finalRisk,
  keptKeepsake,
  lostKeepsake,
  presentEchoes = [],
  onReturn,
}: MemoryLessonModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl rounded-xl border border-emerald-500/60 bg-[#0f1724] p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-400">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Mảnh ký ức {scenario.timeStamp} đã lưu vào Nhật ký</span>
          </span>
        </div>

        <h3 className="mt-2 text-2xl font-extrabold text-white">{scenario.lessonTitle}</h3>

        <p className="mt-3 rounded-lg border border-slate-700 bg-slate-900/70 p-4 text-sm sm:text-base font-medium leading-relaxed text-amber-100">
          “{scenario.closingQuote}”
        </p>

        <div className="mt-3 rounded-lg border border-red-500/35 bg-red-950/20 px-3.5 py-2.5 text-xs text-red-200">
          <span className="font-bold text-red-300">Mắt xích đứt đêm đó: </span>
          {scenario.chainBreakReason}
        </div>

        <p className="mt-3.5 text-sm leading-relaxed text-slate-200">
          {scenario.lessonText}
        </p>

        {presentEchoes.length > 0 && (
          <div className="mt-3 space-y-1 rounded-lg border border-slate-700/70 bg-slate-900/60 p-3 text-xs text-slate-300">
            <div className="font-semibold text-amber-300">Dấu ấn từ lựa chọn của bạn:</div>
            {presentEchoes.map((e, i) => (
              <div key={i}>• {e}</div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-300 tabular-nums">
          <span className="inline-flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Nguy cơ cuối: {Math.round(finalRisk)}%
          </span>
          <span aria-hidden="true">·</span>
          <span>{savedNeighbor ? 'Đã kịp cảnh báo/cứu người khác' : 'Ưu tiên thoát thân'}</span>
          {keptKeepsake && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">Giữ được kỷ vật</span>
            </>
          )}
          {lostKeepsake && !keptKeepsake && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-400">Bỏ lại kỷ vật</span>
            </>
          )}
          {hadInjury && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-300">Bị xây xát nhẹ (ghé Trạm y tế)</span>
            </>
          )}
        </div>

        <p className="mt-3 text-xs text-sky-300">
          Thay đổi ở hiện tại: {scenario.presentWorldChange}
        </p>

        <button
          type="button"
          onClick={onReturn}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
        >
          <span>Quay về hiện tại</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
