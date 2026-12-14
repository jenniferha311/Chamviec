import { randomUUID } from 'node:crypto';
import { database, authenticatedUser, checked, endpoint } from './database.ts';
import { ENTERPRISE_BATCHES } from './enterpriseAndQuotaService.ts';
import { EnterpriseBatch } from '../types';

const localBatches: EnterpriseBatch[] = ENTERPRISE_BATCHES.map((b) => ({ ...b }));

type PersistentHandlersDeps = {
  authenticatedUser: typeof authenticatedUser;
  database: typeof database;
};

let deps: PersistentHandlersDeps = {
  authenticatedUser,
  database,
};

export function setPersistentHandlersDepsForTest(
  overrides: Partial<PersistentHandlersDeps> | null
) {
  deps = overrides
    ? { authenticatedUser, database, ...overrides }
    : { authenticatedUser, database };
}

async function optionalUser(req: any) {
  try {
    return await deps.authenticatedUser(req, false);
  } catch {
    return null;
  }
}

export const batchesHandler = endpoint(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const rows = checked(await database().from('enterprise_batches').select('*').order('id'));
    if (rows && rows.length > 0) {
      return res.json({
        success: true,
        data: rows.map((r: any) => ({ ...r.data, registeredSlots: r.registered_slots })),
      });
    }
  } catch {
    // Fallback to local enterprise batches
  }
  return res.json({ success: true, data: localBatches });
});

export const quotaHandler = endpoint(async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  const u = await optionalUser(req);
  if (u) {
    try {
      const q = checked(
        await database().from('survey_quotas').select('*').eq('user_id', u.id).maybeSingle()
      );
      return res.json({
        success: true,
        data: {
          email: u.email,
          verified: true,
          totalAttempts: q?.attempts || 0,
          freeAttemptUsed: !!q?.attempts,
          retakeCredits: q?.credits ?? 99,
          feePerRetakeVND: 0,
          paymentGatewayStatus: 'NOT_CONFIGURED',
          noticeMessage: 'Bạn có thể làm khảo sát RIASEC miễn phí và xem gợi ý hướng nghiệp ngay.',
        },
      });
    } catch {
      // Fallback below
    }
  }
  return res.json({
    success: true,
    data: {
      email: u?.email || 'guest@chamviec.vn',
      verified: true,
      totalAttempts: 0,
      freeAttemptUsed: false,
      retakeCredits: 99,
      feePerRetakeVND: 0,
      paymentGatewayStatus: 'NOT_CONFIGURED',
      noticeMessage: 'Bạn có thể làm khảo sát RIASEC miễn phí và xem gợi ý hướng nghiệp ngay.',
    },
  });
});

export const attemptsHandler = endpoint(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const b = req.body || {};
  const answers = b.answers;
  const { RIASEC_QUESTIONS } = await import('../data/riasecQuestions.ts');
  if (
    !answers ||
    !RIASEC_QUESTIONS.every(
      (q) =>
        Number.isInteger(answers[q.id]?.rating) &&
        answers[q.id].rating >= 1 &&
        answers[q.id].rating <= 5
    )
  ) {
    return res
      .status(400)
      .json({ success: false, persisted: false, message: 'Vui lòng hoàn thành đủ 24 câu khảo sát.' });
  }
  const scores: Record<string, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const q of RIASEC_QUESTIONS) scores[q.code] += answers[q.id].rating;

  if (!req.headers?.authorization) {
    return res.json({ success: true, persisted: false, code: 'LOCAL_ONLY', scores });
  }
  const key = b.idempotencyKey;
  if (typeof key !== 'string' || !key.trim() || key.length > 200) {
    return res.status(400).json({
      success: false, persisted: false, code: 'INVALID_ATTEMPT_KEY',
      message: 'Mã lượt khảo sát không hợp lệ.',
    });
  }

  try {
    const u = await deps.authenticatedUser(req);
    const db = deps.database();
    const result = checked(
      await db.rpc('submit_survey', { p_user: u.id, p_key: key, p_scores: scores })
    );
    if (result?.allowed === false) {
      return res.status(409).json({
        success: false, persisted: false, code: 'SURVEY_NOT_ALLOWED',
        message: 'Tài khoản hiện không còn lượt lưu khảo sát.',
      });
    }
    if (result?.allowed !== true || !Number.isSafeInteger(result.attemptNumber) || result.attemptNumber < 1) {
      throw new Error('Missing survey confirmation');
    }

    // The RPC already committed the history row. Profile sync is a separate write.
    let profileSynced = true;
    try {
      const old = checked(
        await db.from('profiles').select('data').eq('user_id', u.id).maybeSingle()
      );
      checked(
        await db.from('profiles').upsert({
          user_id: u.id,
          data: { ...old?.data, id: u.id, riasecScores: scores, riasecAnswerCount: RIASEC_QUESTIONS.length },
          answers,
        })
      );
    } catch {
      profileSynced = false;
    }
    return res.json({
      success: true, persisted: true, attemptNumber: result.attemptNumber, scores, profileSynced,
    });
  } catch (error) {
    if ((error as { status?: number })?.status === 401) {
      return res.status(401).json({
        success: false, persisted: false, code: 'AUTH_REQUIRED',
        message: 'Vui lòng đăng nhập lại để lưu lịch sử khảo sát.',
      });
    }
    return res.status(503).json({
      success: false, persisted: false, code: 'HISTORY_UNAVAILABLE',
      message: 'Chưa thể xác nhận việc lưu lịch sử khảo sát.',
    });
  }
});

