import { ArrowRight, BookOpen, CheckCircle2, CloudRain, HeartPulse, MessageSquare, X } from 'lucide-react';
import { useState } from 'react';
import type { NpcDefinition } from '../game/villageData';
import type {
  ChainPersuadeOption,
  DialogueChoiceOption,
  PrepTaskDef,
} from '../game/gameplayLoop';

interface DialoguePanelProps {
  npc: NpcDefinition;
  lineIndex: number;
  lines: string[];
  memoryCompleted: boolean;
  allMemoriesDone: boolean;
  finalDone: boolean;
  playerInjured: boolean;
  hasSupplyBonus?: string | null;
  dialogueChoices?: DialogueChoiceOption[];
  talkedChoiceIds?: string[];
  chainPersuasionTask?: PrepTaskDef | null;
  onResolveChainPersuasion?: (task: PrepTaskDef, opt: ChainPersuadeOption) => void;
  onSelectChoice?: (choice: DialogueChoiceOption) => void;
  onNext: () => void;
  onStartMemory?: () => void;
  onStartFinalChapter?: () => void;
  onHealPlayer?: () => void;
  onClaimItem?: () => void;
  onClose: () => void;
}

export function DialoguePanel({
  npc,
  lineIndex,
  lines,
  memoryCompleted,
  allMemoriesDone,
  finalDone,
  playerInjured,
  hasSupplyBonus,
  dialogueChoices = [],
  talkedChoiceIds = [],
  chainPersuasionTask = null,
  onResolveChainPersuasion,
  onSelectChoice,
  onNext,
  onStartMemory,
  onStartFinalChapter,
  onHealPlayer,
  onClaimItem,
  onClose,
}: DialoguePanelProps) {
  const [chosenReply, setChosenReply] = useState<DialogueChoiceOption | null>(null);
  const isLastLine = lineIndex >= lines.length - 1;
  const currentLine = chosenReply
    ? chosenReply.reply
    : lines[Math.min(lineIndex, lines.length - 1)] ?? '';

  const showChoices = isLastLine && !chosenReply && dialogueChoices.length > 0 && onSelectChoice;

  return (
    <div className="fixed bottom-4 left-1/2 z-40 w-[min(740px,94vw)] -translate-x-1/2 rounded-xl border border-slate-500/80 bg-[#101824]/95 p-4 sm:p-5 text-slate-100 shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="font-semibold text-amber-300">{npc.role}</span>
            {memoryCompleted && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Đã nghe ký ức
                </span>
              </>
            )}
          </div>
          <h2 className="mt-0.5 text-lg font-bold text-white">{npc.name}</h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          aria-label="Đóng hội thoại"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-100">
        “{currentLine}”
      </p>

      {chosenReply && (
        <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
          <span className={chosenReply.trustDelta >= 0 ? 'text-emerald-300' : 'text-red-300'}>
            Niềm tin {chosenReply.trustDelta >= 0 ? `+${chosenReply.trustDelta}` : chosenReply.trustDelta}
          </span>
          {chosenReply.prepDelta ? (
            <span className="text-sky-300">· Chuẩn bị +{chosenReply.prepDelta}</span>
          ) : null}
          {chosenReply.hintText ? (
            <span className="text-amber-300">· {chosenReply.hintText}</span>
          ) : null}
        </div>
      )}

      {chainPersuasionTask && chainPersuasionTask.persuadeOptions && onResolveChainPersuasion && (
        <div className="mt-3 space-y-2 rounded-lg border border-amber-400/70 bg-amber-500/10 p-3">
          <div className="text-[11px] font-bold text-amber-300">
            Mắt xích {chainPersuasionTask.shortLabel} · Bước 2/3 — Thuyết phục {chainPersuasionTask.persuadeNpcLabel}
          </div>
          <p className="text-xs text-slate-100 leading-snug">{chainPersuasionTask.persuadePrompt}</p>
          <div className="space-y-1.5">
            {chainPersuasionTask.persuadeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onResolveChainPersuasion(chainPersuasionTask, opt)}
                className="w-full rounded-lg border border-amber-400/60 bg-slate-900/90 px-3 py-2 text-left text-xs font-semibold text-amber-100 hover:border-amber-300 hover:bg-slate-800 cursor-pointer"
              >
                “{opt.label}”
              </button>
            ))}
          </div>
        </div>
      )}

      {showChoices && !chainPersuasionTask && (
        <div className="mt-3 space-y-1.5 border-t border-slate-700/60 pt-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chọn cách phản hồi:</span>
          </div>
          {dialogueChoices.map((c) => {
            const already = talkedChoiceIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setChosenReply(c);
                  onSelectChoice(c);
                }}
                className="w-full rounded-lg border border-slate-600/80 bg-slate-800/85 px-3 py-2 text-left text-xs sm:text-sm font-medium text-slate-100 transition-colors hover:border-amber-400 hover:bg-slate-700 cursor-pointer"
              >
                <span>“{c.label}”</span>
                {already && <span className="ml-2 text-[10px] text-slate-400">(đã chọn)</span>}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-700/70 pt-3">
        <div className="text-xs text-slate-400 tabular-nums">
          Câu {Math.min(lineIndex + 1, lines.length)}/{lines.length}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLastLine ? (
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer whitespace-nowrap"
            >
              <span>Tiếp tục</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <>
              {/* Witness / Cô Hương in-village Memory trigger */}
              {(npc.isWitness || npc.id === 'co_huong') && onStartMemory && (
                <button
                  type="button"
                  onClick={onStartMemory}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {memoryCompleted
                      ? 'Chơi lại ký ức'
                      : npc.id === 'co_huong'
                      ? 'Vào ký ức Trường học'
                      : 'Vào ký ức nhân chứng'}
                  </span>
                </button>
              )}

              {/* Final Chapter Trigger at Trưởng thôn Hoàng */}
              {npc.id === 'truong_thon' && allMemoriesDone && !finalDone && onStartFinalChapter && (
                <button
                  type="button"
                  onClick={onStartFinalChapter}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-400 cursor-pointer whitespace-nowrap"
                >
                  <CloudRain className="h-4 w-4" aria-hidden="true" />
                  <span>Bắt đầu “Đêm mưa trở lại”</span>
                </button>
              )}

              {/* Nurse healing action */}
              {npc.id === 'y_ta_mai' && playerInjured && onHealPlayer && (
                <button
                  type="button"
                  onClick={onHealPlayer}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                >
                  <HeartPulse className="h-4 w-4" aria-hidden="true" />
                  <span>Băng bó vết thương</span>
                </button>
              )}

              {/* Market item pickup */}
              {npc.id === 'co_huong' && hasSupplyBonus && onClaimItem && (
                <button
                  type="button"
                  onClick={onClaimItem}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <span>Nhận {hasSupplyBonus}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                Tạm biệt
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
