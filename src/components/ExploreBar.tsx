import { RotateCcw, Trees, Mountain } from 'lucide-react';
import type { SlopeVisualMode } from '../game/gameState';
import type { CameraPresetId } from '../three/LandslideScene';

interface ExploreBarProps {
  slopeMode: SlopeVisualMode;
  onChangeSlopeMode: (mode: SlopeVisualMode) => void;
  onFocusCamera: (preset: CameraPresetId) => void;
  onReplay: () => void;
}

export function ExploreBar({
  slopeMode,
  onChangeSlopeMode,
  onFocusCamera,
  onReplay,
}: ExploreBarProps) {
  return (
    <div className="fixed bottom-4 left-1/2 z-20 w-[min(780px,94vw)] -translate-x-1/2 pointer-events-auto">
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/15 px-3.5 py-2.5 shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
      >
        {/* Segmented Slope Mode Toggle */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1" role="group" aria-label="Chế độ mô hình 3D">
          <button
            type="button"
            onClick={() => onChangeSlopeMode('landslide')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              slopeMode === 'landslide'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sạt lở</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSlopeMode('reinforced')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              slopeMode === 'reinforced'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trees className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đã gia cố kè xanh</span>
          </button>
        </div>

        {/* Camera shortcuts */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onFocusCamera('overview')}
            className="rounded-md border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            Toàn cảnh
          </button>
          <button
            type="button"
            onClick={() => onFocusCamera('m3')}
            className="rounded-md border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            Mép vực
          </button>
          <button
            type="button"
            onClick={() => onFocusCamera('m4')}
            className="rounded-md border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            Cột điện
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chơi lại</span>
          </button>
        </div>
      </div>
    </div>
  );
}
