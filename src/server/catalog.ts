import type { CatalogReconciliationMode, CatalogSyncEnvelope } from '../types/index.ts';
import { database, checked } from './database.ts';

export const CATALOG_PAGE_SIZE = 500;
export const CATALOG_SCHEMA_VERSION = 3;
export const CATALOG_CONTENT_VERSION = '2026.12.13';
export const CATALOG_META_KIND = 'catalog_meta';
export const CATALOG_META_ID = 'current';

export interface CatalogRow<T = any> {
  kind: string;
  id: string;
  data: T;
  schema_version?: number;
  content_version?: string;
  edited_by_admin?: boolean;
  admin_edited_at?: string | null;
  updated_at?: string;
}

export function adminCatalogRow(kind: string, id: string, data: Record<string, unknown>) {
  const editedAt = new Date().toISOString();
  return {
    kind, id,
    data: { ...data, id, editedByAdmin: true, adminEditedAt: editedAt },
    edited_by_admin: true,
    admin_edited_at: editedAt,
    updated_at: editedAt,
  };
}

export function isAdminEditedCatalogRow(row: Pick<CatalogRow, 'data' | 'edited_by_admin'> | undefined): boolean {
  if (!row) return false;
  if (row.edited_by_admin === true) return true;
  if (row.data && typeof row.data === 'object') {
    if (row.data.editedByAdmin === true || row.data._adminEdited === true || Boolean(row.data.adminEditedAt)) {
      return true;
    }
  }
  return false;
}

export function extractCatalogEnvelope(
  rows: ReadonlyArray<Pick<CatalogRow, 'kind' | 'id' | 'data' | 'schema_version' | 'content_version'>>,
): CatalogSyncEnvelope {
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
  // Legacy DB without catalog_meta row is treated as schemaVersion 1 (pre-expansion)
  const firstSchema = rows.find((r) => typeof r.schema_version === 'number')?.schema_version;
  const firstContent = rows.find((r) => typeof r.content_version === 'string')?.content_version;
  return {
    schemaVersion: firstSchema ?? 1,
    contentVersion: firstContent ?? '2026.11.07',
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
 * Reconciles a single catalog kind between local bundled items and remote DB rows:
 * - When remote DB is stale (`schemaVersion` or `contentVersion` behind local), stale non-admin DB rows
 *   NEVER silently overwrite newer local fixes; admin-edited remote rows ARE preserved.
 * - When remote DB is current (`>= local`), remote rows are authoritative while preserving any local-only
 *   entries not yet seeded.
 */
export function reconcileCatalogKind<T extends { id?: string }>(
  localItems: readonly T[],
  remoteRows: readonly CatalogRow<T>[],
  options: {
    remoteIsStale: boolean;
    preserveLocalExtras?: boolean;
    dropStaleOwnedRemote?: boolean;
  },
): T[] {
  if (!remoteRows.length) return [...localItems];

  const localById = new Map<string, T>();
  for (const item of localItems) {
    if (item?.id) localById.set(String(item.id), item);
  }

  if (options.remoteIsStale) {
    const merged = new Map<string, T>();
    // Start with newer local records so stale DB rows never overwrite local fixes
    for (const item of localItems) {
      if (item?.id) merged.set(String(item.id), item);
    }
    for (const row of remoteRows) {
      const id = String(row.id ?? row.data?.id ?? '');
      if (!id) continue;
      if (isAdminEditedCatalogRow(row)) {
        // Explicit reconciliation rule: preserve administrator edits even when schema is behind
        merged.set(id, row.data);
      } else if (!localById.has(id)) {
        if (
          options.dropStaleOwnedRemote &&
          localItems.length > 0 &&
          (row.data as any)?.datasetOwner === 'chamviec-admissions'
        ) {
          continue;
        }
        // Retain remote-only entries that do not conflict with local upgraded records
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

export async function readCatalogPage(page: number, db = database()) {
  const result = await db
    .from('catalog')
    .select('kind,id,data,edited_by_admin', { count: 'exact' })
    .order('kind')
    .order('id')
    .range(page * CATALOG_PAGE_SIZE, (page + 1) * CATALOG_PAGE_SIZE - 1);
  const rows = checked(result);
  return { rows, totalRecords: result.count ?? rows.length };
}

// PostgREST limits each response. Stable ordering prevents missing/duplicated rows
// when reading a catalog larger than the project's maximum row count.
export async function readCatalog(kinds?: string[], db = database()) {
  const rows: CatalogRow[] = [];
  const pageSize = CATALOG_PAGE_SIZE;
  for (let offset = 0; ; offset += pageSize) {
    let query = db.from('catalog').select('kind,id,data,edited_by_admin').order('kind').order('id');
    if (kinds?.length) query = query.in('kind', kinds);
    const page = checked(await query.range(offset, offset + pageSize - 1));
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

/**
 * Unified server-side catalog reader with version-aware reconciliation against local bundled defaults.
 * Ensures server AI grounding never serves stale pre-migration DB rows over upgraded local datasets.
 */
export async function readReconciledCatalogKind<T extends { id?: string }>(
  kind: string,
  localItems: readonly T[],
  db = database(),
): Promise<{ items: T[]; envelope: CatalogSyncEnvelope; source: 'database' | 'bundled' }> {
  try {
    const rows = await readCatalog([kind, CATALOG_META_KIND], db);
    if (!rows.length) {
      return {
        items: [...localItems],
        envelope: {
          schemaVersion: CATALOG_SCHEMA_VERSION,
          contentVersion: CATALOG_CONTENT_VERSION,
          updatedAt: new Date().toISOString(),
          reconciliationMode: 'preserve_admin_edits',
          source: 'bundled',
        },
        source: 'bundled',
      };
    }
    const envelope = extractCatalogEnvelope(rows);
    const remoteIsStale = isRemoteCatalogStale(envelope);
    const kindRows = rows.filter((r) => r.kind === kind) as CatalogRow<T>[];
    const editorialKinds = new Set([
      'careers',
      'majors',
      'major_categories',
      'tasks',
      'universities',
      'admissions',
      'university_programs',
      'admission_coverage',
      'labs',
      'lab_blueprints',
      'lab_gallery_groups',
      'career_taxonomy',
    ]);
    const snapshotOwnedKinds = new Set([
      'admissions',
      'university_programs',
      'admission_coverage',
    ]);
    const items = reconcileCatalogKind(localItems, kindRows, {
      remoteIsStale: editorialKinds.has(kind) ? remoteIsStale : false,
      preserveLocalExtras: editorialKinds.has(kind),
      dropStaleOwnedRemote: snapshotOwnedKinds.has(kind),
    });
    return { items, envelope, source: 'database' };
  } catch {
    return {
      items: [...localItems],
      envelope: {
        schemaVersion: CATALOG_SCHEMA_VERSION,
        contentVersion: CATALOG_CONTENT_VERSION,
        updatedAt: new Date().toISOString(),
        reconciliationMode: 'preserve_admin_edits',
        source: 'bundled',
      },
      source: 'bundled',
    };
  }
}
