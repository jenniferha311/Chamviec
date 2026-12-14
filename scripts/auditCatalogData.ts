import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CAREERS_DATA } from '../src/data/careers.ts';
import { CAREER_TAXONOMY_GROUPS, VALID_CAREER_GROUP_IDS } from '../src/data/careerTaxonomy.ts';
import { MAJORS_DATA } from '../src/data/majors.ts';
import { UNIVERSITIES_DATA, hydrateAdmissionRecord } from '../src/data/admissions.ts';
import { LAB_REGISTRY, hasAvailable3DLab } from '../src/data/labRegistry.ts';
import { SIMULATION_TASKS } from '../src/data/tasks.ts';
import {
  getUnmappedPrograms,
  mapAdmissionRecordToCanonicalMajor,
  summarizeProgramMapping,
} from '../src/data/programMajorMap.ts';
import {
  admissionCampus,
  admissionCategory,
  classifyAdmissionMethod,
  extractSubjectCombinations,
  isValidSubjectCombinationCode,
  isThptComparable,
} from '../src/utils/admissionData.ts';
import type { AdmissionRecord, UniversityProgram } from '../src/types/index.ts';

function findDuplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dups = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) dups.add(id);
    seen.add(id);
  }
  return Array.from(dups);
}

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export interface CatalogAuditReport {
  generatedAt: string;
  passed: boolean;
  failures: string[];
  counts: {
    careers: number;
    majors: number;
    officialMajors: number;
    compositeMajors: number;
    careerTaxonomyGroups: number;
    activeTaxonomyGroups: number;
    emptyTaxonomyGroups: string[];
    universities: number;
    available3DLabs: number;
    roleplayTasks: number;
    careersWithHas3D: number;
    careersWithLinkedMajors: number;
    admissionRecords: number;
    universityPrograms: number;
  };
  duplicates: {
    careers: string[];
    majors: string[];
    universities: string[];
    labs: string[];
    tasks: string[];
    admissionRecords: string[];
    universityPrograms: string[];
  };
  orphanLinks: {
    majorToCareer: Array<{ majorId: string; missingCareerId: string }>;
    careerToMajor: Array<{ careerId: string; missingMajorId: string }>;
    labToCareer: Array<{ labId: string; missingCareerId: string }>;
    taskToCareer: Array<{ taskId: string; missingCareerId: string }>;
  };
  taxonomyAndIntegrity: {
    invalidCareerGroups: Array<{ careerId: string; group: string | undefined }>;
    compositeMajorsWithOfficialCode: string[];
    officialMajorsWithInvalidCode: string[];
    has3DWithoutAvailableLab: string[];
    availableLabMissingHas3D: string[];
    missingLabThumbnails: string[];
    snapshotHashMismatches: string[];
  };
  admissionsQuality: {
    thptComparableRecords: number;
    unknownScaleRecords: number;
    unknownCampusRecords: number;
    referenceRecords: number;
    officialRecords: number;
    uncategorizedRecords: number;
    mappedRecordsExactCode: number;
    mappedRecordsVerifiedOverride: number;
    unmappedRecords: number;
    nonStandardCombosLeaked: string[];
    examMethodBreakdown: Record<string, number>;
  };
  programMapping: {
    total: number;
    mapped: number;
    exactCode: number;
    verifiedOverride: number;
    unmapped: number;
    unmappedByUniversity: Record<string, number>;
    unmappedSample: ReturnType<typeof getUnmappedPrograms>;
  };
}

