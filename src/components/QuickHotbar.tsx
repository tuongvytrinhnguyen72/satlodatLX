import { Crosshair, Flame, Map, Megaphone, ShieldPlus, Shirt } from 'lucide-react';
import type { EquippableItemId, EquippableItemMeta } from '../game/equippedItems';

interface QuickHotbarProps {
  items: EquippableItemMeta[];
  equippedItem: EquippableItemId | null;
  onToggleEquip: (id: EquippableItemId) => void;
  onHolster: () => void;
}

function ItemGlyph({ id, className }: { id: EquippableItemId; className?: string }) {
  switch (id) {
    case 'den_pin':
      return <Flame className={className} aria-hidden="true" />;
    case 'ao_mua':
      return <Shirt className={className} aria-hidden="true" />;
    case 'tui_so_cuu':
      return <ShieldPlus className={className} aria-hidden="true" />;
    case 'coi_bao_dong':
      return <Megaphone className={className} aria-hidden="true" />;
    case 'ban_do':
      return <Map className={className} aria-hidden="true" />;
    default:
      return <Crosshair className={className} aria-hidden="true" />;
  }
}

export function QuickHotbar({ items, equippedItem, onToggleEquip, onHolster }: QuickHotbarProps) {
  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-auto fixed bottom-16 right-3 sm:bottom-10 sm:right-4 z-20 flex items-center gap-1.5 rounded-xl border border-slate-600/80 bg-[#101824]/92 p-1.5 shadow-xl"
      role="toolbar"
      aria-label="Ô đồ nhanh"
    >
      {items.slice(0, 5).map((item, idx) => {
        const active = equippedItem === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onToggleEquip(item.id)}
            title={`${item.name} (Phím ${idx + 1}) — ${active ? 'Nhấn để cất' : 'Nhấn để lấy ra'}`}
            className={`relative flex h-11 min-w-[54px] flex-col items-center justify-center rounded-lg border px-1.5 transition-colors cursor-pointer ${
              active
                ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                : 'border-slate-700 bg-slate-900/85 text-slate-300 hover:border-slate-500 hover:bg-slate-800'
            }`}
          >
            <span
              className={`absolute left-1 top-0.5 font-mono text-[9px] font-bold ${
                active ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              {idx + 1}
            </span>
            <ItemGlyph
              id={item.id}
              className="h-4 w-4"
            />
            <span className="mt-0.5 text-[9px] font-semibold leading-none whitespace-nowrap">
              {item.shortName}
            </span>
          </button>
        );
      })}
      {equippedItem && (
        <button
          type="button"
          onClick={onHolster}
          title="Cất vật đang cầm về tay trống (X / 0)"
          className="flex h-11 flex-col items-center justify-center rounded-lg border border-slate-600 bg-slate-800/90 px-2 text-[10px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
        >
          <span>Cất</span>
          <span className="font-mono text-[9px] text-slate-400">X</span>
        </button>
      )}
    </div>
  );
}
