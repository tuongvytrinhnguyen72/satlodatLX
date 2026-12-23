export type EssayStatus = 'can_goi_y' | 'dung' | 'thieu_y' | 'sai';

export type RubricKey =
  | 'mua_bao'
  | 'dia_hinh_dat_da'
  | 'mat_rung'
  | 'tac_dong_con_nguoi';

export interface EssayEvaluationResult {
  status: EssayStatus;
  hintLevel?: 1 | 2;
  matchedRubric: RubricKey[];
  title: string;
  feedback: string;
  positiveNote?: string;
  misconceptionNote?: string;
  showChips: boolean;
  canRevealFullExplanation: boolean;
  canAdvance: boolean;
  safetyDelta: number;
  source: 'offline' | 'gemini';
}

export const RUBRIC_LABELS: Record<RubricKey, string> = {
  mua_bao: 'Mưa bão kéo dài làm đất ngấm nước nặng và mất liên kết',
  dia_hinh_dat_da: 'Địa hình đồi núi dốc cao và đất đá phong hóa yếu',
  mat_rung: 'Suy giảm thảm thực vật / mất rừng phòng hộ rễ sâu giữ đất',
  tac_dong_con_nguoi: 'Xẻ ta-luy quá dốc, đào bới chân đồi hoặc tắc rãnh thoát nước',
};

export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s?.,!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const UNCERTAINTY_PATTERNS: RegExp[] = [
  /^(khong biet|ko biet|k biet|chua biet|chua ro|ko ro|khong ro|k ro)$/,
  /(khong biet|ko biet|k biet|chua biet|ko ro|khong ro|chua ro|khong hieu|ko hieu|chua hieu|k hieu)/,
  /(em chiu|to chiu|minh chiu|chiu thoi|chiu thua|bo tay|chua nghi ra|khong nghi ra|quen roi|quen mat)/,
  /(tai sao vay|vi sao vay|sao vay|goi y di|goi y giup|goi y|giup voi|huong dan|noi cho minh)/,
  /^(\?+|\.{1,}|!+|ha|hu|gi|sao|e|eh|ok|idk)$/,
];

const MISCONCEPTION_RULES: Array<{ pattern: RegExp; explanation: string }> = [
  {
    pattern: /(dong dat|du chan|tach mang|mang kien tao)/,
    explanation:
      'Ở tình huống này, nguyên nhân chính không phải do động đất ngầm mà do mưa bão làm đất ngấm nước nặng và trượt trên sườn núi dốc.',
  },
  {
    pattern: /(nuoc bien|song than|trieu cuong|bien dang|nuoc man)/,
    explanation:
      'Lạng Sơn là tỉnh miền núi nằm sâu trong đất liền, không giáp biển nên không có chuyện nước biển tràn lên làm sạt lở đường đèo.',
  },
  {
    pattern: /(xe may|o to|xe dap|coi xe|tieng coi|tieng on|xe chay).*?(sap|sat|lo|do)\s*(nui|deo|duong)?/,
    explanation:
      'Lưu lượng xe máy nhỏ lẻ không phải nguyên nhân trực tiếp làm sập núi. Yếu tố chính là mưa bão lớn kết hợp địa hình dốc, đất yếu, mất rừng và ta-luy bị xẻ dốc.',
  },
  {
    pattern: /(bang gia|bang tan|dong bang|tuyet roi|tuyet tan|suong muoi)/,
    explanation:
      'Mùa mưa bão tại Lạng Sơn có lượng mưa cực lớn và nhiệt độ ấm ẩm, không phải do băng giá hay tuyết làm trượt đất.',
  },
  {
    pattern: /(nui lua|nham thach|dung nham)/,
    explanation:
      'Khu vực đường đèo Lạng Sơn không phải vùng núi lửa hoạt động gây sạt lở.',
  },
  {
    pattern: /(ma quy|than linh|troi phat|xui xeo|dinh menh|loi nguyen)/,
    explanation:
      'Sạt lở đất là hiện tượng địa chất - khí tượng có thể giải thích bằng khoa học (mưa lớn, địa hình dốc, đất yếu, mất rừng và tác động mở đường).',
  },
];

