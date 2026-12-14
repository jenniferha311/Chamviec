import { useSyncExternalStore } from 'react';
import {
  CloudWorkspacePreferences,
  CloudWorkspaceState,
  LabCompletionRecord,
  RoleplayAttemptRecord,
  StudentProfile,
} from '../types';
import { DEFAULT_PROFILE, ownerKey, sameOwner } from './storage';
import { authFetch, currentSession } from './authSession';
import { resolveApiUrl } from './apiBase';

export const CLOUD_WORKSPACE_TOKEN_KEY = 'cham_viec_cloud_workspace_token';
export const AI_REPORTS_STORAGE_KEY = 'cham_viec_ai_reports';
export const LAB_QUALITY_KEY = 'cham_lab_quality';
export const LANG_KEY = 'cham_viec_lang';
export const RIASEC_ANSWERS_KEY = 'cham_viec_riasec_answers';

export type CloudSyncStatus = 'idle' | 'hydrating' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CloudSyncSnapshot {
  status: CloudSyncStatus;
  lastSyncedAt: string | null;
  ownerKind: 'user' | 'guest' | null;
}

let currentSnapshot: CloudSyncSnapshot = {
  status: 'idle',
  lastSyncedAt: null,
  ownerKind: null,
};

const listeners = new Set<() => void>();

function updateSyncSnapshot(patch: Partial<CloudSyncSnapshot>): void {
  currentSnapshot = { ...currentSnapshot, ...patch };
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function getCloudSyncSnapshot(): CloudSyncSnapshot {
  return currentSnapshot;
}

export function subscribeCloudSyncStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCloudSyncStatus(): CloudSyncSnapshot {
  return useSyncExternalStore(subscribeCloudSyncStatus, getCloudSyncSnapshot, getCloudSyncSnapshot);
}

export function notifyCloudStateDirty(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cham-cloud-dirty'));
  }
}

function generateWorkspaceToken(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const length = 48;
  const out: string[] = [];
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      out.push(alphabet[bytes[i] % alphabet.length]);
    }
  } else {
    for (let i = 0; i < length; i++) {
      out.push(alphabet[Math.floor(Math.random() * alphabet.length)]);
    }
  }
  return out.join('');
}

export function getOrCreateCloudWorkspaceToken(): string {
  try {
    const existing = localStorage.getItem(CLOUD_WORKSPACE_TOKEN_KEY);
    if (existing && existing.length >= 32 && /^[A-Za-z0-9_-]+$/.test(existing)) {
      return existing;
    }
    const created = generateWorkspaceToken();
    localStorage.setItem(CLOUD_WORKSPACE_TOKEN_KEY, created);
    return created;
  } catch {
    return generateWorkspaceToken();
  }
}

export function readLocalPreferences(): CloudWorkspacePreferences {
  const prefs: CloudWorkspacePreferences = {};
  try {
    const lang = localStorage.getItem(LANG_KEY);
    if (lang === 'vi' || lang === 'en') {
      prefs.language = lang;
    }
    const quality = localStorage.getItem(LAB_QUALITY_KEY);
    if (quality === 'balanced' || quality === 'cinematic' || quality === 'battery') {
      prefs.labQuality = quality;
    }
  } catch {
    // ignore storage failures
  }
  return prefs;
}

