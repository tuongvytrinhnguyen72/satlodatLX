import { useRef, useState } from 'react';
import { ArrowUp, Hand } from 'lucide-react';

interface MobileControlsProps {
  visible: boolean;
  hasPrompt: boolean;
  onMove: (moveRight: number, moveFwd: number, sprint: boolean) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onInteract: () => void;
  onJump: () => void;
}

export function MobileControls({
  visible,
  hasPrompt,
  onMove,
  onLookDelta,
  onInteract,
  onJump,
}: MobileControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookPrev = useRef<{ x: number; y: number } | null>(null);

  if (!visible) return null;

  const handleJoyStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    joyOrigin.current = { x: t.clientX, y: t.clientY };
    setKnob({ x: 0, y: 0 });
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    if (!joyOrigin.current) return;
    const t = e.touches[0];
    const dx = t.clientX - joyOrigin.current.x;
    const dy = t.clientY - joyOrigin.current.y;
    const maxR = 40;
    const len = Math.hypot(dx, dy);
    const clampedLen = Math.min(maxR, len);
    const nx = len > 0 ? (dx / len) * clampedLen : 0;
    const ny = len > 0 ? (dy / len) * clampedLen : 0;
    setKnob({ x: nx, y: ny });
    const moveRight = nx / maxR;
    const moveFwd = -ny / maxR;
    const sprint = len > maxR * 0.85;
    onMove(moveRight, moveFwd, sprint);
  };

  const handleJoyEnd = () => {
    joyOrigin.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0, false);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    lookPrev.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    if (!lookPrev.current) return;
    const t = e.touches[0];
    const dx = t.clientX - lookPrev.current.x;
    const dy = t.clientY - lookPrev.current.y;
    lookPrev.current = { x: t.clientX, y: t.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookEnd = () => {
    lookPrev.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 md:hidden">
      {/* Right half invisible touch-drag camera look pad */}
      <div
        className="pointer-events-auto absolute bottom-20 right-0 top-24 w-1/2"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left half virtual joystick */}
      <div
        className="pointer-events-auto absolute bottom-6 left-5 flex h-24 w-24 items-center justify-center rounded-full border border-slate-400/50 bg-slate-900/45"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="h-10 w-10 rounded-full bg-amber-400/85 shadow-md"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right bottom quick action buttons */}
      <div className="pointer-events-auto absolute bottom-6 right-5 flex items-center gap-3">
        <button
          type="button"
          onClick={onJump}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-400/60 bg-slate-900/70 text-white active:bg-slate-700"
          aria-label="Nhảy"
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
        {hasPrompt && (
          <button
            type="button"
            onClick={onInteract}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-lg active:bg-amber-300"
            aria-label="Tương tác"
          >
            <Hand className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
