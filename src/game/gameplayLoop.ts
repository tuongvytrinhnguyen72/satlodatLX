import type { TimeOfDay, WitnessId } from './villageData';

export type DayPhase = 'afternoon' | 'dusk' | 'night';

export type WarningLinkId = 'stream_watch' | 'crack_survey' | 'pass_barrier' | 'gong_alarm';

export type PrepTaskId = WarningLinkId | 'sandbags' | 'drainage';

export type TaskStatus = 'locked' | 'available' | 'in_progress' | 'done' | 'poor';

export type TaskQuality = 'none' | 'poor' | 'ok' | 'good';

export type SuddenEventKind =
  | 'rockfall_pass'
  | 'fallen_tree'
  | 'power_outage'
  | 'lost_child'
  | 'stream_surge';

export interface ChainPersuadeOption {
  id: string;
  label: string;
  reply: string;
  trustDelta: number;
  prepDelta: number;
}

export interface ChainPriorityOption {
  id: string;
  label: string;
  tradeoffHint: string;
  prepDelta: number;
  trustDelta: number;
  echo: string;
}

export interface PrepTaskDef {
  id: PrepTaskId;
  title: string;
  shortLabel: string;
  isWarningLink: boolean;
  unlockedByWitness?: WitnessId;
  zoneHint: string; // Intentionally broad zone hint for investigation feel
  x: number;
  z: number;
  actionLabel: string;
  miniGameKind: 'gauge' | 'crack' | 'sandbag' | 'wiring' | 'barrier' | 'drainage';
  prepGainGood: number;
  trustGainGood: number;
  // Step 2: NPC persuasion (required for the 4 warning links)
  persuadeNpcId?: string;
  persuadeNpcLabel?: string;
  persuadePrompt?: string;
  persuadeOptions?: [ChainPersuadeOption, ChainPersuadeOption];
  // Step 3: Priority decision (required for the 4 warning links)
  priorityTitle?: string;
  priorityPrompt?: string;
  priorityOptions?: [ChainPriorityOption, ChainPriorityOption];
}

