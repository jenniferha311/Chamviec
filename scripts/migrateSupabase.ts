import 'dotenv/config';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Client } from 'pg';
import { database, checked } from '../src/server/database.ts';
import {
  CATALOG_CONTENT_VERSION,
  CATALOG_META_ID,
  CATALOG_META_KIND,
  CATALOG_SCHEMA_VERSION,
  isAdminEditedCatalogRow,
  readCatalog,
  type CatalogRow,
} from '../src/server/catalog.ts';
import { CAREERS_DATA } from '../src/data/careers.ts';
import { MAJORS_DATA, MAJOR_CATEGORIES } from '../src/data/majors.ts';
import { ADMISSIONS_SNAPSHOT, UNIVERSITIES_DATA, hydrateAdmissionRecord } from '../src/data/admissions.ts';
import { SIMULATION_TASKS } from '../src/data/tasks.ts';
import { VIDEO_STORIES_DATA } from '../src/data/videoStories.ts';
import { RIASEC_QUESTIONS, CAREER_VALUES_LIST, RIASEC_INFO } from '../src/data/riasecQuestions.ts';
import * as admissions2026 from '../src/data/admissions2026.ts';
import { ENTERPRISE_BATCHES } from '../src/server/enterpriseAndQuotaService.ts';
import { ENTERPRISE_PARTNERS } from '../src/data/enterprisePartners.ts';

const snapshot = (kind: string) => {
  const rows = JSON.parse(readFileSync(`public/data/admissions/${kind}-${ADMISSIONS_SNAPSHOT}.json`, 'utf8'));
  if (kind === 'records') {
    const uniById = new Map(UNIVERSITIES_DATA.map((u) => [u.id, u]));
    return rows.map((r: any) => hydrateAdmissionRecord(r, uniById));
  }
  return rows;
};

export interface ReconciliationPlanItem {
  kind: string;
  id: string;
  action: 'insert' | 'update' | 'skip_unchanged' | 'skip_admin_edited';
  data: any;
}

