import { EMERGENCY_ITEMS, type ItemId } from './villageData';
import type { HeldPropKind } from '../three/firstPersonHands';

export type EquippableItemId = ItemId | 'ban_do';

export interface EquippableItemMeta {
  id: EquippableItemId;
  name: string;
  shortName: string;
  desc: string;
  sourceLabel: string;
  propKind: Exclude<HeldPropKind, 'none'>;
  accentColor: string;
}

export const MAP_ITEM_META: EquippableItemMeta = {
  id: 'ban_do',
  name: 'Sơ đồ thoát hiểm bản Nà Pèn',
  shortName: 'Sơ đồ',
  desc: 'Sơ đồ giấy chỉ dẫn tuyến xanh sơ tán an toàn lên Nhà văn hóa trên cao.',
  sourceLabel: 'Đã mở khóa tuyến sơ tán',
  propKind: 'map',
  accentColor: '#34d399',
};

const ITEM_PROP_MAP: Record<ItemId, { shortName: string; propKind: Exclude<HeldPropKind, 'none'>; accentColor: string }> = {
  den_pin: { shortName: 'Đèn lồng', propKind: 'lantern', accentColor: '#fbbf24' },
  ao_mua: { shortName: 'Áo mưa', propKind: 'raincoat_pack', accentColor: '#eab308' },
  tui_so_cuu: { shortName: 'Sơ cứu', propKind: 'first_aid', accentColor: '#f87171' },
  coi_bao_dong: { shortName: 'Còi khẩn', propKind: 'whistle', accentColor: '#38bdf8' },
};

export function itemToHeldProp(id: EquippableItemId | null): HeldPropKind {
  if (!id) return 'none';
  if (id === 'ban_do') return 'map';
  return ITEM_PROP_MAP[id].propKind;
}

export function getEquippableMeta(id: EquippableItemId): EquippableItemMeta {
  if (id === 'ban_do') return MAP_ITEM_META;
  const info = EMERGENCY_ITEMS[id];
  const extra = ITEM_PROP_MAP[id];
  return {
    id,
    name: info.name,
    shortName: extra.shortName,
    desc: info.desc,
    sourceLabel: info.sourceLabel,
    propKind: extra.propKind,
    accentColor: extra.accentColor,
  };
}

export function getOwnedEquippableItems(
  inventory: ItemId[],
  hasEvacuationMap: boolean
): EquippableItemMeta[] {
  const list: EquippableItemMeta[] = inventory.map((id) => getEquippableMeta(id));
  if (hasEvacuationMap) {
    list.push(MAP_ITEM_META);
  }
  return list;
}