export const PREP_TASK_DEFS: PrepTaskDef[] = [
  {
    id: 'stream_watch',
    title: 'Lắp thước đo mực nước & đọc số',
    shortLabel: 'Canh suối',
    isWarningLink: true,
    unlockedByWitness: 'be_lan',
    zoneHint: 'Khu vực bờ suối gần cầu gỗ trung tâm',
    x: -2.4,
    z: 17.5,
    actionLabel: 'Lắp thước & đọc mực nước',
    miniGameKind: 'gauge',
    prepGainGood: 10,
    trustGainGood: 5,
    persuadeNpcId: 'bac_lam',
    persuadeNpcLabel: 'Bác Lâm',
    persuadePrompt: 'Số đo nước suối vừa ghi xong! Làm sao thuyết phục Bác Lâm tin dấu hiệu sớm để cùng canh suối?',
    persuadeOptions: [
      {
        id: 'sw_fact',
        label: 'Đưa vạch số đo thực tế và nhắc lại vụ nước đổi màu hồi 17:40.',
        reply: 'Số đo rõ ràng thế này thì bác tin rồi! Bác sẽ để mắt ra cầu gỗ ngay khi mưa nặng hạt.',
        trustDelta: 8,
        prepDelta: 4,
      },
      {
        id: 'sw_rush',
        label: 'Bảo bác cứ lo đi, sắp lũ lớn tới nơi rồi đấy!',
        reply: 'Cháu nói gấp quá làm bác hoang mang, nhưng thôi bác cũng sẽ ra xem thử.',
        trustDelta: -2,
        prepDelta: 2,
      },
    ],
    priorityTitle: 'Ưu tiên canh suối',
    priorityPrompt: 'Khi nước bắt đầu ngầu đỏ nhưng chưa tràn cầu, bạn chốt quy ước báo động nào?',
    priorityOptions: [
      {
        id: 'sw_early',
        label: 'Báo sớm ngay cho các hộ ven suối (tăng Niềm tin)',
        tradeoffHint: 'Dân chủ động sớm hơn, dù có thể báo nhầm 1 lần nhẹ.',
        prepDelta: 3,
        trustDelta: 8,
        echo: 'Đã quy ước báo động sớm ngay khi nước suối đổi màu.',
      },
      {
        id: 'sw_verify',
        label: 'Đo kiểm tra lại lần 2 rồi mới hú còi (tăng Chuẩn bị)',
        tradeoffHint: 'Số liệu cực chắc, tránh hoảng loạn nhưng chậm 1 nhịp.',
        prepDelta: 8,
        trustDelta: 2,
        echo: 'Đã quy ước đo kép 2 lần để báo chính xác tuyệt đối.',
      },
    ],
  },
  {
    id: 'crack_survey',
    title: 'Đo vết nứt & cắm cọc mốc đồi',
    shortLabel: 'Kiểm tra vết nứt',
    isWarningLink: true,
    unlockedByWitness: 'thay_minh',
    zoneHint: 'Dọc sườn đất đỏ Đồi Nà Pèn phía sau bản',
    x: 13.8,
    z: -15.4,
    actionLabel: 'Chụp vết nứt & cắm cọc mốc',
    miniGameKind: 'crack',
    prepGainGood: 11,
    trustGainGood: 5,
    persuadeNpcId: 'thay_minh',
    persuadeNpcLabel: 'Thầy Minh',
    persuadePrompt: 'Đã cắm xong cọc mốc sau đồi! Bạn trình bày sao với Thầy Minh để đổi đường sơ tán học sinh?',
    persuadeOptions: [
      {
        id: 'cs_map',
        label: 'Giao vị trí 3 khe nứt sát mái trường, đề nghị đi đường bậc đá cao.',
        reply: 'Rất rõ ràng! Thầy và Cô Hương sẽ dặn học sinh chỉ đi bậc đá cao, tránh xa vách đồi.',
        trustDelta: 8,
        prepDelta: 4,
      },
      {
        id: 'cs_short',
        label: 'Bảo thầy cấm hết đường tắt ngay, chưa cần giải thích nhiều.',
        reply: 'Cấm gấp các em dễ bối rối, nhưng thầy vẫn sẽ cho khoanh dây tạm sau trường.',
        trustDelta: -1,
        prepDelta: 3,
      },
    ],
    priorityTitle: 'Ưu tiên sườn đồi sau trường',
    priorityPrompt: 'Trời sắp tối, còn ít thời gian trên sườn đồi. Bạn ưu tiên việc gì trước?',
    priorityOptions: [
      {
        id: 'cs_rope',
        label: 'Căng dây khoanh vùng 10m ngay sau lớp học',
        tradeoffHint: 'Ngăn học sinh & người dân lại gần vùng sụt tức thì.',
        prepDelta: 5,
        trustDelta: 7,
        echo: 'Đã ưu tiên căng dây khoanh vùng an toàn sát trường học.',
      },
      {
        id: 'cs_deep',
        label: 'Đóng thêm cọc sâu ở mép đất trên đỉnh đồi',
        tradeoffHint: 'Phát hiện đất trượt sớm hơn từ xa trong đêm mưa.',
        prepDelta: 9,
        trustDelta: 2,
        echo: 'Đã đóng thêm cọc theo dõi sâu trên mép đồi Nà Pèn.',
      },
    ],
  },
  {
    id: 'pass_barrier',
    title: 'Đặt rào chắn & biển cảnh báo đèo',
    shortLabel: 'Rào đường đèo',
    isWarningLink: true,
    unlockedByWitness: 'anh_tai',
    zoneHint: 'Đoạn cua đường đèo QL4A cạnh xe tải',
    x: -29.6,
    z: 4.0,
    actionLabel: 'Đặt rào chắn đường đèo',
    miniGameKind: 'barrier',
    prepGainGood: 10,
    trustGainGood: 5,
    persuadeNpcId: 'anh_tai',
    persuadeNpcLabel: 'Anh Tài',
    persuadePrompt: 'Rào phản quang đã dựng xong! Hãy thống nhất chốt quay đầu trên đèo cùng Anh Tài.',
    persuadeOptions: [
      {
        id: 'pb_radio',
        label: 'Cùng hẹn kênh bộ đàm báo xã và điểm quay đầu sáng đèn ở khúc cua.',
        reply: 'Chuẩn bài luôn! Có bộ đàm dự phòng khỏi sợ mất sóng điện thoại như đêm trước.',
        trustDelta: 8,
        prepDelta: 4,
      },
      {
        id: 'pb_leave',
        label: 'Dặn anh cứ tự canh xe qua lại, em về bản đây.',
        reply: 'Anh lo một mình cũng hơi cực, nhưng thôi sẽ cố báo xe sau giảm tốc.',
        trustDelta: -2,
        prepDelta: 2,
      },
    ],
    priorityTitle: 'Ưu tiên điều phối QL4A',
    priorityPrompt: 'Khi đá lăn xuống đèo trong đêm mưa, bạn chọn phương án rào đường nào?',
    priorityOptions: [
      {
        id: 'pb_full',
        label: 'Chặn cứng toàn bộ xe qua đèo (tăng Chuẩn bị)',
        tradeoffHint: 'An toàn tối đa cho mọi xe nhưng chuyến hàng đêm phải chờ.',
        prepDelta: 9,
        trustDelta: 2,
        echo: 'Đã quyết định chặn cứng QL4A khi có đá rơi.',
      },
      {
        id: 'pb_med',
        label: 'Giữ 1 làn dẫn bộ khẩn cấp cho xe thuốc (tăng Niềm tin)',
        tradeoffHint: 'Vẫn kịp tiếp tế y tế nhưng cần người trực soi đèn liên tục.',
        prepDelta: 4,
        trustDelta: 8,
        echo: 'Đã bố trí phương án ưu tiên chuyến thuốc y tế có người dẫn.',
      },
    ],
  },
  {
    id: 'gong_alarm',
    title: 'Sửa kẻng & loa cảnh báo chung',
    shortLabel: 'Kẻng / loa cảnh báo',
    isWarningLink: true,
    unlockedByWitness: 'ba_sau',
    zoneHint: 'Cột loa sân Nhà văn hóa / Trường học',
    x: -6.4,
    z: -12.2,
    actionLabel: 'Nối dây & chỉnh tần số loa',
    miniGameKind: 'wiring',
    prepGainGood: 11,
    trustGainGood: 6,
    persuadeNpcId: 'truong_thon',
    persuadeNpcLabel: 'Trưởng thôn Hoàng',
    persuadePrompt: 'Dây loa và kẻng đã nối xong! Hãy thống nhất hiệu lệnh sơ tán với Trưởng thôn Hoàng.',
    persuadeOptions: [
      {
        id: 'ga_code',
        label: 'Chốt quy ước 3 hồi kẻng + loa nhắc ưu tiên người già, trẻ nhỏ trước.',
        reply: 'Rất rõ ràng! Nghe đúng 3 hồi này là cả bản hiểu phải lên ngay Nhà văn hóa.',
        trustDelta: 8,
        prepDelta: 4,
      },
      {
        id: 'ga_simple',
        label: 'Cứ mưa to là bác bấm loa liên tục cho bà con tự chạy.',
        reply: 'Bấm dồn dễ gây chen lấn, nhưng bác vẫn sẽ phối hợp thông báo kịp thời.',
        trustDelta: -1,
        prepDelta: 2,
      },
    ],
    priorityTitle: 'Ưu tiên hệ thống loa & kẻng',
    priorityPrompt: 'Ắc-quy loa còn khoảng 70%. Bạn chọn dùng nguồn điện dự phòng thế nào?',
    priorityOptions: [
      {
        id: 'ga_test',
        label: 'Thử loa công suất lớn ngay để mọi nhà nghe rõ (tăng Niềm tin)',
        tradeoffHint: 'Cả bản yên tâm nghe rõ hiệu lệnh, tốn thêm chút pin ắc-quy.',
        prepDelta: 3,
        trustDelta: 9,
        echo: 'Đã phát thử loa lớn toàn bản trước khi mưa lớn đổ xuống.',
      },
      {
        id: 'ga_save',
        label: 'Tiết kiệm pin ắc-quy cho đêm mưa, thử bằng kẻng tay (tăng Chuẩn bị)',
        tradeoffHint: 'Nguồn loa bền xuyên đêm nhưng xóm xa chưa quen âm lượng mới.',
        prepDelta: 9,
        trustDelta: 3,
        echo: 'Đã giữ trọn pin ắc-quy dự phòng cho loa báo động đêm bão.',
      },
    ],
  },
  {
    id: 'sandbags',
    title: 'Xếp bao cát chắn bùn chân đồi',
    shortLabel: 'Xếp bao cát',
    isWarningLink: false,
    zoneHint: 'Trước cửa nhà Bà Sáu & hàng xóm dưới chân đồi',
    x: 11.4,
    z: -6.6,
    actionLabel: 'Xếp bao cát theo nhịp',
    miniGameKind: 'sandbag',
    prepGainGood: 12,
    trustGainGood: 8,
  },
  {
    id: 'drainage',
    title: 'Khơi rãnh thoát nước trước mưa lớn',
    shortLabel: 'Khơi rãnh',
    isWarningLink: false,
    zoneHint: 'Rãnh bê tông cạnh bậc đá lên trường học',
    x: -10.8,
    z: -7.6,
    actionLabel: 'Khơi bùn & rác tắc rãnh',
    miniGameKind: 'drainage',
    prepGainGood: 12,
    trustGainGood: 7,
  },
];

