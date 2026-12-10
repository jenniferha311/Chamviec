import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import {
  buildLumiSystemPrompt,
  handleCoach,
  sanitizeProgress,
  sanitizeStudentContext,
  toPlainText,
} from '../src/server/ChamViecCoach.mjs';

test('ChamViecCoach is server-only and ChamAiChatbot renders plain text without HTML injection', () => {
  const chatbotSrc = readFileSync(new URL('../src/components/ChamAiChatbot.tsx', import.meta.url), 'utf8');
  assert.equal(chatbotSrc.includes('ChamViecCoach'), false);
  assert.equal(chatbotSrc.includes('dangerouslySetInnerHTML'), false);
  assert.equal(chatbotSrc.includes('innerHTML'), false);
  assert.equal(chatbotSrc.includes('GEMINI_API_KEY'), false);
});

test('Lumi mascot asset exists and system prompt includes persona, 5 steps, pricing, and AI role boundary', () => {
  const mascotPath = new URL('../public/avatar-lumi.webp', import.meta.url);
  assert.equal(existsSync(mascotPath), true);
  const mascotBuf = readFileSync(mascotPath);
  assert.ok(mascotBuf.length > 1000);
  assert.equal(mascotBuf.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(mascotBuf.subarray(8, 12).toString('ascii'), 'WEBP');

  const prompt = buildLumiSystemPrompt({
    grade: 'lop_12',
    hasRiasec: true,
    riasecSummary: 'I (Nghiên cứu): 18, R (Kỹ thuật): 14',
    interestedCareers: ['Kỹ sư phần mềm'],
    completedSimulationsCount: 1,
    roadmapSummary: 'Thử 1 tình huống',
    englishProgress: 'Đang luyện tập',
    targetCombinations: ['A00', 'A01'],
  });
  assert.ok(prompt.includes('LUMI'));
  assert.ok(prompt.includes('không thay thế chuyên viên hướng nghiệp và không quyết định thay học sinh'));
  assert.ok(prompt.includes('199.000đ/năm'));
  assert.ok(prompt.includes('500.000đ/lượt'));
  assert.ok(prompt.includes('RIASEC'));
  assert.ok(prompt.includes('Lớp 12'));
});

test('full trial flow: Điều phối vận hành -> Chăm sóc khách hàng -> compare -> visit -> ask -> missing Gemini fallback', async () => {
  const startRes = await handleCoach({
    action: 'start',
    studentContext: { grade: 'lop_11', hasRiasec: false },
  });
  const startBody = startRes.body as any;
  assert.equal(startRes.status, 200);
  assert.equal(startBody.ok, true);
  assert.equal(startBody.mode, 'rules');
  assert.match(startBody.message, /Lumi/);
  assert.match(startBody.message, /không thay thế chuyên viên hướng nghiệp/);
  assert.ok(startBody.options.careers.some((c: any) => c.id === 'dieu-phoi-van-hanh' && c.title === 'Điều phối vận hành'));
  assert.ok(startBody.options.careers.some((c: any) => c.id === 'cham-soc-khach-hang' && c.title === 'Chăm sóc khách hàng'));

  const intake1 = await handleCoach({
    action: 'intake',
    careerId: 'dieu-phoi-van-hanh',
    motiveIndex: 0,
    barrierIndex: 1,
    useGemini: false,
  });
  assert.equal(intake1.status, 200);
  assert.equal(intake1.body.mode, 'rules');

  const task1 = await handleCoach({ action: 'task', careerId: 'dieu-phoi-van-hanh' });
  const task1Body = task1.body as any;
  assert.equal(task1.status, 200);
  assert.equal(task1Body.simulationTag, 'Tình huống mô phỏng');
  assert.equal(task1Body.choices.length, 3);
  assert.ok(task1Body.options.feelings.length >= 3);

  const submit1 = await handleCoach({
    action: 'submit',
    careerId: 'dieu-phoi-van-hanh',
    choiceIndex: 0,
    reflectionIndex: 0,
    progress: intake1.body.progress,
  });
  const submit1Body = submit1.body as any;
  assert.equal(submit1.status, 200);
  assert.equal(submit1Body.completedCount, 1);
  assert.equal(submit1Body.canCompare, false);
  assert.ok(submit1Body.suggestedNextCareers.some((c: any) => c.id === 'cham-soc-khach-hang'));

  const intake2 = await handleCoach({
    action: 'intake',
    careerId: 'cham-soc-khach-hang',
    motiveIndex: 1,
    barrierIndex: 0,
    progress: submit1Body.progress,
  });
  assert.equal(intake2.status, 200);

  const task2 = await handleCoach({ action: 'task', careerId: 'cham-soc-khach-hang' });
  assert.equal(task2.status, 200);

  const submit2 = await handleCoach({
    action: 'submit',
    careerId: 'cham-soc-khach-hang',
    choiceIndex: 0,
    reflectionIndex: 1,
    progress: intake2.body.progress,
  });
  const submit2Body = submit2.body as any;
  assert.equal(submit2.status, 200);
  assert.equal(submit2Body.completedCount, 2);
  assert.equal(submit2Body.canCompare, true);

  // Simulate missing GEMINI_API_KEY even when useGemini: true
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    const compareRes = await handleCoach({
      action: 'compare',
      progress: submit2Body.progress,
      useGemini: true,
    });
    const compareBody = compareRes.body as any;
    assert.equal(compareRes.status, 200);
    assert.equal(compareBody.mode, 'rules');
    assert.equal(compareBody.fallbackReason, 'MISSING_GEMINI_KEY');
    assert.equal(compareBody.cards.length, 2);

    const askCutoff = await handleCoach({
      action: 'ask',
      question: 'Điểm chuẩn ngành Công nghệ thông tin trường Đại học Công nghệ ĐHQGHN năm 2024 là bao nhiêu?',
      progress: submit2Body.progress,
      useGemini: true,
    });
    assert.equal(askCutoff.status, 200);
    assert.equal(askCutoff.body.mode, 'rules');
    assert.match(askCutoff.body.message, /27\.8/);

    const askUnknownCutoff = await handleCoach({
      action: 'ask',
      question: 'Điểm chuẩn ngành Thuật giả kim Trường XYZ năm 2026 lấy bao nhiêu điểm?',
      progress: submit2Body.progress,
      useGemini: false,
    });
    assert.equal(askUnknownCutoff.status, 200);
    assert.match(askUnknownCutoff.body.message, /chưa có bản ghi khớp/);

    const askPricing = await handleCoach({
      action: 'ask',
      question: 'Giá gói nâng cao và vé trải nghiệm doanh nghiệp bao nhiêu?',
      progress: submit2Body.progress,
      useGemini: false,
    });
    assert.equal(askPricing.status, 200);
    assert.match(askPricing.body.message, /199\.000đ\/năm/);
    assert.match(askPricing.body.message, /500\.000đ\/lượt/);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
  }

  const visitRes = await handleCoach({
    action: 'visit',
    careerId: 'dieu-phoi-van-hanh',
    progress: submit2Body.progress,
  });
  const visitBody = visitRes.body as any;
  assert.equal(visitRes.status, 200);
  assert.ok(visitBody.questions.length >= 3);
  assert.equal(visitBody.canOpenEnterpriseTab, true);
});