export function readLocalRiasecAnswers(profileId?: string): Record<string, { rating: number; hasTried: boolean }> {
  try {
    const raw = localStorage.getItem(ownerKey(RIASEC_ANSWERS_KEY, profileId));
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function readLocalAiReportsDraft(profileId?: string): unknown[] {
  try {
    const raw = localStorage.getItem(ownerKey(AI_REPORTS_STORAGE_KEY, profileId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeUniqueStrings(a: string[] = [], b: string[] = []): string[] {
  return Array.from(new Set([...a, ...b].filter((s) => typeof s === 'string' && s.length > 0)));
}

function mergeLabCompletions(
  local: LabCompletionRecord[] = [],
  cloud: LabCompletionRecord[] = [],
): LabCompletionRecord[] {
  const byLab = new Map<string, LabCompletionRecord>();
  for (const item of [...local, ...cloud]) {
    if (!item || !item.labId) continue;
    const key = String(item.labId);
    const existing = byLab.get(key);
    if (!existing || String(item.completedAt || '') >= String(existing.completedAt || '')) {
      byLab.set(key, item);
    }
  }
  return Array.from(byLab.values()).sort((x, y) =>
    String(y.completedAt || '').localeCompare(String(x.completedAt || '')),
  );
}

function mergeRoleplayAttempts(
  local: RoleplayAttemptRecord[] = [],
  cloud: RoleplayAttemptRecord[] = [],
): RoleplayAttemptRecord[] {
  const byTask = new Map<string, RoleplayAttemptRecord>();
  for (const item of [...local, ...cloud]) {
    if (!item || !item.taskId) continue;
    const existing = byTask.get(item.taskId);
    if (!existing || String(item.completedAt || '') >= String(existing.completedAt || '')) {
      byTask.set(item.taskId, item);
    }
  }
  return Array.from(byTask.values()).sort((x, y) =>
    String(y.completedAt || '').localeCompare(String(x.completedAt || '')),
  );
}

export const BOOKMARK_BASE_KEY = 'cham_viec_bookmark_base';
const bookmarkFields = ['savedAdmissions', 'savedCareers', 'savedMajors', 'savedUniversities', 'savedVideos'] as const;
type BookmarkBase = Partial<Pick<StudentProfile, typeof bookmarkFields[number]>>;

export function readBookmarkBase(profileId: string): BookmarkBase | null {
  try {
    return JSON.parse(localStorage.getItem(ownerKey(BOOKMARK_BASE_KEY, profileId)) || 'null');
  } catch {
    return null;
  }
}

export function rememberBookmarkBase(profileId: string, profile: StudentProfile | null): void {
  try {
    const base: BookmarkBase = {};
    for (const key of bookmarkFields) base[key] = profile?.[key] || [];
    localStorage.setItem(ownerKey(BOOKMARK_BASE_KEY, profileId), JSON.stringify(base));
  } catch {
    // If storage is unavailable, prefer explicit remote lists on the next load.
  }
}

// Apply only this device's changes since its last confirmed cloud snapshot.
// Without a baseline we can't distinguish an offline addition from a stale cache.
function mergeBookmarks(local: string[] = [], cloud?: string[], base?: string[]): string[] {
  if (!Array.isArray(cloud)) return local;
  if (!Array.isArray(base)) return mergeUniqueStrings(cloud);
  const previous = new Set(base);
  const current = new Set(local);
  return mergeUniqueStrings(
    cloud.filter(id => !previous.has(id) || current.has(id)),
    local.filter(id => !previous.has(id)),
  );
}

export function mergeCloudWithLocal(
  local: StudentProfile,
  cloud: StudentProfile | null,
  userId?: string,
  base?: BookmarkBase | null,
): StudentProfile {
  if (!sameOwner(local.id, userId)) {
    local = userId ? { ...DEFAULT_PROFILE, id: userId } : DEFAULT_PROFILE;
    base = null;
  }
  if (cloud?.id && !sameOwner(cloud.id, userId)) cloud = null;
  if (!cloud) {
    return {
      ...DEFAULT_PROFILE,
      ...local,
      ...(userId ? { id: userId } : {}),
    };
  }

  const localIsGuest = !local.id || local.id.startsWith('guest_');
  const preferLocalScalar = (cloudVal: string | undefined, localVal: string | undefined) => {
    if (cloudVal && cloudVal.trim().length > 0) return cloudVal;
    return localVal || '';
  };

  const mergedReflections = [...(cloud.reflections || [])];
  const seenRefIds = new Set(mergedReflections.map((r) => r.id));
  for (const item of local.reflections || []) {
    if (item && !seenRefIds.has(item.id)) {
      mergedReflections.push(item);
      seenRefIds.add(item.id);
    }
  }

  const mergedCoachProgress = (() => {
    const c = cloud.coachProgress;
    const l = local.coachProgress;
    if (!c && !l) return null;
    if (!c) return l || null;
    if (!l) return c;
    const primary = String(c.updatedAt || '') >= String(l.updatedAt || '') ? c : l;
    const secondary = primary === c ? l : c;
    const seenCoach = new Set<string>();
    const combinedCareers = [...primary.completedCareers, ...secondary.completedCareers].filter(
      (entry) => {
        const key = `${entry.careerId}:${entry.completedAt}`;
        if (seenCoach.has(key)) return false;
        seenCoach.add(key);
        return true;
      },
    );
    return {
      version: Math.max(primary.version || 1, secondary.version || 1),
      updatedAt: primary.updatedAt || secondary.updatedAt || new Date().toISOString(),
      intake: primary.intake || secondary.intake || null,
      completedCareers: combinedCareers,
    };
  })();

  const shouldUseCloudRiasec =
    Boolean(userId) || (cloud.riasecAnswerCount || 0) >= (local.riasecAnswerCount || 0);

  return {
    ...DEFAULT_PROFILE,
    ...local,
    ...cloud,
    id: userId || cloud.id || local.id || DEFAULT_PROFILE.id,
    name: preferLocalScalar(cloud.name, local.name),
    grade: cloud.grade || local.grade || DEFAULT_PROFILE.grade,
    riasecScores: shouldUseCloudRiasec
      ? cloud.riasecScores || local.riasecScores
      : local.riasecScores,
    riasecAnswerCount: shouldUseCloudRiasec
      ? cloud.riasecAnswerCount ?? local.riasecAnswerCount
      : local.riasecAnswerCount,
    favoriteSubjects: mergeUniqueStrings(cloud.favoriteSubjects, local.favoriteSubjects),
    academicStrengths: mergeUniqueStrings(cloud.academicStrengths, local.academicStrengths),
    activities: mergeUniqueStrings(cloud.activities, local.activities),
    careersExplored: mergeUniqueStrings(cloud.careersExplored, local.careersExplored),
    priorityValues: mergeUniqueStrings(cloud.priorityValues, local.priorityValues),
    preferredRegions: mergeUniqueStrings(cloud.preferredRegions, local.preferredRegions),
    preferredProvinces: mergeUniqueStrings(cloud.preferredProvinces, local.preferredProvinces),
    targetCombinations: mergeUniqueStrings(cloud.targetCombinations, local.targetCombinations),
    savedAdmissions: mergeBookmarks(local.savedAdmissions, cloud.savedAdmissions, base?.savedAdmissions),
    savedCareers: mergeBookmarks(local.savedCareers, cloud.savedCareers, base?.savedCareers),
    savedMajors: mergeBookmarks(local.savedMajors, cloud.savedMajors, base?.savedMajors),
    savedUniversities: mergeBookmarks(local.savedUniversities, cloud.savedUniversities, base?.savedUniversities),
    savedVideos: mergeBookmarks(local.savedVideos, cloud.savedVideos, base?.savedVideos),
    completedTasks: mergeUniqueStrings(cloud.completedTasks, local.completedTasks),
    labCompletions: mergeLabCompletions(local.labCompletions, cloud.labCompletions),
    roleplayAttempts: mergeRoleplayAttempts(local.roleplayAttempts, cloud.roleplayAttempts),
    reflections: mergedReflections,
    coachProgress: mergedCoachProgress,
    notes: preferLocalScalar(cloud.notes, localIsGuest ? local.notes : cloud.notes),
  };
}

async function requestCloudApi(
  hasAuthUser: boolean,
  init: RequestInit,
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (hasAuthUser) {
    // Never fall back to the guest workspace if a signed-in session expires.
    if (!currentSession()?.access_token) throw new Error('Session unavailable');
    return authFetch('/api/cloud-state', { ...init, headers });
  }
  headers.set('X-Cloud-Workspace-Token', getOrCreateCloudWorkspaceToken());
  return fetch(resolveApiUrl('/api/cloud-state'), { ...init, headers });
}

export async function fetchCloudWorkspace(hasAuthUser: boolean, signal?: AbortSignal): Promise<{
  ok: boolean;
  ownerKind?: 'user' | 'guest';
  state: CloudWorkspaceState | null;
}> {
  updateSyncSnapshot({ status: 'hydrating', lastSyncedAt: null, ownerKind: null });
  try {
    const res = await requestCloudApi(hasAuthUser, { method: 'GET', signal });
    const data = await res.json().catch(() => null);
    if (signal?.aborted) throw new Error('Workspace changed');
    if (!res.ok || !data?.success || data.ownerKind !== (hasAuthUser ? 'user' : 'guest') ||
        (data.state?.profile?.id && !sameOwner(data.state.profile.id, hasAuthUser ? currentSession()?.user?.id : undefined))) {
      updateSyncSnapshot({
        status: res.status === 503 ? 'offline' : 'error',
      });
      return { ok: false, state: null };
    }
    const ownerKind = data.ownerKind === 'user' ? 'user' : 'guest';
    updateSyncSnapshot({
      status: 'synced',
      ownerKind,
      lastSyncedAt: data.state?.updatedAt || new Date().toISOString(),
    });
    return {
      ok: true,
      ownerKind,
      state: data.state || null,
    };
  } catch {
    if (!signal?.aborted) updateSyncSnapshot({ status: 'offline' });
    return { ok: false, state: null };
  }
}

export async function pushCloudWorkspace(
  payload: Omit<CloudWorkspaceState, 'updatedAt' | 'workspaceId'>,
  hasAuthUser: boolean,
  signal?: AbortSignal,
): Promise<{ ok: boolean; state?: CloudWorkspaceState }> {
  updateSyncSnapshot({ status: 'syncing' });
  try {
    const res = await requestCloudApi(hasAuthUser, {
      method: 'PUT', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (signal?.aborted) throw new Error('Workspace changed');
    if (!res.ok || !data?.success || data.ownerKind !== (hasAuthUser ? 'user' : 'guest') ||
        (data.state?.profile?.id && !sameOwner(data.state.profile.id, hasAuthUser ? currentSession()?.user?.id : undefined))) {
      updateSyncSnapshot({
        status: res.status === 503 ? 'offline' : 'error',
      });
      return { ok: false };
    }
    const ownerKind = data.ownerKind === 'user' ? 'user' : 'guest';
    updateSyncSnapshot({
      status: 'synced',
      ownerKind,
      lastSyncedAt: data.updatedAt || new Date().toISOString(),
    });
    return { ok: true, state: data.state };
  } catch {
    if (!signal?.aborted) updateSyncSnapshot({ status: 'offline' });
    return { ok: false };
  }
}

export async function resetCloudWorkspace(hasAuthUser: boolean): Promise<boolean> {
  try {
    const res = await requestCloudApi(hasAuthUser, { method: 'DELETE' });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return false;
    }
    updateSyncSnapshot({
      status: 'synced',
      lastSyncedAt: new Date().toISOString(),
    });
    return true;
  } catch {
    return false;
  }
}