export interface TaskProgressRecord {
  status: TaskStatus;
  quality: TaskQuality;
  attempts: number;
  partialWet: boolean; // Set true if half-finished when night rolls over
  // 3-step chain tracking for warning links: 0=action, 1=NPC persuasion, 2=priority choice, 3=done
  chainStep?: 0 | 1 | 2 | 3;
  npcPersuaded?: boolean;
  priorityChoiceId?: string;
}

export interface SuddenEventDef {
  kind: SuddenEventKind;
  title: string;
  desc: string;
  actionLabel: string;
  x: number;
  z: number;
  durationSec: number;
  prepReward: number;
  trustReward: number;
  trustPenalty: number;
}

export const SUDDEN_EVENTS: SuddenEventDef[] = [
  {
    kind: 'rockfall_pass',
    title: 'Đá nhỏ rơi trên đèo QL4A!',
    desc: 'Một vài tảng đá lăn xuống mép đường đèo — cần dọn nhanh và cảnh báo xe qua lại.',
    actionLabel: 'Dọn đá & đánh dấu cảnh báo',
    x: -29.2,
    z: -4.2,
    durationSec: 38,
    prepReward: 7,
    trustReward: 8,
    trustPenalty: 7,
  },
  {
    kind: 'fallen_tree',
    title: 'Cây đổ chắn lối lên trường!',
    desc: 'Gió giật làm cành lớn chắn ngang bậc đá lên Nhà văn hóa.',
    actionLabel: 'Kéo gọn cành cây mở lối',
    x: -8.2,
    z: -6.8,
    durationSec: 36,
    prepReward: 8,
    trustReward: 8,
    trustPenalty: 6,
  },
  {
    kind: 'power_outage',
    title: 'Điện chập tắt đèn khu chợ!',
    desc: 'Mối nối cột đèn ẩm nước làm tối cả đoạn đường trung tâm.',
    actionLabel: 'Ngắt cầu dao & báo cách ly',
    x: -5.8,
    z: 5.2,
    durationSec: 34,
    prepReward: 6,
    trustReward: 9,
    trustPenalty: 8,
  },
  {
    kind: 'lost_child',
    title: 'Trẻ nhỏ lạc gần bờ suối!',
    desc: 'Mưa nặng hạt làm em bé loay hoay đứng sát mép suối đục.',
    actionLabel: 'Dẫn em bé về nơi khô ráo',
    x: -3.2,
    z: 16.0,
    durationSec: 36,
    prepReward: 5,
    trustReward: 12,
    trustPenalty: 10,
  },
  {
    kind: 'stream_surge',
    title: 'Nước suối dâng nhanh hơn dự báo!',
    desc: 'Dòng nước đục bất ngờ dâng sát chân cầu gỗ trung tâm.',
    actionLabel: 'Đo lại mực nước & hô báo động',
    x: 0.4,
    z: 18.2,
    durationSec: 35,
    prepReward: 9,
    trustReward: 7,
    trustPenalty: 7,
  },
];

