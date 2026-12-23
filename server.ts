import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  buildHintResult,
  detectMisconception,
  detectRubricMatches,
  evaluateEssayOffline,
  isUncertaintyInput,
  normalizeVietnamese,
  type EssayEvaluationResult,
  type RubricKey,
} from './src/game/essayEvaluator.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const hasGeminiKey = Boolean(
  process.env.GEMINI_API_KEY &&
    process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
    process.env.GEMINI_API_KEY.trim().length > 10
);

const ai = hasGeminiKey
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const VALID_RUBRIC_KEYS = new Set<RubricKey>([
  'mua_bao',
  'dia_hinh_dat_da',
  'mat_rung',
  'tac_dong_con_nguoi',
]);

async function evaluateWithGemini(
  answer: string,
  previousHintCount: number
): Promise<EssayEvaluationResult> {
  if (!ai) {
    return evaluateEssayOffline(answer, previousHintCount);
  }

  const systemInstruction = `Bạn là NPC "Hùng" - một bạn học sinh thân thiện, hiểu biết tại tỉnh Lạng Sơn trong trò chơi giáo dục an toàn sạt lở đất.
Hãy chấm câu trả lời tự luận của học sinh cho câu hỏi: "Sao cứ hễ có bão hay mưa lớn là đường đèo ở Lạng Sơn mình lại hay bị sạt lở chia cắt giao thông dữ vậy bạn? Nguyên nhân do đâu thế?"

QUY TẮC CHẤM BẮT BUỘC (4 TRẠNG THÁI):
1. ƯU TIÊN SỐ 1 là "can_goi_y": Nếu học sinh thể hiện chưa biết, không hiểu, hỏi ngược ("không biết", "chưa biết", "ko rõ", "không hiểu", "em chịu", "bó tay", "tại sao vậy", "gợi ý đi", "?", "..."), trả về status = "can_goi_y". Tuyệt đối KHÔNG chấm sai, KHÔNG trừ điểm.
2. Rubric 4 ý chuẩn:
   - mua_bao: Mưa lớn kéo dài sau bão/hội tụ gió làm đất thấm nước bão hòa, nặng lên và mất liên kết (chảy nhão).
   - dia_hinh_dat_da: Địa hình đồi núi dốc cao ở Lạng Sơn và kết cấu đất đá phong hóa yếu dễ trượt.
   - mat_rung: Suy giảm thảm thực vật / mất rừng phòng hộ rễ sâu giữ đất.
   - tac_dong_con_nguoi: Xẻ ta-luy mở đường quá dốc, đào bới chân đồi hoặc tắc rãnh thoát nước.
3. "dung": Học sinh nêu đúng >= 2 ý chuẩn và KHÔNG mắc sai lầm bản chất khoa học.
4. "thieu_y": Học sinh nêu đúng 1 ý chuẩn hoặc nói chung chung (ví dụ "tại trời mưa to nên sạt") và KHÔNG sai bản chất khoa học. Không chấm "sai".
5. "sai": CHỈ dùng khi học sinh khẳng định sai bản chất khoa học (ví dụ: do động đất ngầm, nước biển tràn lên Lạng Sơn, xe máy chạy làm sập núi, băng giá làm đất trượt, ma quỷ/thần linh).

Phản hồi bằng tiếng Việt ngắn gọn (2-3 câu), ấm áp, khích lệ đúng lứa tuổi học sinh.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Câu trả lời của học sinh: """${answer.slice(0, 600)}"""`,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: ['can_goi_y', 'dung', 'thieu_y', 'sai'],
          },
          matchedRubric: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['mua_bao', 'dia_hinh_dat_da', 'mat_rung', 'tac_dong_con_nguoi'],
            },
          },
          title: { type: 'string' },
          positiveNote: { type: 'string' },
          feedback: { type: 'string' },
        },
        required: ['status', 'matchedRubric', 'title', 'feedback'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    return evaluateEssayOffline(answer, previousHintCount);
  }

  const parsed = JSON.parse(text) as {
    status?: string;
    matchedRubric?: string[];
    title?: string;
    positiveNote?: string;
    feedback?: string;
  };

  // Safety guard: never allow uncertainty or non-misconception text to become "sai"
  const norm = normalizeVietnamese(answer);
  if (isUncertaintyInput(answer) || parsed.status === 'can_goi_y') {
    return buildHintResult(previousHintCount, 'gemini');
  }

  const safeMatched = Array.isArray(parsed.matchedRubric)
    ? parsed.matchedRubric.filter((k): k is RubricKey => VALID_RUBRIC_KEYS.has(k as RubricKey))
    : detectRubricMatches(norm);

  const localMatches = detectRubricMatches(norm);
  const mergedMatched = Array.from(new Set<RubricKey>([...safeMatched, ...localMatches]));

  const hasExplicitMisconception = detectMisconception(norm) !== null;
  let status: EssayEvaluationResult['status'] =
    parsed.status === 'dung' ||
    parsed.status === 'thieu_y' ||
    parsed.status === 'sai'
      ? parsed.status
      : 'thieu_y';

  if (status === 'sai' && !hasExplicitMisconception && mergedMatched.length >= 1) {
    status = mergedMatched.length >= 2 ? 'dung' : 'thieu_y';
  }
  if (status !== 'sai' && mergedMatched.length >= 2) {
    status = 'dung';
  }

  if (status === 'dung') {
    return {
      status: 'dung',
      matchedRubric: mergedMatched,
      title: parsed.title || 'Chuẩn xác! Bạn Hùng rất đồng tình với bạn',
      positiveNote: parsed.positiveNote || undefined,
      feedback:
        parsed.feedback ||
        'Hùng gật gù vỗ tay khen ngợi bạn đã giải thích rất khoa học về nguyên nhân sạt lở đường đèo Lạng Sơn!',
      showChips: false,
      canRevealFullExplanation: false,
      canAdvance: true,
      safetyDelta: 0,
      source: 'gemini',
    };
  }

  if (status === 'sai') {
    return {
      status: 'sai',
      matchedRubric: mergedMatched,
      title: parsed.title || 'Cần xem lại một chút về nguyên nhân khoa học',
      feedback:
        parsed.feedback ||
        detectMisconception(norm) ||
        'Nguyên nhân này chưa đúng bản chất khoa học của sạt lở đất miền núi Lạng Sơn.',
      misconceptionNote:
        'Gợi ý: Hãy nghĩ đến mưa bão lớn, địa hình đồi núi dốc, mất rừng phòng hộ và ta-luy/rãnh thoát nước.',
      showChips: true,
      canRevealFullExplanation: previousHintCount >= 1,
      canAdvance: false,
      safetyDelta: -5,
      source: 'gemini',
    };
  }

  return {
    status: 'thieu_y',
    matchedRubric: mergedMatched,
    title: parsed.title || 'Đúng hướng rồi! Bổ sung thêm chút nữa nhé',
    positiveNote: parsed.positiveNote || undefined,
    feedback:
      parsed.feedback ||
      'Bạn đã nhắc được ý đúng, thử bổ sung thêm một nguyên nhân về địa hình dốc, mất rừng hoặc ta-luy/rãnh thoát nước nhé!',
    showChips: true,
    canRevealFullExplanation: previousHintCount >= 1,
    canAdvance: false,
    safetyDelta: 0,
    source: 'gemini',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/evaluate-answer', async (req, res) => {
    try {
      const body = req.body as { answer?: unknown; previousHintCount?: unknown };
      const answer = typeof body?.answer === 'string' ? body.answer.trim() : '';
      const previousHintCount =
        typeof body?.previousHintCount === 'number' && Number.isFinite(body.previousHintCount)
          ? Math.max(0, Math.min(10, Math.floor(body.previousHintCount)))
          : 0;

      if (answer.length === 0) {
        res.status(400).json({ error: 'Vui lòng nhập câu trả lời trước khi gửi cho bạn Hùng.' });
        return;
      }

      if (answer.length > 800) {
        res.status(400).json({ error: 'Câu trả lời quá dài (tối đa 800 ký tự).' });
        return;
      }

      // Priority 1: Handle uncertainty locally & instantly so zero penalty and zero error sound are guaranteed.
      if (isUncertaintyInput(answer)) {
        res.json(buildHintResult(previousHintCount, 'offline'));
        return;
      }

      if (ai) {
        try {
          const timeoutPromise = new Promise<EssayEvaluationResult>((_, reject) =>
            setTimeout(() => reject(new Error('Gemini timeout')), 4000)
          );
          const result = await Promise.race([
            evaluateWithGemini(answer, previousHintCount),
            timeoutPromise,
          ]);
          res.json(result);
          return;
        } catch (err) {
          console.error('Gemini evaluation fallback triggered:', err instanceof Error ? err.message : err);
          res.json(evaluateEssayOffline(answer, previousHintCount));
          return;
        }
      }

      res.json(evaluateEssayOffline(answer, previousHintCount));
    } catch {
      res.status(500).json({ error: 'Không thể chấm câu trả lời lúc này. Vui lòng thử lại.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
