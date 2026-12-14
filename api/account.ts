import { database, authenticatedUser, checked, endpoint } from '../src/server/database.ts';
import { adminCatalogRow, readCatalog, readCatalogPage, CATALOG_PAGE_SIZE } from '../src/server/catalog.ts';
import { handleCloudStateRequest } from '../src/server/cloudStateHandler.ts';

export type SignupGrade = '10' | '11' | '12' | 'tu_do';

export interface RegistrationProfile {
  fullName: string;
  grade: SignupGrade;
  schoolName: string;
  phone: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\s().-]{8,20}$/;
const OTP_TOKEN_RE = /^\d{6,8}$/;

export function normalizeSignupGrade(raw: unknown): SignupGrade | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === '10' || cleaned === 'lop_10' || cleaned === 'lớp 10' || cleaned === 'grade 10') {
    return '10';
  }
  if (cleaned === '11' || cleaned === 'lop_11' || cleaned === 'lớp 11' || cleaned === 'grade 11') {
    return '11';
  }
  if (cleaned === '12' || cleaned === 'lop_12' || cleaned === 'lớp 12' || cleaned === 'grade 12') {
    return '12';
  }
  if (
    cleaned === 'tu_do' ||
    cleaned === 'thi_sinh_tu_do' ||
    cleaned === 'thí sinh tự do' ||
    cleaned === 'da_tot_nghiep' ||
    cleaned === 'đã tốt nghiệp' ||
    cleaned === 'independent' ||
    cleaned === 'independent candidate'
  ) {
    return 'tu_do';
  }
  return null;
}

function extractProfileInput(body: any): Record<string, unknown> | null {
  if (body?.profile && typeof body.profile === 'object' && !Array.isArray(body.profile)) {
    return body.profile;
  }
  if (
    body &&
    (body.fullName !== undefined ||
      body.grade !== undefined ||
      body.schoolName !== undefined ||
      body.phone !== undefined)
  ) {
    return {
      fullName: body.fullName,
      grade: body.grade,
      schoolName: body.schoolName,
      phone: body.phone,
    };
  }
  return null;
}

export function validateRegistrationProfile(
  raw: Record<string, unknown> | null | undefined,
): { profile?: RegistrationProfile; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Vui lòng điền họ tên và chọn khối lớp để đăng ký.' };
  }
  const fullName = typeof raw.fullName === 'string' ? raw.fullName.trim() : '';
  if (fullName.length < 2 || fullName.length > 120) {
    return { error: 'Vui lòng nhập họ và tên hợp lệ (từ 2 đến 120 ký tự).' };
  }

  const grade = normalizeSignupGrade(raw.grade);
  if (!grade) {
    return { error: 'Vui lòng chọn khối lớp hợp lệ (Lớp 10, Lớp 11, Lớp 12 hoặc Thí sinh tự do).' };
  }

  const schoolName = typeof raw.schoolName === 'string' ? raw.schoolName.trim() : '';
  if (grade !== 'tu_do' && !schoolName) {
    return { error: 'Vui lòng nhập tên trường THPT.' };
  }
  if (schoolName.length > 160) {
    return { error: 'Tên trường tối đa 160 ký tự.' };
  }

  const phone = typeof raw.phone === 'string' ? raw.phone.trim() : '';
  if (phone && !PHONE_RE.test(phone)) {
    return { error: 'Số điện thoại không hợp lệ (8–20 ký tự gồm chữ số và +, -, khoảng trắng).' };
  }

  return {
    profile: {
      fullName,
      grade,
      schoolName,
      phone,
    },
  };
}

let testDbFactory: (() => any) | null = null;

/** Test-only dependency injection hook to verify auth/OTP error handling without touching Supabase. */
export function setAccountDbFactoryForTest(factory: (() => any) | null): void {
  testDbFactory = factory;
}

function getAccountDb() {
  return testDbFactory ? testDbFactory() : database();
}

function isRateLimitError(err: any): boolean {
  if (!err) return false;
  if (err.status === 429) return true;
  const msg = String(err.message || err.code || '').toLowerCase();
  return (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('over_email_send_rate_limit') ||
    msg.includes('email_send_rate_limit') ||
    msg.includes('only request this after')
  );
}