export interface ActiveSuddenEvent {
  kind: SuddenEventKind;
  remainingSec: number;
  maxSec: number;
}

export interface DialogueChoiceOption {
  id: string;
  label: string;
  reply: string;
  trustDelta: number;
  prepDelta?: number;
  hintText?: string;
}

export function getNpcDialogueChoices(npcId: string): DialogueChoiceOption[] {
  switch (npcId) {
    case 'be_lan':
      return [
        {
          id: 'lan_trust',
          label: 'Anh/chị tin lời em — chỉ rõ chỗ nước đổi màu nhé!',
          reply: 'Dạ! Em thương nhất chiếc thuyền giấy trôi vụt đi. Nếu lắp thước đo gần cầu gỗ là nhìn thấy nước dâng ngay!',
          trustDelta: 8,
          hintText: 'Đã mở gợi ý vị trí lắp thước đo gần cầu gỗ.',
        },
        {
          id: 'lan_hurry',
          label: 'Trời sắp tối rồi, để sau rồi kiểm tra sau nhé.',
          reply: 'Dạ... nhưng lần trước cũng vì không ai tin em ngay nên cả bản mới bị bất ngờ đó...',
          trustDelta: -5,
        },
      ];
    case 'thay_minh':
      return [
        {
          id: 'minh_plan',
          label: 'Cùng em rà soát vết nứt đồi và tuyến sơ tán trường!',
          reply: 'Tốt lắm! Thầy đã đánh dấu mấy chỗ đất nứt sau đồi. Có cọc mốc theo dõi là cả bản biết ngay khi đất xê dịch.',
          trustDelta: 8,
          prepDelta: 4,
        },
        {
          id: 'minh_wait',
          label: 'Có khi chỉ là mưa thường thôi thầy nhỉ?',
          reply: 'Chủ quan là mất an toàn ngay. Em thử đi quan sát dọc sườn đồi đỏ xem đất có nứt ra không nhé.',
          trustDelta: -4,
        },
      ];
    case 'ba_sau':
      return [
        {
          id: 'sau_help',
          label: 'Để cháu phụ bà xếp bao cát chắn nước và sửa kẻng nhé!',
          reply: 'Quý hóa quá cháu ơi! Bà già chậm chân, nghe cháu nói vậy bà yên tâm hơn hẳn. Đèn pin này cháu cầm đi cho sáng.',
          trustDelta: 10,
          prepDelta: 3,
        },
        {
          id: 'sau_move',
          label: 'Bà dọn lên Nhà văn hóa ngay đi cho chắc!',
          reply: 'Nói gọn thì dễ, nhưng nhà bà còn bao đồ kỷ niệm. Bà cần cháu giúp chắc chắn trước rồi mới dám rời nhà.',
          trustDelta: -3,
        },
      ];
    case 'anh_tai':
      return [
        {
          id: 'tai_warn',
          label: 'Em sẽ ra đèo đặt rào chắn giúp anh chặn xe sau!',
          reply: 'Quá chuẩn! Đoạn cua Km15 hay có đá rơi bất ngờ. Có rào phản quang và biển báo thì tài xế đường xa không lao vào vùng sạt.',
          trustDelta: 9,
          prepDelta: 4,
        },
        {
          id: 'tai_skip',
          label: 'Xe khác đi chậm chắc tự né được anh ơi.',
          reply: 'Đêm mưa sương mù trắng xóa, không nhìn thấy gì đâu em. Em rảnh ghé xem mép đường đèo một lát nhé.',
          trustDelta: -5,
        },
      ];
    case 'truong_thon':
      return [
        {
          id: 'tt_ready',
          label: 'Báo cáo tình hình chuẩn bị và các mắt xích cảnh báo.',
          reply: 'Tốt lắm! Dân tin thì việc sơ tán sẽ nhanh gấp đôi. Khi đủ 4 ký ức, quay lại gặp bác để ứng phó đêm mưa trở lại.',
          trustDelta: 5,
        },
        {
          id: 'tt_ask',
          label: 'Bác kêu gọi bà con giúp xếp bao cát được không ạ?',
          reply: 'Khi niềm tin bà con cao lên, mọi người sẽ tự giác giúp nhau ngay! Cháu cứ làm tốt mấy việc gấp quanh bản nhé.',
          trustDelta: 3,
        },
      ];
    case 'co_huong':
      return [
        {
          id: 'huong_kind',
          label: 'Cảm ơn cô đã chuẩn bị đồ phòng mưa cho cả bản!',
          reply: 'Bà con vùng cao phải đỡ đần nhau thôi cháu. Cầm thêm còi báo động để gọi nhau trong đêm mưa gió nhé!',
          trustDelta: 6,
        },
        {
          id: 'huong_quick',
          label: 'Cô có thấy ai cần giúp gấp không ạ?',
          reply: 'Để ý đường lên trường với bờ suối nhé cháu — mưa to là hay xảy ra sự cố bất ngờ lắm!',
          trustDelta: 4,
        },
      ];
    case 'y_ta_mai':
      return [
        {
          id: 'mai_prep',
          label: 'Trạm đã sẵn sàng thuốc men khi sơ tán chưa cô?',
          reply: 'Sẵn sàng rồi cháu! Nếu cháu bị thương khi nhập vai ký ức hoặc dọn đá, cứ ghé cô băng bó ngay.',
          trustDelta: 6,
        },
        {
          id: 'mai_thanks',
          label: 'Cháu cảm ơn cô, cháu sẽ giữ an toàn.',
          reply: 'Giữ mình khỏe thì mới giúp được cả bản cháu nhé.',
          trustDelta: 4,
        },
      ];
    default:
      return [
        {
          id: 'lam_help',
          label: 'Bác nhớ nghe kẻng và chuẩn bị sẵn đồ gọn nhé!',
          reply: 'Ừ, lần này nghe tiếng loa là bác chạy lên Nhà văn hóa ngay, không chần chừ nữa.',
          trustDelta: 7,
          prepDelta: 2,
        },
        {
          id: 'lam_listen',
          label: 'Cháu sẽ để ý sườn đồi sau nhà bác.',
          reply: 'Cảm ơn cháu nhiều lắm!',
          trustDelta: 5,
        },
      ];
  }
}

