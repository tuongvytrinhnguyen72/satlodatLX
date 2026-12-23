import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Hammer,
  Radio,
  Shield,
  Waves,
  X,
} from 'lucide-react';
import type {
  ChainPriorityOption,
  PrepTaskDef,
  SuddenEventDef,
  TaskQuality,
} from '../game/gameplayLoop';

export interface FinalSignCheckSpec {
  id: string;
  label: string;
  prompt: string;
  correctOption: string;
  wrongOption: string;
}

interface ActionMiniGameModalProps {
  task?: PrepTaskDef | null;
  priorityTask?: PrepTaskDef | null;
  finalSignCheck?: FinalSignCheckSpec | null;
  partialWet?: boolean;
  suddenEvent?: SuddenEventDef | null;
  onCompleteTask?: (taskId: PrepTaskDef['id'], quality: TaskQuality) => void;
  onPauseTask?: (taskId: PrepTaskDef['id']) => void;
  onChoosePriority?: (task: PrepTaskDef, opt: ChainPriorityOption) => void;
  onConfirmFinalSign?: (signId: string, correct: boolean) => void;
  onCompleteEvent?: (eventKind: SuddenEventDef['kind'], success: boolean) => void;
  onClose: () => void;
}

export function ActionMiniGameModal({
  task,
  priorityTask,
  finalSignCheck,
  partialWet = false,
  suddenEvent,
  onCompleteTask,
  onPauseTask,
  onChoosePriority,
  onConfirmFinalSign,
  onCompleteEvent,
  onClose,
}: ActionMiniGameModalProps) {
  const isPriority = Boolean(priorityTask);
  const isFinalSign = Boolean(finalSignCheck && !isPriority);
  const isEvent = Boolean(suddenEvent && !task && !isPriority && !isFinalSign);
  const kind = isPriority
    ? 'priority'
    : isFinalSign
    ? 'final_sign'
    : isEvent
    ? 'event'
    : task?.miniGameKind ?? 'gauge';

  const headerTag = isPriority
    ? `Mắt xích ${priorityTask?.shortLabel} · Bước 3/3 (Quyết định ưu tiên)`
    : isFinalSign
    ? 'Đêm mưa trở lại · Xác minh dấu hiệu thực tế'
    : isEvent
    ? 'Sự cố khẩn cấp · Xử lý ngay'
    : task?.isWarningLink
    ? `Mắt xích ${task.shortLabel} · Bước 1/3 (Thao tác thực tế)`
    : `Chuẩn bị hiện tại · ${task?.shortLabel}`;

  const headerTitle = isPriority
    ? priorityTask?.priorityTitle ?? priorityTask!.shortLabel
    : isFinalSign
    ? finalSignCheck!.label
    : isEvent
    ? suddenEvent!.title
    : task!.title;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl rounded-xl border border-amber-400/60 bg-[#101824] p-5 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-700/80 pb-3">
          <div>
            <div className="text-xs font-semibold text-amber-300">{headerTag}</div>
            <h2 className="mt-0.5 text-lg font-extrabold text-white">{headerTitle}</h2>
            {partialWet && !isEvent && !isPriority && !isFinalSign && (
              <p className="mt-1 text-xs font-medium text-sky-300">
                Bị mưa đêm làm ướt: thao tác sẽ khó và chặt nhịp hơn một chút!
              </p>
            )}
          </div>
          {!isPriority && (
            <button
              type="button"
              onClick={() => {
                if (!isEvent && !isFinalSign && task && onPauseTask) onPauseTask(task.id);
                onClose();
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Tạm dừng mini-game"
              title="Đóng (giữ trạng thái đang làm dở)"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-4">
          {kind === 'priority' && priorityTask && priorityTask.priorityOptions && (
            <div className="space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">{priorityTask.priorityPrompt}</p>
              <div className="space-y-2.5">
                {priorityTask.priorityOptions.map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChoosePriority?.(priorityTask, opt)}
                    className="flex w-full items-start gap-3 rounded-lg border border-slate-600 bg-slate-800/85 p-3.5 text-left transition-colors hover:border-amber-400 hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-700 font-mono text-xs font-bold text-amber-300">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="space-y-1">
                      <span className="block text-sm font-semibold text-white leading-snug">{opt.label}</span>
                      <span className="block text-xs text-slate-400 leading-snug">{opt.tradeoffHint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {kind === 'final_sign' && finalSignCheck && (
            <FinalSignVerifyView
              spec={finalSignCheck}
              onConfirm={(ok) => onConfirmFinalSign?.(finalSignCheck.id, ok)}
            />
          )}
          {kind === 'gauge' && task && (
            <StreamGaugeGame
              partialWet={partialWet}
              onFinish={(q) => onCompleteTask?.(task.id, q)}
            />
          )}
          {kind === 'crack' && task && (
            <CrackSurveyGame
              partialWet={partialWet}
              onFinish={(q) => onCompleteTask?.(task.id, q)}
            />
          )}
          {kind === 'sandbag' && task && (
            <SandbagRhythmGame
              partialWet={partialWet}
              onFinish={(q) => onCompleteTask?.(task.id, q)}
            />
          )}
          {kind === 'wiring' && task && (
            <GongAlarmGame
              partialWet={partialWet}
              onFinish={(q) => onCompleteTask?.(task.id, q)}
            />
          )}
          {kind === 'barrier' && task && (
            <PassBarrierGame
              partialWet={partialWet}
              onFinish={(q) => onCompleteTask?.(task.id, q)}
            />
          )}
          {kind === 'drainage' && task && (
            <DrainageClearGame
              partialWet={partialWet}
              onFinish={(q) => onCompleteTask?.(task.id, q)}
            />
          )}
          {kind === 'event' && suddenEvent && (
            <SuddenEventFixGame
              eventDef={suddenEvent}
              onFinish={(ok) => onCompleteEvent?.(suddenEvent.kind, ok)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function FinalSignVerifyView({
  spec,
  onConfirm,
}: {
  spec: FinalSignCheckSpec;
  onConfirm: (ok: boolean) => void;
}) {
  const [swapped] = useState(() => Math.random() < 0.5);
  const [hint, setHint] = useState<string | null>(null);
  const opts = swapped
    ? [
        { text: spec.wrongOption, ok: false },
        { text: spec.correctOption, ok: true },
      ]
    : [
        { text: spec.correctOption, ok: true },
        { text: spec.wrongOption, ok: false },
      ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-200 leading-relaxed">{spec.prompt}</p>
      {hint && (
        <div className="rounded-lg border border-red-400/50 bg-red-950/30 px-3 py-2 text-xs text-red-200">
          {hint}
        </div>
      )}
      <div className="space-y-2">
        {opts.map((o, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              if (o.ok) onConfirm(true);
              else setHint('Chưa đúng dấu hiệu nguy hiểm thực tế — kiểm tra kỹ hơn!');
            }}
            className="w-full rounded-lg border border-slate-600 bg-slate-800/90 p-3 text-left text-xs sm:text-sm font-semibold text-slate-100 hover:border-amber-400 hover:bg-slate-700 cursor-pointer"
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 1. Stream Gauge: install gauge & read rising water ---------------- */
function StreamGaugeGame({
  partialWet,
  onFinish,
}: {
  partialWet: boolean;
  onFinish: (q: TaskQuality) => void;
}) {
  const [phase, setPhase] = useState<'mount' | 'read'>('mount');
  const [marker, setMarker] = useState(12);
  const dirRef = useRef(1);
  const [targetLevel] = useState(() => 64 + Math.floor(Math.random() * 14));
  const [selectedVal, setSelectedVal] = useState<number>(60);
  const [mountScore, setMountScore] = useState<'good' | 'ok' | 'poor'>('ok');

  useEffect(() => {
    if (phase !== 'mount') return;
    const speed = partialWet ? 78 : 58;
    const id = window.setInterval(() => {
      setMarker((m) => {
        let next = m + dirRef.current * (speed * 0.032);
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, [phase, partialWet]);

  const handleMount = () => {
    const dist = Math.abs(marker - 50);
    const halfSweet = partialWet ? 10 : 14;
    setMountScore(dist <= halfSweet ? 'good' : dist <= 26 ? 'ok' : 'poor');
    setPhase('read');
  };

  useEffect(() => {
    if (phase !== 'mount') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleMount();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleRead = () => {
    const err = Math.abs(selectedVal - targetLevel);
    if (err <= 4 && mountScore === 'good') onFinish('good');
    else if (err <= 9 || (err <= 5 && mountScore !== 'poor')) onFinish('ok');
    else onFinish('poor');
  };

  const options = useMemo(() => {
    const base = [targetLevel - 15, targetLevel - 6, targetLevel, targetLevel + 8, targetLevel + 18];
    return base.map((v) => Math.max(20, Math.min(98, v))).sort((a, b) => a - b);
  }, [targetLevel]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-sky-300">
        <Waves className="h-4 w-4" aria-hidden="true" />
        <span>
          {phase === 'mount'
            ? 'Bước 1/2: Nhấn SPACE hoặc nút chốt đúng lúc kim nằm giữa vùng xanh để cố định thước đo.'
            : 'Bước 2/2: Đọc đúng mực nước đục đang chạm vạch trên thước (cm).'}
        </span>
      </div>

      {phase === 'mount' ? (
        <>
          <div className="relative h-8 w-full overflow-hidden rounded-lg border border-slate-600 bg-slate-900">
            <div
              className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400"
              style={{
                left: `${50 - (partialWet ? 10 : 14)}%`,
                width: `${(partialWet ? 10 : 14) * 2}%`,
              }}
            />
            <div
              className="absolute inset-y-0 w-2 -translate-x-1/2 rounded bg-amber-300 shadow"
              style={{ left: `${marker}%` }}
            />
          </div>
          <button
            type="button"
            onClick={handleMount}
            className="w-full rounded-lg bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            Chốt thước đo (Space / Click)
          </button>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex items-end justify-center gap-6 rounded-lg border border-slate-700 bg-slate-900/90 p-4">
            <div className="relative h-44 w-20 overflow-hidden rounded border-2 border-slate-500 bg-slate-800">
              {/* Rising water */}
              <div
                className="absolute inset-x-0 bottom-0 bg-amber-700/80 border-t-2 border-sky-200 transition-all"
                style={{ height: `${targetLevel}%` }}
              />
              {/* Ticks */}
              {[20, 40, 60, 80].map((v) => (
                <div
                  key={v}
                  className="absolute inset-x-0 flex items-center justify-between px-1 text-[9px] font-mono text-white/90"
                  style={{ bottom: `${v}%` }}
                >
                  <span className="h-px w-3 bg-white/80" />
                  <span>{v}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2 text-xs text-slate-300">
              <div className="font-semibold text-white">Chọn đúng mực nước hiện tại (cm):</div>
              <div className="grid grid-cols-3 gap-2">
                {options.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedVal(v)}
                    className={`rounded-md border px-3 py-2 font-mono text-sm font-bold cursor-pointer ${
                      selectedVal === v
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-slate-400">
                Độ vững khi lắp thước: {mountScore === 'good' ? 'Rất chắc' : mountScore === 'ok' ? 'Tạm ổn' : 'Hơi lệch'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRead}
            className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Xác nhận số đo mực nước
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- 2. Crack Survey: scan cracks + drive tracking stakes ---------------- */
function CrackSurveyGame({
  partialWet,
  onFinish,
}: {
  partialWet: boolean;
  onFinish: (q: TaskQuality) => void;
}) {
  const crackNodes = useMemo(
    () => [
      { id: 1, x: 20, y: 32, label: 'Khe trên' },
      { id: 2, x: 52, y: 54, label: 'Mép giữa' },
      { id: 3, x: 78, y: 36, label: 'Chân đồi' },
    ],
    []
  );
  const [scanned, setScanned] = useState<number[]>([]);
  const [stakesDriven, setStakesDriven] = useState(0);
  const [hits, setHits] = useState(0);
  const [timeLeft, setTimeLeft] = useState(partialWet ? 18 : 24);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (stakesDriven >= 3) {
      if (timeLeft >= 10 && scanned.length === 3) onFinish('good');
      else if (timeLeft >= 1) onFinish('ok');
      else onFinish('poor');
    } else if (timeLeft <= 0) {
      onFinish(scanned.length >= 2 ? 'ok' : 'poor');
    }
  }, [stakesDriven, timeLeft, scanned.length, onFinish]);

  const handleDrive = () => {
    const nextHits = hits + 1;
    if (nextHits >= 2) {
      setHits(0);
      setStakesDriven((s) => s + 1);
    } else {
      setHits(nextHits);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span>Quét 3 khe nứt trên sườn đồi rồi đóng 3 cọc mốc theo dõi.</span>
        <span className="font-mono font-bold text-amber-300 tabular-nums">{timeLeft}s</span>
      </div>

      {/* Interactive slope canvas */}
      <div className="relative h-44 w-full overflow-hidden rounded-lg border border-amber-500/40 bg-gradient-to-b from-[#3d2b22] to-[#241914]">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 60" preserveAspectRatio="none">
          <path d="M 10 18 L 28 32 L 52 54 L 78 36 L 94 42" fill="none" stroke="#180d0a" strokeWidth="2.5" />
          <path d="M 28 32 L 42 18" fill="none" stroke="#180d0a" strokeWidth="1.5" />
          <path d="M 52 54 L 66 58" fill="none" stroke="#180d0a" strokeWidth="1.5" />
        </svg>

        {crackNodes.map((node) => {
          const done = scanned.includes(node.id);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => {
                if (!done) setScanned((s) => [...s, node.id]);
              }}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                done
                  ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                  : 'border-amber-300 bg-amber-500/90 text-slate-950 hover:bg-amber-300'
              }`}
            >
              {done ? '✓' : node.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-xs">
        <span>Cọc mốc đã đóng: <strong className="font-mono text-amber-300">{stakesDriven}/3</strong></span>
        <span className="text-slate-400">
          {scanned.length < 3 ? `Còn ${3 - scanned.length} khe cần quét` : 'Nhấn Đóng cọc liên tiếp!'}
        </span>
      </div>

      <button
        type="button"
        disabled={scanned.length < 3}
        onClick={handleDrive}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold ${
          scanned.length < 3
            ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
            : 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
        }`}
      >
        <Hammer className="h-4 w-4" aria-hidden="true" />
        <span>
          {scanned.length < 3 ? 'Quét hết 3 khe nứt trước' : `Đóng cọc mốc (${hits}/2 nhịp)`}
        </span>
      </button>
    </div>
  );
}

/* ---------------- 3. Sandbags: hold & release rhythm stacking ---------------- */
function SandbagRhythmGame({
  partialWet,
  onFinish,
}: {
  partialWet: boolean;
  onFinish: (q: TaskQuality) => void;
}) {
  const [placed, setPlaced] = useState(0);
  const [goodHits, setGoodHits] = useState(0);
  const [holding, setHolding] = useState(false);
  const [charge, setCharge] = useState(0);
  const sweetMin = partialWet ? 56 : 48;
  const sweetMax = partialWet ? 74 : 80;

  useEffect(() => {
    if (!holding) return;
    const rate = partialWet ? 92 : 76; // Wet bags are heavier & swing faster
    const id = window.setInterval(() => {
      setCharge((c) => Math.min(100, c + rate * 0.032));
    }, 32);
    return () => window.clearInterval(id);
  }, [holding, partialWet]);

  const releaseBag = () => {
    if (!holding) return;
    setHolding(false);
    const inSweet = charge >= sweetMin && charge <= sweetMax;
    const nextPlaced = placed + 1;
    const nextGood = goodHits + (inSweet ? 1 : 0);
    setPlaced(nextPlaced);
    setGoodHits(nextGood);
    setCharge(0);

    if (nextPlaced >= 4) {
      if (nextGood >= 3) onFinish('good');
      else if (nextGood >= 1) onFinish('ok');
      else onFinish('poor');
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-300">
        Nhấn giữ nút (hoặc chuột) để vác bao cát lên, <strong className="text-amber-300">thả đúng vùng xanh</strong> để xếp khít kẽ hở.
        {partialWet ? ' Bao bị ướt nặng nên lực kéo nhanh hơn!' : ''}
      </p>

      <div className="flex justify-center gap-2 py-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-8 w-14 rounded-md border flex items-center justify-center text-xs font-bold ${
              i < placed
                ? 'border-emerald-400 bg-emerald-600/60 text-white'
                : 'border-slate-600 bg-slate-800/80 text-slate-400'
            }`}
          >
            {i < placed ? 'Đã xếp' : `#${i + 1}`}
          </div>
        ))}
      </div>

      <div className="relative h-7 w-full overflow-hidden rounded-lg border border-slate-600 bg-slate-900">
        <div
          className="absolute inset-y-0 border-x border-emerald-400 bg-emerald-500/35"
          style={{ left: `${sweetMin}%`, width: `${sweetMax - sweetMin}%` }}
        />
        <div
          className="h-full bg-amber-400/90 transition-none"
          style={{ width: `${charge}%` }}
        />
      </div>

      <button
        type="button"
        onMouseDown={() => setHolding(true)}
        onMouseUp={releaseBag}
        onMouseLeave={() => { if (holding) releaseBag(); }}
        onTouchStart={() => setHolding(true)}
        onTouchEnd={releaseBag}
        className="w-full select-none rounded-lg bg-amber-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 active:bg-amber-500 cursor-pointer"
      >
        {holding ? 'Thả tay để đặt bao cát!' : `Nhấn giữ để nâng bao #${placed + 1}/4`}
      </button>

      <div className="text-center text-xs text-slate-400">
        Đã xếp chuẩn: <span className="font-mono font-bold text-emerald-300">{goodHits}/{placed}</span>
      </div>
    </div>
  );
}

/* ---------------- 4. Gong Alarm: wire matching + FM dial tune ---------------- */
function GongAlarmGame({
  partialWet,
  onFinish,
}: {
  partialWet: boolean;
  onFinish: (q: TaskQuality) => void;
}) {
  const [matched, setMatched] = useState<string[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [freq, setFreq] = useState(88);
  const targetFreq = 96;

  const colors = [
    { id: 'red', label: 'Đỏ (Nguồn)', cls: 'border-red-400 bg-red-500/25 text-red-200' },
    { id: 'yellow', label: 'Vàng (Loa)', cls: 'border-amber-400 bg-amber-500/25 text-amber-200' },
    { id: 'blue', label: 'Xanh (Kẻng)', cls: 'border-sky-400 bg-sky-500/25 text-sky-200' },
  ];
  const rightOrder = useMemo(() => [colors[2], colors[0], colors[1]], []);

  const handleRightClick = (id: string) => {
    if (!selectedLeft || matched.includes(id)) return;
    if (selectedLeft === id) {
      setMatched((m) => [...m, id]);
      setSelectedLeft(null);
    } else {
      setMistakes((x) => x + 1);
      setSelectedLeft(null);
    }
  };

  const allWired = matched.length === 3;
  const freqDiff = Math.abs(freq - targetFreq);
  const tolerance = partialWet ? 1 : 2;

  const handleFinish = () => {
    if (freqDiff <= tolerance && mistakes === 0) onFinish('good');
    else if (freqDiff <= 4) onFinish('ok');
    else onFinish('poor');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-sky-300">
        <Radio className="h-4 w-4" aria-hidden="true" />
        <span>
          {allWired
            ? `Bước 2/2: Vặn tần số loa về đúng ${targetFreq}.0 MHz để phát rõ xuyên mưa.`
            : 'Bước 1/2: Chọn dây bên trái rồi nối đúng cực cùng màu bên phải.'}
        </span>
      </div>

      {!allWired ? (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            {colors.map((c) => {
              const done = matched.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={done}
                  onClick={() => setSelectedLeft(c.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                    done
                      ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                      : selectedLeft === c.id
                      ? 'ring-2 ring-white ' + c.cls
                      : c.cls
                  }`}
                >
                  {done ? '✓ ' + c.label : c.label}
                </button>
              );
            })}
          </div>
          <div className="space-y-2">
            {rightOrder.map((c) => {
              const done = matched.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={done}
                  onClick={() => handleRightClick(c.id)}
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer ${
                    done
                      ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                      : c.cls
                  }`}
                >
                  {done ? 'Đã nối' : 'Cực ' + c.label.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-lg border border-slate-700 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between text-sm font-mono font-bold">
            <span className="text-slate-300">Tần số hiện tại</span>
            <span className={freqDiff <= tolerance ? 'text-emerald-400' : 'text-amber-300'}>
              {freq.toFixed(1)} MHz {freqDiff <= tolerance ? '(Rõ nét!)' : '(Còn nhiễu)'}
            </span>
          </div>
          <input
            type="range"
            min={85}
            max={105}
            step={1}
            value={freq}
            onChange={(e) => setFreq(Number(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <button
            type="button"
            onClick={handleFinish}
            className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Phát thử kẻng & loa cảnh báo
          </button>
        </div>
      )}

      {mistakes > 0 && !allWired && (
        <div className="text-xs text-red-300">Đã đấu nhầm {mistakes} lần — hãy kiểm tra kỹ màu dây.</div>
      )}
    </div>
  );
}

/* ---------------- 5. Pass Barrier: 3-step placement under rockfall countdown ---------------- */
function PassBarrierGame({
  partialWet,
  onFinish,
}: {
  partialWet: boolean;
  onFinish: (q: TaskQuality) => void;
}) {
  const steps = ['Dựng cọc phản quang', 'Găng dây cảnh báo', 'Bật đèn nháy báo đèo'];
  const [stepIdx, setStepIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(partialWet ? 12 : 16);
  const [hitCount, setHitCount] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (stepIdx >= 3) {
      if (timeLeft >= 6) onFinish('good');
      else onFinish('ok');
    } else if (timeLeft <= 0) {
      onFinish(stepIdx >= 2 ? 'ok' : 'poor');
    }
  }, [stepIdx, timeLeft, onFinish]);

  const handleWork = () => {
    const next = hitCount + 1;
    if (next >= 2) {
      setHitCount(0);
      setStepIdx((s) => s + 1);
    } else {
      setHitCount(next);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          Đá có thể rơi thêm! Hoàn tất 3 bước trước khi hết giờ.
        </span>
        <span className={`font-mono text-sm font-extrabold tabular-nums ${timeLeft <= 5 ? 'text-red-400' : 'text-white'}`}>
          {timeLeft}s
        </span>
      </div>

      <div className="space-y-2">
        {steps.map((label, i) => (
          <div
            key={label}
            className={`flex items-center justify-between rounded-lg border px-3.5 py-2 text-xs font-semibold ${
              i < stepIdx
                ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                : i === stepIdx
                ? 'border-amber-400 bg-amber-500/15 text-white'
                : 'border-slate-700 bg-slate-900/50 text-slate-400'
            }`}
          >
            <span>{i + 1}. {label}</span>
            <span>{i < stepIdx ? 'Xong' : i === stepIdx ? `${hitCount}/2` : 'Chờ'}</span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleWork}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
      >
        <Shield className="h-4 w-4" aria-hidden="true" />
        <span>{steps[Math.min(stepIdx, 2)]} (Nhấn nhanh!)</span>
      </button>
    </div>
  );
}

/* ---------------- 6. Drainage Clear: clear mud/debris blocks before overflow ---------------- */
function DrainageClearGame({
  partialWet,
  onFinish,
}: {
  partialWet: boolean;
  onFinish: (q: TaskQuality) => void;
}) {
  const [blocks, setBlocks] = useState([2, 3, 2, 3, 2]);
  const [waterLevel, setWaterLevel] = useState(partialWet ? 34 : 18);

  const remaining = blocks.reduce((a, b) => a + b, 0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setWaterLevel((w) => Math.min(100, w + (remaining > 0 ? (partialWet ? 6.5 : 4.8) : 0)));
    }, 500);
    return () => window.clearInterval(id);
  }, [remaining, partialWet]);

  useEffect(() => {
    if (remaining === 0) {
      if (waterLevel < 65) onFinish('good');
      else if (waterLevel < 92) onFinish('ok');
      else onFinish('poor');
    } else if (waterLevel >= 100) {
      onFinish(remaining <= 3 ? 'ok' : 'poor');
    }
  }, [remaining, waterLevel, onFinish]);

  const hitBlock = (idx: number) => {
    setBlocks((prev) => prev.map((v, i) => (i === idx ? Math.max(0, v - 1) : v)));
    setWaterLevel((w) => Math.max(0, w - 2.5));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5 text-sky-300">
          <Droplets className="h-4 w-4" aria-hidden="true" />
          Chạm liên tiếp vào các mảng bùn lá để khơi thông rãnh trước khi tràn!
        </span>
        <span className={`font-mono font-bold tabular-nums ${waterLevel >= 75 ? 'text-red-400' : 'text-amber-300'}`}>
          Nước {Math.round(waterLevel)}%
        </span>
      </div>

      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full transition-all duration-200"
          style={{
            width: `${waterLevel}%`,
            backgroundColor: waterLevel >= 75 ? '#ef4444' : waterLevel >= 45 ? '#f59e0b' : '#38bdf8',
          }}
        />
      </div>

      <div className="grid grid-cols-5 gap-2">
        {blocks.map((hp, i) => (
          <button
            key={i}
            type="button"
            disabled={hp === 0}
            onClick={() => hitBlock(i)}
            className={`flex h-20 flex-col items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
              hp === 0
                ? 'border-sky-500/40 bg-sky-900/35 text-sky-300'
                : 'border-amber-700 bg-[#5c3d28] text-amber-100 hover:bg-[#734d33] cursor-pointer'
            }`}
          >
            {hp === 0 ? (
              <>
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>Thông</span>
              </>
            ) : (
              <>
                <span>Bùn đất</span>
                <span className="mt-1 font-mono text-[11px] text-amber-300">Còn {hp}</span>
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Sudden Event Urgent Fix (distinct interaction per event) ---------------- */
function SuddenEventFixGame({
  eventDef,
  onFinish,
}: {
  eventDef: SuddenEventDef;
  onFinish: (ok: boolean) => void;
}) {
  const [timeLeft, setTimeLeft] = useState(18);
  const [rocks, setRocks] = useState<number[]>([]);
  const [flagSet, setFlagSet] = useState(false);
  const [branches, setBranches] = useState([2, 2, 2]);
  const [breakers, setBreakers] = useState<boolean[]>([false, false, false]);
  const [safeChosen, setSafeChosen] = useState(false);
  const [guideSteps, setGuideSteps] = useState(0);
  const [surgePicked, setSurgePicked] = useState(false);
  const [whistleBlown, setWhistleBlown] = useState(false);
  const [surgeReading] = useState(() => 74 + Math.floor(Math.random() * 14));

  useEffect(() => {
    const id = window.setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) onFinish(false);
  }, [timeLeft, onFinish]);

  useEffect(() => {
    if (eventDef.kind === 'rockfall_pass' && rocks.length === 3 && flagSet) onFinish(true);
    if (eventDef.kind === 'fallen_tree' && branches.every((v) => v === 0)) onFinish(true);
    if (eventDef.kind === 'power_outage' && breakers.every(Boolean)) onFinish(true);
    if (eventDef.kind === 'lost_child' && safeChosen && guideSteps >= 3) onFinish(true);
    if (eventDef.kind === 'stream_surge' && surgePicked && whistleBlown) onFinish(true);
  }, [eventDef.kind, rocks, flagSet, branches, breakers, safeChosen, guideSteps, surgePicked, whistleBlown, onFinish]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <p className="text-slate-200 leading-snug pr-2">{eventDef.desc}</p>
        <span className="shrink-0 font-mono text-sm font-extrabold text-red-400 tabular-nums">{timeLeft}s</span>
      </div>

      {eventDef.kind === 'rockfall_pass' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((idx) => {
              const cleared = rocks.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={cleared}
                  onClick={() => setRocks((r) => (r.includes(idx) ? r : [...r, idx]))}
                  className={`rounded-lg border py-4 text-xs font-bold ${
                    cleared
                      ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                      : 'border-amber-600 bg-stone-700 text-amber-100 hover:bg-stone-600 cursor-pointer'
                  }`}
                >
                  {cleared ? '✓ Đã dọn' : `Hòn đá #${idx + 1}`}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={rocks.length < 3}
            onClick={() => setFlagSet(true)}
            className={`w-full rounded-lg py-2.5 text-sm font-bold ${
              rocks.length < 3
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-red-500 text-white hover:bg-red-400 cursor-pointer'
            }`}
          >
            {rocks.length < 3 ? 'Dọn đủ 3 hòn đá trước' : 'Cắm cờ cảnh báo phản quang'}
          </button>
        </div>
      )}

      {eventDef.kind === 'fallen_tree' && (
        <div className="grid grid-cols-3 gap-2">
          {branches.map((hp, idx) => (
            <button
              key={idx}
              type="button"
              disabled={hp === 0}
              onClick={() => setBranches((b) => b.map((v, i) => (i === idx ? Math.max(0, v - 1) : v)))}
              className={`rounded-lg border py-4 px-2 text-xs font-bold ${
                hp === 0
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
                  : 'border-amber-700 bg-[#4b3523] text-amber-100 hover:bg-[#61452d] cursor-pointer'
              }`}
            >
              {hp === 0 ? '✓ Thông lối' : `${idx === 1 ? 'Thân chính' : 'Cành phụ'} (${hp} nhịp)`}
            </button>
          ))}
        </div>
      )}

      {eventDef.kind === 'power_outage' && (
        <div className="space-y-2.5">
          <div className="text-xs text-amber-300">Gạt tắt cầu dao theo đúng thứ tự an toàn: Tổng → Khu chợ → Đèn đường.</div>
          <div className="grid grid-cols-3 gap-2">
            {['1. Cầu dao tổng', '2. Nhánh chợ', '3. Cột đèn'].map((label, idx) => {
              const off = breakers[idx];
              const canFlip = !off && (idx === 0 || breakers[idx - 1]);
              return (
                <button
                  key={label}
                  type="button"
                  disabled={!canFlip}
                  onClick={() => setBreakers((b) => b.map((v, i) => (i === idx ? true : v)))}
                  className={`rounded-lg border py-3 px-2 text-xs font-bold ${
                    off
                      ? 'border-emerald-400 bg-emerald-950/40 text-emerald-300'
                      : canFlip
                      ? 'border-red-400 bg-red-500/80 text-white hover:bg-red-400 cursor-pointer'
                      : 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {off ? '✓ Đã ngắt' : label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {eventDef.kind === 'lost_child' && (
        <div className="space-y-3">
          {!safeChosen ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSafeChosen(true)}
                className="rounded-lg border border-emerald-400 bg-emerald-950/40 p-3 text-left text-xs font-bold text-emerald-100 hover:bg-emerald-900/50 cursor-pointer"
              >
                Lối bậc cỏ cao (xa mép suối)
              </button>
              <button
                type="button"
                onClick={() => setTimeLeft((t) => Math.max(1, t - 3))}
                className="rounded-lg border border-slate-600 bg-slate-800 p-3 text-left text-xs font-bold text-slate-300 hover:bg-slate-700 cursor-pointer"
              >
                Đường cát sát nước (trơn & nhanh)
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setGuideSteps((g) => g + 1)}
              className="w-full rounded-lg bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              Dắt em lên thềm khô ráo ({guideSteps}/3 bước)
            </button>
          )}
        </div>
      )}

      {eventDef.kind === 'stream_surge' && (
        <div className="space-y-3">
          {!surgePicked ? (
            <>
              <div className="rounded-lg border border-sky-500/40 bg-slate-900 p-3 text-center text-xs">
                Mực nước vừa dâng chạm vạch: <strong className="font-mono text-lg text-amber-300">{surgeReading} cm</strong> (chọn đúng số đo báo động!)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[surgeReading - 16, surgeReading, surgeReading + 14].sort((a, b) => a - b).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      if (val === surgeReading) setSurgePicked(true);
                      else setTimeLeft((t) => Math.max(1, t - 3));
                    }}
                    className="rounded-lg border border-slate-600 bg-slate-800 py-2.5 font-mono text-sm font-bold hover:border-amber-400 cursor-pointer"
                  >
                    {val} cm
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setWhistleBlown(true)}
              className="w-full rounded-lg bg-red-500 py-3 text-sm font-extrabold text-white hover:bg-red-400 cursor-pointer"
            >
              Thổi còi báo động nước dâng nhanh!
            </button>
          )}
        </div>
      )}
    </div>
  );
}
