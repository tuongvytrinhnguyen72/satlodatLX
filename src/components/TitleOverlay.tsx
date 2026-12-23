import { Play, RotateCcw } from 'lucide-react';

interface TitleOverlayProps {
  hasSavedProgress: boolean;
  onStart: () => void;
  onContinue: () => void;
}

export function TitleOverlay({ hasSavedProgress, onStart, onContinue }: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end sm:justify-center pointer-events-none">
      {/* Measured gradient scrim keeping the sweeping 3D mountain village clearly visible */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(102deg, rgba(4, 8, 17, 0.84) 0%, rgba(6, 12, 24, 0.46) 36%, rgba(6, 12, 24, 0.04) 68%, rgba(4, 8, 17, 0.0) 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-2xl px-6 pb-10 sm:px-12 sm:pb-0 pointer-events-auto">
        <div className="mb-5 flex items-center gap-3.5">
          <svg
            width="50"
            height="50"
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon
              points="32,5 59,53 5,53"
              fill="#f59e0b"
              stroke="#fef3c7"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M14 48 L24 27 L32 37 L40 29 L50 48 Z" fill="#1e293b" />
            <path d="M27 32 L32 37 L35 34" stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="38" cy="24" r="2.6" fill="#0f172a" />
            <circle cx="44" cy="31" r="2.2" fill="#0f172a" />
          </svg>
          <div className="text-xs font-semibold tracking-wider text-amber-300">
            Bản Nà Pèn · Lạng Sơn · Thế giới mở 3D
          </div>
        </div>

        <h1 className="text-3xl sm:text-[2.75rem] font-extrabold leading-[1.15] tracking-tight text-white [text-wrap:balance]">
          Ký Ức Dưới Chân Đồi
        </h1>

        <p className="mt-4 max-w-md text-sm sm:text-base leading-relaxed text-slate-200">
          Đi tự do khắp ngôi làng miền núi, gặp 4 nhân chứng và nhập vai vào chính họ trong đêm sạt lở. Ghép đủ các bài học để sơ tán bản làng khi cơn mưa lớn quay trở lại.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={hasSavedProgress ? onContinue : onStart}
            className="inline-flex items-center gap-2.5 rounded-lg bg-amber-400 px-6 py-3.5 text-base font-bold text-slate-950 shadow-lg transition-colors hover:bg-amber-300 active:bg-amber-500 cursor-pointer whitespace-nowrap"
          >
            <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
            <span>{hasSavedProgress ? 'Tiếp tục hành trình' : 'Bắt đầu khám phá'}</span>
          </button>

          {hasSavedProgress && (
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-500 bg-slate-900/75 px-4 py-3.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Chơi mới</span>
            </button>
          )}
        </div>

        <p className="mt-6 text-xs text-slate-300">
          WASD / Mũi tên di chuyển · Shift chạy · Space nhảy · Kéo chuột xoay góc nhìn · E tương tác · J nhật ký
        </p>
      </div>
    </div>
  );
}