export const DAY_CYCLE_SEC = 165; // 55s afternoon -> 55s dusk -> 55s night

export function getDayPhaseFromTimer(elapsedInDay: number): DayPhase {
  if (elapsedInDay < 55) return 'afternoon';
  if (elapsedInDay < 110) return 'dusk';
  return 'night';
}

export function phaseToTimeOfDay(phase: DayPhase): TimeOfDay {
  if (phase === 'night') return 'storm';
  return phase;
}

export function getDayPhaseLabel(phase: DayPhase): string {
  if (phase === 'afternoon') return 'Chiều mưa nhỏ';
  if (phase === 'dusk') return 'Chập tối nặng hạt';
  return 'Đêm mưa lớn';
}

export function getTaskChainStep(rec?: TaskProgressRecord): 0 | 1 | 2 | 3 {
  if (!rec) return 0;
  if (typeof rec.chainStep === 'number') return rec.chainStep;
  if (rec.status === 'done' || rec.status === 'poor') return 3;
  return 0;
}

export function createInitialPrepTasks(
  completedMemories?: Record<WitnessId, { completed?: boolean } | null>
): Record<PrepTaskId, TaskProgressRecord> {
  const result = {} as Record<PrepTaskId, TaskProgressRecord>;
  for (const def of PREP_TASK_DEFS) {
    const unlocked = !def.unlockedByWitness || Boolean(completedMemories?.[def.unlockedByWitness]?.completed);
    result[def.id] = {
      status: unlocked ? 'available' : 'locked',
      quality: 'none',
      attempts: 0,
      partialWet: false,
      chainStep: 0,
    };
  }
  return result;
}

