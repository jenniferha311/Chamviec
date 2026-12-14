import { isDeepStrictEqual } from 'node:util';
import { isAdminEditedCatalogRow, type CatalogRow } from '../src/server/catalog.ts';

// Keep delete and ON CONFLICT predicates aligned with isAdminEditedCatalogRow.
// Qualify against the existing row, not excluded.data.
export const IMPORTABLE_CATALOG_ROW = `
  public.catalog.edited_by_admin IS NOT TRUE
  AND coalesce(public.catalog.data->>'editedByAdmin', '') <> 'true'
  AND coalesce(public.catalog.data->>'_adminEdited', '') <> 'true'
  AND coalesce(public.catalog.data->>'adminEditedAt', '') = ''`;

// Compare manual exceptions to the pre-import backup, not the seed. Include
// retired IDs as well so a deletion of a protected row rolls back the import.
export function verifyAdmissionReadback(
  kind: string,
  source: { id: string }[],
  backup: CatalogRow[],
  actual: CatalogRow[],
) {
  const expected = new Map(source.map((row) => [row.id, row]));
  const protectedIds = new Set<string>();
  for (const row of backup) {
    if (row.kind !== kind || !isAdminEditedCatalogRow(row)) continue;
    expected.set(row.id, row.data);
    protectedIds.add(row.id);
  }
  for (const row of actual) {
    if (!expected.has(row.id)) continue;
    if (!isDeepStrictEqual(row.data, expected.get(row.id)) ||
        (protectedIds.has(row.id) && !isAdminEditedCatalogRow(row))) {
      throw new Error(`Database readback differs: ${kind}/${row.id}`);
    }
    expected.delete(row.id);
  }
  if (expected.size) throw new Error(`Database readback incomplete: ${kind}`);
}
