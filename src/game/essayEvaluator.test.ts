import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateEssayOffline,
  isUncertaintyInput,
  normalizeVietnamese,
} from './essayEvaluator';

test('normalizeVietnamese strips diacritics and normalizes d-stroke', () => {
  assert.equal(normalizeVietnamese('Đất đá phong hóa ở Lạng Sơn!'), 'dat da phong hoa o lang son!');
});

test('can_goi_y priority triggers for all uncertainty expressions with zero penalty', () => {
  const uncertainInputs = [
    'không biết',
    'chưa biết',
    'ko rõ',
    'không hiểu',
    'em chịu',
    'tớ chịu',
    'bó tay',
    'tại sao vậy',
    'gợi ý đi',
    '?',
    '...',
  ];

  for (const input of uncertainInputs) {
    assert.equal(isUncertaintyInput(input), true, `Expected uncertainty for "${input}"`);
    const result = evaluateEssayOffline(input, 0);
    assert.equal(result.status, 'can_goi_y', `Expected can_goi_y for "${input}"`);
    assert.equal(result.safetyDelta, 0);
    assert.equal(result.hintLevel, 1);
    assert.equal(result.showChips, false);
    assert.equal(result.canRevealFullExplanation, false);
  }
});

test('can_goi_y escalates to level 2 with chips and reveal button after first hint', () => {
  const level2 = evaluateEssayOffline('không biết đâu', 1);
  assert.equal(level2.status, 'can_goi_y');
  assert.equal(level2.hintLevel, 2);
  assert.equal(level2.showChips, true);
  assert.equal(level2.canRevealFullExplanation, true);
  assert.equal(level2.safetyDelta, 0);
});

test('dung status triggers when answer includes >= 2 valid rubric criteria', () => {
  const res = evaluateEssayOffline(
    'Do mưa lớn kéo dài làm đất ngấm nước nặng và đồi núi dốc cao ở Lạng Sơn dễ trượt',
    0
  );
  assert.equal(res.status, 'dung');
  assert.equal(res.canAdvance, true);
  assert.equal(res.safetyDelta, 0);
  assert.ok(res.matchedRubric.length >= 2);
});

test('thieu_y status triggers for single rubric point or vague rain explanation without red error', () => {
  const res = evaluateEssayOffline('Tại trời mưa to quá nên đất nó sạt xuống', 0);
  assert.equal(res.status, 'thieu_y');
  assert.equal(res.canAdvance, false);
  assert.equal(res.safetyDelta, 0);
  assert.equal(res.showChips, true);
  assert.deepEqual(res.matchedRubric, ['mua_bao']);
});

test('sai status triggers ONLY for explicit scientific misconceptions', () => {
  const misconceptions = [
    'Do động đất ngầm dưới lòng đất gây sạt lở',
    'Do nước biển tràn lên Lạng Sơn làm sập núi',
    'Do xe máy chạy nhiều quá làm sập núi',
    'Do băng giá làm đất trượt xuống đường',
  ];

  for (const input of misconceptions) {
    const res = evaluateEssayOffline(input, 0);
    assert.equal(res.status, 'sai', `Expected sai for "${input}"`);
    assert.equal(res.canAdvance, false);
    assert.ok(res.safetyDelta < 0);
  }
});

test('xẻ ta-luy mở đường và tắc rãnh thoát nước matches human impact rubric', () => {
  const res = evaluateEssayOffline(
    'Vì con người xẻ ta-luy mở đường quá dốc, lại bị tắc rãnh thoát nước và chặt phá rừng phòng hộ',
    0
  );
  assert.equal(res.status, 'dung');
  assert.ok(res.matchedRubric.includes('tac_dong_con_nguoi'));
  assert.ok(res.matchedRubric.includes('mat_rung'));
});