test('validation, plain text stripping, and PII-free progress & studentContext sanitization', async () => {
  const longAsk = await handleCoach({ action: 'ask', question: 'a'.repeat(501) });
  assert.equal(longAsk.status, 400);

  const sanitized = sanitizeProgress({
    fullName: 'Nguyen Van A',
    phone: '0912345678',
    address: 'Ha Noi',
    question: 'free text',
    completedCareers: [
      { careerId: 'dieu-phoi-van-hanh', choiceIndex: 0, reflectionIndex: 0, phone: '0999' },
    ],
  });
  assert.equal('fullName' in sanitized, false);
  assert.equal('phone' in sanitized, false);
  assert.equal('address' in sanitized, false);
  assert.equal('question' in sanitized, false);
  assert.equal('phone' in sanitized.completedCareers[0], false);

  const cleanCtx = sanitizeStudentContext({
    fullName: 'Le Thi B',
    ho_ten: 'Le Thi B',
    phone: '0900000000',
    email: 'b@example.com',
    grade: 'lop_10',
    hasRiasec: true,
    riasecSummary: '<b>R (Kỹ thuật): 15</b>',
  });
  assert.equal('fullName' in cleanCtx, false);
  assert.equal('ho_ten' in cleanCtx, false);
  assert.equal('phone' in cleanCtx, false);
  assert.equal('email' in cleanCtx, false);
  assert.equal(cleanCtx.grade, 'lop_10');
  assert.equal(cleanCtx.riasecSummary, 'R (Kỹ thuật): 15');

  assert.equal(toPlainText('<script>alert(1)</script><b>Xin chào</b>'), 'alert(1)Xin chào');
});

test('UI enforces LUMI branding, role disclaimer, default-off Gemini toggle, and device journal clear button', () => {
  const chatbotSrc = readFileSync(new URL('../src/components/ChamAiChatbot.tsx', import.meta.url), 'utf8');
  assert.ok(chatbotSrc.includes('useState(false)'));
  assert.ok(chatbotSrc.includes('Dùng Gemini để tư vấn'));
  assert.ok(chatbotSrc.includes('Tư vấn theo kịch bản'));
  assert.ok(chatbotSrc.includes('Xóa nhật ký trên thiết bị này'));
  assert.ok(chatbotSrc.includes('Tình huống mô phỏng'));
  assert.ok(chatbotSrc.includes('/avatar-lumi.webp'));
  assert.ok(chatbotSrc.includes('LUMI — Chuyên gia hướng nghiệp đom đóm'));
  assert.ok(chatbotSrc.includes('Lumi là trợ lý AI hỗ trợ gợi mở và cung cấp thông tin, không thay thế chuyên viên hướng nghiệp và không quyết định thay học sinh.'));

  const appSrc = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.ok(appSrc.includes('Đom đóm LUMI'));
  assert.ok(appSrc.includes('/avatar-lumi.webp'));
  assert.equal(appSrc.includes('CHẠM AI'), false);

  const navbarSrc = readFileSync(new URL('../src/components/Navbar.tsx', import.meta.url), 'utf8');
  assert.ok(navbarSrc.includes('Đom đóm LUMI'));
  assert.ok(navbarSrc.includes('/avatar-lumi.webp'));
  assert.equal(navbarSrc.includes('Hỏi CHẠM AI'), false);
});