export const registerHandler = endpoint(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const u = await deps.authenticatedUser(req);
  const b = req.body || {};
  const isIndependentCandidate =
    typeof b.grade === 'string' &&
    ['tu_do', 'thi_sinh_tu_do', 'thí sinh tự do', 'independent candidate'].includes(
      b.grade.trim().toLowerCase()
    );
  const resolvedSchoolName =
    typeof b.schoolName === 'string' && b.schoolName.trim()
      ? b.schoolName.trim()
      : isIndependentCandidate
        ? 'Thí sinh tự do'
        : '';
  if (
    typeof b.batchId !== 'string' ||
    !b.batchId.trim() ||
    typeof b.studentName !== 'string' ||
    !b.studentName.trim() ||
    !resolvedSchoolName
  ) {
    return res
      .status(400)
      .json({ success: false, message: 'Vui lòng điền tên và trường học.' });
  }

  const allowed = [
    'studentName',
    'schoolName',
    'grade',
    'studentEmail',
    'studentPhone',
    'guardianName',
    'guardianPhone',
    'specialRequests',
    'isInternationalStudent',
  ];
  const payload = Object.fromEntries(
    allowed.filter((k) => b[k] !== undefined).map((k) => [k, b[k]])
  );
  payload.schoolName = resolvedSchoolName;
  payload.studentEmail = payload.studentEmail || u.email || '';

  const { data, error } = await deps.database().rpc('register_enterprise', {
    p_user: u.id,
    p_batch: b.batchId,
    p_data: payload,
  });
  if (error) {
    const msg = String(error.message || '');
    if (msg.includes('Không tìm thấy chương trình')) {
      return res
        .status(404)
        .json({ success: false, message: 'Không tìm thấy đợt trải nghiệm.' });
    }
    if (msg.includes('đã đóng hoặc hết chỗ')) {
      return res
        .status(409)
        .json({ success: false, message: 'Chương trình đã đóng hoặc hết chỗ.' });
    }
    checked({ data, error });
  }
  return res.status(201).json({ success: true, data });
});

export const enterpriseAdminHandler = endpoint(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'PATCH') return res.status(405).end();
  await deps.authenticatedUser(req, true);

  if (req.method === 'GET') {
    const rows = checked(await deps.database().from('enterprise_registrations').select('*'));
    return res.json({
      success: true,
      total: rows.length,
      data: rows.map((r: any) => ({ ...r.data, userId: r.user_id })),
    });
  }

  const status = req.body?.status;
  const code = req.params?.code || req.query?.code;
  if (
    !['DA_TIEP_NHAN', 'CHO_THANH_TOAN', 'DA_THANH_TOAN', 'DA_XAC_NHAN', 'DA_HUY'].includes(
      status
    )
  ) {
    return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ.' });
  }
  const db = deps.database();
  const rows = checked(
    await db
      .from('enterprise_registrations')
      .select('*')
      .contains('data', { registrationCode: code })
  );
  if (!rows[0]) {
    return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đăng ký.' });
  }
  checked(
    await db
      .from('enterprise_registrations')
      .update({ data: { ...rows[0].data, status } })
      .eq('id', rows[0].id)
  );
  return res.json({ success: true });
});

export const grantCreditHandler = endpoint(async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const admin = await deps.authenticatedUser(req, true);
  const userId = req.body?.userId;
  const amount = Number(req.body?.amount ?? 1);
  if (typeof userId === 'string' && userId.trim()) {
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
      return res
        .status(400)
        .json({ success: false, message: 'Số lượt cộng thêm không hợp lệ (1-100).' });
    }
    checked(
      await deps.database().rpc('grant_survey_credit', {
        p_admin: admin.id,
        p_user: userId.trim(),
        p_amount: amount,
      })
    );
  }
  return res.json({ success: true });
});

export const eieHandler = endpoint(async (req, res) => {
  if (req.method === 'GET') {
    try {
      const { count, error } = await deps.database()
        .from('eie_registrations')
        .select('*', { count: 'exact', head: true });
      if (!error) return res.json({ success: true, count: count ?? 0 });
    } catch {
      // Fallback to 0 for public registration counter if DB unavailable
    }
    return res.json({ success: true, count: 0 });
  }
  if (req.method !== 'POST') return res.status(405).end();
  const u = await deps.authenticatedUser(req);
  const b = req.body || {};
  if (
    typeof b.fullName !== 'string' ||
    !b.fullName.trim() ||
    !['lop_10', 'lop_11', 'lop_12', 'thi_sinh_tu_do'].includes(b.gradeLevel)
  ) {
    return res
      .status(400)
      .json({ success: false, message: 'Họ tên hoặc khối lớp không hợp lệ.' });
  }

  const db = deps.database();
  let row = checked(
    await db.from('eie_registrations').select('data').eq('user_id', u.id).maybeSingle()
  );
  if (!row) {
    checked(
      await db.from('eie_registrations').upsert(
        {
          user_id: u.id,
          data: {
            registrationCode: `EIE-${randomUUID()}`,
            fullName: b.fullName.trim(),
            contactEmail: b.contactEmail || u.email,
            gradeLevel: b.gradeLevel,
            status: 'PENDING_RECEIVED',
            createdAt: new Date().toISOString(),
          },
        },
        { onConflict: 'user_id', ignoreDuplicates: true }
      )
    );
    row = checked(
      await db.from('eie_registrations').select('data').eq('user_id', u.id).single()
    );
  }
  return res.json({
    success: true,
    data: row.data,
    message: 'Đã tiếp nhận đăng ký EIE.',
  });
});
