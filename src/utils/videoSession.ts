import type { VideoStory } from '../types';

export function newVideoSession(video: VideoStory) {
  return { video, answer: '', saved: false };
}

export function listenForVideoDismiss(target: EventTarget, close: () => void) {
  const onKey = (event: Event) => {
    if ((event as KeyboardEvent).key === 'Escape') close();
  };
  const onBack = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
  };
  target.addEventListener('keydown', onKey);
  target.addEventListener('chamviec:back', onBack, { capture: true });
  return () => {
    target.removeEventListener('keydown', onKey);
    target.removeEventListener('chamviec:back', onBack, { capture: true });
  };
}