const RUBRIC_PATTERNS: Array<{ key: RubricKey; patterns: RegExp[] }> = [
  {
    key: 'mua_bao',
    patterns: [
      /(mua lon|mua bao|mua nhieu|mua keo dai|mua to|bao lon|ap thap|hoi tu gio|nuoc mua)/,
      /(tham nuoc|ngam nuoc|bao hoa|nhao|chay nhao|mat lien ket|dat nang|nang len|bun nhao)/,
      /(nuoc chay|lu quet|lu lut|ngap ung|245)/,
    ],
  },
  {
    key: 'dia_hinh_dat_da',
    patterns: [
      /(dia hinh|doi nui|nui doc|deo doc|do doc|suon doc|vach doc|doc cao|nui cao|suon nui|mai doc)/,
      /(dat phong hoa|da phong hoa|dat set|dat yeu|ket cau yeu|de truot|de sat|dat toi xop|dat cat)/,
      /(lang son|mien nui|vung nui|ta luy duong cao|vach nui)/,
    ],
  },
  {
    key: 'mat_rung',
    patterns: [
      /(mat rung|chat rung|pha rung|chặt cay|chat cay|suy giam tham thuc vat|thieu cay|it cay|khong co cay)/,
      /(re cay|re sau|giu dat|rung phong ho|tham thuc vat|cay rung|phu xanh|cay coi)/,
      /(doi troc|trong cay|khong co rung)/,
    ],
  },
  {
    key: 'tac_dong_con_nguoi',
    patterns: [
      /(xe ta luy|cat ta luy|mo duong|lam duong|xay duong|ta luy qua doc|xe nui|dao doi|dao boi|san gat|chan doi)/,
      /(tac ranh|ranh thoat nuoc|cong thoat nuoc|he thong thoat nuoc|khong thoat nuoc|thoat nuoc kem|bit ranh|nghen ranh)/,
      /(con nguoi|khai thac|xay dung)/,
    ],
  },
];

export function detectRubricMatches(normalized: string): RubricKey[] {
  const matched: RubricKey[] = [];
  for (const item of RUBRIC_PATTERNS) {
    if (item.patterns.some((re) => re.test(normalized))) {
      matched.push(item.key);
    }
  }
  return matched;
}

export function detectMisconception(normalized: string): string | null {
  for (const rule of MISCONCEPTION_RULES) {
    if (rule.pattern.test(normalized)) {
      return rule.explanation;
    }
  }
  return null;
}

export function isUncertaintyInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  const norm = normalizeVietnamese(trimmed);
  if (!norm) return true;

  // If the sentence contains real rubric content or explicit misconception,
  // treat it as an actual attempt rather than pure "I don't know".
  const hasRubric = detectRubricMatches(norm).length > 0;
  const hasMisconception = detectMisconception(norm) !== null;
  if (hasRubric || hasMisconception) {
    return false;
  }

  return UNCERTAINTY_PATTERNS.some((re) => re.test(norm));
}

export function buildHintResult(
  previousHintCount: number,
  source: 'offline' | 'gemini' = 'offline'
): EssayEvaluationResult {
  const level: 1 | 2 = previousHintCount >= 1 ? 2 : 1;
  if (level === 1) {
    return {
      status: 'can_goi_y',
      hintLevel: 1,
      matchedRubric: [],
      title: '💡 Gợi ý từ bạn Hùng (Cấp 1)',
      feedback:
        'Không sao đâu bạn ơi, mình cùng suy nghĩ từng chút nhé! Bạn thử nhìn vào trận mưa bão 245mm đang trút xuống: nước mưa làm đất thay đổi ra sao? Và địa hình đường đèo ở Lạng Sơn có đặc điểm gì khiến đất dễ trôi trượt?',
      showChips: false,
      canRevealFullExplanation: false,
      canAdvance: false,
      safetyDelta: 0,
      source,
    };
  }
  return {
    status: 'can_goi_y',
    hintLevel: 2,
    matchedRubric: [],
    title: '💡 Gợi ý từ bạn Hùng (Cấp 2)',
    feedback:
      'Mình gợi ý thêm hai yếu tố rất quan trọng nữa nhé: trên sườn đồi nếu thiếu cây rừng thì có gì giữ đất không? Và khi con người xẻ ta-luy mở đường quá dốc hoặc để tắc rãnh thoát nước thì điều gì xảy ra? Bạn có thể bấm nhanh các từ khóa bên dưới hoặc nghe mình giải thích trọn vẹn luôn nhé!',
    showChips: true,
    canRevealFullExplanation: true,
    canAdvance: false,
    safetyDelta: 0,
    source,
  };
}

