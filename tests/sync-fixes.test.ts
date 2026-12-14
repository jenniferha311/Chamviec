import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_PROFILE, loadStudentProfile, ownerKey, removeStudentProfile, saveStudentProfile } from '../src/utils/storage.ts';
import {
  AI_REPORTS_STORAGE_KEY, RIASEC_ANSWERS_KEY, fetchCloudWorkspace, getCloudSyncSnapshot,
  mergeCloudWithLocal, readBookmarkBase, readLocalAiReportsDraft, readLocalRiasecAnswers, rememberBookmarkBase,
} from '../src/utils/cloudSync.ts';

function localStore() {
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
  } });
}

test('guest and two account workspaces each restore only their own profile and drafts', () => {
  localStore();
  localStorage.setItem('cham_viec_student_profile_v2', JSON.stringify({ id: 'one', name: 'Legacy' }));
  assert.equal(loadStudentProfile('one').name, 'Legacy');
  assert.equal(loadStudentProfile('two').name, '');
  assert.equal(loadStudentProfile().name, '');
  for (const id of ['one', 'two', 'guest_demo']) {
    saveStudentProfile({ ...DEFAULT_PROFILE, id, name: id });
    localStorage.setItem(ownerKey(AI_REPORTS_STORAGE_KEY, id), JSON.stringify([{ messageId: id }]));
    localStorage.setItem(ownerKey(RIASEC_ANSWERS_KEY, id), JSON.stringify({ [id]: { rating: 1, hasTried: true } }));
  }
  for (const id of ['one', 'two', 'guest_demo']) {
    assert.equal(loadStudentProfile(id).name, id);
    assert.deepEqual(readLocalAiReportsDraft(id), [{ messageId: id }]);
    assert.deepEqual(Object.keys(readLocalRiasecAnswers(id)), [id]);
  }
  assert.equal(loadStudentProfile().name, 'guest_demo');
  assert.equal(mergeCloudWithLocal(loadStudentProfile('one'), null, 'two').name, '');
  assert.equal(mergeCloudWithLocal(loadStudentProfile('two'), null).name, '');
  removeStudentProfile('one');
  assert.equal(loadStudentProfile('one').name, '');
  assert.equal(loadStudentProfile('two').name, 'two');
});

test('bookmark merge keeps offline edits and remote edits, including deletions on both devices', () => {
  localStore();
  for (const key of ['savedAdmissions', 'savedCareers', 'savedMajors', 'savedUniversities', 'savedVideos'] as const) {
    const base = { ...DEFAULT_PROFILE, id: 'one', [key]: ['a', 'b', 'both'] };
    rememberBookmarkBase('one', base);
    assert.equal(readBookmarkBase('two'), null);
    const local = { ...base, [key]: ['a', 'both', 'offline'] };
    const cloud = { ...base, [key]: ['b', 'both', 'remote'] };
    const result = mergeCloudWithLocal(local, cloud, 'one', readBookmarkBase('one'));
    assert.deepEqual(result[key], ['both', 'remote', 'offline']);
    assert.deepEqual(mergeCloudWithLocal(local, { ...cloud, [key]: [] }, 'one')[key], []);
    assert.deepEqual(mergeCloudWithLocal(local, null, 'one')[key], local[key]);
  }
});

test('a cancelled hydration cannot overwrite the next workspace sync status', async (t) => {
  localStore();
  let finish!: (value: Response) => void;
  const pending = new Promise<Response>(resolve => { finish = resolve; });
  const success = (updatedAt: string) => Response.json({ success: true, ownerKind: 'guest', state: { updatedAt } });
  const mock = t.mock.method(globalThis, 'fetch', async () => success('new'));
  mock.mock.mockImplementationOnce(() => pending);
  const controller = new AbortController();
  const previous = fetchCloudWorkspace(false, controller.signal);
  controller.abort();
  assert.equal((await fetchCloudWorkspace(false)).ok, true);
  finish(success('old'));
  assert.equal((await previous).ok, false);
  assert.equal(getCloudSyncSnapshot().lastSyncedAt, 'new');
});
