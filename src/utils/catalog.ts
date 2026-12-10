import { useEffect, useState } from 'react';
import type {
  CatalogReconciliationMode,
  CatalogSyncEnvelope,
  ConsultationExpert,
  EnterpriseBatch,
} from '../types/index.ts';
import { ENTERPRISE_PARTNERS } from '../data/enterprisePartners.ts';
import { replaceConsultationExperts } from '../data/consultation.ts';
import { resolveApiUrl } from './apiBase.ts';

export const CATALOG_SCHEMA_VERSION = 2;
export const CATALOG_CONTENT_VERSION = '2026.12.09';
export const CATALOG_META_KIND = 'catalog_meta';
export const CATALOG_META_ID = 'current';

export interface RemoteCatalogRow<T = any> {
  kind: string;
  id: string;
  data: T;
  schema_version?: number;
  content_version?: string;
  edited_by_admin?: boolean;
}

export const enterpriseCatalog: EnterpriseBatch[] = [];
export const catalogState: {
  source: 'database' | 'bundled' | 'unavailable';
  loading: boolean;
  envelope: CatalogSyncEnvelope;
  staleRemoteDetected: boolean;
} = {
  source: 'unavailable',
  loading: false,
  envelope: {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    contentVersion: CATALOG_CONTENT_VERSION,
    updatedAt: '',
    reconciliationMode: 'preserve_admin_edits',
    source: 'unavailable',
  },
  staleRemoteDetected: false,
};

const catalogListeners = new Set<() => void>();
let catalogVersion = 0;
let catalogSyncPromise: Promise<void> | null = null;

function notifyCatalogListeners() {
  catalogVersion += 1;
  catalogListeners.forEach((listener) => {
    try {
      listener();
    } catch {}
  });
}

export function subscribeCatalog(listener: () => void) {
  catalogListeners.add(listener);
  return () => {
    catalogListeners.delete(listener);
  };
}

export function useCatalogVersion() {
  const [version, setVersion] = useState(catalogVersion);
  useEffect(() => {
    setVersion(catalogVersion);
    return subscribeCatalog(() => setVersion(catalogVersion));
  }, []);
  return version;
}

export function isAdminEditedRow(row: Pick<RemoteCatalogRow, 'data' | 'edited_by_admin'> | undefined): boolean {
  if (!row) return false;
  if (row.edited_by_admin === true) return true;
  if (row.data && typeof row.data === 'object') {
    if (row.data.editedByAdmin === true || row.data._adminEdited === true || Boolean(row.data.adminEditedAt)) {
      return true;
    }
  }
  return false;
}

export function extractCatalogEnvelope(rows: ReadonlyArray<RemoteCatalogRow>): CatalogSyncEnvelope {
  const metaRow = rows.find((r) => r.kind === CATALOG_META_KIND && r.id === CATALOG_META_ID);
  if (metaRow?.data && typeof metaRow.data === 'object') {
    const d = metaRow.data as Partial<CatalogSyncEnvelope>;
    return {
      schemaVersion: typeof d.schemaVersion === 'number' ? d.schemaVersion : 1,
      contentVersion: typeof d.contentVersion === 'string' ? d.contentVersion : '2026.11.07',
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
      reconciliationMode: (d.reconciliationMode as CatalogReconciliationMode) || 'preserve_admin_edits',
      source: 'database',
    };
  }
  return {
    schemaVersion: 1,
    contentVersion: '2026.11.07',
    updatedAt: '',
    reconciliationMode: 'preserve_admin_edits',
    source: 'database',
  };
}

export function isRemoteCatalogStale(
  envelope: Pick<CatalogSyncEnvelope, 'schemaVersion' | 'contentVersion'>,
  localSchemaVersion = CATALOG_SCHEMA_VERSION,
  localContentVersion = CATALOG_CONTENT_VERSION,
): boolean {
  if (envelope.schemaVersion < localSchemaVersion) return true;
  if (envelope.schemaVersion > localSchemaVersion) return false;
  return envelope.contentVersion.localeCompare(localContentVersion) < 0;
}

/**
 * Pure version-aware catalog reconciliation:
 * - Protects newer local fixes from being silently overwritten by stale DB rows (`remoteIsStale = true`).
 * - Always preserves administrator-edited remote rows (`edited_by_admin` / `editedByAdmin`).
 * - When remote is current (`remoteIsStale = false`), applies remote records while keeping local-only additions.
 */