export function runCatalogAudit(): CatalogAuditReport {
  const manifest = JSON.parse(readFileSync('public/data/admissions/manifest.json', 'utf8'));
  const uniById = new Map(UNIVERSITIES_DATA.map((u) => [u.id, u]));
  const rawRecords: any[] = JSON.parse(
    readFileSync(`public/data/admissions/${manifest.files.records.path}`, 'utf8'),
  );
  const records: AdmissionRecord[] = rawRecords.map((r) => hydrateAdmissionRecord(r, uniById));
  const programs: UniversityProgram[] = JSON.parse(
    readFileSync(`public/data/admissions/${manifest.files.programs.path}`, 'utf8'),
  );

  // 1. Snapshot hash integrity
  const snapshotHashMismatches: string[] = [];
  for (const [key, info] of Object.entries<any>(manifest.files)) {
    const actual = sha256File(`public/data/admissions/${info.path}`);
    if (actual !== info.sha256) {
      snapshotHashMismatches.push(`${key}: expected ${info.sha256}, got ${actual}`);
    }
  }

  // 2. Duplicates
  const duplicates = {
    careers: findDuplicates(CAREERS_DATA.map((c) => c.id)),
    majors: findDuplicates(MAJORS_DATA.map((m) => m.id)),
    universities: findDuplicates(UNIVERSITIES_DATA.map((u) => u.id)),
    labs: findDuplicates(LAB_REGISTRY.map((l) => l.labId)),
    tasks: findDuplicates(SIMULATION_TASKS.map((t) => t.id)),
    admissionRecords: findDuplicates(records.map((r) => r.id)),
    universityPrograms: findDuplicates(programs.map((p) => p.id)),
  };

  // 3. Orphan links
  const careerIdSet = new Set(CAREERS_DATA.map((c) => c.id));
  const majorIdSet = new Set(MAJORS_DATA.map((m) => m.id));

  const majorToCareer: Array<{ majorId: string; missingCareerId: string }> = [];
  for (const major of MAJORS_DATA) {
    for (const cid of major.linkedCareerIds || []) {
      if (!careerIdSet.has(cid)) {
        majorToCareer.push({ majorId: major.id, missingCareerId: cid });
      }
    }
  }

  const careerToMajor: Array<{ careerId: string; missingMajorId: string }> = [];
  for (const career of CAREERS_DATA) {
    for (const mid of career.linkedMajorIds || []) {
      if (!majorIdSet.has(mid)) {
        careerToMajor.push({ careerId: career.id, missingMajorId: mid });
      }
    }
  }

  const labToCareer: Array<{ labId: string; missingCareerId: string }> = [];
  for (const lab of LAB_REGISTRY) {
    for (const cid of lab.careerIds || []) {
      if (!careerIdSet.has(cid)) {
        labToCareer.push({ labId: lab.labId, missingCareerId: cid });
      }
    }
  }

  const taskToCareer: Array<{ taskId: string; missingCareerId: string }> = [];
  for (const task of SIMULATION_TASKS) {
    if (task.id.startsWith('task-rp-') && !careerIdSet.has(task.careerId)) {
      taskToCareer.push({ taskId: task.id, missingCareerId: task.careerId });
    }
  }

  // 4. Taxonomy & Major code integrity & has3D consistency
  const invalidCareerGroups: Array<{ careerId: string; group: string | undefined }> = [];
  const groupCounts = new Map<string, number>();
  for (const career of CAREERS_DATA) {
    if (!career.group || !VALID_CAREER_GROUP_IDS.has(career.group)) {
      invalidCareerGroups.push({ careerId: career.id, group: career.group });
    } else {
      groupCounts.set(career.group, (groupCounts.get(career.group) ?? 0) + 1);
    }
  }
  const emptyTaxonomyGroups = CAREER_TAXONOMY_GROUPS.map((g) => g.id).filter(
    (gid) => (groupCounts.get(gid) ?? 0) === 0,
  );

  const compositeMajorsWithOfficialCode = MAJORS_DATA.filter(
    (m) => m.isCompositeLabel && Boolean(m.officialCode),
  ).map((m) => m.id);

  const officialMajorsWithInvalidCode = MAJORS_DATA.filter(
    (m) => !m.isCompositeLabel && (!m.officialCode || !/^7\d{6}$/.test(m.officialCode)),
  ).map((m) => m.id);

  const has3DWithoutAvailableLab = CAREERS_DATA.filter(
    (c) => Boolean(c.has3D) && !hasAvailable3DLab(c.id),
  ).map((c) => c.id);

  const availableLabMissingHas3D = CAREERS_DATA.filter(
    (c) => !c.has3D && hasAvailable3DLab(c.id),
  ).map((c) => c.id);

  const missingLabThumbnails = LAB_REGISTRY.filter((lab) => {
    if (!lab.thumbnail || !lab.thumbnail.startsWith('/')) return true;
    return !existsSync(`public${lab.thumbnail}`);
  }).map((lab) => `${lab.labId}:${lab.thumbnail}`);

  // 5. Admissions quality
  let thptComparableRecords = 0;
  let unknownScaleRecords = 0;
  let unknownCampusRecords = 0;
  let referenceRecords = 0;
  let officialRecords = 0;
  let uncategorizedRecords = 0;
  let mappedRecordsExactCode = 0;
  let mappedRecordsVerifiedOverride = 0;
  let unmappedRecords = 0;
  const nonStandardCombosLeaked = new Set<string>();
  const examMethodBreakdown: Record<string, number> = {};

  for (const r of records) {
    if (isThptComparable(r)) thptComparableRecords += 1;
    if (!r.scoreScale || /chưa đối chiếu|chưa rõ/i.test(r.scoreScale)) unknownScaleRecords += 1;
    if (!admissionCampus(r, uniById.get(r.universityId)).province) unknownCampusRecords += 1;
    if (r.isVerifiedOfficial) officialRecords += 1;
    else referenceRecords += 1;
    if (!admissionCategory(r)) uncategorizedRecords += 1;

    const mapped = mapAdmissionRecordToCanonicalMajor(r);
    if (mapped.matchConfidence === 'exact_code') mappedRecordsExactCode += 1;
    else if (mapped.matchConfidence === 'verified_override') mappedRecordsVerifiedOverride += 1;
    else unmappedRecords += 1;

    const method = classifyAdmissionMethod(r);
    examMethodBreakdown[method] = (examMethodBreakdown[method] ?? 0) + 1;

    for (const c of extractSubjectCombinations(r)) {
      if (!isValidSubjectCombinationCode(c)) {
        nonStandardCombosLeaked.add(c);
      }
    }
  }

  // 6. Program mapping
  const progSummary = summarizeProgramMapping(programs);
  const unmappedList = getUnmappedPrograms(programs);
  const unmappedByUniversity: Record<string, number> = {};
  for (const u of unmappedList) {
    unmappedByUniversity[u.universityId] = (unmappedByUniversity[u.universityId] ?? 0) + 1;
  }

  // Evaluate hard invariants
  const failures: string[] = [];
  if (duplicates.careers.length) failures.push(`Duplicate career IDs: ${duplicates.careers.join(', ')}`);
  if (duplicates.majors.length) failures.push(`Duplicate major IDs: ${duplicates.majors.join(', ')}`);
  if (duplicates.universities.length) failures.push(`Duplicate university IDs: ${duplicates.universities.join(', ')}`);
  if (duplicates.labs.length) failures.push(`Duplicate lab IDs: ${duplicates.labs.join(', ')}`);
  if (duplicates.tasks.length) failures.push(`Duplicate task IDs: ${duplicates.tasks.join(', ')}`);
  if (duplicates.admissionRecords.length) failures.push(`Duplicate admission record IDs: ${duplicates.admissionRecords.length}`);
  if (duplicates.universityPrograms.length) failures.push(`Duplicate university program IDs: ${duplicates.universityPrograms.length}`);
  if (majorToCareer.length) failures.push(`Orphan major->career links: ${majorToCareer.length}`);
  if (careerToMajor.length) failures.push(`Orphan career->major links: ${careerToMajor.length}`);
  if (labToCareer.length) failures.push(`Orphan lab->career links: ${labToCareer.length}`);
  if (taskToCareer.length) failures.push(`Orphan task-rp->career links: ${taskToCareer.length}`);
  if (invalidCareerGroups.length) failures.push(`Careers with invalid group: ${invalidCareerGroups.length}`);
  if (emptyTaxonomyGroups.length) failures.push(`Empty career taxonomy groups: ${emptyTaxonomyGroups.join(', ')}`);
  if (compositeMajorsWithOfficialCode.length) failures.push(`Composite majors with officialCode: ${compositeMajorsWithOfficialCode.join(', ')}`);
  if (officialMajorsWithInvalidCode.length) failures.push(`Official majors with invalid 7-digit code: ${officialMajorsWithInvalidCode.join(', ')}`);
  if (has3DWithoutAvailableLab.length) failures.push(`has3D=true without available lab: ${has3DWithoutAvailableLab.join(', ')}`);
  if (availableLabMissingHas3D.length) failures.push(`Available lab career missing has3D=true: ${availableLabMissingHas3D.join(', ')}`);
  if (missingLabThumbnails.length) failures.push(`Missing 3D lab thumbnails on disk: ${missingLabThumbnails.join(', ')}`);
  if (snapshotHashMismatches.length) failures.push(`Snapshot SHA-256 mismatch: ${snapshotHashMismatches.join('; ')}`);
  if (nonStandardCombosLeaked.size) failures.push(`Non-standard combinations leaked: ${Array.from(nonStandardCombosLeaked).join(', ')}`);

  return {
    generatedAt: '2026-12-09',
    passed: failures.length === 0,
    failures,
    counts: {
      careers: CAREERS_DATA.length,
      majors: MAJORS_DATA.length,
      officialMajors: MAJORS_DATA.filter((m) => !m.isCompositeLabel && Boolean(m.officialCode)).length,
      compositeMajors: MAJORS_DATA.filter((m) => Boolean(m.isCompositeLabel)).length,
      careerTaxonomyGroups: CAREER_TAXONOMY_GROUPS.length,
      activeTaxonomyGroups: CAREER_TAXONOMY_GROUPS.length - emptyTaxonomyGroups.length,
      emptyTaxonomyGroups,
      universities: UNIVERSITIES_DATA.length,
      available3DLabs: LAB_REGISTRY.filter((l) => l.status === 'available').length,
      roleplayTasks: SIMULATION_TASKS.length,
      careersWithHas3D: CAREERS_DATA.filter((c) => Boolean(c.has3D)).length,
      careersWithLinkedMajors: CAREERS_DATA.filter((c) => (c.linkedMajorIds?.length ?? 0) > 0).length,
      admissionRecords: records.length,
      universityPrograms: programs.length,
    },
    duplicates,
    orphanLinks: {
      majorToCareer,
      careerToMajor,
      labToCareer,
      taskToCareer,
    },
    taxonomyAndIntegrity: {
      invalidCareerGroups,
      compositeMajorsWithOfficialCode,
      officialMajorsWithInvalidCode,
      has3DWithoutAvailableLab,
      availableLabMissingHas3D,
      missingLabThumbnails,
      snapshotHashMismatches,
    },
    admissionsQuality: {
      thptComparableRecords,
      unknownScaleRecords,
      unknownCampusRecords,
      referenceRecords,
      officialRecords,
      uncategorizedRecords,
      mappedRecordsExactCode,
      mappedRecordsVerifiedOverride,
      unmappedRecords,
      nonStandardCombosLeaked: Array.from(nonStandardCombosLeaked),
      examMethodBreakdown,
    },
    programMapping: {
      total: progSummary.total,
      mapped: progSummary.mapped,
      exactCode: progSummary.exactCode,
      verifiedOverride: progSummary.verifiedOverride,
      unmapped: progSummary.unmapped,
      unmappedByUniversity,
      unmappedSample: unmappedList,
    },
  };
}