export function evaluateEssayOffline(
  rawAnswer: string,
  previousHintCount: number
): EssayEvaluationResult {
  const norm = normalizeVietnamese(rawAnswer);

  // PRIORITY 1: Always check uncertainty / request for hint first.
  if (isUncertaintyInput(rawAnswer)) {
    return buildHintResult(previousHintCount, 'offline');
  }

  // Check scientific misconceptions next.
  const misconception = detectMisconception(norm);
  const matched = detectRubricMatches(norm);

  if (misconception) {
    return {
      status: 'sai',
      matchedRubric: matched,
      title: 'Cần xem lại một chút về nguyên nhân khoa học',
      feedback: misconception,
      misconceptionNote:
        'Gợi ý: Hãy nghĩ đến lượng mưa bão kéo dài, địa hình đồi núi dốc, việc mất rừng phòng hộ rễ sâu và hoạt động xẻ ta-luy/tắc rãnh thoát nước.',
      showChips: true,
      canRevealFullExplanation: previousHintCount >= 1,
      canAdvance: false,
      safetyDelta: -5,
      source: 'offline',
    };
  }

  // Check >= 2 rubric points -> DUNG
  if (matched.length >= 2) {
    const matchedText = matched.map((k) => RUBRIC_LABELS[k]).join('; ');
    return {
      status: 'dung',
      matchedRubric: matched,
      title: 'Chuẩn xác! Bạn Hùng rất đồng tình với bạn',
      positiveNote: `Bạn đã nêu đúng ${matched.length}/4 nhóm nguyên nhân chuẩn: ${matchedText}.`,
      feedback:
        'Hùng gật gù vỗ tay: "À hiểu rồi! Đúng là sự kết hợp giữa mưa bão lớn, đồi núi dốc đất yếu, mất rừng và ta-luy/thoát nước mới khiến đường đèo xứ Lạng hay bị sạt lở như vậy. Cảm ơn bạn nhiều!"',
      showChips: false,
      canRevealFullExplanation: false,
      canAdvance: true,
      safetyDelta: 0,
      source: 'offline',
    };
  }

  // Check 1 rubric point or vague general attempt -> THIEU_Y (never red!)
  const positiveNote =
    matched.length === 1
      ? `Ý bạn nêu rất đúng: ${RUBRIC_LABELS[matched[0]]}.`
      : 'Bạn đang đi đúng hướng khi liên hệ đến thời tiết và sườn đồi.';

  const missingHints: string[] = [];
  if (!matched.includes('mua_bao')) missingHints.push('mưa bão làm đất ngấm nước nặng');
  if (!matched.includes('dia_hinh_dat_da')) missingHints.push('địa hình đồi núi dốc và đất đá phong hóa yếu');
  if (!matched.includes('mat_rung')) missingHints.push('mất rừng phòng hộ rễ sâu giữ đất');
  if (!matched.includes('tac_dong_con_nguoi')) missingHints.push('xẻ ta-luy quá dốc / tắc rãnh thoát nước');

  return {
    status: 'thieu_y',
    matchedRubric: matched,
    title: 'Đúng hướng rồi! Bổ sung thêm chút nữa nhé',
    positiveNote,
    feedback: `Hùng hỏi thêm: "Ngoài ý đó ra, còn yếu tố nào khác khiến đất trượt mạnh hơn nữa không bạn?" Bạn có thể bổ sung thêm về: ${missingHints
      .slice(0, 2)
      .join(' hoặc ')}.`,
    showChips: true,
    canRevealFullExplanation: previousHintCount >= 1,
    canAdvance: false,
    safetyDelta: 0,
    source: 'offline',
  };
}
