import { AlertTriangle, CheckCircle2, ShieldCheck, Wrench, X } from 'lucide-react';
import type { ConsequenceSite, SolutionSite } from '../game/villageData';

interface SiteInfoModalProps {
  consequence?: ConsequenceSite | null;
  solution?: SolutionSite | null;
  solutionApplied?: boolean;
  onApplySolution?: (site: SolutionSite) => void;
  onClose: () => void;
}

export function SiteInfoModal({
  consequence,
  solution,
  solutionApplied = false,
  onApplySolution,
  onClose,
}: SiteInfoModalProps) {
  if (!consequence && !solution) return null;

  if (consequence) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-lg rounded-xl border border-red-500/60 bg-[#18121a] p-6 text-slate-100 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Hậu quả sạt lở · {consequence.category}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h3 className="mt-2 text-lg font-extrabold text-white leading-snug">
            {consequence.title}
          </h3>
          <p className="mt-2 text-sm font-semibold text-amber-200 leading-relaxed">
            {consequence.impactSummary}
          </p>
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
            {consequence.detailText}
          </p>

          <div className="mt-4 rounded-lg border border-red-500/35 bg-red-950/35 px-3.5 py-2.5 text-xs font-semibold text-red-200">
            {consequence.statNote}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Đã ghi nhận vào Nhật ký (J)
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-700 px-5 py-2 text-sm font-bold text-white hover:bg-slate-600 cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (solution) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-lg rounded-xl border border-emerald-500/60 bg-[#0f1a1c] p-6 text-slate-100 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Giải pháp phòng chống · {solution.category}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h3 className="mt-2 text-lg font-extrabold text-white leading-snug">
            {solution.title}
          </h3>
          <p className="mt-2.5 text-sm text-slate-200 leading-relaxed">
            {solution.description}
          </p>

          {solutionApplied && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/45 bg-emerald-950/45 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>{solution.effectText}</span>
            </div>
          )}

          <div className="mt-5 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Đóng
            </button>
            {!solutionApplied && onApplySolution && (
              <button
                type="button"
                onClick={() => onApplySolution(solution)}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                <Wrench className="h-4 w-4" aria-hidden="true" />
                <span>{solution.actionLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