export function reconcileCatalogDataset<T extends { id?: string }>(
  localItems: readonly T[],
  remoteRows: readonly RemoteCatalogRow<T>[],
  options: {
    remoteIsStale: boolean;
    preserveLocalExtras?: boolean;
    dropStaleOwnedRemote?: boolean;
  },
): T[] {
  if (!remoteRows.length) return [...localItems];

  if (options.remoteIsStale) {
    const localIds = new Set(localItems.map((item) => item?.id).filter(Boolean).map(String));
    const merged = new Map<string, T>();
    for (const item of localItems) {
      if (item?.id) merged.set(String(item.id), item);
    }
    for (const row of remoteRows) {
      const id = String(row.id ?? row.data?.id ?? '');
      if (!id) continue;
      if (isAdminEditedRow(row)) {
        merged.set(id, row.data);
      } else if (!localIds.has(id)) {
        if (
          options.dropStaleOwnedRemote &&
          localItems.length > 0 &&
          (row.data as any)?.datasetOwner === 'chamviec-admissions'
        ) {
          continue;
        }
        merged.set(id, row.data);
      }
    }
    return Array.from(merged.values());
  }

  const remoteData = remoteRows.map((r) => r.data);
  if (!options.preserveLocalExtras) {
    return remoteData;
  }
  const remoteIds = new Set(remoteData.map((item) => item?.id).filter(Boolean));
  const localExtras = localItems.filter((item) => item?.id && !remoteIds.has(item.id));
  return [...remoteData, ...localExtras];
}

const VERSIONED_EDITORIAL_KINDS = new Set([
  'careers',
  'majors',
  'major_categories',
  'tasks',
  'universities',
  'admissions',
  'university_programs',
  'admission_coverage',
]);
const SNAPSHOT_OWNED_KINDS = new Set([
  'admissions',
  'university_programs',
  'admission_coverage',
]);

/**
 * Applies a full validated set of remote catalog rows into the runtime catalog stores.
 * Explicitly enforces empty-list semantics for `consultation_experts`: if remote DB returns
 * zero experts, any previously cached experts are cleared immediately.
 */
export function applyCatalogRows(
  rows: ReadonlyArray<RemoteCatalogRow>,
  stores: {
    arrays: Record<string, any[]>;
    riasecInfo?: Record<string, any>;
    examStats?: Record<string, any>;
    enterpriseBatches?: EnterpriseBatch[];
    enterprisePartners?: any[];
    onConsultationExperts?: (experts: ConsultationExpert[]) => void;
  },
): { envelope: CatalogSyncEnvelope; staleRemoteDetected: boolean } {
  const envelope = extractCatalogEnvelope(rows);
  const staleRemoteDetected = isRemoteCatalogStale(envelope);

  if (stores.enterpriseBatches) {
    const batches = rows
      .filter((r) => r.kind === 'enterprise_batches')
      .map((r) => r.data);
    stores.enterpriseBatches.splice(0, stores.enterpriseBatches.length, ...batches);
  }

  if (stores.riasecInfo) {
    Object.assign(
      stores.riasecInfo,
      Object.fromEntries(rows.filter((r) => r.kind === 'riasec_info').map((r) => [r.id, r.data])),
    );
  }

  if (stores.examStats) {
    const stats = rows.find((r) => r.kind === 'exam_stats');
    if (stats?.data) Object.assign(stores.examStats, stats.data);
  }

  for (const [kind, array] of Object.entries(stores.arrays)) {
    const kindRows = rows.filter((r) => r.kind === kind);
    if (kindRows.length) {
      const isEditorial = VERSIONED_EDITORIAL_KINDS.has(kind);
      const reconciled = reconcileCatalogDataset(array, kindRows, {
        remoteIsStale: isEditorial ? staleRemoteDetected : false,
        preserveLocalExtras: isEditorial,
        dropStaleOwnedRemote: SNAPSHOT_OWNED_KINDS.has(kind),
      });
      array.splice(0, array.length, ...reconciled);
    }
  }

  if (stores.enterprisePartners) {
    const partners = rows.filter((r) => r.kind === 'enterprise_partners').map((r) => r.data);
    if (partners.length) {
      stores.enterprisePartners.splice(0, stores.enterprisePartners.length, ...partners);
    }
  }

  // Empty-list semantics for consultation_experts:
  // ALWAYS replace (including with `[]`) so unpublished/removed experts never linger in cache.
  const expertRows = rows
    .filter((r) => r.kind === 'consultation_experts')
    .map((r) => r.data as ConsultationExpert);
  if (stores.onConsultationExperts) {
    stores.onConsultationExperts(expertRows);
  } else {
    replaceConsultationExperts(expertRows);
  }

  return { envelope, staleRemoteDetected };
}

