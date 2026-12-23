import { CloudRain, RotateCcw, ShieldCheck, Volume2, VolumeX, Compass } from 'lucide-react';
import { getSafetyLabel, type GamePhase, type SlopeVisualMode } from '../game/gameState';
import type { MissionId } from '../game/missions';

interface TopHudProps {
  phase: GamePhase;
  missionId: MissionId;
  safety: number;
  slopeMode: SlopeVisualMode;
  muted: boolean;
  onToggleMute: () => void;
  onResetCamera: () => void;
  onRestart: () => void;
}

export function TopHud({
  phase,
  missionId,
  safety,
  slopeMode,
  muted,
  onToggleMute,
  onResetCamera,
  onRestart,
}: TopHudProps) {
  const isReinforced = slopeMode === 'reinforced';
  const safetyBarColor =
    safety >= 80 ? 'bg-emerald-500' : safety >= 50 ? 'bg-amber-400' : 'bg-red-500';
  const safetyTextColor =
    safety >= 80 ? 'text-emerald-300' : safety >= 50 ? 'text-amber-300' : 'text-red-300';

  return (
    <header className="fixed top-0 left-0 right-0 z-20 px-3 pt-2.5 sm:px-5 sm:pt-3 pointer-events-none">
      <div
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 sm:gap-4 rounded-xl border border-white/15 px-3 py-2 sm:px-4 sm:py-2.5 pointer-events-auto shadow-lg"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
      >
        {/* Left: Rainfall readout */}
        <div className="flex items-center gap-2.5 min-w-0">
          <CloudRain
            className={`h-5 w-5 shrink-0 ${isReinforced ? 'text-emerald-400' : 'text-red-400'}`}
            aria-hidden="true"
          />
          <div className="leading-tight">
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="font-mono text-sm sm:text-base font-bold tabular-nums text-white">
                {isReinforced ? '18 mm' : '245 mm'}
              </span>
              <span
                className={`hidden sm:inline text-xs font-medium ${
                  isReinforced ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                · {isReinforced ? 'Đã tạnh, an toàn' : 'Nguy cơ rất cao'}
              </span>
            </div>
            <div className="text-[11px] text-slate-300 whitespace-nowrap">
              {isReinforced ? 'Kè rọ đá & rừng xanh' : 'Mưa bão · Báo động đỏ'}
            </div>
          </div>
        </div>

        {/* Center: Safety Meter + Mission Progress */}
        <div className="flex items-center gap-3 sm:gap-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className={`h-4 w-4 shrink-0 ${safetyTextColor}`} aria-hidden="true" />
            <div className="w-24 sm:w-36">
              <div className="flex items-center justify-between text-[11px] leading-none mb-1">
                <span className="text-slate-300 whitespace-nowrap">An toàn</span>
                <span className={`font-mono font-bold tabular-nums ${safetyTextColor}`}>
                  {safety}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700/90">
                <div
                  className={`h-full transition-all duration-300 ${safetyBarColor}`}
                  style={{ width: `${safety}%` }}
                />
              </div>
              <div className="sr-only">{getSafetyLabel(safety)}</div>
            </div>
          </div>

          <div className="h-7 w-px bg-white/15 hidden sm:block" aria-hidden="true" />

          <div className="text-right leading-tight whitespace-nowrap">
            <div className="text-[11px] text-slate-300">Nhiệm vụ</div>
            <div className="font-mono text-sm sm:text-base font-bold tabular-nums text-amber-300">
              {phase === 'explore' ? 'Khám phá' : `${missionId}/5`}
            </div>
          </div>
        </div>

        {/* Right: Utility Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            title={muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onResetCamera();
            }}
            aria-label="Góc nhìn tổng quan 360 độ"
            title="Góc nhìn tổng quan 360°"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Compass className="h-4 w-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Chơi lại từ đầu"
            title="Chơi lại từ đầu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
