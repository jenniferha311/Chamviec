import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyAdmissionReadback } from '../scripts/admissionImportGuards.ts';
import { planCatalogReconciliation } from '../scripts/migrateSupabase.ts';
import { loadAdmissionSnapshot } from '../scripts/admissionSnapshot.ts';
import { adminCatalogRow } from '../src/server/catalog.ts';
import { reconcileCatalogDataset } from '../src/utils/catalog.ts';
import { generateRecommendations } from '../src/utils/recommendation.ts';
import { RIASEC_MAX_SCORES } from '../src/utils/riasec.ts';
import { filterAdmissionRecords, isThptComparable } from '../src/utils/admissionData.ts';
import type { AdmissionRecord, StudentProfile } from '../src/types/index.ts';

test('server marks manual corrections and both catalog clients and migration preserve them', () => {
  const local = [{ id: 'a', cutoffScore: 24 }];
  const manual = adminCatalogRow('admissions', 'a', { id: 'a', cutoffScore: 26, editedByAdmin: false });
  assert.equal(manual.edited_by_admin, true);
  assert.equal(manual.data.editedByAdmin, true);
  assert.equal(manual.admin_edited_at, manual.data.adminEditedAt);
  assert.equal(planCatalogReconciliation('admissions', local, [manual]).items[0].action, 'skip_admin_edited');
  assert.deepEqual(reconcileCatalogDataset<{ id?: string }>(local, [manual], { remoteIsStale: true }), [manual.data]);
});

test('readback requires intact manual edits, including retired IDs, and the rest of the new seed', () => {
  const kind = 'admissions';
  const source = [{ id: 'a', score: 24 }, { id: 'b', score: 23 }];
  const backup = [
    { kind, id: 'a', edited_by_admin: true, data: { id: 'a', score: 26 } },
    { kind, id: 'legacy', data: { id: 'legacy', _adminEdited: true } },
  ];
  const fresh = { kind, id: 'b', data: source[1] };
  verifyAdmissionReadback(kind, source, backup, [fresh, ...backup]);
  assert.throws(() => verifyAdmissionReadback(kind, source, backup, [fresh, backup[0]]));
  assert.throws(() => verifyAdmissionReadback(kind, source, backup, backup));
  assert.throws(() => verifyAdmissionReadback(kind, source, backup, [fresh, { ...backup[0], data: source[0] }, backup[1]]));
});

test('legacy profile labels give the same ranked matches across languages', () => {
  const rank = (subject: string, language: 'vi' | 'en') => generateRecommendations({
    favoriteSubjects: [subject], riasecScores: RIASEC_MAX_SCORES,
  } as StudentProfile, language).recommendations.map((r) => [r.career.id, r.matchScore, r.breakdown.subjectsScore]);
  for (const [vi, en] of [
    ['Toán học', 'Mathematics'], ['Tin học', 'Informatics / CS'], ['Công nghệ', 'Technology / Engineering'],
    ['Giáo dục kinh tế & Pháp luật', 'Economics & Law'], ['Mỹ thuật / Âm nhạc', 'Arts / Music'],
  ]) {
    const expected = rank(vi, 'vi');
    assert.ok(expected.some((r) => Number(r[2]) > 0), vi);
    assert.deepEqual(rank(en, 'vi'), expected);
    assert.deepEqual(rank(en, 'en'), expected);
    assert.deepEqual(rank(vi, 'en'), expected);
  }
});

test('N00 is filterable from raw snapshot labels even with empty parsed combinations', () => {
  const rows: AdmissionRecord[] = loadAdmissionSnapshot().groups.admissions;
  const music = rows.filter((r) => /\bN00\b/.test(r.subjectCombination));
  assert.ok(music.length > 0);
  assert.deepEqual(filterAdmissionRecords(rows, [], { subjectCombinations: ['N00'] }), music);
});

test('weighted cutoffs remain browsable but are not comparable to a raw THPT estimate', () => {
  const base = { id: 'a', scoreType: 'cutoff', scoreScale: 'Thang 30', cutoffScore: 24.58,
    method: 'Điểm thi THPT', subjectCombination: 'X25; X26; D01' } as AdmissionRecord;
  assert.ok(isThptComparable(base));
  assert.ok(isThptComparable({ ...base, subCriteria: 'Không nhân hệ số 2' }));
  for (const row of [
    { ...base, subCriteria: 'Ngoại ngữ hệ số 2' }, { ...base, subCriteria: 'Toán nhân 2' },
    { ...base, calculationFormula: 'Toán + Văn + Anh x2' }, { ...base, subjectCombination: 'Toán, Anh, Sinh × 2' },
  ]) {
    assert.equal(isThptComparable(row), false);
    assert.equal(filterAdmissionRecords([row], [], {}).length, 1);
  }
});
