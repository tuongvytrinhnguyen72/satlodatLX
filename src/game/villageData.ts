import type { AabbObstacle, CircleObstacle, WorldBounds } from './characterController';

export type WitnessId = 'ba_sau' | 'thay_minh' | 'anh_tai' | 'be_lan';
export type NpcId = WitnessId | 'truong_thon' | 'co_huong' | 'y_ta_mai' | 'bac_lam';
export type TimeOfDay = 'morning' | 'afternoon' | 'dusk' | 'storm' | 'after_storm';
export type ItemId = 'den_pin' | 'ao_mua' | 'tui_so_cuu' | 'coi_bao_dong';

export const VILLAGE_BOUNDS: WorldBounds = {
  minX: -40,
  maxX: 40,
  minZ: -32,
  maxZ: 34,
};

/**
 * Returns the centerline Z coordinate of the winding mountain stream at X.
 */
export function getStreamCenterZ(x: number): number {
  return 20.5 + Math.sin(x * 0.085 + 0.5) * 3.0 + x * 0.06;
}

/**
 * Smooth heightmap for Bản Nà Pèn village (~88m × 78m).
 * All buildings, NPCs, bridges, roads, and character grounding share this function.
 */
export function getVillageHeight(x: number, z: number): number {
  // Base village valley plateau elevation
  let y = 1.4;

  // 1. North-West High Ground Plateau: Trường học / Nhà văn hóa (Evacuation shelter)
  const schoolMaskX = smoothBox(x, -26, -3, 5.5);
  const schoolMaskZ = smoothBox(z, -27, -9.5, 5.5);
  const schoolElev = schoolMaskX * schoolMaskZ;
  y = Math.max(y, 1.4 + schoolElev * 2.1);

  // 2. North-East Towering Cracked Hill (Sườn đồi Nà Pèn / Ta-luy dương)
  if (z < -13 && x > -2) {
    const tz = Math.max(0, Math.min(1, (-13 - z) / 22));
    const tx = Math.max(0, Math.min(1, (x + 2) / 8));
    const rightFade = Math.max(0, Math.min(1, (48 - x) / 14));
    const hill = Math.pow(tz, 0.85) * 14.5 * tx * rightFade;
    const ridgeNoise = (Math.sin(x * 0.25) * 0.8 + Math.cos(z * 0.31 + x * 0.14) * 0.55) * tz;
    // Fresh landslide scar carved around (16, -21)
    const sdx = (x - 16) / 6.2;
    const sdz = (z + 21) / 5.5;
    const scar = Math.max(0, 1 - (sdx * sdx + sdz * sdz)) * 2.2;
    y += Math.max(0, hill + ridgeNoise - scar);
  }

  // 3. Outer Northern / Eastern Mountain Backdrop Slope (natural perimeter)
  if (z < -29) {
    const edge = Math.min(1, (-29 - z) / 20);
    y += Math.pow(edge, 1.2) * 16;
  }
  if (x > 38) {
    const edge = Math.min(1, (x - 38) / 18);
    y += Math.pow(edge, 1.15) * 12;
  }

  // 4. Mountain Pass Road (QL4A - Km15) on the West side (X ~ -32)
  const passDist = Math.abs(x + 32);
  if (passDist < 7.0) {
    const blend = 1 - smoothstep(3.5, 7.0, passDist);
    const passY = 2.6 - (z + 24) * 0.025;
    y = lerp(y, passY, blend);
  }
  if (x < -36) {
    const westWall = Math.min(1, (-36 - x) / 14);
    y += Math.pow(westWall, 1.1) * 14;
  }

  // 5. Terraced Rice Paddies (Ruộng bậc thang) on South-East (X ∈ [14, 38], Z ∈ [5, 19])
  if (x > 13 && x < 39 && z > 4 && z < 19) {
    const tx = smoothBox(x, 15, 37, 2.5);
    const tz = smoothBox(z, 6, 18, 2.2);
    const terraceBlend = tx * tz;
    // 4 stepped levels descending toward the stream
    const stepT = clamp01((18 - z) / 12);
    const stepped = Math.floor(stepT * 4) * 0.65 + 0.35;
    y = lerp(y, stepped, terraceBlend * 0.85);
  }

  // 6. Mountain Stream Channel (carved riverbed)
  const streamZ = getStreamCenterZ(x);
  const streamDist = Math.abs(z - streamZ);
  // Keep bridge deck raised smoothly around X ∈ [-2.4, 2.4]
  const onMainBridge = Math.abs(x - 0) < 2.35 && Math.abs(z - getStreamCenterZ(0)) < 5.0;
  // Pass road culvert/flooded bridge crossing on West at X ∈ [-36.2, -27.8]
  const onPassBridge = Math.abs(x + 32) < 4.2 && Math.abs(z - getStreamCenterZ(-32)) < 4.8;

  if (onMainBridge) {
    const archT = 1 - Math.abs(z - getStreamCenterZ(0)) / 5.0;
    y = Math.max(1.42, 1.42 + archT * 0.35);
  } else if (onPassBridge) {
    y = 1.18;
  } else if (streamDist < 4.6) {
    const carve = 1 - smoothstep(1.9, 4.6, streamDist);
    y = lerp(y, -0.55, carve);
  }

  // 7. Gentle south ridge beyond stream so the village nestles in a valley
  if (z > 29) {
    const southSlope = Math.min(1, (z - 29) / 18);
    y += Math.pow(southSlope, 1.2) * 8.5;
  }

  // Subtle rolling micro-variation away from flat building pads
  const micro = Math.sin(x * 0.17) * Math.cos(z * 0.15) * 0.08;
  return y + micro * (1 - schoolElev);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function smoothBox(val: number, min: number, max: number, feather: number): number {
  if (val >= min && val <= max) return 1;
  if (val < min) return 1 - smoothstep(0, feather, min - val);
  return 1 - smoothstep(0, feather, val - max);
}

export function isWaterAt(x: number, z: number): boolean {
  const onMainBridge = Math.abs(x - 0) < 2.35 && Math.abs(z - getStreamCenterZ(0)) < 5.0;
  const onPassBridge = Math.abs(x + 32) < 4.2 && Math.abs(z - getStreamCenterZ(-32)) < 4.8;
  if (onMainBridge || onPassBridge) return false;
  return Math.abs(z - getStreamCenterZ(x)) < 3.1;
}

export interface BuildingFootprint {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'school' | 'house_ba_sau' | 'house_neighbor' | 'house_teacher' | 'house_child' | 'market' | 'clinic';
  doorSide: 'south' | 'east' | 'west';
}

export const VILLAGE_BUILDINGS: BuildingFootprint[] = [
  { id: 'school', label: 'Trường học / Nhà văn hóa', x: -14, z: -18, w: 12.0, d: 6.4, kind: 'school', doorSide: 'south' },
  { id: 'house_ba_sau', label: 'Nhà Bà Sáu', x: 10.5, z: -9.5, w: 6.6, d: 4.8, kind: 'house_ba_sau', doorSide: 'south' },
  { id: 'house_neighbor', label: 'Nhà Bác Lâm (hàng xóm)', x: 22.0, z: -8.5, w: 6.2, d: 4.6, kind: 'house_neighbor', doorSide: 'south' },
  { id: 'house_teacher', label: 'Nhà Thầy Minh', x: 28.5, z: 1.5, w: 5.8, d: 4.5, kind: 'house_teacher', doorSide: 'west' },
  { id: 'house_child', label: 'Nhà Bé Lan', x: 5.5, z: 13.0, w: 5.8, d: 4.4, kind: 'house_child', doorSide: 'south' },
  { id: 'market', label: 'Chợ nhỏ / Tạp hóa Cô Hương', x: -6.5, z: 7.5, w: 6.2, d: 4.2, kind: 'market', doorSide: 'east' },
  { id: 'clinic', label: 'Trạm y tế xã', x: -19.5, z: 4.5, w: 7.2, d: 4.8, kind: 'clinic', doorSide: 'east' },
];

export const VILLAGE_AABBS: AabbObstacle[] = [
  ...VILLAGE_BUILDINGS.map((b) => ({
    id: b.id,
    minX: b.x - b.w / 2,
    maxX: b.x + b.w / 2,
    minZ: b.z - b.d / 2,
    maxZ: b.z + b.d / 2,
    height: 4.2,
  })),
  // Truck parked on QL4A pass road
  { id: 'anh_tai_truck', minX: -34.2, maxX: -31.2, minZ: -5.4, maxZ: 0.4, height: 2.6 },
];

export const VILLAGE_CIRCLES: CircleObstacle[] = [
  // Flagpole & loudspeaker at school courtyard
  { id: 'flagpole', x: -14, z: -12.6, r: 0.45 },
  { id: 'loudspeaker_pole', x: -6.4, z: -12.2, r: 0.4 },
  // Rain gauge & warning sign on QL4A pass
  { id: 'rain_gauge', x: -29.0, z: -10.5, r: 0.5 },
  { id: 'utility_pole', x: -28.6, z: 9.0, r: 0.42 },
  // Large ancient banyan/shade trees near village square
  { id: 'tree_sq_1', x: 1.5, z: -3.2, r: 0.55 },
  { id: 'tree_sq_2', x: -12.0, z: 0.5, r: 0.5 },
  { id: 'tree_stream_1', x: -11.5, z: 14.5, r: 0.5 },
  { id: 'tree_stream_2', x: 11.5, z: 15.0, r: 0.5 },
];

export interface VillageZoneLabel {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

export const VILLAGE_ZONES: VillageZoneLabel[] = [
  { id: 'school', label: 'Nhà văn hóa / Trường học', x: -14, z: -18, color: '#38bdf8' },
  { id: 'hill', label: 'Đồi Nà Pèn (Vết nứt)', x: 16, z: -22, color: '#f97316' },
  { id: 'houses', label: 'Xóm dưới chân đồi', x: 16, z: -8.5, color: '#facc15' },
  { id: 'market', label: 'Tạp hóa', x: -6.5, z: 7.5, color: '#a3e635' },
  { id: 'clinic', label: 'Trạm y tế', x: -19.5, z: 4.5, color: '#f43f5e' },
  { id: 'pass', label: 'Đường đèo QL4A', x: -32, z: -2, color: '#cbd5e1' },
  { id: 'stream', label: 'Suối & Cầu gỗ', x: 0, z: 20.5, color: '#06b6d4' },
  { id: 'terrace', label: 'Ruộng bậc thang', x: 26, z: 12, color: '#4ade80' },
];

export interface NpcDefinition {
  id: NpcId;
  name: string;
  role: string;
  isWitness: boolean;
  x: number;
  z: number;
  yaw: number;
  coatColor: number;
  hatType: 'none' | 'conical' | 'cap' | 'scarf' | 'helmet';
  scale: number;
  greetingLines: string[];
  memoryPromptLabel?: string;
  afterMemoryLine?: string;
  postStormLine: string;
  rewardItem?: ItemId;
  wanderRadius?: number;
}

export const VILLAGE_NPCS: NpcDefinition[] = [
  {
    id: 'ba_sau',
    name: 'Bà Sáu',
    role: 'Người dân dưới chân đồi',
    isWitness: true,
    x: 10.5,
    z: -4.8,
    yaw: 0,
    coatColor: 0x7c3aed,
    hatType: 'scarf',
    scale: 0.88,
    greetingLines: [
      'Cháu mới lên bản Nà Pèn à? Hôm ấy mưa xối xả suốt đêm, chẳng ai ngờ sườn đồi sau nhà bà lại đổ xuống...',
      'Mấy mảng tường nhà bà vẫn còn vết nứt mới trát lại đó. Nếu cháu muốn hiểu, bà kể lại đêm ấy cho nghe.',
    ],
    memoryPromptLabel: 'Bà kể cho cháu nghe đêm đó được không?',
    afterMemoryLine:
      'Đất lên tiếng trước cả đêm đó, cháu ạ. Chỉ là tiếng kẻng của bà không át nổi tiếng mưa. Cháu cầm chiếc đèn pin cũ này phòng thân nhé.',
    postStormLine:
      'Nhờ cháu kịp gọi cả xóm lên nhà văn hóa mà nhà cửa còn mất chứ người không ai bị nặng. Cảm ơn cháu nhiều lắm!',
    rewardItem: 'den_pin',
    wanderRadius: 1.2,
  },
  {
    id: 'thay_minh',
    name: 'Thầy Minh',
    role: 'Giáo viên trường bản',
    isWitness: true,
    x: -18.5,
    z: -11.2,
    yaw: 0.2,
    coatColor: 0x0284c7,
    hatType: 'none',
    scale: 1.0,
    greetingLines: [
      'Chào em! Trường học kiêm nhà văn hóa nằm trên gò đất cao nên là điểm sơ tán an toàn nhất của bản mình.',
      'Chiều hôm đó thầy với Cô Hương ở lại trường chấm bài, thấy vết nứt sau trường mở rộng. Gọi báo trưởng thôn thì sóng đứt giữa chừng...',
    ],
    memoryPromptLabel: 'Thầy kể lại chuyện ở trường tối đó được không ạ?',
    afterMemoryLine:
      'Cô với thầy đã thấy vết nứt từ chiều. Thấy sớm mà báo không tới nơi thì cũng như chưa thấy. Cầm lấy sơ đồ thoát hiểm này nhé.',
    postStormLine:
      'Cả lớp và bà con đều an toàn nhờ những bài học từ ký ức mà em đã ghép lại. Đúng là phòng hơn chống!',
    wanderRadius: 1.6,
  },
  {
    id: 'anh_tai',
    name: 'Anh Tài',
    role: 'Tài xế tuyến đèo QL4A',
    isWitness: true,
    x: -27.4,
    z: -1.8,
    yaw: Math.PI * 0.45,
    coatColor: 0xea580c,
    hatType: 'cap',
    scale: 1.02,
    greetingLines: [
      'Chào em, đoạn QL4A - Km15 này mỗi mùa mưa lũ đá hay lăn lắm, cột điện bên mép đường cũng hơi nghiêng rồi.',
      'Gần 11 giờ đêm hôm đó anh lái xe chở thuốc cho trạm y tế qua đúng khúc cầu ngập phía dưới. Anh có nghe tiếng kẻng xa lắm trong mưa...',
    ],
    memoryPromptLabel: 'Anh kể lại chuyến xe đêm đó được không?',
    afterMemoryLine:
      'Đêm đó anh không qua được đèo. Nhưng nhờ quay đầu, sáng hôm sau cả bản mới biết đường đã sạt. Cầm lấy áo mưa phản quang này nhé.',
    postStormLine:
      'Đoạn đèo giờ đã có rào chắn và kè rọ đá mới. Cảm ơn em đã kịp báo anh dừng xe và phụ sơ tán bản!',
    rewardItem: 'ao_mua',
    wanderRadius: 1.0,
  },
  {
    id: 'be_lan',
    name: 'Bé Lan',
    role: 'Học sinh tiểu học bên suối',
    isWitness: true,
    x: -4.2,
    z: 15.8,
    yaw: 0.4,
    coatColor: 0xec4899,
    hatType: 'conical',
    scale: 0.72,
    greetingLines: [
      'Anh/chị ơi, chiều hôm đó mới hơn 5 giờ, trời còn chưa mưa to đâu. Em thả thuyền giấy thì suối bỗng đỏ ngầu như nước đất!',
      'Em chạy đi báo mà người lớn cứ tưởng tụi em chơi nghịch dưới suối...',
    ],
    memoryPromptLabel: 'Em kể lại chiều thả thuyền giấy nhé?',
    afterMemoryLine:
      'Hôm đó suối đổi màu trước cả khi trời mưa. Giờ ai cũng dặn em: thấy suối lạ là chạy về báo ngay. Em tặng anh/chị túi sơ cứu nhỏ này.',
    postStormLine:
      'Hôm qua vừa thấy nước suối đục là em chạy lên gọi bố mẹ ngay. Cảm ơn anh/chị đã tin lời em!',
    rewardItem: 'tui_so_cuu',
    wanderRadius: 1.8,
  },
  {
    id: 'truong_thon',
    name: 'Trưởng thôn Hoàng',
    role: 'Trưởng thôn Nà Pèn',
    isWitness: false,
    x: -8.2,
    z: -11.4,
    yaw: 0.1,
    coatColor: 0x15803d,
    hatType: 'helmet',
    scale: 1.0,
    greetingLines: [
      'Chào cháu! Sau vụ sạt lở trước, bà con vẫn còn lo mỗi khi mây đen kéo về.',
      'Cháu hãy đi hỏi chuyện 4 người từng chứng kiến đêm đó: Bà Sáu, Thầy Minh, Anh Tài và Bé Lan để ghép đủ bức tranh và rút bài học phòng tránh nhé!',
    ],
    postStormLine:
      'Nhờ cháu kịp thời nhận diện dấu hiệu và kích hoạt loa cảnh báo, cả bản Nà Pèn đã vượt qua đêm mưa an toàn. Cháu cứ đi dạo thăm bà con hoặc xem lại ký ức trong nhật ký bất cứ lúc nào!',
    wanderRadius: 0.8,
  },
  {
    id: 'co_huong',
    name: 'Cô Hương',
    role: 'Chủ quán tạp hóa nhỏ',
    isWitness: false,
    x: -1.8,
    z: 7.5,
    yaw: Math.PI * 0.5,
    coatColor: 0xd97706,
    hatType: 'conical',
    scale: 0.94,
    greetingLines: [
      'Cần chuẩn bị đồ phòng mưa lũ thì ghé cô nhé! Bản vùng cao cứ có sẵn đèn pin, còi, áo mưa và túi sơ cứu là yên tâm hơn nhiều.',
    ],
    postStormLine:
      'Đêm qua quán cô có bị ướt ít hàng thôi, người an toàn là mừng nhất rồi. Cháu ghé uống nước nóng nhé!',
    rewardItem: 'coi_bao_dong',
    wanderRadius: 0.8,
  },
  {
    id: 'y_ta_mai',
    name: 'Y tá Mai',
    role: 'Trạm y tế xã',
    isWitness: false,
    x: -14.5,
    z: 4.5,
    yaw: Math.PI * 0.5,
    coatColor: 0xf1f5f9,
    hatType: 'none',
    scale: 0.96,
    greetingLines: [
      'Hôm sau vụ sạt lở trước, trạm y tế tiếp nhận nhiều ca trượt ngã, xây xát vì bà con vội chạy trong bóng tối không có đèn pin.',
      'Nếu khi nhập vai ký ức cháu bị thương nhẹ, ghé trạm cô băng bó và nghỉ ngơi nhé.',
    ],
    postStormLine:
      'Đêm mưa trở lại trạm chỉ phải băng bó vài vết trầy nhỏ. Ai cũng bình tĩnh đi đúng lối sơ tán cả!',
    wanderRadius: 0.7,
  },
  {
    id: 'bac_lam',
    name: 'Bác Lâm',
    role: 'Hàng xóm cạnh nhà Bà Sáu',
    isWitness: false,
    x: 22.0,
    z: -4.2,
    yaw: 0,
    coatColor: 0x475569,
    hatType: 'helmet',
    scale: 0.98,
    greetingLines: [
      'Nhà bác sát nhà bà Sáu, ngay dưới chân đồi Nà Pèn. Cứ mưa lớn kéo dài là bác lại mất ngủ lắng nghe tiếng đá lăn...',
    ],
    postStormLine:
      'Cảm ơn cháu nhiều lắm! Cả đời bác chưa bao giờ thấy cả bản phối hợp gọn gàng đến thế.',
    wanderRadius: 0.9,
  },
];

export interface HazardClue {
  id: string;
  label: string;
  desc: string;
  x: number;
  z: number;
  kind: 'crack' | 'leaning_tree' | 'pebble' | 'ditch' | 'water' | 'road_crack';
}

export const HAZARD_CLUES: HazardClue[] = [
  {
    id: 'clue_crack',
    label: 'Vết nứt dài trên sườn đồi',
    desc: 'Khe nứt chạy ngang sau đồi Nà Pèn — đất tầng mặt đang tách ra và chuẩn bị trượt.',
    x: 13.5,
    z: -16.2,
    kind: 'crack',
  },
  {
    id: 'clue_tree',
    label: 'Cây rừng nghiêng về phía bản',
    desc: 'Gốc cây trên dốc nghiêng bất thường vì lớp đất bên dưới đã dịch chuyển chậm.',
    x: 7.2,
    z: -14.8,
    kind: 'leaning_tree',
  },
  {
    id: 'clue_pebble',
    label: 'Đá sỏi lăn rải rác chân dốc',
    desc: 'Sỏi nhỏ và đất ướt lăn liên tục báo hiệu mái dốc sắp mất ổn định.',
    x: 19.5,
    z: -14.5,
    kind: 'pebble',
  },
  {
    id: 'clue_ditch',
    label: 'Rãnh thoát nước bị bùn rác tắc',
    desc: 'Nước không thoát được khiến đất quanh đường và chân đồi ngấm nước bão hòa.',
    x: -16.0,
    z: -7.5,
    kind: 'ditch',
  },
  {
    id: 'clue_water',
    label: 'Dấu vệt bùn trên bờ suối',
    desc: 'Vệt bùn cao cho thấy nước suối từng dâng đục bất thường khi trên nguồn sạt lở.',
    x: -7.5,
    z: 17.5,
    kind: 'water',
  },
  {
    id: 'clue_road',
    label: 'Vết nứt dọc mép đường đèo QL4A',
    desc: 'Nền đường sát vực bị xói hàm ếch và nứt dọc, hộ lan biến dạng nguy hiểm.',
    x: -30.5,
    z: 4.5,
    kind: 'road_crack',
  },
];

export interface EmergencyItemInfo {
  id: ItemId;
  name: string;
  desc: string;
  sourceLabel: string;
}

export const EMERGENCY_ITEMS: Record<ItemId, EmergencyItemInfo> = {
  den_pin: {
    id: 'den_pin',
    name: 'Đèn pin siêu sáng',
    desc: 'Giúp nhìn rõ vết nứt, đường trơn trong đêm mưa và tăng tốc cứu hộ khi sơ tán.',
    sourceLabel: 'Bà Sáu tặng',
  },
  ao_mua: {
    id: 'ao_mua',
    name: 'Áo mưa phản quang',
    desc: 'Giúp giữ ấm, dễ nhận diện trong mưa lớn và giảm chậm tốc do mưa bùn.',
    sourceLabel: 'Anh Tài tặng',
  },
  tui_so_cuu: {
    id: 'tui_so_cuu',
    name: 'Túi sơ cứu mini',
    desc: 'Dùng băng bó ngay vết trầy xước khi sơ tán hoặc cứu người.',
    sourceLabel: 'Bé Lan tặng',
  },
  coi_bao_dong: {
    id: 'coi_bao_dong',
    name: 'Còi cảnh báo khẩn',
    desc: 'Phát tín hiệu rõ ràng khi dẫn bà con sơ tán qua khu vực ồn tiếng mưa gió.',
    sourceLabel: 'Cô Hương tặng',
  },
};

// ---------------- EMBEDDED CONSEQUENCES & SOLUTIONS (DIRECTLY IN 3D WORLD) ----------------

export interface ConsequenceSite {
  id: string;
  title: string;
  category: 'Nhà ở' | 'Giao thông' | 'Hạ tầng điện' | 'Sinh kế' | 'Giáo dục' | 'Y tế';
  impactSummary: string;
  detailText: string;
  statNote: string;
  x: number;
  z: number;
}

export const CONSEQUENCE_SITES: ConsequenceSite[] = [
  {
    id: 'cons_house',
    title: 'Nền nhà nứt & tường sạt sau nhà Bà Sáu',
    category: 'Nhà ở',
    impactSummary: 'Đất trượt ép sập góc tường gạch, vùi lấp tài sản và làm mất chỗ ở tạm thời.',
    detailText:
      'Khi nhà xây sát chân ta-luy dương không có kè chắn hay rãnh thoát nước, áp lực đất nhão ngấm nước đẩy nứt tường, bung cửa và có thể làm sập mái chỉ trong vài giây.',
    statNote: 'Hậu quả: mất an toàn chỗ ở · nguy cơ vùi lấp đồ đạc & người bên trong',
    x: 13.8,
    z: -11.4,
  },
  {
    id: 'cons_school_path',
    title: 'Đường đến trường bị bùn đất chia cắt',
    category: 'Giáo dục',
    impactSummary: 'Học sinh phải nghỉ học nhiều ngày do đường bản ngập bùn trơn trượt và đá lăn.',
    detailText:
      'Mỗi đợt mưa lũ lớn, bùn từ sườn đồi đổ tràn qua lối mòn khiến xe cứu hộ và học sinh vùng cao không thể qua lại an toàn, làm gián đoạn việc học tập và sinh hoạt cộng đồng.',
    statNote: 'Hậu quả: chia cắt giao thông nội bản · gián đoạn đến trường',
    x: -2.2,
    z: -7.2,
  },
  {
    id: 'cons_pass_collapse',
    title: 'Mép đường đèo QL4A sụt hàm ếch & hộ lan cong',
    category: 'Giao thông',
    impactSummary: 'Mặt đường nhựa nứt dọc, mất chân đỡ phía ta-luy âm gây tắc nghẽn huyết mạch giao thông.',
    detailText:
      'Khi nước mưa xói rỗng phần nền đất bên dưới, nhựa đường treo lơ lửng rất dễ sụp đổ xuống vực khi có người hoặc xe đi sát mép. Việc vận chuyển lương thực, thuốc men bị đình trệ.',
    statNote: 'Hậu quả: cô lập tuyến đèo · rủi ro sụp vực chết người',
    x: -30.0,
    z: 6.2,
  },
  {
    id: 'cons_power_pole',
    title: 'Cột điện nghiêng & dây võng xuống vũng nước',
    category: 'Hạ tầng điện',
    impactSummary: 'Hiểm họa điện giật thứ cấp lan rộng qua nước bùn và mất điện toàn khu vực.',
    detailText:
      'Khối đất trượt đẩy nghiêng cột bê tông kéo đứt hoặc làm võng dây điện sát mặt đất ngập nước. Nước bùn dẫn điện gây điện áp bước cực kỳ nguy hiểm trong bán kính nhiều mét.',
    statNote: 'Hậu quả: mất điện liên lạc · nguy cơ điện giật trong bán kính 10m',
    x: -27.2,
    z: 10.6,
  },
  {
    id: 'cons_paddy_silt',
    title: 'Ruộng bậc thang bị đất đá bồi lấp & suối đục',
    category: 'Sinh kế',
    impactSummary: 'Bùn đỏ và sỏi đá vùi lấp hoa màu, gây ô nhiễm nguồn nước sinh hoạt vùng hạ lưu.',
    detailText:
      'Sạt lở không chỉ gây thiệt hại ngay trong đêm mưa mà còn cuốn trôi đất canh tác, phá hỏng bờ ruộng bậc thang và làm nguồn nước suối đục ngầu nhiều ngày sau lũ.',
    statNote: 'Hậu quả: mất mùa vụ · ảnh hưởng sinh kế & nguồn nước sạch',
    x: 19.2,
    z: 8.6,
  },
  {
    id: 'cons_medical_injury',
    title: 'Chấn thương thứ cấp khi tháo chạy ban đêm',
    category: 'Y tế',
    impactSummary: 'Nhiều người bị trượt ngã, trầy xước do di chuyển hoảng loạn trong bóng tối mưa trơn.',
    detailText:
      'Thống kê tại Trạm y tế xã cho thấy phần lớn ca cấp cứu sau mưa bão xảy ra do bà con không có đèn pin, cố mang vác đồ nặng hoặc chạy qua đoạn đường ngập không quen.',
    statNote: 'Hậu quả: chấn thương trượt ngã · quá tải trạm y tế tuyến xã',
    x: -14.8,
    z: 7.4,
  },
];

export interface SolutionSite {
  id: string;
  title: string;
  category: 'Công trình' | 'Sinh thái' | 'Thoát nước' | 'Cảnh báo sớm' | 'Giao thông' | 'Cộng đồng';
  actionLabel: string;
  description: string;
  effectText: string;
  x: number;
  z: number;
}

export const SOLUTION_SITES: SolutionSite[] = [
  {
    id: 'sol_gabion',
    title: 'Xây kè rọ đá có lỗ thoát nước ngầm',
    category: 'Công trình',
    actionLabel: 'Gia cố kè rọ đá tại đây',
    description:
      'Rọ thép đựng đá hộc giúp giữ chặt chân mái dốc ta-luy dương nhưng vẫn cho nước ngầm thoát qua các khe hở và ống PVC, tránh tích tụ áp lực gây vỡ tường như bê tông kín.',
    effectText: 'Đã dựng kè rọ đá thoát nước dọc chân đồi Nà Pèn!',
    x: 15.8,
    z: -13.2,
  },
  {
    id: 'sol_reforest',
    title: 'Trồng & bảo vệ rừng phòng hộ rễ sâu',
    category: 'Sinh thái',
    actionLabel: 'Trồng cây rừng phòng hộ',
    description:
      'Hệ rễ sâu của cây bản địa (lát hoa, tre, hồi, quế) hoạt động như mạng lưới neo giữ đất tự nhiên, hút bớt nước mưa và làm chậm dòng chảy bề mặt trên sườn dốc.',
    effectText: 'Đã trồng thêm hàng cây phòng hộ giữ đất trên sườn đồi!',
    x: 8.6,
    z: -15.6,
  },
  {
    id: 'sol_drainage',
    title: 'Khơi thông rãnh thoát nước dọc & cống',
    category: 'Thoát nước',
    actionLabel: 'Nạo vét khơi thông rãnh nước',
    description:
      'Nạo vét bùn rác định kỳ trước mùa mưa giúp nước chảy nhanh ra suối, không ngấm ứ vào chân nhà và nền đường đèo.',
    effectText: 'Đã khơi thông rãnh thoát nước — dòng chảy đã trong và thông thoáng!',
    x: -10.8,
    z: -7.6,
  },
  {
    id: 'sol_early_warning',
    title: 'Hệ thống đo mưa & cảnh báo sớm tự động',
    category: 'Cảnh báo sớm',
    actionLabel: 'Kích hoạt trạm đo & thước lũ',
    description:
      'Ngưỡng cảnh báo thường gặp: mưa trên 100mm/24h cần theo dõi sát vết nứt; vượt 200mm/24h phải báo động đỏ và sơ tán dân vùng thấp trước khi trời tối.',
    effectText: 'Đã hiệu chuẩn trạm đo mưa QL4A và lắp thước đo lũ bên cầu gỗ!',
    x: -27.8,
    z: -9.8,
  },
  {
    id: 'sol_barrier',
    title: 'Khoanh vùng 10m & rào chắn phản quang',
    category: 'Giao thông',
    actionLabel: 'Đặt rào chắn & khoanh vùng',
    description:
      'Khi phát hiện mép vực nứt hoặc cột điện nghiêng, phải đặt biển cảnh báo, cọc tiêu phản quang cách xa tối thiểu 10m và gọi ngay 114/điện lực.',
    effectText: 'Đã dựng rào chắn phản quang QL4A và khoanh vùng an toàn quanh cột điện!',
    x: -29.2,
    z: 3.4,
  },
  {
    id: 'sol_evac_plan',
    title: 'Kế hoạch sơ tán "4 tại chỗ" & túi thoát hiểm',
    category: 'Cộng đồng',
    actionLabel: 'Cập nhật bảng sơ tán cộng đồng',
    description:
      'Chuẩn bị sẵn túi thoát hiểm (đèn pin, còi, áo mưa, túi sơ cứu, nước uống) và phân công đưa người cao tuổi, trẻ em, người khuyết tật lên Nhà văn hóa trước tiên.',
    effectText: 'Đã kích hoạt bảng sơ đồ sơ tán an toàn toàn bản tại Nhà văn hóa!',
    x: -12.6,
    z: -13.6,
  },
];

// ---------------- MEMORY ROLEPLAY DEFINITIONS ----------------

export interface MemoryChoice {
  id: string;
  text: string;
  tradeoffHint: string;
  riskDelta: number; // change in Nguy cơ (0..100)
  timePenaltySec?: number;
  outcomeTitle: string;
  outcomeText: string;
  presentEcho: string;
  setsInjury?: boolean;
  savesNeighbor?: boolean;
  earlyWarningBonus?: boolean;
  losesKeepsake?: boolean;
  keepsKeepsake?: boolean;
  safeExit?: boolean;
}

export interface MemoryDecisionPoint {
  id: string;
  title: string;
  prompt: string;
  triggerClueCount?: number; // after inspecting X clues in the memory scene
  triggerNear?: { x: number; z: number; radius: number };
  choices: MemoryChoice[];
}

export interface MemoryClueSpot {
  id: string;
  label: string;
  observation: string;
  x: number;
  z: number;
  riskBoost: number;
  act?: 1 | 2 | 3; // 1=đời thường/việc tay chân, 2=dấu hiệu lạ, 3=cao trào
  isTask?: boolean;
  isKeepsake?: boolean;
  handBeat?: string; // Short evocative first-person glance at the character's hands
}

export interface MemoryScenario {
  witnessId: WitnessId;
  timeStamp: string; // Same night clock: 17:40 -> 19:15 -> 21:03 -> 22:47
  storyTitle: string;
  title: string;
  subtitle: string;
  keepsakeName: string;
  handsMoment: string;
  chainLinkTitle: string;
  chainBreakReason: string;
  cameoNote: string;
  timeOfDay: TimeOfDay;
  startX: number;
  startZ: number;
  startYaw: number;
  initialRisk: number;
  passiveRiskPerSec: number;
  triggerLandslideAtEnd: boolean;
  clueSpots: MemoryClueSpot[];
  decisions: [MemoryDecisionPoint, MemoryDecisionPoint];
  climaxTitle: string;
  climaxText: string;
  closingQuote: string;
  lessonTitle: string;
  lessonText: string;
  presentWorldChange: string;
}

export const MEMORY_SCENARIOS: Record<WitnessId, MemoryScenario> = {
  be_lan: {
    witnessId: 'be_lan',
    timeStamp: '17:40',
    storyTitle: 'Thuyền giấy trên suối đục',
    title: '17:40 · Thuyền giấy trên suối đục (Bé Lan)',
    subtitle: 'Dấu hiệu đầu tiên từ nước suối khi bản chưa mưa to',
    keepsakeName: 'Thuyền giấy gấp tay & chiếc dép mẹ mua',
    handsMoment: 'Đôi bàn tay nhỏ xíu của Lan ướt sũng, giữ chặt chiếc thuyền giấy đã thấm nước đỏ.',
    chainLinkTitle: 'Phát hiện đầu tiên bên suối',
    chainBreakReason: 'Người lớn còn bận việc, chưa tin ngay lời trẻ con báo nước đổi màu.',
    cameoNote: 'Phía đường cao xa xa có bóng Thầy Minh & Cô Hương đang dẫn học sinh tan học về.',
    timeOfDay: 'afternoon',
    startX: -4.2,
    startZ: 15.8,
    startYaw: 0.2,
    initialRisk: 10,
    passiveRiskPerSec: 0.9,
    triggerLandslideAtEnd: false,
    clueSpots: [
      {
        id: 'm4_task_boat',
        label: 'Thả thuyền giấy xuống mép nước',
        observation: 'Chiếc thuyền giấy trôi lững lờ giữa dòng suối còn trong xanh. Gió chiều mát rượi, chưa có hạt mưa nào nặng...',
        x: -1.8,
        z: 17.6,
        riskBoost: 0,
        act: 1,
        isTask: true,
        isKeepsake: true,
        handBeat: 'Hai tay nhỏ đặt nhẹ thuyền giấy xuống mặt nước — nước vẫn còn trong vắt.',
      },
      {
        id: 'm4_muddy_water',
        label: 'Nước suối bỗng đỏ ngầu',
        observation: 'Chớp mắt thôi, từ thượng nguồn trào về một dải nước đỏ sẫm đục như nước đất! Mùi bùn tanh xộc lên.',
        x: -3.2,
        z: 18.8,
        riskBoost: 12,
        act: 2,
      },
      {
        id: 'm4_fast_debris',
        label: 'Cá nhảy loạn, cành cây trôi xiết',
        observation: 'Mấy con cá quẫy vọt khỏi mặt nước. Dòng chảy réo ù ù cuốn phăng cả cành tre lẫn rễ cỏ gãy ngang qua chân cầu!',
        x: 1.8,
        z: 18.5,
        riskBoost: 12,
        act: 2,
      },
      {
        id: 'm4_slipper_rock',
        label: 'Chiếc dép & thuyền giấy mắc kẹt đá bờ',
        observation: 'Chiếc thuyền giấy ướt nhũn và một bên dép mới mẹ mua vừa vướng vào hòn đá sát mép bờ đang sạt nhẹ...',
        x: -0.6,
        z: 18.2,
        riskBoost: 10,
        act: 2,
        isKeepsake: true,
      },
    ],
    decisions: [
      {
        id: 'be_lan_d1',
        title: '17:46 · Thuyền giấy kẹt sát mép nước!',
        prompt: 'Bạn gọi í ới: “Lan ơi, vớt lại thuyền với dép đi kẻo trôi mất!” Nhưng đất dưới chân vừa sụt một mảng nhỏ.',
        triggerClueCount: 3,
        choices: [
          {
            id: 'stay_watch',
            text: 'Cúi xuống mép bờ vớt lại chiếc dép và thuyền giấy.',
            tradeoffHint: 'Giữ được đồ kỷ niệm nhưng bờ đất lở, trượt ướt sũng.',
            riskDelta: 28,
            outcomeTitle: 'Vớt được dép nhưng hụt chân!',
            outcomeText: 'Em túm được thuyền giấy nhăn nhúm đúng lúc bờ đất tụt xuống nước lạnh ngắt. Đầu gối trầy nhẹ, người run bắn.',
            presentEcho: 'Lan vẫn giữ chiếc thuyền giấy khô nhăn ấy, nhưng hôm sau bố mẹ phải băng đầu gối cho em.',
            setsInjury: true,
            keepsKeepsake: true,
          },
          {
            id: 'run_tell_adults',
            text: 'Bỏ thuyền giấy lại, kéo bạn chạy lên bờ cao ngay.',
            tradeoffHint: 'Thoát khỏi bờ suối an toàn nhưng mất chiếc thuyền giấy.',
            riskDelta: -8,
            outcomeTitle: 'Mất thuyền giấy, giữ được an toàn',
            outcomeText: 'Lan ngoái lại nhìn chiếc thuyền giấy bị dòng nước đục nhấn chìm. Chân hai đứa đã lên hẳn trên bờ cỏ cao ráo.',
            presentEcho: 'Em buồn một tí vì mất thuyền, nhưng không ai bị ngã xuống suối.',
            safeExit: true,
            losesKeepsake: true,
          },
        ],
      },
      {
        id: 'be_lan_d2',
        title: '17:52 · Chạy về báo ai trước?',
        prompt: 'Mưa bắt đầu lất phất. Người lớn ngoài ngã ba vẫn cười bảo “có mưa to đâu mà sợ lũ”. Em chạy báo ai?',
        triggerNear: { x: 0.0, z: 16.5, radius: 10 },
        choices: [
          {
            id: 'report_ba_sau',
            text: 'Chạy tắt qua báo Bà Sáu dưới chân đồi trước.',
            tradeoffHint: 'Bà Sáu kịp dè chừng nhưng Nhà văn hóa nhận tin trễ hơn.',
            riskDelta: 8,
            outcomeTitle: 'Bà Sáu kịp nghe cảnh báo sớm',
            outcomeText: 'Bà xoa đầu Lan bảo “để bà đóng cửa bếp kỹ hơn”, nhưng rồi trời sầm tối nhanh quá, cả bản chưa hay tin.',
            presentEcho: 'Lan đã chạy báo Bà Sáu trước nên tối đó bà để ý nghe tiếng đất sớm hơn.',
            savesNeighbor: true,
            earlyWarningBonus: true,
          },
          {
            id: 'go_high_path',
            text: 'Chạy thẳng lên sân trường Nhà văn hóa báo Cô Hương & Thầy Minh.',
            tradeoffHint: 'Thầy cô nắm tin sớm nhưng Bà Sáu dưới chân đồi chưa nghe kịp.',
            riskDelta: -4,
            outcomeTitle: 'Tin báo đến trường kịp lúc',
            outcomeText: 'Em thở hổn hển gọi Cô Hương & Thầy Minh. Họ nhìn mặt suối xa xa bắt đầu ngầu đỏ và vội giữ học sinh lại.',
            presentEcho: 'Nhờ Lan chạy lên trường báo, thầy cô mới ra kiểm tra vết nứt lúc 19:15.',
            earlyWarningBonus: true,
          },
        ],
      },
    ],
    climaxTitle: '17:58 · Dòng nước bùn ầm ầm vượt gầm cầu',
    climaxText: 'Khi Lan quay lại nhìn từ bờ cao, nước đã nuốt chửng hòn đá nơi em vừa đứng. Em là người đầu tiên thấy biến — chỉ tiếc nhiều người lớn lúc đó vẫn chưa tin lời trẻ con.',
    closingQuote: 'Hôm đó suối đổi màu trước cả khi trời mưa. Giờ ai cũng dặn em: thấy suối lạ là chạy về báo ngay.',
    lessonTitle: 'Dấu hiệu nguy hiểm từ nước suối',
    lessonText: 'Nước suối bỗng đục ngầu, dâng nhanh, chảy xiết, cá nhảy loạn và cuốn cành cây dù bản chưa mưa to là dấu hiệu sạt lở/lũ quét thượng nguồn — rời xa bờ và báo người lớn ngay.',
    presentWorldChange: 'Bé Lan tặng Túi sơ cứu mini và bản lắp thêm cọc báo mực nước lũ bên cầu gỗ.',
  },

  thay_minh: {
    witnessId: 'thay_minh',
    timeStamp: '19:15',
    storyTitle: 'Cuốn sổ điểm danh',
    title: '19:15 · Cuốn sổ điểm danh (Thầy Minh & Cô Hương)',
    subtitle: 'Phát hiện vết nứt sau trường nhưng sóng điện thoại đứt giữa chừng',
    keepsakeName: 'Cuốn sổ điểm danh & hộp thuốc lớp',
    handsMoment: 'Đôi tay ôm chặt cuốn sổ điểm danh còn ấm hơi giấy giữa lúc đèn trường chập chờn.',
    chainLinkTitle: 'Phát hiện sớm & gọi báo chính quyền',
    chainBreakReason: 'Đã quay số báo Trưởng thôn nhưng sóng điện thoại chập chờn và pin yếu tắt phụt.',
    cameoNote: 'Thoáng thấy Bé Lan nhỏ xíu chạy qua sân trường phía nam hớt hải báo nước suối đục.',
    timeOfDay: 'dusk',
    startX: -12.0,
    startZ: -12.2,
    startYaw: Math.PI * 0.85,
    initialRisk: 14,
    passiveRiskPerSec: 1.0,
    triggerLandslideAtEnd: false,
    clueSpots: [
      {
        id: 'm2_task_rollcall',
        label: 'Điểm danh & gom vở học sinh trú mưa',
        observation: 'Mưa tạt nhẹ hiên trường. Còn 2 em học sinh ngồi trong lớp chờ bố đón — cuốn sổ điểm danh đặt ngay góc bàn giáo viên.',
        x: -10.8,
        z: -13.2,
        riskBoost: 0,
        act: 1,
        isTask: true,
        isKeepsake: true,
        handBeat: 'Hai tay mở cuốn sổ điểm danh gạch nốt tên hai em còn ở lại trường.',
      },
      {
        id: 'm2_crack_line',
        label: 'Vết nứt sau tường trường rộng ra',
        observation: 'Khe nứt chạy dài sau dãy lớp giờ rộng hơn cả gang tay, nước mưa đỏ chảy tuột vào trong đất không thoát được!',
        x: 6.5,
        z: -16.0,
        riskBoost: 12,
        act: 2,
      },
      {
        id: 'm2_tilted_tree',
        label: 'Hàng cây phía trên nghiêng hẳn',
        observation: 'Cây cổ thụ sau đồi nghiêng thấy rõ về phía mái ngói trường, mấy sợi rễ căng bật như dây đàn.',
        x: 11.2,
        z: -17.0,
        riskBoost: 10,
        act: 2,
      },
      {
        id: 'm2_phone_nosignal',
        label: 'Gọi báo Trưởng thôn (Mất sóng!)',
        observation: 'Điện thoại hiện “Không có dịch vụ”, pin tụt còn 8% rồi rung một cái. Tin nhắn cảnh báo treo mãi không gửi đi được...',
        x: -8.6,
        z: -11.6,
        riskBoost: 10,
        act: 2,
      },
    ],
    decisions: [
      {
        id: 'thay_minh_d1',
        title: '19:26 · Vết nứt ăn sâu sát hiên lớp!',
        prompt: 'Cô Hương nắm chặt tay áo: “Đưa mấy đứa lên gò cao ngay đi thầy, nhưng cuốn sổ điểm danh với hộp thuốc còn trên bàn!”',
        triggerClueCount: 3,
        choices: [
          {
            id: 'take_attendance_first',
            text: 'Quay vào ôm cuốn sổ điểm danh và hộp thuốc lớp trước rồi mới đi.',
            tradeoffHint: 'Giữ đủ sổ điểm danh & thuốc sơ cứu nhưng chậm 1 nhịp trong mưa tối.',
            riskDelta: 24,
            outcomeTitle: 'Giữ được sổ & thuốc nhưng mất thời gian',
            outcomeText: 'Đúng lúc bước ra cửa lớp, một mảng vữa trần rơi rầm xuống nền gạch. Mưa xối mạnh làm mọi người đi chậm hẳn.',
            presentEcho: 'Thầy cô vẫn giữ được cuốn sổ khô nguyên ghi tên từng em đêm đó.',
            setsInjury: true,
            keepsKeepsake: true,
          },
          {
            id: 'evac_students_now',
            text: 'Dẫn học sinh chạy thẳng lên gò cao ngay, bỏ sổ lại phòng.',
            tradeoffHint: 'Học sinh an toàn tuyệt đối nhưng sổ điểm danh & thuốc ướt hỏng.',
            riskDelta: -8,
            outcomeTitle: 'Các em an toàn, sổ sách ướt nát',
            outcomeText: 'Hai em học sinh lên hẳn sân cao khô ráo. Nhìn xuống phòng, mưa gió hất tung cửa sổ làm cuốn sổ loang hết mực.',
            presentEcho: 'Các em không hề trầy xước, chỉ tiếc cuốn sổ điểm danh cũ phải chép lại.',
            safeExit: true,
            earlyWarningBonus: true,
            losesKeepsake: true,
          },
        ],
      },
      {
        id: 'thay_minh_d2',
        title: '19:38 · Điện thoại mất sóng hẳn!',
        prompt: 'Pin đã cạn sạch, không gọi được cho Trưởng thôn Hoàng. Phải truyền tin xuống bản bằng cách nào?',
        triggerNear: { x: -8.2, z: -11.4, radius: 14 },
        choices: [
          {
            id: 'run_report_self',
            text: 'Tự cầm đèn chạy xuống báo trực tiếp Trưởng thôn Hoàng.',
            tradeoffHint: 'Báo chính xác tình hình nhưng để học sinh chờ lại trong lớp tối.',
            riskDelta: 14,
            outcomeTitle: 'Báo đúng nhưng các em sợ hãi',
            outcomeText: 'Khi chạy qua sân mưa xuống nhà Trưởng thôn, thầy cô vẫn nghe tiếng học sinh gọi vọng lo lắng từ phía trường tối om.',
            presentEcho: 'Trưởng thôn nắm rõ vết nứt, nhưng mấy đứa nhỏ kể lại đêm đó chờ tối rất sợ.',
            earlyWarningBonus: true,
          },
          {
            id: 'stay_send_older',
            text: 'Ở lại trấn an học sinh và nhờ em lớp lớn chạy đường cao đi báo.',
            tradeoffHint: 'Học sinh vững tâm nhưng tin báo đi chậm trong màn mưa dày.',
            riskDelta: -2,
            outcomeTitle: 'Lớp học bình tĩnh, tin đến chậm',
            outcomeText: 'Hai em nhỏ nép vào vai thầy cô bớt khóc, nhưng cậu học sinh chạy đường vòng bị trơn bùn nên tới nhà Trưởng thôn trễ hơn.',
            presentEcho: 'Các em yên tâm không hoảng loạn, chỉ tiếc tin báo tới bản hơi muộn.',
            savesNeighbor: true,
          },
        ],
      },
    ],
    climaxTitle: '19:45 · Cột sóng chìm trong màn mưa đặc',
    climaxText: 'Báo cáo đã được bấm gửi từ sớm, nhưng sóng điện thoại yếu và pin cạn đã cắt đứt mắt xích thứ hai của bản Nà Pèn.',
    closingQuote: 'Cô đã thấy vết nứt từ chiều. Thấy sớm mà báo không tới nơi thì cũng như chưa thấy.',
    lessonTitle: 'Phát hiện sớm phải báo kịp nơi',
    lessonText: 'Thấy vết nứt dài, cây nghiêng — đừng chờ đến mai và đừng chỉ dựa vào một kênh liên lạc. Báo trực tiếp qua nhiều kênh (người chạy báo, loa/kẻng, chính quyền) và ưu tiên đưa học sinh rời xa sườn dốc.',
    presentWorldChange: 'Thầy Minh trao Sơ đồ thoát hiểm và căng dây cảnh báo tại sườn đồi sau trường.',
  },

  ba_sau: {
    witnessId: 'ba_sau',
    timeStamp: '21:03',
    storyTitle: 'Nồi cơm chờ cháu',
    title: '21:03 · Nồi cơm chờ cháu (Bà Sáu)',
    subtitle: 'Dấu hiệu từ đất và nhà dưới chân đồi Nà Pèn',
    keepsakeName: 'Hộp ảnh kỷ niệm của ông',
    handsMoment: 'Đôi bàn tay gầy guộc, run bần bật của bà níu chặt thanh sắt gõ kẻng giữa cơn mưa xối.',
    chainLinkTitle: 'Gõ kẻng báo động toàn xóm',
    chainBreakReason: 'Tiếng kẻng cảnh báo vang lên giữa bão nhưng bị tiếng mưa gió át mất.',
    cameoNote: 'Thoáng thấy ánh đèn pin của Thầy Minh/Cô Hương hối hả chạy ngang sân về phía Nhà văn hóa.',
    timeOfDay: 'storm',
    startX: 10.5,
    startZ: -5.2,
    startYaw: Math.PI,
    initialRisk: 18,
    passiveRiskPerSec: 1.3,
    triggerLandslideAtEnd: true,
    clueSpots: [
      {
        id: 'm1_task_dinner',
        label: 'Dọn mâm cơm & dỗ con mèo cào cửa',
        observation: 'Nồi cơm trên bếp còn nóng, bà gạt sẵn đôi đũa chờ cháu đi học thêm về. Dưới hiên, con mèo mướp cứ kêu réo, cào cửa mãi không thôi.',
        x: 10.5,
        z: -5.6,
        riskBoost: 0,
        act: 1,
        isTask: true,
        handBeat: 'Tay bà khẽ đặt đôi đũa xuống mâm cơm nóng — rồi chợt khựng lại vì con mèo kêu dữ.',
      },
      {
        id: 'm1_wall_crack',
        label: 'Vết nứt tường dài ra, bụi vữa rơi',
        observation: 'Cạch! Mảnh vôi vừa bong từ góc tường sau nhà. Đường nứt chéo chạy ngoằn ngoèo dài hơn lúc chiều gần cả gang!',
        x: 10.5,
        z: -6.8,
        riskBoost: 10,
        act: 2,
      },
      {
        id: 'm1_mud_seep',
        label: 'Nước bùn đỏ rỉ qua khe nền nhà',
        observation: 'Cửa vẫn đóng kín mà từng vệt nước bùn nâu đỏ cứ rỉ ọc ra dưới chân vách gạch, loang dần tới tận bếp.',
        x: 13.8,
        z: -6.8,
        riskBoost: 12,
        act: 2,
      },
      {
        id: 'm1_rumble',
        label: 'Tiếng rầm nhỏ dội lên từ lòng đất',
        observation: 'Không phải sấm! Một tiếng rầm trầm đục như xe tải nặng chạy sát dưới nền nhà, làm chén bát trên mâm rung lách cách.',
        x: 11.8,
        z: -12.6,
        riskBoost: 12,
        act: 2,
        isKeepsake: true,
      },
    ],
    decisions: [
      {
        id: 'ba_sau_d1',
        title: '21:11 · Hộp ảnh của ông còn trên bàn trong!',
        prompt: 'Vách nhà rung mạnh, nước bùn trào sát mâm cơm. Chỉ có chiếc hộp ảnh kỷ niệm của ông nằm ngay trong buồng. Bà chạy ngay hay vòng vào lấy?',
        triggerClueCount: 3,
        choices: [
          {
            id: 'stay_items',
            text: 'Chạy ngược vào ôm bằng được hộp ảnh của ông rồi mới thoát ra.',
            tradeoffHint: 'Giữ được kỷ vật của ông nhưng bụi ngói rơi trúng vai, chậm một nhịp.',
            riskDelta: 30,
            outcomeTitle: 'Ôm được hộp ảnh nhưng đau rát vai!',
            outcomeText: 'Bà ôm ghì chiếc hộp thiếc vào ngực đúng lúc mảng ngói rơi sượt vai. Bụi đất mù mịt khiến bà ho sặc sụa mới thoát ra hiên.',
            presentEcho: 'Hộp ảnh của ông còn nguyên vẹn trên bàn thờ mới, nhưng vết sẹo trên vai bà vẫn nhớ mãi.',
            setsInjury: true,
            keepsKeepsake: true,
          },
          {
            id: 'run_now',
            text: 'Bỏ hộp ảnh lẫn mâm cơm lại, chạy thẳng ra sân ngay!',
            tradeoffHint: 'Thoát thân kịp lúc nhưng mất hộp ảnh kỷ niệm quý nhất.',
            riskDelta: -8,
            outcomeTitle: 'Bỏ lại kỷ vật, giữ được mạng sống',
            outcomeText: 'Cửa gỗ sập kẹt ngay sau gót chân bà. Chiếc hộp ảnh của ông nằm lại sau bức tường đang đổ dần.',
            presentEcho: 'Bà mất hộp ảnh của ông, nhưng sáng hôm sau còn nguyên vẹn đón cháu trở về.',
            safeExit: true,
            losesKeepsake: true,
          },
        ],
      },
      {
        id: 'ba_sau_d2',
        title: '21:16 · Nhà Bác Lâm còn tắt đèn tối om!',
        prompt: 'Ra đến sân, bà thấy chiếc kẻng sắt treo ngay góc lối đi lên Nhà văn hóa, còn bên cạnh nhà Bác Lâm vẫn im ắng đang ngủ say.',
        triggerNear: { x: 1.5, z: -4.5, radius: 11 },
        choices: [
          {
            id: 'call_neighbor',
            text: 'Vòng qua đập cửa đánh thức Bác Lâm trước rồi mới gõ kẻng.',
            tradeoffHint: 'Cứu kịp hàng xóm nhưng gõ kẻng trễ thêm ít phút.',
            riskDelta: 16,
            outcomeTitle: 'Bác Lâm tỉnh giấc kịp chạy!',
            outcomeText: 'Bác Lâm bàng hoàng vơ đèn pin kéo vợ con lao ra sân đúng lúc đất sau vườn đổ rào rào. Bà vội chạy tới gióng kẻng!',
            presentEcho: 'Nhà Bác Lâm vẫn nhớ mãi ơn bà đập cửa kéo cả nhà chạy khỏi góc tường sập.',
            savesNeighbor: true,
          },
          {
            id: 'run_straight',
            text: 'Chạy thẳng lên góc sân gióng kẻng báo động cả xóm ngay!',
            tradeoffHint: 'Tiếng kẻng vang sớm nhất có thể nhưng Bác Lâm suýt bị kẹt.',
            riskDelta: -6,
            outcomeTitle: 'Gõ kẻng sớm giữa màn mưa',
            outcomeText: 'Bà gióng kẻng điên cuồng, nhưng tiếng mưa gào trên mái tôn nuốt chửng từng hồi kẻng yếu ớt...',
            presentEcho: 'Bà gióng kẻng sớm, tiếc rằng Bác Lâm ngủ say sát bên chẳng nghe nổi.',
            earlyWarningBonus: true,
          },
        ],
      },
    ],
    climaxTitle: '21:20 · Tiếng kẻng chìm giữa cơn mưa rào!',
    climaxText: 'Bà cố gõ kẻng liên hồi, tay run bần bật nhưng gió bão quá lớn đã nuốt gần hết âm thanh. Ngay sau lưng, cả sườn đồi Nà Pèn trút ầm ầm xuống vùi căn bếp nhỏ.',
    closingQuote: 'Đất lên tiếng trước cả đêm đó, cháu ạ. Chỉ là tiếng kẻng của bà không át nổi tiếng mưa.',
    lessonTitle: 'Dấu hiệu từ đất và nhà ở',
    lessonText: 'Vật nuôi hoảng loạn, tường nứt dài ra, bụi vữa rơi, nước bùn rỉ nền nhà và tiếng rầm trong đất là dấu hiệu sạt lở cận kề — rời nhà ngay lập tức, đừng quay lại lấy đồ quý.',
    presentWorldChange: 'Bà Sáu tặng Đèn pin siêu sáng và thắp sáng đèn lối đi an toàn sau nhà.',
  },

  anh_tai: {
    witnessId: 'anh_tai',
    timeStamp: '22:47',
    storyTitle: 'Chuyến xe QL4A',
    title: '22:47 · Chuyến xe QL4A (Anh Tài)',
    subtitle: 'Đá rơi, cầu ngập và tiếng kẻng mờ nhạt giữa bão đêm',
    keepsakeName: 'Thùng thuốc cấp cứu chở cho Trạm y tế',
    handsMoment: 'Hai bàn tay gân guốc nắm chặt vô lăng ướt lạnh, cần gạt mưa gào rít không ngừng.',
    chainLinkTitle: 'Chặn đường đèo cứu xe phía sau',
    chainBreakReason: 'Đường đèo sạt cắt đứt tuyến, thuốc đến trạm muộn — chỉ nghe loáng thoáng tiếng kẻng Bà Sáu.',
    cameoNote: 'Trong khoảng lặng giữa hai đợt mưa, vọng lên từ phía bản tiếng kẻng yếu ớt của Bà Sáu.',
    timeOfDay: 'storm',
    startX: -28.0,
    startZ: -2.0,
    startYaw: Math.PI,
    initialRisk: 20,
    passiveRiskPerSec: 1.4,
    triggerLandslideAtEnd: false,
    clueSpots: [
      {
        id: 'm3_task_cargo',
        label: 'Lái xe kiểm tra đèn pha & thùng thuốc',
        observation: 'Thùng thuốc chữ thập đỏ ràng chặt sau thùng xe tải. Đèn pha quét loang loáng trên mặt nhựa đen bóng nước mưa.',
        x: -30.0,
        z: 0.4,
        riskBoost: 0,
        act: 1,
        isTask: true,
        isKeepsake: true,
        handBeat: 'Hai tay siết chặt vô lăng, mắt căng ra dõi theo dải sáng đèn pha cắt màn mưa.',
      },
      {
        id: 'm3_falling_rock',
        label: 'Đá rơi lăn ngang đường đèo',
        observation: 'Lục cục! Ba bốn tảng đá nhọn vừa lăn từ vách ta-luy dương trượt dài qua vệt đèn pha, để lại vệt bùn đỏ.',
        x: -30.5,
        z: 4.6,
        riskBoost: 12,
        act: 2,
      },
      {
        id: 'm3_flood_bridge',
        label: 'Cầu thấp ngập xiết mất mép đường',
        observation: 'Nước lũ cuồn cuộn phủ kín mặt cầu phía trước, xoáy bọt trắng xóa không còn nhìn thấy cột hộ lan hay vực sâu!',
        x: -31.8,
        z: 14.5,
        riskBoost: 14,
        act: 2,
      },
      {
        id: 'm3_distant_gong',
        label: 'Lắng nghe tiếng kẻng trong mưa',
        observation: 'Giữa tiếng mưa đập rào rào lên nóc ca-bin, anh thoáng nghe “coong... coong...” yếu ớt từ phía dưới chân đồi nhà Bà Sáu!',
        x: -28.4,
        z: 8.6,
        riskBoost: 8,
        act: 2,
      },
    ],
    decisions: [
      {
        id: 'anh_tai_d1',
        title: '22:53 · Thùng thuốc gấp hay tính mạng?',
        prompt: 'Trạm y tế đang chờ thùng thuốc cho ca sốt đêm. Nhưng cầu ngập xiết và mép đường đang sạt ngay trước đầu xe!',
        triggerClueCount: 3,
        choices: [
          {
            id: 'force_drive',
            text: 'Nhấn ga cố lội qua đoạn ngập cho kịp giao thuốc.',
            tradeoffHint: 'Hy vọng giữ chuyến thuốc nhưng xe chết máy sát mép vực.',
            riskDelta: 36,
            outcomeTitle: 'Xe trượt bánh, bỏ thùng thuốc thoát thân!',
            outcomeText: 'Nước xiết đẩy đầu xe lệch sát hộ lan cong. Anh phải đập cửa trèo ra trong đêm tối, thùng thuốc kẹt cứng trong thùng xe.',
            presentEcho: 'Thùng thuốc bị ướt hỏng gần hết, và tay anh vẫn còn vết sẹo đêm đó.',
            setsInjury: true,
            losesKeepsake: true,
          },
          {
            id: 'turn_back_safe',
            text: 'Phanh lại, quay đầu xe về nền đường cao an toàn.',
            tradeoffHint: 'Giữ nguyên người và xe, chấp nhận thuốc tới trạm y tế muộn.',
            riskDelta: -8,
            outcomeTitle: 'Giữ được người nhưng thuốc tới muộn',
            outcomeText: 'Anh cắn răng cài số lùi quay đầu xe. Qua gương chiếu hậu, mảng mặt đường chỗ bánh xe vừa chạm sụp phăng xuống vực.',
            presentEcho: 'Trạm y tế nhận thuốc muộn tới sáng, nhưng cả anh lẫn chiếc xe đều thoát nạn.',
            safeExit: true,
            keepsKeepsake: true,
            earlyWarningBonus: true,
          },
        ],
      },
      {
        id: 'anh_tai_d2',
        title: '22:59 · Phía sau sắp có ánh đèn xe máy!',
        prompt: 'Trong màn sương đặc phía bắc QL4A, hai ánh đèn xe máy đang chạy nhanh về phía đoạn đường vừa sụt.',
        triggerNear: { x: -29.0, z: -8.5, radius: 14 },
        choices: [
          {
            id: 'set_beacon_warn',
            text: 'Ở lại kéo cành cây & đặt đèn cảnh báo chặn ngang đường đèo.',
            tradeoffHint: 'Cứu xe đi sau nhưng đứng lâu dưới mưa đá và báo bản muộn hơn.',
            riskDelta: -2,
            outcomeTitle: 'Cứu được chuyến xe phía sau!',
            outcomeText: 'Hai người trên xe máy phanh cháy đường ngay trước hàng cành cây phản quang, hú vía cảm ơn anh rồi cùng quay đầu.',
            presentEcho: 'Nhờ hàng cành cây anh chặn ngang đêm đó, không thêm ai lao xuống mép vực.',
            savesNeighbor: true,
          },
          {
            id: 'run_to_village',
            text: 'Bỏ xe chạy bộ tắt về bản báo tin sạt đèo ngay.',
            tradeoffHint: 'Bản biết tin đèo sạt sớm hơn nhưng xe máy sau suýt trượt.',
            riskDelta: 16,
            outcomeTitle: 'Báo bản kịp nhưng xe sau hú vía',
            outcomeText: 'Anh chạy hụt hơi về tới đầu bản báo đường đã cắt. Sau lưng nghe tiếng phanh két trên mặt nhựa trơn bóng.',
            presentEcho: 'Cả bản biết đường đèo đã sạt sớm hơn nửa giờ, nhưng người đi sau phen khiếp vía.',
            earlyWarningBonus: true,
          },
        ],
      },
    ],
    climaxTitle: '23:05 · Mép đường đèo QL4A đứt gãy',
    climaxText: 'Khúc cầu ngập và mảng đường nhựa đổ ập xuống vực tối đen. Chuỗi 4 mắt xích đêm ấy đã lộ rõ từng đoạn đứt — từ con suối 17:40 đến tiếng kẻng 21:20 và chuyến xe 22:47.',
    closingQuote: 'Đêm đó anh không qua được đèo. Nhưng nhờ quay đầu, sáng hôm sau cả bản mới biết đường đã sạt.',
    lessonTitle: 'An toàn trên đường ngập & đá rơi',
    lessonText: 'Không cố qua cầu ngập, đường ngập nước chảy xiết hay khu vực đá rơi — quay đầu đến nơi cao ráo và đặt rào/cành cây cảnh báo từ xa cho người đi sau.',
    presentWorldChange: 'Anh Tài tặng Áo mưa phản quang và đặt đèn cảnh báo phản quang ở đoạn đèo QL4A.',
  },
};

export interface WarningChainLink {
  witnessId: WitnessId;
  timeStamp: string;
  title: string;
  actorLabel: string;
  breakPoint: string;
  finalAction: string;
}

export const WARNING_CHAIN_TIMELINE: WarningChainLink[] = [
  {
    witnessId: 'be_lan',
    timeStamp: '17:40',
    title: 'Thuyền giấy trên suối đục',
    actorLabel: 'Bé Lan',
    breakPoint: 'Mắt xích 1 đứt: Thấy suối đổi màu đầu tiên nhưng người lớn chưa tin lời trẻ nhỏ.',
    finalAction: 'Canh mực nước & màu suối như Lan',
  },
  {
    witnessId: 'thay_minh',
    timeStamp: '19:15',
    title: 'Cuốn sổ điểm danh',
    actorLabel: 'Thầy Minh & Cô Hương',
    breakPoint: 'Mắt xích 2 đứt: Thấy vết nứt sau trường, bấm gọi báo nhưng sóng điện thoại mất giữa chừng.',
    finalAction: 'Kiểm tra vết nứt & báo trực tiếp như thầy cô',
  },
  {
    witnessId: 'ba_sau',
    timeStamp: '21:03',
    title: 'Nồi cơm chờ cháu',
    actorLabel: 'Bà Sáu',
    breakPoint: 'Mắt xích 3 đứt: Đã cố gõ kẻng báo động nhưng mưa gió lớn át mất tiếng kẻng.',
    finalAction: 'Bật loa cảnh báo toàn bản như kẻng của bà',
  },
  {
    witnessId: 'anh_tai',
    timeStamp: '22:47',
    title: 'Chuyến xe QL4A',
    actorLabel: 'Anh Tài',
    breakPoint: 'Mắt xích 4 đứt: Chặn kịp xe sau nhưng đường sạt, thuốc đến trạm muộn & tiếng kẻng vọng tới quá yếu.',
    finalAction: 'Rào chặn đường đèo đá rơi như Anh Tài',
  },
];

export interface EvacuationPerson {
  id: 'ba_sau' | 'be_lan' | 'bac_lam' | 'anh_tai';
  name: string;
  priority: 1 | 2; // 1 = elderly & children FIRST!
  priorityLabel: string;
  x: number;
  z: number;
}

export const FINAL_EVACUATION_PEOPLE: EvacuationPerson[] = [
  { id: 'ba_sau', name: 'Bà Sáu (người cao tuổi)', priority: 1, priorityLabel: 'Ưu tiên 1', x: 10.5, z: -4.8 },
  { id: 'be_lan', name: 'Bé Lan (trẻ em)', priority: 1, priorityLabel: 'Ưu tiên 1', x: -4.2, z: 15.8 },
  { id: 'bac_lam', name: 'Bác Lâm (nhà sát đồi)', priority: 2, priorityLabel: 'Ưu tiên 2', x: 22.0, z: -4.2 },
  { id: 'anh_tai', name: 'Anh Tài (khu đường đèo)', priority: 2, priorityLabel: 'Ưu tiên 2', x: -27.4, z: -1.8 },
];

export const FINAL_DANGER_SIGNS = [
  { id: 'final_water', label: 'Canh suối (như Lan): Nước suối lại đục ngầu', x: -3.2, z: 18.2 },
  { id: 'final_crack', label: 'Kiểm tra đồi (như Cô Hương & Thầy Minh): Vết nứt mở rộng', x: 12.2, z: -14.8 },
  { id: 'final_road', label: 'Rào đường đèo (như Anh Tài): Đá nhỏ lăn trên QL4A', x: -28.6, z: 3.5 },
];

export const SHELTER_POINT = { x: -8.2, z: -12.0, radius: 5.0 };
export const LOUDSPEAKER_POINT = { x: -6.4, z: -12.2, radius: 3.6 };

// Chronological night order used across UI & journal timeline
export const WITNESS_ORDER: WitnessId[] = ['be_lan', 'thay_minh', 'ba_sau', 'anh_tai'];

export const WITNESS_LOCATION_HINTS: Record<WitnessId, string> = {
  be_lan: 'Bên suối & cầu gỗ (phía Nam)',
  thay_minh: 'Sân trường Nhà văn hóa (phía Tây Bắc)',
  ba_sau: 'Xóm dưới chân đồi Nà Pèn (phía Đông Bắc)',
  anh_tai: 'Đường đèo QL4A - Km15 (phía Tây)',
};
