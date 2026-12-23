import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Footprints,
  Truck,
} from 'lucide-react';
import type { WitnessId } from '../game/villageData';

export interface MemorySpecialGameOutcome {
  title: string;
  text: string;
  riskDelta: number;
  hadInjury?: boolean;
  savedNeighbor?: boolean;
  earlyWarning?: boolean;
  keptKeepsake?: boolean;
  presentEcho: string;
}

interface MemorySpecialGameProps {
  witnessId: WitnessId;
  onComplete: (outcome: MemorySpecialGameOutcome) => void;
}

export function MemorySpecialGame({ witnessId, onComplete }: MemorySpecialGameProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-xl rounded-xl border border-amber-400/70 bg-[#101824] p-5 text-slate-100 shadow-2xl">
        <div className="border-b border-slate-700/80 pb-3">
          <div className="text-xs font-semibold text-amber-300">Tình huống tương tác trực tiếp trong ký ức</div>
          <h2 className="mt-0.5 text-lg font-extrabold text-white">
            {witnessId === 'be_lan' && 'Đo nước suối đục, qua đá trơn & chạy về báo tin'}
            {witnessId === 'thay_minh' && 'Điểm danh, chặn nước cửa lớp & báo cáo trường'}
            {witnessId === 'ba_sau' && 'Chọn đồ mang theo, gõ cửa hàng xóm & đánh kẻng'}
            {witnessId === 'anh_tai' && 'Né đá rơi, phanh trước ngập, bộ đàm & giao thuốc'}
          </h2>
        </div>

        <div className="mt-4">
          {witnessId === 'be_lan' && <BeLanBalanceGame onComplete={onComplete} />}
          {witnessId === 'thay_minh' && <ThayMinhRollCallGame onComplete={onComplete} />}
          {witnessId === 'ba_sau' && <BaSauEvacGame onComplete={onComplete} />}
          {witnessId === 'anh_tai' && <AnhTaiTruckGame onComplete={onComplete} />}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Bé Lan: water gauge check + slippery-stone balance + sprint ---------------- */
function BeLanBalanceGame({ onComplete }: { onComplete: (o: MemorySpecialGameOutcome) => void }) {
  const [step, setStep] = useState<'water' | 'run'>('water');
  const [waterAnswer, setWaterAnswer] = useState<'rising' | 'normal' | null>(null);
  const [balance, setBalance] = useState(50); // 0..100, safe 22..78
  const [distance, setDistance] = useState(0); // 0..100
  const [slips, setSlips] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);

  useEffect(() => {
    if (step !== 'run') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 0.1));
      setBalance((b) => {
        const drift = (Math.random() - 0.5) * 18;
        const next = Math.max(0, Math.min(100, b + drift));
        if (next < 18 || next > 82) {
          setSlips((s) => s + 1);
          return 50;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [step]);

  useEffect(() => {
    if (step !== 'run') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setBalance((b) => Math.max(0, b - 14));
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setBalance((b) => Math.min(100, b + 14));
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setDistance((d) => Math.min(100, d + 10));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  useEffect(() => {
    if (step !== 'run') return;
    if (distance >= 100) {
      const clean = slips <= 1 && waterAnswer === 'rising';
      onComplete({
        title: clean ? 'Đọc đúng dấu hiệu & về bản kịp lúc!' : 'Trượt nhẹ trên đá rêu nhưng vẫn kịp về!',
        text: clean
          ? 'Bé Lan nhận ra mực nước dâng đột ngột dù chưa mưa lớn, chạy thẳng về thuyết phục người lớn.'
          : 'Bé Lan bị trượt chân vài lần trên phiến đá ướt nhưng vẫn cố chạy về tới đầu bản.',
        riskDelta: clean ? -10 : 8,
        hadInjury: slips >= 3,
        earlyWarning: clean,
        presentEcho: clean ? 'Lan vẫn nhớ từng phiến đá trơn dọc bờ suối và chỉ rõ vị trí đặt thước đo.' : 'Đầu gối Lan vẫn còn vết trầy từ tối hôm chạy vội về báo tin.',
      });
    } else if (timeLeft <= 0) {
      onComplete({
        title: 'Trời tối sầm khi còn cách nhà một đoạn',
        text: 'Bé Lan về hơi muộn nhưng vẫn không bỏ cuộc và kịp báo người lớn.',
        riskDelta: 12,
        hadInjury: slips >= 2,
        presentEcho: 'Lan nhắc nhở cả bản: thấy nước đổi màu phải rời suối ngay khi trời còn sáng!',
      });
    }
  }, [step, distance, slips, timeLeft, waterAnswer, onComplete]);

  if (step === 'water') {
    return (
      <div className="space-y-4">
        <p className="text-xs text-slate-200 leading-relaxed">
          Bước 1/2: Nhìn vạch nước sát chân cầu gỗ. Mực nước vừa nhảy từ <strong className="text-sky-300">25 cm</strong> lên <strong className="text-amber-300">68 cm</strong> và đổi đỏ ngầu dù trời chưa mưa to! Em kết luận gì?
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setWaterAnswer('rising');
              setStep('run');
            }}
            className="rounded-lg border border-amber-400 bg-amber-500/20 p-3 text-left text-xs font-bold text-amber-100 hover:bg-amber-500/30 cursor-pointer"
          >
            Dấu hiệu lũ/sạt lở thượng nguồn — chạy về báo ngay!
          </button>
          <button
            type="button"
            onClick={() => {
              setWaterAnswer('normal');
              setStep('run');
            }}
            className="rounded-lg border border-slate-600 bg-slate-800 p-3 text-left text-xs font-bold text-slate-300 hover:bg-slate-700 cursor-pointer"
          >
            Chắc người ta rửa đất phía trên thôi, chơi tiếp lát nữa.
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 text-sky-300">
          <Footprints className="h-4 w-4" aria-hidden="true" />
          Bước 2/2: A/D giữ thăng bằng trên đá trơn · SPACE để chạy về báo người lớn!
        </span>
        <span className="font-mono font-bold text-amber-300 tabular-nums">{timeLeft.toFixed(0)}s</span>
      </div>

      {/* Balance bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>Thăng bằng trên đá trơn</span>
          <span>Số lần trượt: <strong className={slips > 1 ? 'text-red-400' : 'text-emerald-400'}>{slips}</strong></span>
        </div>
        <div className="relative h-7 w-full overflow-hidden rounded-lg border border-slate-600 bg-slate-900">
          <div className="absolute inset-y-0 left-[22%] w-[56%] border-x border-emerald-400 bg-emerald-500/25" />
          <div
            className="absolute inset-y-0 w-3 -translate-x-1/2 rounded bg-amber-300"
            style={{ left: `${balance}%` }}
          />
        </div>
      </div>

      {/* Sprint progress */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>Quãng đường về bản</span>
          <span className="font-mono text-white">{distance}%</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${distance}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setBalance((b) => Math.max(0, b - 16))}
          className="rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-sm font-bold hover:bg-slate-700 cursor-pointer"
        >
          ← Nghiêng trái (A)
        </button>
        <button
          type="button"
          onClick={() => setDistance((d) => Math.min(100, d + 11))}
          className="rounded-lg bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
        >
          Chạy! (Space)
        </button>
        <button
          type="button"
          onClick={() => setBalance((b) => Math.min(100, b + 16))}
          className="rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-sm font-bold hover:bg-slate-700 cursor-pointer"
        >
          Nghiêng phải (D) →
        </button>
      </div>
    </div>
  );
}

/* ---------------- Thầy Minh / Cô Hương: Roll call + Block water + Route + Report ---------------- */
function ThayMinhRollCallGame({ onComplete }: { onComplete: (o: MemorySpecialGameOutcome) => void }) {
  const students = ['Em Páo', 'Em Mỷ', 'Em Tùng', 'Em Sương', 'Em Khoa'];
  const [checked, setChecked] = useState<string[]>([]);
  const [leakBlocked, setLeakBlocked] = useState(0); // 0..3
  const [route, setRoute] = useState<'safe' | 'shortcut' | null>(null);
  const [sendAlert, setSendAlert] = useState<boolean | null>(null);

  const toggle = (name: string) => {
    setChecked((prev) => (prev.includes(name) ? prev : [...prev, name]));
  };

  const handleConfirm = () => {
    const allChecked = checked.length === students.length;
    const isSafe = route === 'safe';
    const sealed = leakBlocked >= 3;
    onComplete({
      title: isSafe ? 'Cả lớp sơ tán an toàn & đã báo cáo sớm' : 'Lối tắt sát suối khiến đoàn phải dừng tránh đá',
      text: isSafe
        ? 'Nhờ điểm danh đủ, chặn nước cửa lớp và gọi báo từ sớm, cả lớp lên Nhà văn hóa an toàn.'
        : 'Đường tắt nhanh hơn nhưng bùn nhão trơn trượt làm cả lớp tốn thêm sức.',
      riskDelta: (allChecked ? -6 : 6) + (sealed ? -4 : 3) + (isSafe ? -8 : 14) + (sendAlert ? -4 : 0),
      savedNeighbor: Boolean(sendAlert),
      earlyWarning: Boolean(sendAlert),
      presentEcho: sendAlert
        ? 'Nhờ báo cáo kịp lúc từ trường học, cả xóm trên biết vết nứt trước khi mất sóng!'
        : 'Thầy cô luôn giữ cuốn sổ điểm danh khô ráo để không bao giờ bỏ sót ai.',
    });
  };

  return (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          1. Điểm danh đủ 5 học sinh ({checked.length}/5):
        </div>
        <div className="flex flex-wrap gap-1.5">
          {students.map((st) => {
            const done = checked.includes(st);
            return (
              <button
                key={st}
                type="button"
                onClick={() => toggle(st)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  done
                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                    : 'border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700'
                }`}
              >
                {done ? '✓ ' : ''}{st}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-900/75 px-3 py-2 text-xs">
        <span className="text-sky-200">2. Chặn nước tràn khe cửa lớp ({leakBlocked}/3):</span>
        <button
          type="button"
          disabled={leakBlocked >= 3}
          onClick={() => setLeakBlocked((n) => Math.min(3, n + 1))}
          className={`rounded-md px-3 py-1.5 font-bold ${
            leakBlocked >= 3
              ? 'bg-emerald-500/25 text-emerald-300 cursor-default'
              : 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
          }`}
        >
          {leakBlocked >= 3 ? '✓ Đã chặn' : 'Đặt bao cát / ván'}
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-amber-300">3. Chọn tuyến sơ tán lên Nhà văn hóa:</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRoute('safe')}
            className={`rounded-lg border p-2 text-left text-xs cursor-pointer ${
              route === 'safe' ? 'border-emerald-400 bg-emerald-950/50 text-white' : 'border-slate-600 bg-slate-900 text-slate-300'
            }`}
          >
            <div className="font-bold text-emerald-300">Bậc đá cao (An toàn)</div>
            <div className="mt-0.5 text-[11px] text-slate-300">Tránh xa vết nứt & suối.</div>
          </button>
          <button
            type="button"
            onClick={() => setRoute('shortcut')}
            className={`rounded-lg border p-2 text-left text-xs cursor-pointer ${
              route === 'shortcut' ? 'border-red-400 bg-red-950/50 text-white' : 'border-slate-600 bg-slate-900 text-slate-300'
            }`}
          >
            <div className="font-bold text-red-300">Đường tắt ven suối</div>
            <div className="mt-0.5 text-[11px] text-slate-300">Nhanh nhưng bùn trơn.</div>
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-amber-300">4. Gọi / cử học sinh lớn báo cáo Trưởng thôn trước khi mất sóng?</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSendAlert(true)}
            className={`rounded-lg border py-2 text-xs font-bold cursor-pointer ${
              sendAlert === true ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-slate-600 bg-slate-900 text-slate-300'
            }`}
          >
            Gọi & báo sớm ngay
          </button>
          <button
            type="button"
            onClick={() => setSendAlert(false)}
            className={`rounded-lg border py-2 text-xs font-bold cursor-pointer ${
              sendAlert === false ? 'border-slate-400 bg-slate-700 text-white' : 'border-slate-600 bg-slate-900 text-slate-300'
            }`}
          >
            Đợi cả lớp lên rồi báo
          </button>
        </div>
      </div>

      <button
        type="button"
        disabled={checked.length < students.length || leakBlocked < 3 || !route || sendAlert === null}
        onClick={handleConfirm}
        className={`w-full rounded-lg py-2.5 text-sm font-bold ${
          checked.length < students.length || leakBlocked < 3 || !route || sendAlert === null
            ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
            : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
        }`}
      >
        Xác nhận di chuyển cả lớp
      </button>
    </div>
  );
}

/* ---------------- Bà Sáu: Carry weight + Knock neighbor + 4-hit gong rhythm ---------------- */
function BaSauEvacGame({ onComplete }: { onComplete: (o: MemorySpecialGameOutcome) => void }) {
  const items = [
    { id: 'photo', label: 'Hộp ảnh kỷ niệm', kg: 3 },
    { id: 'money', label: 'Tiền & giấy tờ', kg: 1 },
    { id: 'meds', label: 'Túi thuốc', kg: 2 },
    { id: 'blanket', label: 'Chăn bông ướt', kg: 4 },
  ];
  const [step, setStep] = useState<'pack' | 'knock' | 'gong'>('pack');
  const [picked, setPicked] = useState<string[]>(['money', 'meds']);
  const [knocked, setKnocked] = useState(0);
  const [gongHits, setGongHits] = useState(0);
  const [pulsePos, setPulsePos] = useState(0);
  const [gongGood, setGongGood] = useState(0);

  const totalKg = items.filter((i) => picked.includes(i.id)).reduce((s, i) => s + i.kg, 0);

  useEffect(() => {
    if (step !== 'gong') return;
    const id = window.setInterval(() => {
      setPulsePos((p) => (p + 4.5) % 100);
    }, 45);
    return () => window.clearInterval(id);
  }, [step]);

  const toggleItem = (id: string) => {
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleGongHit = () => {
    const inSweet = pulsePos >= 36 && pulsePos <= 68;
    const nextHits = gongHits + 1;
    const nextGood = gongGood + (inSweet ? 1 : 0);
    setGongHits(nextHits);
    setGongGood(nextGood);
    if (nextHits >= 4) {
      const keptPhoto = picked.includes('photo');
      const lightPack = totalKg <= 5;
      onComplete({
        title: nextGood >= 3 ? 'Tiếng kẻng vang rõ xuyên màn mưa!' : 'Đã đánh kẻng báo động nhưng hơi chậm nhịp',
        text: lightPack
          ? 'Mang gọn đồ nhẹ giúp Bà Sáu kịp gõ cửa hàng xóm và lên đánh kẻng nhanh.'
          : 'Túi đồ quá nặng làm Bà Sáu bước chậm giữa trời mưa lạnh.',
        riskDelta: (lightPack ? -8 : 10) + (nextGood >= 3 ? -8 : 6),
        savedNeighbor: knocked >= 3,
        earlyWarning: nextGood >= 3,
        keptKeepsake: keptPhoto,
        presentEcho: keptPhoto
          ? 'Bà Sáu vẫn giữ nguyên hộp ảnh kỷ niệm khô ráo trong bọc nilon.'
          : 'Bà tiếc hộp ảnh cũ nhưng nhẹ lòng vì cả xóm đã thoát an toàn.',
      });
    }
  };

  return (
    <div className="space-y-4">
      {step === 'pack' && (
        <>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <Backpack className="h-4 w-4" aria-hidden="true" />
              Chọn đồ mang theo (càng nặng di chuyển càng chậm):
            </span>
            <span className={`font-mono font-bold ${totalKg > 6 ? 'text-red-400' : 'text-emerald-300'}`}>
              {totalKg} kg
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const active = picked.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-bold cursor-pointer ${
                    active ? 'border-amber-400 bg-amber-500/20 text-white' : 'border-slate-600 bg-slate-900 text-slate-400'
                  }`}
                >
                  <span>{active ? '✓ ' : ''}{item.label}</span>
                  <span className="font-mono text-amber-300">{item.kg}kg</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setStep('knock')}
            className="w-full rounded-lg bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            Rời nhà đi gõ cửa hàng xóm ({totalKg}kg)
          </button>
        </>
      )}

      {step === 'knock' && (
        <div className="space-y-4 text-center">
          <p className="text-xs text-slate-200">
            Gõ mạnh 3 nhịp để gọi bác Lâm sát vách thức dậy!
          </p>
          <div className="flex justify-center gap-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`flex h-12 w-12 items-center justify-center rounded-full border-2 font-bold ${
                  n <= knocked ? 'border-emerald-400 bg-emerald-500/30 text-emerald-200' : 'border-slate-600 bg-slate-900 text-slate-400'
                }`}
              >
                {n <= knocked ? '✓' : n}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const next = knocked + 1;
              setKnocked(next);
              if (next >= 3) setStep('gong');
            }}
            className="w-full rounded-lg bg-amber-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 cursor-pointer"
          >
            Gõ cửa thật mạnh! ({knocked}/3)
          </button>
        </div>
      )}

      {step === 'gong' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 text-xs text-amber-300">
            <BellRing className="h-4 w-4" aria-hidden="true" />
            Đánh kẻng đúng nhịp 4 lần khi vạch sáng đi qua vùng xanh! ({gongHits}/4)
          </div>
          <div className="relative h-8 w-full overflow-hidden rounded-lg border border-slate-600 bg-slate-900">
            <div className="absolute inset-y-0 left-[36%] w-[32%] border-x border-emerald-400 bg-emerald-500/30" />
            <div
              className="absolute inset-y-0 w-3 -translate-x-1/2 rounded bg-amber-300"
              style={{ left: `${pulsePos}%` }}
            />
          </div>
          <button
            type="button"
            onClick={handleGongHit}
            className="w-full rounded-lg bg-red-500 py-3 text-sm font-extrabold text-white hover:bg-red-400 cursor-pointer"
          >
            ĐÁNH KẺNG! (Trúng nhịp: {gongGood}/{gongHits})
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Anh Tài: lane-steering truck rock dodge + brake + beacon ---------------- */
function AnhTaiTruckGame({ onComplete }: { onComplete: (o: MemorySpecialGameOutcome) => void }) {
  const [lane, setLane] = useState<0 | 1 | 2>(1);
  const [progress, setProgress] = useState(0); // 0..100
  const [rockLane, setRockLane] = useState<0 | 1 | 2>(0);
  const [rockY, setRockY] = useState(0); // 0..100
  const [bumps, setBumps] = useState(0);
  const [floodMode, setFloodMode] = useState(false);
  const [braked, setBraked] = useState(false);
  const [beaconPlaced, setBeaconPlaced] = useState(false);
  const [radioSent, setRadioSent] = useState(false);

  useEffect(() => {
    if (floodMode) return;
    const id = window.setInterval(() => {
      setProgress((p) => {
        const next = Math.min(100, p + 2.2);
        if (next >= 100) setFloodMode(true);
        return next;
      });
      setRockY((y) => {
        const next = y + 9;
        if (next >= 92 && next <= 104) {
          if (rockLane === lane) setBumps((b) => b + 1);
          setRockLane(Math.floor(Math.random() * 3) as 0 | 1 | 2);
          return 0;
        }
        return next > 104 ? 0 : next;
      });
    }, 110);
    return () => window.clearInterval(id);
  }, [floodMode, rockLane, lane]);

  useEffect(() => {
    if (floodMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setLane((l) => Math.max(0, l - 1) as 0 | 1 | 2);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') setLane((l) => Math.min(2, l + 1) as 0 | 1 | 2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [floodMode]);

  const finish = (placed: boolean, keepMeds: boolean) => {
    const cleanDrive = bumps <= 1 && braked;
    onComplete({
      title: cleanDrive ? 'Chặn đèo, báo bộ đàm & giữ thùng thuốc an toàn!' : 'Xe va đá nhẹ nhưng đã chặn đường cảnh báo kịp',
      text: cleanDrive
        ? 'Anh Tài đánh lái né đá, phanh trước đoạn ngập, báo bộ đàm và bọc kín thùng thuốc y tế.'
        : 'Đoạn cua QL4A trơn và tối mù, chỉ cần chậm một nhịp là va phải đá rơi.',
      riskDelta: (cleanDrive ? -10 : 8) + (placed ? -5 : 4) + (radioSent ? -4 : 2),
      hadInjury: bumps >= 3,
      earlyWarning: placed || radioSent,
      savedNeighbor: placed,
      keptKeepsake: keepMeds,
      presentEcho: placed
        ? 'Đèn cảnh báo và tin bộ đàm của Anh Tài giúp các xe sau quay đầu an toàn!'
        : 'Anh Tài nhắc cả bản phải có rào chắn rõ ràng ngay khúc cua Km15.',
    });
  };

  return (
    <div className="space-y-4">
      {!floodMode ? (
        <>
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <Truck className="h-4 w-4" aria-hidden="true" />
              Đánh lái (A/D hoặc nút) né đá rơi trên đèo!
            </span>
            <span className="font-mono text-amber-300">Va đá: {bumps} · {Math.round(progress)}%</span>
          </div>

          <div className="relative grid h-44 grid-cols-3 gap-1 overflow-hidden rounded-lg border border-slate-600 bg-[#1e2329] p-2">
            {[0, 1, 2].map((l) => (
              <div key={l} className="relative h-full rounded border border-dashed border-slate-600/60 bg-slate-800/40">
                {rockLane === l && (
                  <div
                    className="absolute left-1/2 h-7 w-7 -translate-x-1/2 rounded-full border-2 border-amber-400 bg-stone-600 flex items-center justify-center text-[10px] font-bold text-amber-200"
                    style={{ top: `${rockY}%` }}
                  >
                    Đá
                  </div>
                )}
                {lane === l && (
                  <div className="absolute bottom-2 left-1/2 h-9 w-10 -translate-x-1/2 rounded bg-amber-400 text-center text-[10px] font-extrabold text-slate-950 flex items-center justify-center">
                    XE
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLane((l) => Math.max(0, l - 1) as 0 | 1 | 2)}
              className="rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-sm font-bold hover:bg-slate-700 cursor-pointer"
            >
              ← Đánh lái trái (A)
            </button>
            <button
              type="button"
              onClick={() => setLane((l) => Math.min(2, l + 1) as 0 | 1 | 2)}
              className="rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-sm font-bold hover:bg-slate-700 cursor-pointer"
            >
              Đánh lái phải (D) →
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/15 p-3 text-xs text-amber-100">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>Trước mặt là cầu ngập bùn! Thực hiện nhanh 3 bước chặn đường & bảo quản thùng thuốc.</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setBraked(true)}
              className={`rounded-lg border py-2.5 px-2 text-xs font-bold cursor-pointer ${
                braked ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200' : 'border-red-400 bg-red-500 text-white hover:bg-red-400'
              }`}
            >
              {braked ? '✓ 1. Đã phanh dừng' : '1. Phanh xe gấp!'}
            </button>
            <button
              type="button"
              disabled={!braked}
              onClick={() => setBeaconPlaced(true)}
              className={`rounded-lg border py-2.5 px-2 text-xs font-bold ${
                beaconPlaced
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : !braked
                  ? 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
              }`}
            >
              {beaconPlaced ? '✓ 2. Đã chặn đường' : '2. Đặt cành/đèn rào'}
            </button>
            <button
              type="button"
              disabled={!beaconPlaced}
              onClick={() => setRadioSent(true)}
              className={`rounded-lg border py-2.5 px-2 text-xs font-bold ${
                radioSent
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : !beaconPlaced
                  ? 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'border-sky-400 bg-sky-400 text-slate-950 hover:bg-sky-300 cursor-pointer'
              }`}
            >
              {radioSent ? '✓ 3. Đã báo bộ đàm' : '3. Gọi bộ đàm xã'}
            </button>
          </div>

          {radioSent && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => finish(true, true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Chuyển thùng thuốc lên chỗ cao</span>
              </button>
              <button
                type="button"
                onClick={() => finish(true, false)}
                className="rounded-lg border border-slate-600 bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Lùi xe ngay (giao thuốc sáng mai)
              </button>
            </div>
          )}

          {braked && !radioSent && (
            <button
              type="button"
              onClick={() => finish(beaconPlaced, false)}
              className="w-full text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Bỏ qua các bước sau, quay xe ngay
            </button>
          )}
        </div>
      )}
    </div>
  );
}