export interface KindReconciliationSummary {
  kind: string;
  localCount: number;
  remoteCount: number;
  toInsert: number;
  toUpdate: number;
  unchanged: number;
  skippedAdminEdited: number;
  items: ReconciliationPlanItem[];
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(',')}}`;
}

/**
 * Pure, idempotent reconciliation planner for catalog migrations.
 * - Never overwrites admin-edited rows unless `forceOverwriteAdmin` is explicitly true.
 * - Updates non-admin-edited rows when local content has changed (fixing stale-DB drift).
 * - Running a second time after applying produces 0 inserts and 0 updates.
 */
export function planCatalogReconciliation(
  kind: string,
  localItems: readonly any[],
  remoteRows: readonly CatalogRow[],
  options: { forceOverwriteAdmin?: boolean } = {},
): KindReconciliationSummary {
  const remoteById = new Map<string, CatalogRow>();
  for (const row of remoteRows) {
    if (row.kind === kind) {
      remoteById.set(String(row.id), row);
    }
  }

  let toInsert = 0;
  let toUpdate = 0;
  let unchanged = 0;
  let skippedAdminEdited = 0;
  const items: ReconciliationPlanItem[] = [];

  for (let i = 0; i < localItems.length; i += 1) {
    const data = localItems[i];
    const id = String(data?.id ?? i);
    const existing = remoteById.get(id);

    if (!existing) {
      toInsert += 1;
      items.push({ kind, id, action: 'insert', data });
      continue;
    }

    if (isAdminEditedCatalogRow(existing) && !options.forceOverwriteAdmin) {
      skippedAdminEdited += 1;
      items.push({ kind, id, action: 'skip_admin_edited', data });
      continue;
    }

    if (stableSerialize(existing.data) === stableSerialize(data)) {
      unchanged += 1;
      items.push({ kind, id, action: 'skip_unchanged', data });
      continue;
    }

    toUpdate += 1;
    items.push({ kind, id, action: 'update', data });
  }

  return {
    kind,
    localCount: localItems.length,
    remoteCount: remoteById.size,
    toInsert,
    toUpdate,
    unchanged,
    skippedAdminEdited,
    items,
  };
}

export function buildLocalCatalogGroups(): Record<string, any[]> {
  const ADMISSION_RECORDS = snapshot('records');
  return {
    careers: CAREERS_DATA,
    majors: MAJORS_DATA,
    major_categories: MAJOR_CATEGORIES,
    universities: UNIVERSITIES_DATA,
    admissions: ADMISSION_RECORDS,
    tasks: SIMULATION_TASKS,
    videos: VIDEO_STORIES_DATA,
    riasec_questions: RIASEC_QUESTIONS,
    career_values: CAREER_VALUES_LIST,
    riasec_info: Object.entries(RIASEC_INFO).map(([id, data]) => ({ id, ...data })),
    admission_tickers: admissions2026.ADMISSION_TICKER_2026,
    admission_regulations: admissions2026.MOET_REGULATIONS_2026,
    exam_libraries: admissions2026.OFFICIAL_EXAM_LIBRARIES,
    exam_sets: admissions2026.PRACTICE_EXAM_SETS,
    exam_stats: [{ id: '2026', ...admissions2026.EXAM_TARGET_STATS }],
    enterprise_partners: ENTERPRISE_PARTNERS,
    university_programs: snapshot('programs'),
    admission_coverage: snapshot('coverage'),
    // Note: consultation_experts is intentionally NOT seeded with synthetic data (empty by default).
    [CATALOG_META_KIND]: [
      {
        id: CATALOG_META_ID,
        schemaVersion: CATALOG_SCHEMA_VERSION,
        contentVersion: CATALOG_CONTENT_VERSION,
        updatedAt: '2026-12-09T00:00:00.000Z',
        reconciliationMode: 'preserve_admin_edits',
        managedEmptyKinds: ['consultation_experts'],
      },
    ],
  };
}

export async function runMigration(argv: string[] = process.argv.slice(2)) {
  const isDryRun = argv.includes('--dry-run');
  const forceOverwriteAdmin = argv.includes('--force-overwrite-admin');
  const files = readdirSync('supabase/migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const groups = buildLocalCatalogGroups();

  if (isDryRun) {
    const allowLiveDiff = argv.includes('--live');
    let remoteRows: CatalogRow[] = [];
    let connected = false;
    if (allowLiveDiff) {
      try {
        const db = database();
        remoteRows = await readCatalog(undefined, db);
        connected = true;
      } catch {
        connected = false;
      }
    }

    const summaries = Object.entries(groups).map(([kind, items]) =>
      planCatalogReconciliation(kind, items, remoteRows, { forceOverwriteAdmin }),
    );
    const totals = summaries.reduce(
      (acc, s) => ({
        localCount: acc.localCount + s.localCount,
        toInsert: acc.toInsert + s.toInsert,
        toUpdate: acc.toUpdate + s.toUpdate,
        unchanged: acc.unchanged + s.unchanged,
        skippedAdminEdited: acc.skippedAdminEdited + s.skippedAdminEdited,
      }),
      { localCount: 0, toInsert: 0, toUpdate: 0, unchanged: 0, skippedAdminEdited: 0 },
    );

    console.log(
      JSON.stringify(
        {
          mode: connected ? 'dry-run-live-diff' : 'dry-run-offline',
          schemaVersion: CATALOG_SCHEMA_VERSION,
          contentVersion: CATALOG_CONTENT_VERSION,
          reconciliationMode: forceOverwriteAdmin ? 'force_overwrite_admin' : 'preserve_admin_edits',
          sqlMigrations: files,
          totals,
          kinds: summaries.map(({ items: _items, ...rest }) => rest),
          enterpriseBatchesSeedCount: ENTERPRISE_BATCHES.length,
          consultationExpertsSeedCount: 0,
        },
        null,
        2,
      ),
    );
    return;
  }

  if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('[YOUR-PASSWORD]')) {
    const client = new Client({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: true, ca: readFileSync('supabase/prod-ca-2021.crt', 'utf8') },
      connectionTimeoutMillis: 15000,
    });
    await client.connect();
    try {
      await client.query(
        'create table if not exists public.cham_schema_migrations (name text primary key, applied_at timestamptz default now()); alter table public.cham_schema_migrations enable row level security; revoke all on public.cham_schema_migrations from anon, authenticated;',
      );
      for (const name of files) {
        const prior = await client.query(
          'select name from public.cham_schema_migrations where name=$1',
          [name],
        );
        if (prior.rowCount) continue;
        await client.query(readFileSync(`supabase/migrations/${name}`, 'utf8'));
        await client.query(
          'insert into public.cham_schema_migrations(name) values($1) on conflict do nothing',
          [name],
        );
        console.log('Applied migration:', name);
      }
    } finally {
      await client.end();
    }
  } else if (process.env.SUPABASE_ACCESS_TOKEN) {
    const ref = new URL(process.env.SUPABASE_URL!).hostname.split('.')[0];
    const sql = files.map((name) => readFileSync(`supabase/migrations/${name}`, 'utf8')).join('\n');
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: sql }),
    });
    if (!r.ok) throw new Error(`Management migration failed (${r.status})`);
  } else {
    throw new Error(
      'Set DATABASE_URL with the actual database password, or SUPABASE_ACCESS_TOKEN in .env (or pass --dry-run).',
    );
  }

  const db = database();
  const remoteRows = await readCatalog(undefined, db);

  for (const [kind, items] of Object.entries(groups)) {
    const plan = planCatalogReconciliation(kind, items, remoteRows, { forceOverwriteAdmin });
    const rowsToWrite = plan.items
      .filter((item) => item.action === 'insert' || item.action === 'update')
      .map((item) => ({ kind: item.kind, id: item.id, data: item.data }));

    for (let i = 0; i < rowsToWrite.length; i += 100) {
      checked(
        await db.from('catalog').upsert(rowsToWrite.slice(i, i + 100), {
          onConflict: 'kind,id',
          ignoreDuplicates: false,
        }),
      );
    }
    console.log(
      `${kind}: insert=${plan.toInsert}, update=${plan.toUpdate}, unchanged=${plan.unchanged}, skippedAdminEdited=${plan.skippedAdminEdited}`,
    );
  }

  checked(
    await db.from('enterprise_batches').upsert(
      ENTERPRISE_BATCHES.map((b) => ({
        id: b.id,
        data: { ...b, registeredSlots: 0, status: 'DANG_MO' },
        registered_slots: 0,
      })),
      { onConflict: 'id', ignoreDuplicates: true },
    ),
  );
  console.log(
    `Migrated versioned catalog (schema v${CATALOG_SCHEMA_VERSION}, content ${CATALOG_CONTENT_VERSION}). Admin edits preserved unless --force-overwrite-admin. Synthetic consultation experts were not seeded.`,
  );
}

const isMainModule =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  runMigration().catch(() => {
    console.error(
      'Migration failed. Check DATABASE_URL / SUPABASE_ACCESS_TOKEN and database permissions; no secrets are logged.',
    );
    process.exitCode = 1;
  });
}