function isEmailProviderRestrictedError(err: any): boolean {
  if (!err) return false;
  const combined = `${err.code || ''} ${err.message || ''}`.toLowerCase();
  return (
    combined.includes('email_address_not_authorized') ||
    combined.includes('email_provider_disabled') ||
    combined.includes('email address cannot be used as it is not authorized') ||
    combined.includes('only be sent to organization members')
  );
}

function isEmailDeliveryError(err: any): boolean {
  if (!err) return false;
  const combined = `${err.code || ''} ${err.message || ''}`.toLowerCase();
  return (
    combined.includes('smtp') ||
    combined.includes('error sending confirmation email') ||
    combined.includes('error sending recovery email') ||
    combined.includes('error sending magic link') ||
    combined.includes('error sending email') ||
    combined.includes('mail server') ||
    combined.includes('email delivery')
  );
}

function isAlreadyConfirmedError(err: any): boolean {
  if (!err) return false;
  const combined = `${err.code || ''} ${err.message || ''}`.toLowerCase();
  return (
    /already\s+(?:been\s+)?confirmed/.test(combined) ||
    combined.includes('email_confirmed') ||
    /already\s+(?:been\s+)?registered/.test(combined) ||
    combined.includes('user_already_exists')
  );
}

function normalizeAuthErrorCode(err: any, codeOverride?: string): string {
  if (codeOverride) return codeOverride;
  if (isRateLimitError(err)) return 'RATE_LIMITED';
  if (isEmailProviderRestrictedError(err)) return 'EMAIL_PROVIDER_RESTRICTED';
  if (isEmailDeliveryError(err)) return 'EMAIL_DELIVERY_FAILED';
  if (isAlreadyConfirmedError(err)) return 'EMAIL_ALREADY_CONFIRMED';
  const rawCode = typeof err?.code === 'string' ? err.code.trim() : '';
  if (/^[a-z0-9_:-]{2,64}$/i.test(rawCode)) return rawCode;
  return 'AUTH_ERROR';
}

/** Logs ONLY allowlisted non-PII diagnostic fields (never raw err.message or recipient emails). */
function logSafeAuthWarning(action: string, err: any, codeOverride?: string) {
  const status = Number(err?.status || err?.statusCode);
  console.warn('[account:auth]', {
    action,
    code: normalizeAuthErrorCode(err, codeOverride),
    status: Number.isFinite(status) && status > 0 ? status : undefined,
  });
}

type AdminUserLookupResult =
  | { status: 'found'; user: any }
  | { status: 'not_found' }
  | { status: 'unavailable' }
  | { status: 'error'; error?: any };

async function findAdminAuthUserByEmail(
  client: any,
  email: string,
): Promise<AdminUserLookupResult> {
  const targetLower = email.trim().toLowerCase();
  if (!targetLower) return { status: 'not_found' };

  const hasGetByEmail = typeof client?.auth?.admin?.getUserByEmail === 'function';
  const hasListUsers = typeof client?.auth?.admin?.listUsers === 'function';
  if (!hasGetByEmail && !hasListUsers) {
    return { status: 'unavailable' };
  }

  try {
    if (hasGetByEmail) {
      const res = await client.auth.admin.getUserByEmail(targetLower);
      if (res?.error) {
        return { status: 'error', error: res.error };
      }
      if (res?.data?.user) {
        return { status: 'found', user: res.data.user };
      }
      return { status: 'not_found' };
    }

    const perPage = 1000;
    const MAX_PAGES = 200;
    let page = 1;
    for (let steps = 0; steps < MAX_PAGES; steps += 1) {
      const usersRes = await client.auth.admin.listUsers({ page, perPage });
      if (usersRes?.error) {
        return { status: 'error', error: usersRes.error };
      }
      const users = Array.isArray(usersRes?.data?.users) ? usersRes.data.users : [];
      const match = users.find(
        (u: any) => typeof u?.email === 'string' && u.email.trim().toLowerCase() === targetLower,
      );
      if (match) {
        return { status: 'found', user: match };
      }

      if (users.length === 0) {
        return { status: 'not_found' };
      }

      const rawNextPage = usersRes?.data?.nextPage;
      if (rawNextPage != null && rawNextPage !== '' && rawNextPage !== 0 && rawNextPage !== false) {
        // @supabase/auth-js truncates 2-digit Link nextPage values (e.g. page 10 -> nextPage: 1);
        // advance monotonically to page + 1 whenever a truthy nextPage is <= current page.
        const nextNum = Number(rawNextPage);
        page = Number.isInteger(nextNum) && nextNum > page ? nextNum : page + 1;
      } else if (users.length >= perPage) {
        page += 1;
      } else {
        return { status: 'not_found' };
      }
    }
    return { status: 'error', error: { code: 'AUTH_LOOKUP_PAGINATION_LIMIT' } };
  } catch (err) {
    return { status: 'error', error: err };
  }
}

