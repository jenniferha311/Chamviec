import { resolveApiUrl } from './apiBase';

const KEY='cham_viec_session';
let session:any=null;
try {session=JSON.parse(localStorage.getItem(KEY)||'null');}catch{}
export function currentSession(){return session;}
let generation = 0;
export function sessionGeneration() { return generation; }
export function setSession(value: any) {
  generation++;
  refreshing = null;
  storeSession(value);
}
function storeSession(value:any){session=value;if(value)localStorage.setItem(KEY,JSON.stringify(value));else localStorage.removeItem(KEY);}
let refreshing: Promise<void> | null = null;
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const started = generation;
  if (session?.expires_at && session.expires_at * 1000 < Date.now() + 30000) {
    if (!refreshing) {
      refreshing = (async () => {
        try {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return;
          }
          const r = await fetch(resolveApiUrl('/api/account?action=refresh'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: session.refresh_token }),
          });
          const d = await r.json().catch(() => null);
          if (started !== generation) return;
          if (r.ok && d?.session) {
            storeSession(d.session);
          } else if (r.status === 400 || r.status === 401) {
            setSession(null);
          }
        } catch {
          // Offline or transient network error during token refresh: keep existing session and fail cleanly without unhandled rejection.
        }
      })().finally(() => {
        if (started === generation) refreshing = null;
      });
    }
    await refreshing;
  }
  if (started !== generation || init.signal?.aborted) {
    throw new DOMException('Session changed', 'AbortError');
  }
  const headers = new Headers(init.headers);
  if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
  return fetch(resolveApiUrl(input), { ...init, headers });
}