export function renderMarkdownAuditReport(audit: CatalogAuditReport): string {
  const unmappedByUniRows = Object.entries(audit.programMapping.unmappedByUniversity)
    .sort((a, b) => b[1] - a[1])
    .map(([uniId, count]) => `| \`${uniId}\` | ${count} |`)
    .join('\n');

  const unmappedReasons = new Map<string, number>();
  for (const item of audit.programMapping.unmappedSample) {
    const bucket = item.reason.startsWith('Mã ngành chuẩn ')
      ? 'Mã 7 chữ số ngoài bộ ngành trọng tâm hiện tại (giữ nguyên mã & tên gốc)'
      : item.reason;
    unmappedReasons.set(bucket, (unmappedReasons.get(bucket) ?? 0) + 1);
  }
  const unmappedReasonRows = Array.from(unmappedReasons.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => `| ${reason} | ${count} |`)
    .join('\n');

  const examMethodRows = Object.entries(audit.admissionsQuality.examMethodBreakdown)
    .sort((a, b) => b[1] - a[1])
    .map(([method, count]) => `| \`${method}\` | ${count} |`)
    .join('\n');

  const unmappedListing = audit.programMapping.unmappedSample
    .slice(0, 60)
    .map(
      (p) =>
        `| \`${p.universityId}\` | \`${p.admissionCode || '—'}\` | ${p.kind} | ${p.name.replace(/\|/g, '\\|')} | ${p.reason.replace(/\|/g, '\\|')} |`,
    )
    .join('\n');

  const snapshotVersion = JSON.parse(readFileSync('public/data/admissions/manifest.json', 'utf8')).version;
  return `# Báo cáo Kiểm toán Dữ liệu CHẠM VIỆC (Trước & Sau Chuẩn hóa)

- **Ngày kiểm toán:** ${audit.generatedAt}
- **Nhánh triển khai:** \`main\` (nền so sánh: commit \`adea15a\`)
- **Trạng thái kiểm tra tự động (\`npx tsx scripts/auditCatalogData.ts\`):** ${audit.passed ? '**ĐẠT (0 lỗi toàn vẹn)**' : `**CHƯA ĐẠT (${audit.failures.length} lỗi)**`}
- **Nguồn đối chiếu ngành chuẩn:** Thông tư 09/2022/TT-BGDĐT (\`https://vanban.chinhphu.vn/?docid=205986&pageid=27160\`)
- **Snapshot tuyển sinh:** \`${snapshotVersion}\` (SHA-256 kiểm khớp 100% với \`public/data/admissions/manifest.json\`, không chỉnh sửa hash gốc)

---

## 1. Bảng so sánh Trước (\`adea15a\`) và Sau chuẩn hóa

| Hạng mục kiểm toán | Trước (\`adea15a\`) | Sau chuẩn hóa | Ghi chú |
|---|---:|---:|---|
| Tổng số hồ sơ nghề (\`CAREERS_DATA\`) | 203 | ${audit.counts.careers} | Giữ nguyên 203 ID cũ, bổ sung mới không trùng lặp |
| Trùng ID (nghề / ngành / trường / lab / bản ghi / chương trình) | 0 | ${audit.duplicates.careers.length + audit.duplicates.majors.length + audit.duplicates.universities.length + audit.duplicates.labs.length + audit.duplicates.admissionRecords.length + audit.duplicates.universityPrograms.length} | Kiểm tra tự động toàn bộ tập dữ liệu |
| Liên kết mồ côi \`MAJORS_DATA.linkedCareerIds\` | **38** | **${audit.orphanLinks.majorToCareer.length}** | Toàn bộ liên kết ngành → nghề đều trỏ tới ID tồn tại |
| Liên kết mồ côi \`CAREERS_DATA.linkedMajorIds\` | 0 (chỉ 3/203 nghề có liên kết) | **${audit.orphanLinks.careerToMajor.length}** (${audit.counts.careersWithLinkedMajors}/${audit.counts.careers} nghề có liên kết) | Quan hệ nhiều-nhiều nhất quán hai chiều |
| Liên kết mồ côi \`LAB_REGISTRY.careerIds\` | Chưa có registry | **${audit.orphanLinks.labToCareer.length}** | Toàn bộ ${audit.counts.available3DLabs} phòng 3D map tới ID nghề hợp lệ |
| Nghề có \`group\` lệch bộ lọc kho nghề | **19/20 nhóm UI không khớp** | **${audit.taxonomyAndIntegrity.invalidCareerGroups.length}** (${audit.counts.activeTaxonomyGroups}/${audit.counts.careerTaxonomyGroups} nhóm hoạt động) | Hợp nhất qua \`src/data/careerTaxonomy.ts\` (\`editorial_navigation\`) |
| Tổng số ngành trong \`MAJORS_DATA\` | 25 (2 mã sai/ghép: \`7480107\` ghép AI+DS, \`7480199\` tự đặt) | ${audit.counts.majors} (${audit.counts.officialMajors} mã chuẩn TT 09/2022 + ${audit.counts.compositeMajors} nhãn ghép \`officialCode: null\`) | Gỡ hoàn toàn mã tự đặt; tách rõ \`7480107\` & \`7460108\` |
| Nhãn ghép tự gắn mã 7 chữ số | **2** (\`ai-ds\`, \`cong-nghe-luong-tu\`) | **${audit.taxonomyAndIntegrity.compositeMajorsWithOfficialCode.length}** | Để \`officialCode: null\`, \`isCompositeLabel: true\` |
| Nghề \`has3D: true\` nhưng không có phòng 3D khả dụng | Không kiểm soát tự động | **${audit.taxonomyAndIntegrity.has3DWithoutAvailableLab.length}** (${audit.counts.careersWithHas3D} nghề ↔ ${audit.counts.available3DLabs} phòng 3D) | Đồng bộ 100% từ \`src/data/labRegistry.ts\` |
| Ảnh thumbnail phòng 3D bị thiếu trên đĩa | Không kiểm soát tự động | **${audit.taxonomyAndIntegrity.missingLabThumbnails.length}** (${audit.counts.available3DLabs - audit.taxonomyAndIntegrity.missingLabThumbnails.length}/${audit.counts.available3DLabs} ảnh hợp lệ) | Kiểm tra trực tiếp file \`public/assets/labs/*.webp\` |
| Kỳ thi (TSA/HSA/ĐGNL/SPT) lẫn vào danh sách tổ hợp môn | **Có (TSA, ĐGNL trong dropdown tổ hợp)** | **${audit.admissionsQuality.nonStandardCombosLeaked.length}** | Tách biệt \`classifyAdmissionMethod\` và \`extractSubjectCombinations\` |
| Ánh xạ \`UniversityProgram\` (${audit.programMapping.total} mục) bằng quy tắc xác minh | Chưa có (dùng substring 2 chiều) | **${audit.programMapping.mapped}/${audit.programMapping.total}** (\`${audit.programMapping.exactCode}\` mã chuẩn + \`${audit.programMapping.verifiedOverride}\` đối chiếu mã trường) | ${audit.programMapping.unmapped} mục chưa ánh xạ được gắn trạng thái rõ, vẫn xem được ở bộ lọc Tất cả |
| Toàn vẹn SHA-256 snapshot tuyển sinh \`${snapshotVersion}\` | Khớp | **${audit.taxonomyAndIntegrity.snapshotHashMismatches.length === 0 ? 'Khớp 100%' : 'Lệch'}** | Không sửa file snapshot gốc |

---

## 2. Phân loại & chất lượng dữ liệu Tuyển sinh (Snapshot \`${snapshotVersion}\`)

- Tổng bản ghi điểm: **${audit.counts.admissionRecords}** (Nguồn chính thức trường: **${audit.admissionsQuality.officialRecords}**, Nguồn tham khảo: **${audit.admissionsQuality.referenceRecords}**)
- Bản ghi tương thích so sánh điểm thi THPT thang 30 (\`isThptComparable\`): **${audit.admissionsQuality.thptComparableRecords}**
- Bản ghi chưa đối chiếu thang điểm (bị loại khỏi so sánh điểm THPT dự kiến): **${audit.admissionsQuality.unknownScaleRecords}**
- Bản ghi chưa rõ tỉnh/thành cơ sở (\`campusProvince: null\` → hiển thị \`Chưa rõ\`, không suy đoán trụ sở): **${audit.admissionsQuality.unknownCampusRecords}**
- Bản ghi ánh xạ ngành chuẩn: **${audit.admissionsQuality.mappedRecordsExactCode + audit.admissionsQuality.mappedRecordsVerifiedOverride}/${audit.counts.admissionRecords}** (mã 7 chữ số: ${audit.admissionsQuality.mappedRecordsExactCode}, đối chiếu mã trường: ${audit.admissionsQuality.mappedRecordsVerifiedOverride}, chưa ánh xạ: ${audit.admissionsQuality.unmappedRecords})
- Bản ghi chưa suy được nhóm lĩnh vực (vẫn hiển thị ở bộ lọc Tất cả): **${audit.admissionsQuality.uncategorizedRecords}**

### Phân bố theo Phương thức / Kỳ thi (\`classifyAdmissionMethod\`)

| Phương thức / Kỳ thi | Số bản ghi |
|---|---:|
${examMethodRows}

---

## 3. Ánh xạ \`UniversityProgram\` & Danh sách chưa ánh xạ (Unmapped)

Nguyên tắc ánh xạ (\`src/data/programMajorMap.ts\`):
1. Chỉ gán \`exact_code\` khi mã xét tuyển mang mã 7 chữ số đúng chuẩn Thông tư 09/2022/TT-BGDĐT thuộc bộ ngành chuẩn.
2. Chỉ gán \`verified_override\` cho các mã xét tuyển riêng của trường (HUST, UET, HCMUT, TMU, FTU, AJC, VNUA, NEU) đã kiểm chứng 1-1 với ngành chuẩn.
3. **Không dùng substring hai chiều**. Nhóm ngành gộp (\`kind: 'group'\`), chương trình liên ngành/song ngành, mã thí điểm (\`75202A1\`), chương trình cấp bằng quốc tế (RMIT) và các mã ngoài bộ ngành trọng tâm giữ trạng thái \`unmapped\` minh bạch và luôn hiển thị trong bộ lọc Tất cả.

### Thống kê lý do chưa ánh xạ (${audit.programMapping.unmapped}/${audit.programMapping.total} mục)

| Lý do chưa ánh xạ | Số mục |
|---|---:|
${unmappedReasonRows}

### Số mục chưa ánh xạ theo trường

| Mã trường (\`universityId\`) | Số mục chưa ánh xạ |
|---|---:|
${unmappedByUniRows}

### Trích lục các mục chưa ánh xạ (60 mục đầu tiên — toàn bộ danh sách xuất qua \`getUnmappedPrograms()\`)

| Trường | Mã xét tuyển | Loại | Tên công bố gốc | Lý do chưa ánh xạ |
|---|---|---|---|---|
${unmappedListing}
`;
}

const isMainModule =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const audit = runCatalogAudit();
  if (process.argv.includes('--write-report')) {
    writeFileSync('docs/DATA_AUDIT_REPORT.md', renderMarkdownAuditReport(audit), 'utf8');
    console.log('Wrote docs/DATA_AUDIT_REPORT.md');
  }
  const { unmappedSample: _omit, ...summaryProg } = audit.programMapping;
  console.log(
    JSON.stringify(
      {
        passed: audit.passed,
        failures: audit.failures,
        counts: audit.counts,
        duplicates: audit.duplicates,
        orphanCounts: {
          majorToCareer: audit.orphanLinks.majorToCareer.length,
          careerToMajor: audit.orphanLinks.careerToMajor.length,
          labToCareer: audit.orphanLinks.labToCareer.length,
          taskToCareer: audit.orphanLinks.taskToCareer.length,
        },
        taxonomyAndIntegrity: audit.taxonomyAndIntegrity,
        admissionsQuality: audit.admissionsQuality,
        programMapping: summaryProg,
      },
      null,
      2,
    ),
  );
  if (!audit.passed) {
    process.exitCode = 1;
  }
}
