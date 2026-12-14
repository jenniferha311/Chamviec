import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RIASEC_QUESTIONS } from '../src/data/riasecQuestions.ts';
import { attemptsHandler, setPersistentHandlersDepsForTest } from '../src/server/persistentHandlers.ts';

const answers = Object.fromEntries(RIASEC_QUESTIONS.map(q => [q.id, { rating: 3, hasTried: true }]));
const scores = { R: 12, I: 12, A: 12, S: 12, E: 12, C: 12 };

async function submit(result: unknown, options: {
  guest?: boolean; expired?: boolean; key?: string; profileOffline?: boolean;
} = {}) {
  const calls: string[] = [];
  const db = {
    async rpc(name: string, args: unknown) {
      calls.push(name);
      assert.deepEqual(args, { p_user: 'student', p_key: 'attempt', p_scores: scores });
      if (result instanceof Error) throw result;
      return { data: result, error: null };
    },
    from(table: string) {
      calls.push(table);
      return {
        select() { return this; },
        eq() { return this; },
        async maybeSingle() { return { data: { data: { notes: 'keep' } }, error: null }; },
        async upsert(row: any) {
          if (options.profileOffline) throw new Error('Offline');
          assert.equal(row.data.notes, 'keep');
          assert.deepEqual(row.data.riasecScores, scores);
          calls.push('upsert');
          return { data: null, error: null };
        },
      };
    },
  };
  setPersistentHandlersDepsForTest({
    authenticatedUser: async () => {
      calls.push('auth');
      if (options.expired) throw Object.assign(new Error('Expired'), { status: 401 });
      return { id: 'student' } as any;
    },
    database: () => db as any,
  });
  const res = {
    statusCode: 200, body: undefined as any, setHeader() {},
    status(code: number) { this.statusCode = code; return this; },
    json(body: unknown) { this.body = body; },
  };
  try {
    await attemptsHandler({
      method: 'POST', headers: options.guest ? {} : { authorization: 'Bearer fake' },
      body: { answers, idempotencyKey: options.key ?? 'attempt' },
    }, res);
    return { status: res.statusCode, body: res.body, calls };
  } finally {
    setPersistentHandlersDepsForTest(null);
  }
}

test('guest survey scores locally and does not invent a history number', async () => {
  const { status, body, calls } = await submit(null, { guest: true });
  assert.equal(status, 200);
  assert.deepEqual(body, { success: true, persisted: false, code: 'LOCAL_ONLY', scores });
  assert.deepEqual(calls, []);
});

test('refused survey never overwrites the saved profile', async () => {
  const { status, body, calls } = await submit({ allowed: false });
  assert.equal(status, 409);
  assert.equal(body.code, 'SURVEY_NOT_ALLOWED');
  assert.equal(body.persisted, false);
  assert.equal(body.success, false);
  assert.equal(body.attemptNumber, undefined);
  assert.deepEqual(calls, ['auth', 'submit_survey']);
});

test('missing or failed confirmation is not reported as a saved survey', async () => {
  for (const result of [null, { allowed: true }, { attemptNumber: 1 }, new Error('offline')]) {
    const { status, body, calls } = await submit(result);
    assert.equal(status, 503);
    assert.equal(body.code, 'HISTORY_UNAVAILABLE');
    assert.equal(body.persisted, false);
    assert.equal(body.success, false);
    assert.deepEqual(calls, ['auth', 'submit_survey']);
  }
});

test('expired session and invalid key do not become guest success', async () => {
  const expired = await submit(null, { expired: true });
  assert.equal(expired.status, 401);
  assert.equal(expired.body.persisted, false);
  assert.deepEqual(expired.calls, ['auth']);
  const invalid = await submit(null, { key: '' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.persisted, false);
  assert.deepEqual(invalid.calls, []);
});

test('confirmed history stays confirmed even if separate profile sync fails', async () => {
  for (const profileOffline of [false, true]) {
    const { status, body, calls } = await submit({ allowed: true, attemptNumber: 3 }, { profileOffline });
    assert.equal(status, 200);
    assert.deepEqual(body, {
      success: true, persisted: true, attemptNumber: 3, scores, profileSynced: !profileOffline,
    });
    assert.equal(calls.includes('upsert'), !profileOffline);
  }
});
