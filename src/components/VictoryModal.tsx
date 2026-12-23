import { Compass, RotateCcw } from 'lucide-react';
import { getSafetyBadgeTitle, getSafetyLabel } from '../game/gameState';

interface VictoryModalProps {
  safety: number;
  onReplay: () => void;
  onExplore: () => void;
}

export function VictoryModal({ safety, onReplay, onExplore }: VictoryModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto" style={{ backgroundColor: 'rgba(11, 19, 30, 0.72)' }}>
      <div
        className="w-full max-w-md rounded-2xl border border-emerald-400/40 p-6 sm:p-7 text-center shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.96)' }}
      >
        {/* Bespoke inline SVG Victory Shield Emblem */}
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center">
          <svg width="80" height="80" viewBox="0 0 80 80" fill="none" aria-hidden="true">
            <path
              d="M40 6 L68 17 V38 C68 55 56 67 40 74 C24 67 12 55 12 38 V17 Z"
              fill="#065f46"
              stroke="#34d399"
              strokeWidth="3"
            />
            <path
              d="M22 50 L32 31 L40 41 L48 27 L58 50 Z"
              fill="#10b981"
            />
            <path
              d="M29 22 L35 28 L49 14"
              stroke="#fde047"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold text-white [text-wrap:balance]">
          Chiến Binh An Toàn Đèo Cao Xứ Lạng
        </h2>
        <p className="mt-1.5 text-sm font-medium text-emerald-300">
          {getSafetyBadgeTitle(safety)}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-lg border border-white/10 bg-slate-800/80 p-3">
            <div className="text-xs text-slate-300">Chỉ số An toàn</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
              {safety}%
            </div>
            <div className="text-[11px] text-slate-400">{getSafetyLabel(safety)}</div>
          </div>
          <div className="rounded-lg border border-white/10 bg-slate-800/80 p-3">
            <div className="text-xs text-slate-300">Hoàn thành</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
              5/5
            </div>
            <div className="text-[11px] text-slate-400">Nhiệm vụ vượt đèo</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onExplore}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            <span>Tự do khám phá mô hình 3D 550 m²</span>
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Chơi lại</span>
          </button>
        </div>
      </div>
    </div>
  );
}