export function syncPrepTasksUnlocks(
  tasks: Record<PrepTaskId, TaskProgressRecord>,
  completedMemories: Record<WitnessId, { completed?: boolean } | null>
): Record<PrepTaskId, TaskProgressRecord> {
  const next = { ...tasks };
  for (const def of PREP_TASK_DEFS) {
    const existing = next[def.id] ?? { status: 'locked', quality: 'none', attempts: 0, partialWet: false, chainStep: 0 };
    const normalized: TaskProgressRecord = {
      ...existing,
      chainStep:
        typeof existing.chainStep === 'number'
          ? existing.chainStep
          : existing.status === 'done' || existing.status === 'poor'
          ? 3
          : 0,
    };
    if (normalized.status === 'locked') {
      const unlocked = !def.unlockedByWitness || Boolean(completedMemories[def.unlockedByWitness]?.completed);
      if (unlocked) {
        next[def.id] = { ...normalized, status: 'available' };
      } else {
        next[def.id] = normalized;
      }
    } else {
      next[def.id] = normalized;
    }
  }
  return next;
}

export function clampMeter(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function getCompletedWarningLinksCount(tasks: Record<PrepTaskId, TaskProgressRecord>): number {
  return PREP_TASK_DEFS.filter(
    (d) => d.isWarningLink && getTaskChainStep(tasks[d.id]) >= 3
  ).length;
}

export function getPendingPersuasionTask(
  npcId: string,
  tasks: Record<PrepTaskId, TaskProgressRecord>
): PrepTaskDef | null {
  return (
    PREP_TASK_DEFS.find(
      (d) => d.isWarningLink && d.persuadeNpcId === npcId && getTaskChainStep(tasks[d.id]) === 1
    ) ?? null
  );
}
