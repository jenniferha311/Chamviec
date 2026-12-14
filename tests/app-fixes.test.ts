import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VIDEO_STORIES_DATA } from '../src/data/videoStories.ts';
import { popNativeTab, writeTabUrl } from '../src/utils/capacitorBridge.ts';
import { listenForVideoDismiss, newVideoSession } from '../src/utils/videoSession.ts';
import { submitRiasecAttempt } from '../src/utils/riasecSubmission.ts';

test('native tabs walk one stack and never push duplicate WebView entries; browser still pushes', () => {
  const entries = ['https://example.test/privacy?lang=vi'];
  const browser = {
    location: { get href() { return entries.at(-1); } },
    history: {
      pushState: (_: unknown, __: string, url: string) => entries.push(url),
      replaceState: (_: unknown, __: string, url: string) => { entries[entries.length - 1] = url; }
    }
  } as unknown as typeof window;
  const stack = ['home', 'profile', 'videos'];
  for (const tab of stack) writeTabUrl(tab, true, browser);
  assert.deepEqual(entries, ['https://example.test/?lang=vi&tab=videos']);
  assert.equal(popNativeTab(stack, 'videos'), 'profile');
  assert.equal(popNativeTab(stack, 'profile'), 'home');
  assert.equal(popNativeTab(stack, 'home'), null);
  const deepLink = ['profile'];
  assert.equal(popNativeTab(deepLink, 'profile'), 'home');
  assert.deepEqual(deepLink, ['home']);
  writeTabUrl('videos', false, browser);
  assert.equal(entries.length, 2);
});

test('Back dismisses the video before navigating; Escape and cleanup work; next draft starts blank', () => {
  const target = new EventTarget();
  let closed = 0;
  let navigated = 0;
  const remove = listenForVideoDismiss(target, () => { closed++; });
  target.addEventListener('chamviec:back', () => { navigated++; });
  const back = () => target.dispatchEvent(new Event('chamviec:back', { cancelable: true }));
  assert.equal(back(), false);
  assert.equal(navigated, 0);
  target.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
  assert.equal(closed, 2);
  remove();
  assert.equal(back(), true);
  assert.equal(navigated, 1);
  const first = newVideoSession(VIDEO_STORIES_DATA[0]);
  first.answer = 'My draft';
  first.saved = true;
  const next = newVideoSession(VIDEO_STORIES_DATA[1]);
  assert.notEqual(next.video.id, first.video.id);
  assert.equal(next.answer, '');
  assert.equal(next.saved, false);
});

const scores = { R: 5, I: 6, A: 7, S: 8, E: 9, C: 10 };
const recorded = { success: true, persisted: true, scores };
test('reset suppresses late responses and failures even if transport ignores cancellation', async () => {
  for (const fail of [false, true]) {
    const controller = new AbortController();
    const pending = submitRiasecAttempt(controller.signal, async () => {
      await Promise.resolve();
      if (fail) throw new Error('offline');
      return Response.json(recorded);
    });
    controller.abort();
    assert.deepEqual(await pending, { status: 'cancelled' });
  }
});

test('only confirmed attempts are recorded; quota refusal is distinct from local fallback', async () => {
  const { signal } = new AbortController();
  const send = (body: unknown, status = 200) =>
    submitRiasecAttempt(signal, async () => Response.json(body, { status }));
  assert.deepEqual(await send(recorded), { status: 'recorded', scores });
  assert.equal((await send({ ...recorded, persisted: false })).status, 'local');
  assert.equal((await send({ success: true, scores })).status, 'local');
  assert.equal((await send(recorded, 503)).status, 'local');
  assert.equal((await send({ code: 'SURVEY_NOT_ALLOWED' }, 409)).status, 'refused');
  assert.equal((await submitRiasecAttempt(signal, async () => { throw new Error('offline'); })).status, 'local');
});