const RATE_LIMIT_MESSAGE =
  'Hệ thống gửi email đang tạm quá tải. Vui lòng thử lại sau ít phút hoặc liên hệ quản trị viên.';

const EMAIL_PROVIDER_RESTRICTED_MESSAGE =
  'Hệ thống email xác nhận đang giới hạn địa chỉ nhận (cần cấu hình Custom SMTP trên Supabase hoặc kiểm tra email trong tổ chức).';

const EMAIL_DELIVERY_FAILED_MESSAGE =
  'Máy chủ gửi email xác nhận đang gặp sự cố tạm thời. Vui lòng thử lại sau ít phút hoặc liên hệ quản trị viên.';

const AUTH_LOOKUP_FAILED_MESSAGE =
  'Không thể kiểm tra trạng thái xác nhận email lúc này. Vui lòng thử lại sau ít phút.';

const EMAIL_ALREADY_REGISTERED_MESSAGE =
  'Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.';

const EMAIL_ALREADY_CONFIRMED_MESSAGE =
  'Email này đã được xác nhận trước đó. Vui lòng chuyển sang tab Đăng nhập.';

async function syncRegistrationProfile(
  db: ReturnType<typeof database>,
  user: { id: string; email?: string | null },
  regProfile: RegistrationProfile | null,
) {
  if (!regProfile || !user?.id) return;
  const existing = await db
    .from('profiles')
    .select('data,answers')
    .eq('user_id', user.id)
    .maybeSingle();
  if (existing.error) {
    throw existing.error;
  }
  const prevData =
    existing.data?.data && typeof existing.data.data === 'object' ? existing.data.data : {};
  const now = new Date().toISOString();
  const nextData = {
    ...prevData,
    id: user.id,
    name: regProfile.fullName,
    fullName: regProfile.fullName,
    grade: regProfile.grade,
    schoolName: regProfile.schoolName || '',
    phone: regProfile.phone || '',
    email: user.email || prevData.email || '',
    riasecScores: prevData.riasecScores || { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
    riasecAnswerCount:
      typeof prevData.riasecAnswerCount === 'number' ? prevData.riasecAnswerCount : 0,
    updatedAt: now,
  };
  const upsertRes = await db.from('profiles').upsert({
    user_id: user.id,
    data: nextData,
    answers: existing.data?.answers || {},
    updated_at: now,
  });
  if (upsertRes.error) {
    throw upsertRes.error;
  }
}

export default endpoint(async (req, res) => {
  const action = req.query?.action || 'me';
  if (action === 'cloud-state') {
    return handleCloudStateRequest(req, res);
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

  if (action === 'delete') {
    if (req.method !== 'POST' && req.method !== 'DELETE') return res.status(405).end();
    const user = await authenticatedUser(req);
    if (req.method === 'POST' && body?.confirm !== true) {
      return res
        .status(400)
        .json({ success: false, message: 'Vui lòng xác nhận xóa tài khoản (confirm: true).' });
    }
    const db = database();
    // Clean up non-cascading foreign keys on credit_grants before deleting auth.users row
    // (profiles, user_roles, survey_quotas, survey_attempts, enterprise_registrations, eie_registrations, cloud_workspaces, lab_completions, roleplay_attempts all cascade).
    checked(await db.from('cloud_workspaces').delete().eq('user_id', user.id));
    checked(await db.from('lab_completions').delete().eq('user_id', user.id));
    checked(await db.from('roleplay_attempts').delete().eq('user_id', user.id));
    checked(await db.from('credit_grants').delete().eq('user_id', user.id));
    const adminGrants = checked(
      await db.from('credit_grants').select('id').eq('admin_id', user.id).limit(1),
    );
    if (Array.isArray(adminGrants) && adminGrants.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'ADMIN_AUDIT_RECORDS_EXIST',
        message:
          'Tài khoản quản trị viên này đang gắn với nhật ký cấp tín chỉ hệ thống. Vui lòng liên hệ jenniferha311@gmail.com để được hỗ trợ chuyển giao và xóa tài khoản an toàn.',
      });
    }
    const del = await db.auth.admin.deleteUser(user.id);
    if (del.error) {
      console.error('[account:delete]', { message: del.error.message });
      return res.status(500).json({
        success: false,
        code: 'ACCOUNT_DELETE_FAILED',
        message:
          'Không thể xóa tài khoản lúc này. Vui lòng thử lại sau hoặc gửi email tới jenniferha311@gmail.com để được hỗ trợ.',
      });
    }
    return res.status(200).json({
      success: true,
      message: 'Tài khoản và toàn bộ dữ liệu liên quan đã được xóa vĩnh viễn.',
    });
  }

  if (action === 'verify-otp') {
    if (req.method !== 'POST') return res.status(405).end();
    const cleanEmail = typeof body.email === 'string' ? body.email.trim() : '';
    const cleanToken = typeof body.token === 'string' ? body.token.trim() : '';
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Địa chỉ email không hợp lệ.' });
    }
    if (!OTP_TOKEN_RE.test(cleanToken)) {
      return res.status(400).json({
        success: false,
        message: 'Mã xác nhận phải gồm 6 đến 8 chữ số.',
      });
    }
    const client = getAccountDb();
    const result: any = await client.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'signup',
    });
    if (result.error || !result.data?.session || !result.data?.user) {
      if (isRateLimitError(result.error)) {
        return res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          message: RATE_LIMIT_MESSAGE,
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Mã xác nhận không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại hoặc gửi lại mã.',
      });
    }

    const fromBody = validateRegistrationProfile(extractProfileInput(body));
    const fromMeta = validateRegistrationProfile(
      result.data.user.user_metadata as Record<string, unknown> | undefined,
    );
    const regProfile = fromBody.profile || fromMeta.profile || null;
    if (regProfile) {
      try {
        await syncRegistrationProfile(client, result.data.user, regProfile);
      } catch (err) {
        console.error('[account:verify-otp:profile-sync]', err);
      }
    }

    return res.json({
      success: true,
      session: result.data.session,
      user: {
        id: result.data.user.id,
        email: result.data.user.email,
      },
    });
  }

  if (action === 'resend-otp') {
    if (req.method !== 'POST') return res.status(405).end();
    const cleanEmail = typeof body.email === 'string' ? body.email.trim() : '';
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập địa chỉ email hợp lệ để gửi lại mã xác nhận.',
      });
    }
    const client = getAccountDb();
    // Supabase Auth resend() silently returns 200 {} with ZERO email sent for already-confirmed users.
    // Check confirmed status via paginated admin lookup so confirmed accounts get honest 409 guidance,
    // and never silently fall through to 200 if the admin lookup itself fails.
    const adminLookup = await findAdminAuthUserByEmail(client, cleanEmail);
    if (adminLookup.status === 'error') {
      logSafeAuthWarning('resend-otp', adminLookup.error, 'AUTH_LOOKUP_FAILED');
      return res.status(503).json({
        success: false,
        code: 'AUTH_LOOKUP_FAILED',
        message: AUTH_LOOKUP_FAILED_MESSAGE,
      });
    }
    if (
      adminLookup.status === 'found' &&
      (adminLookup.user?.email_confirmed_at || adminLookup.user?.confirmed_at)
    ) {
      logSafeAuthWarning('resend-otp', null, 'EMAIL_ALREADY_CONFIRMED');
      return res.status(409).json({
        success: false,
        code: 'EMAIL_ALREADY_CONFIRMED',
        message: EMAIL_ALREADY_CONFIRMED_MESSAGE,
      });
    }

    const result: any = await client.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });
    if (result.error) {
      logSafeAuthWarning('resend-otp', result.error);
      if (isRateLimitError(result.error)) {
        return res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          message: RATE_LIMIT_MESSAGE,
        });
      }
      if (isEmailProviderRestrictedError(result.error)) {
        return res.status(503).json({
          success: false,
          code: 'EMAIL_PROVIDER_RESTRICTED',
          message: EMAIL_PROVIDER_RESTRICTED_MESSAGE,
        });
      }
      if (isEmailDeliveryError(result.error)) {
        return res.status(503).json({
          success: false,
          code: 'EMAIL_DELIVERY_FAILED',
          message: EMAIL_DELIVERY_FAILED_MESSAGE,
        });
      }
      if (isAlreadyConfirmedError(result.error)) {
        return res.status(409).json({
          success: false,
          code: 'EMAIL_ALREADY_CONFIRMED',
          message: EMAIL_ALREADY_CONFIRMED_MESSAGE,
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Không thể gửi lại mã xác nhận lúc này. Vui lòng thử lại sau.',
      });
    }
    return res.json({
      success: true,
      message: 'Đã gửi lại mã xác nhận tới email của bạn.',
    });
  }

  if (['login', 'signup', 'refresh'].includes(action)) {
    if (req.method !== 'POST') return res.status(405).end();

    if (action === 'refresh') {
      const client = getAccountDb();
      const result: any = await client.auth.refreshSession({
        refresh_token: body.refreshToken,
      });
      if (result.error) {
        return res.status(400).json({
          success: false,
          message: 'Không thể làm mới phiên đăng nhập. Vui lòng đăng nhập lại.',
        });
      }
      return res.json({
        success: true,
        session: result.data.session,
      });
    }

    const cleanEmail = typeof body.email === 'string' ? body.email.trim() : '';
    if (
      !EMAIL_RE.test(cleanEmail) ||
      typeof body.password !== 'string' ||
      body.password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email hoặc mật khẩu không hợp lệ (tối thiểu 8 ký tự).',
      });
    }

    if (action === 'login') {
      const client = getAccountDb();
      const result: any = await client.auth.signInWithPassword({
        email: cleanEmail,
        password: body.password,
      });
      if (result.error) {
        return res.status(400).json({
          success: false,
          message: 'Email hoặc mật khẩu không đúng.',
        });
      }
      return res.json({
        success: true,
        session: result.data.session,
      });
    }

    // action === 'signup'
    const parsedProfile = validateRegistrationProfile(extractProfileInput(body));
    if (parsedProfile.error || !parsedProfile.profile) {
      return res.status(400).json({
        success: false,
        message: parsedProfile.error || 'Thông tin đăng ký chưa hợp lệ.',
      });
    }
    const regProfile = parsedProfile.profile;

    const client = getAccountDb();
    const result: any = await client.auth.signUp({
      email: cleanEmail,
      password: body.password,
      options: {
        data: regProfile,
      },
    });
    if (result.error) {
      logSafeAuthWarning('signup', result.error);
      if (isRateLimitError(result.error)) {
        return res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          message: RATE_LIMIT_MESSAGE,
        });
      }
      if (isEmailProviderRestrictedError(result.error)) {
        return res.status(503).json({
          success: false,
          code: 'EMAIL_PROVIDER_RESTRICTED',
          message: EMAIL_PROVIDER_RESTRICTED_MESSAGE,
        });
      }
      if (isEmailDeliveryError(result.error)) {
        return res.status(503).json({
          success: false,
          code: 'EMAIL_DELIVERY_FAILED',
          message: EMAIL_DELIVERY_FAILED_MESSAGE,
        });
      }
      const errMsg = String(result.error.message || '');
      if (/already\s+(?:been\s+)?registered/i.test(errMsg) || result.error.code === 'user_already_exists') {
        return res.status(409).json({
          success: false,
          code: 'EMAIL_ALREADY_REGISTERED',
          message: EMAIL_ALREADY_REGISTERED_MESSAGE,
        });
      }
      return res.status(400).json({
        success: false,
        message: 'Không thể xử lý đăng ký. Hãy kiểm tra thông tin hoặc thử lại sau.',
      });
    }

    // Supabase Auth returns error: null, session: null, and user.identities: [] without sending
    // any email when signing up with an already-registered email address (anti-enumeration behavior).
    if (Array.isArray(result.data?.user?.identities) && result.data.user.identities.length === 0) {
      logSafeAuthWarning('signup', null, 'EMAIL_ALREADY_REGISTERED');
      return res.status(409).json({
        success: false,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: EMAIL_ALREADY_REGISTERED_MESSAGE,
      });
    }

    if (result.data?.session && result.data?.user) {
      try {
        await syncRegistrationProfile(client, result.data.user, regProfile);
      } catch (err) {
        console.error('[account:signup:profile-sync]', err);
      }
    }

    const requiresOtp = !result.data?.session;
    return res.json({
      success: true,
      session: result.data?.session || null,
      requiresOtp,
      email: cleanEmail,
      message: requiresOtp
        ? 'Đã gửi mã xác nhận 6 chữ số tới email của bạn. Vui lòng kiểm tra hộp thư (kể cả mục Spam).'
        : undefined,
    });
  }

  const db = database();
  if (action === 'catalog' && req.method === 'GET') {
    if (req.query?.page !== undefined) {
      const page = Number(req.query.page);
      if (!Number.isSafeInteger(page) || page < 0) {
        return res.status(400).json({ success: false, message: 'Trang dữ liệu không hợp lệ.' });
      }
      const { rows, totalRecords } = await readCatalogPage(page, db);
      const batches =
        page === 0 ? checked(await db.from('enterprise_batches').select('*')) : [];
      res.setHeader(
        'Cache-Control',
        'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
      );
      return res.json({
        success: true,
        page,
        pageSize: CATALOG_PAGE_SIZE,
        totalRecords,
        data: [
          ...rows,
          ...batches.map((b: any) => ({
            kind: 'enterprise_batches',
            id: b.id,
            data: { ...b.data, registeredSlots: b.registered_slots },
          })),
        ],
      });
    }
    const rows = await readCatalog(undefined, db);
    const batches = checked(await db.from('enterprise_batches').select('*'));
    return res.json({
      success: true,
      data: [
        ...rows,
        ...batches.map((b: any) => ({
          kind: 'enterprise_batches',
          id: b.id,
          data: { ...b.data, registeredSlots: b.registered_slots },
        })),
      ],
    });
  }
  if (action === 'admin') {
    await authenticatedUser(req, true);
    if (req.method === 'GET') {
      const [users, grants] = await Promise.all([
        db.auth.admin.listUsers({ perPage: 1000 }),
        db.from('credit_grants').select('*').order('created_at', { ascending: false }).limit(100),
      ]);
      if (users.error || grants.error) throw new Error('Database error');
      return res.json({
        success: true,
        users: users.data.users.map((u) => ({ id: u.id, email: u.email })),
        grants: grants.data,
      });
    }
  }
  if (action === 'catalog' && req.method === 'PUT') {
    await authenticatedUser(req, true);
    if (
      typeof body.kind !== 'string' ||
      typeof body.id !== 'string' ||
      !body.data ||
      body.data.id !== body.id
    ) {
      return res.status(400).json({ success: false, message: 'Dữ liệu danh mục không hợp lệ.' });
    }
    if (body.kind === 'enterprise_batches') {
      const d = body.data;
      if (
        !/^2027-\d{2}-\d{2}$/.test(d.scheduleDate) ||
        !/^2027-\d{2}-\d{2}$/.test(d.deadlineDate) ||
        d.deadlineDate > d.scheduleDate ||
        !Number.isInteger(d.totalSlots) ||
        d.totalSlots < 1 ||
        !['DANG_MO', 'SAP_MO', 'HET_CHO', 'DA_HOAN_THANH'].includes(d.status)
      ) {
        return res
          .status(400)
          .json({ success: false, message: 'Lịch năm 2027 hoặc số chỗ không hợp lệ.' });
      }
      checked(await db.from('enterprise_batches').update({ data: d }).eq('id', body.id));
    } else {
      checked(await db.from('catalog').upsert(adminCatalogRow(body.kind, body.id, body.data)));
    }
    return res.json({ success: true });
  }
  const user = await authenticatedUser(req);
  if (action === 'me' && req.method === 'GET') {
    return res.json({ success: true, user: { id: user.id, email: user.email, role: user.role } });
  }
  if (action === 'profile') {
    if (req.method === 'GET') {
      return res.json({
        success: true,
        data: checked(
          await db.from('profiles').select('data,answers').eq('user_id', user.id).maybeSingle(),
        ),
      });
    }
    if (req.method === 'PUT') {
      if (!body.profile || typeof body.profile !== 'object') {
        return res.status(400).json({ success: false });
      }
      // Only accepted server-side attempts can authorize recommendation results.
      const latest = checked(
        await db
          .from('survey_attempts')
          .select('scores')
          .eq('user_id', user.id)
          .order('attempt_number', { ascending: false })
          .limit(1),
      );
      const profile = {
        ...body.profile,
        id: user.id,
        riasecScores: latest[0]?.scores || { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
        riasecAnswerCount: latest.length ? 24 : 0,
      };
      checked(
        await db.from('profiles').upsert({
          user_id: user.id,
          data: profile,
          answers: body.answers || {},
          updated_at: new Date().toISOString(),
        }),
      );
      return res.json({ success: true });
    }
  }
  return res.status(405).end();
});
