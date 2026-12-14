import type { RiasecCode } from '../types';

type Scores = Record<RiasecCode, number>;
type AttemptResult =
  | { status: 'cancelled' | 'refused' | 'local' }
  | { status: 'recorded'; scores: Scores };

// The request may already have reached the server when the draft is reset.
// Check the signal after parsing too, including fetches that ignore cancellation.
export async function submitRiasecAttempt(
  signal: AbortSignal,
  send: () => Promise<Response>,
): Promise<AttemptResult> {
  try {
    const response = await send();
    const data = await response.json().catch(() => null);
    if (signal.aborted) return { status: 'cancelled' };
    if (response.status === 409 || data?.code === 'SURVEY_NOT_ALLOWED') return { status: 'refused' };
    if (response.ok && data?.success === true && data.persisted === true &&
        ['R', 'I', 'A', 'S', 'E', 'C'].every(code => Number.isFinite(data.scores?.[code]))) {
      return { status: 'recorded', scores: data.scores };
    }
  } catch {
    // Network failures still allow locally scored recommendations.
  }
  return { status: signal.aborted ? 'cancelled' : 'local' };
}