// Local catalogs are a versioned cache. If the database is available it supplies the current records.
export async function loadCatalog() {
  const readPage = async (page: number) => {
    const response = await fetch(resolveApiUrl(`/api/account?action=catalog&page=${page}`), {
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Không tải được danh mục từ database.');
    const result = await response.json();
    if (
      !result.success ||
      !Array.isArray(result.data) ||
      result.page !== page ||
      !Number.isSafeInteger(result.totalRecords) ||
      result.totalRecords < 0 ||
      result.pageSize !== 500
    ) {
      throw new Error('Danh mục không hợp lệ.');
    }
    return result;
  };
  const result = await readPage(0);
  const totalPages = Math.ceil((result.totalRecords ?? result.data.length) / (result.pageSize ?? 500));
  // Bound concurrent requests, and only replace the local cache after every page
  // succeeds. A failed page must never produce a silently incomplete catalog.
  for (let page = 1; page < totalPages; page += 6) {
    const pages = await Promise.all(
      Array.from({ length: Math.min(6, totalPages - page) }, (_, i) => readPage(page + i)),
    );
    result.data.push(...pages.flatMap((p) => p.data));
  }
  if (
    result.data.filter((r: any) => r.kind !== 'enterprise_batches').length !== result.totalRecords ||
    new Set(result.data.map((r: any) => `${r.kind}:${r.id}`)).size !== result.data.length
  ) {
    throw new Error('Danh mục thiếu hoặc trùng bản ghi.');
  }
  if (!result.data.length) throw new Error('Database chưa có danh mục.');

  const [careers, majors, admissions, tasks, videos, riasec, center] = await Promise.all([
    import('../data/careers.ts'),
    import('../data/majors.ts'),
    import('../data/admissions.ts'),
    import('../data/tasks.ts'),
    import('../data/videoStories.ts'),
    import('../data/riasecQuestions.ts'),
    import('../data/admissions2026.ts'),
  ]);

  // Strictly AFTER all pages are fetched & validated: if remote DB is behind the bundled
  // catalog content version, hydrate the newer local admissions snapshot before reconciling
  // so expanded nationwide universities & cutoffs display immediately while preserving admin edits.
  const remoteEnvelope = extractCatalogEnvelope(result.data);
  if (isRemoteCatalogStale(remoteEnvelope) && admissions.ADMISSION_RECORDS.length === 0) {
    try {
      await admissions.loadAdmissionFallback();
    } catch {
      // Static snapshot unavailable in current environment; continue reconciling with remote rows.
    }
  }

  const arrays: Record<string, any[]> = {
    careers: careers.CAREERS_DATA,
    majors: majors.MAJORS_DATA,
    major_categories: majors.MAJOR_CATEGORIES,
    universities: admissions.UNIVERSITIES_DATA,
    admissions: admissions.ADMISSION_RECORDS,
    tasks: tasks.SIMULATION_TASKS,
    videos: videos.VIDEO_STORIES_DATA,
    riasec_questions: riasec.RIASEC_QUESTIONS,
    career_values: riasec.CAREER_VALUES_LIST,
    admission_tickers: center.ADMISSION_TICKER_2026,
    admission_regulations: center.MOET_REGULATIONS_2026,
    exam_libraries: center.OFFICIAL_EXAM_LIBRARIES,
    exam_sets: center.PRACTICE_EXAM_SETS,
    university_programs: admissions.UNIVERSITY_PROGRAMS,
    admission_coverage: admissions.ADMISSION_COVERAGE,
  };

  const { envelope, staleRemoteDetected } = applyCatalogRows(result.data, {
    arrays,
    riasecInfo: riasec.RIASEC_INFO,
    examStats: center.EXAM_TARGET_STATS,
    enterpriseBatches: enterpriseCatalog,
    enterprisePartners: ENTERPRISE_PARTNERS,
    onConsultationExperts: replaceConsultationExperts,
  });

  catalogState.source = 'database';
  catalogState.envelope = envelope;
  catalogState.staleRemoteDetected = staleRemoteDetected;
  notifyCatalogListeners();
}

/** Non-blocking background sync so first paint is instant even during serverless/DB cold starts. */
export function startCatalogSync(loadFallback: () => Promise<void>) {
  if (catalogSyncPromise) return catalogSyncPromise;
  catalogState.loading = true;
  notifyCatalogListeners();
  catalogSyncPromise = loadCatalog()
    .catch(async () => {
      console.warn('Không tải được danh mục database; thử bản lưu tham khảo có ghi ngày.');
      try {
        await loadFallback();
        catalogState.source = 'bundled';
        catalogState.envelope = {
          schemaVersion: CATALOG_SCHEMA_VERSION,
          contentVersion: CATALOG_CONTENT_VERSION,
          updatedAt: new Date().toISOString(),
          reconciliationMode: 'preserve_admin_edits',
          source: 'bundled',
        };
        catalogState.staleRemoteDetected = false;
      } catch {
        catalogState.source = 'unavailable';
      }
    })
    .finally(() => {
      catalogState.loading = false;
      notifyCatalogListeners();
    });
  return catalogSyncPromise;
}

/** Test utility to reset sync state between isolated unit tests. */
export function resetCatalogSyncForTest() {
  catalogSyncPromise = null;
  catalogState.source = 'unavailable';
  catalogState.loading = false;
  catalogState.staleRemoteDetected = false;
}
