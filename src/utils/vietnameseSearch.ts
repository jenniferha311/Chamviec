import type {
  AdmissionRecord,
  Career,
  Major,
  University,
  UniversityProgram,
} from '../types/index.ts';

/**
 * Remove Vietnamese accents/diacritics and convert to clean lowercase search string.
 */
export function removeVietnameseTones(str: string): string {
  if (!str) return '';
  let res = str.toLowerCase();
  res = res.replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, 'a');
  res = res.replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, 'e');
  res = res.replace(/ì|í|ị|ỉ|ĩ/g, 'i');
  res = res.replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, 'o');
  res = res.replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, 'u');
  res = res.replace(/ỳ|ý|ỵ|ỷ|ỹ/g, 'y');
  res = res.replace(/đ/g, 'd');
  // Normalization for combining diacritical marks
  res = res.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return res.trim().replace(/\s+/g, ' ');
}

/**
 * Accent-folded, punctuation-relaxed search normalizer (useful for codes, acronyms, hyphenated terms).
 */
export function normalizeSearchText(str: string | undefined | null): string {
  if (!str) return '';
  return removeVietnameseTones(str)
    .replace(/[–—/_.,:;()[\]{}+|&]+/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Controlled search-only synonym/alias expansions.
 * Used exclusively to improve query recall (e.g., "HVAC" -> "ky thuat nhiet", "dien" -> "ky thuat dien");
 * NEVER alters official degree titles, major codes, or program classifications.
 */
const SEARCH_ALIAS_MAP: Record<string, string[]> = {
  hvac: ['nhiet lanh', 'dieu hoa khong khi', 'ky thuat nhiet', 'thong gio'],
  bms: ['quan ly toa nha', 'tu dong hoa toa nha', 'dieu khien va tu dong hoa'],
  'kho lanh': ['chuoi lanh', 'ky thuat nhiet', 'nhiet lanh'],
  'lo hoi': ['nhiet cong nghiep', 'ky thuat nhiet'],
  'data center': ['trung tam du lieu', 'lam mat trung tam du lieu'],
  'dien cong nghiep': ['ky thuat dien', 'tu dien', 'he thong dien'],
  dien: ['ky thuat dien', 'dien cong nghiep', 'he thong dien'],
  solar: ['dien mat troi', 'nang luong mat troi', 'nang luong tai tao'],
  'dien mat troi': ['solar', 'nang luong tai tao', 'quang dien'],
  ev: ['xe dien', 'o to dien', 'pin xe dien', 'tram sac'],
  'xe dien': ['ev', 'o to dien', 'pin xe dien', 'tram sac'],
  cntt: ['cong nghe thong tin'],
  khmt: ['khoa hoc may tinh'],
  ktpm: ['ky thuat phan mem'],
  attt: ['an toan thong tin', 'an ninh mang'],
  ai: ['tri tue nhan tao', 'machine learning'],
  tmdt: ['thuong mai dien tu'],
  qtkd: ['quan tri kinh doanh'],
  kdqt: ['kinh doanh quoc te'],
  tckt: ['tai chinh ngan hang'],
  tcnh: ['tai chinh ngan hang'],
  logistics: ['chuoi cung ung', 'xuat nhap khau'],
  tdh: ['tu dong hoa', 'dieu khien va tu dong hoa'],
  dtvt: ['dien tu vien thong'],
};

/**
 * Expands a normalized user query with controlled domain search aliases.
 */
export function expandSearchTerms(query: string): string[] {
  const clean = normalizeSearchText(query);
  if (!clean) return [];
  const terms = new Set<string>([clean]);
  const directAliases = SEARCH_ALIAS_MAP[clean];
  if (directAliases) {
    for (const alias of directAliases) terms.add(alias);
  }
  return Array.from(terms);
}

/**
 * Checks if search text matches target text (both accented and unaccented, punctuation-tolerant).
 */
export function matchQuery(target: string | undefined | null, query: string): boolean {
  if (!target || !query) return false;
  const cleanQuery = removeVietnameseTones(query);
  if (!cleanQuery) return false;
  const cleanTarget = removeVietnameseTones(target);
  if (cleanTarget.includes(cleanQuery)) return true;

  const normQuery = normalizeSearchText(query);
  if (!normQuery) return false;
  const normTarget = normalizeSearchText(target);
  return normTarget.includes(normQuery);
}

function buildNormalizedHaystack(fields: Array<string | undefined | null>): string {
  const parts: string[] = [];
  for (const f of fields) {
    if (typeof f === 'string' && f.trim().length > 0) {
      const norm = normalizeSearchText(f);
      if (norm) parts.push(norm);
    }
  }
  return parts.join(' ');
}

function matchHaystackWithAliases(combinedNorm: string, query: string): boolean {
  if (!query || !query.trim()) return true;
  if (!combinedNorm) return false;

  const expanded = expandSearchTerms(query);
  for (const term of expanded) {
    if (combinedNorm.includes(term)) return true;
  }

  // Token-level AND fallback for multi-word queries (e.g., "hust dien", "ky thuat nhiet")
  const tokens = normalizeSearchText(query)
    .split(' ')
    .filter((token) => token.length >= 2);
  if (tokens.length > 1 && tokens.every((token) => combinedNorm.includes(token))) {
    return true;
  }

  return false;
}

/**
 * Matches a query (plus controlled domain aliases) across multiple candidate fields.
 * For multi-word queries, checks direct/alias phrase match first, then verifies all tokens appear across fields.
 */
export function matchFieldsWithAliases(
  fields: Array<string | undefined | null>,
  query: string,
): boolean {
  if (!query || !query.trim()) return true;
  const combinedNorm = buildNormalizedHaystack(fields);
  return matchHaystackWithAliases(combinedNorm, query);
}

// WeakMap haystack caches eliminate ~180k regex/Unicode NFD calls per keystroke at 10,000+ records.
const universityHaystackCache = new WeakMap<University, string>();
const admissionRecordHaystackCache = new WeakMap<AdmissionRecord, string>();
const universityProgramHaystackCache = new WeakMap<UniversityProgram, string>();
const majorHaystackCache = new WeakMap<Major, string>();

function getUniversityHaystack(uni: University): string {
  let cached = universityHaystackCache.get(uni);
  if (cached === undefined) {
    cached = buildNormalizedHaystack([
      uni.institutionCode,
      uni.code,
      uni.officialName,
      uni.shortName,
      uni.name,
      uni.province,
      uni.city,
      ...(uni.aliases || []),
    ]);
    universityHaystackCache.set(uni, cached);
  }
  return cached;
}

function getMajorHaystack(major: Major): string {
  let cached = majorHaystackCache.get(major);
  if (cached === undefined) {
    cached = buildNormalizedHaystack([
      major.id,
      major.code,
      major.officialCode || '',
      major.officialName || '',
      major.name,
      major.nameEn || '',
      major.field,
      major.fieldCode || '',
      major.categoryName,
      ...(major.aliases || []),
    ]);
    majorHaystackCache.set(major, cached);
  }
  return cached;
}

function getAdmissionRecordHaystack(rec: AdmissionRecord): string {
  let cached = admissionRecordHaystackCache.get(rec);
  if (cached === undefined) {
    cached = buildNormalizedHaystack([
      rec.majorName,
      rec.majorCode,
      rec.admissionCode || '',
      rec.programName || '',
      rec.campus || '',
      rec.campusProvince || '',
      rec.universityName,
      rec.method || '',
      rec.subjectCombination || '',
      ...(rec.subjectCombinations || []),
    ]);
    admissionRecordHaystackCache.set(rec, cached);
  }
  return cached;
}

function getUniversityProgramHaystack(program: UniversityProgram): string {
  let cached = universityProgramHaystackCache.get(program);
  if (cached === undefined) {
    cached = buildNormalizedHaystack([
      program.name,
      program.admissionCode,
      program.parentName,
      program.campus,
    ]);
    universityProgramHaystackCache.set(program, cached);
  }
  return cached;
}

/**
 * Matches a University against a search query across officialName, shortName, aliases, institutionCode, and province.
 */
export function matchUniversity(uni: University, query: string): boolean {
  if (!query || !query.trim()) return true;
  return matchHaystackWithAliases(getUniversityHaystack(uni), query);
}

/**
 * Matches a Canonical Major against a search query across official code, official name, display name, aliases, and field.
 */
export function matchMajor(major: Major, query: string): boolean {
  if (!query || !query.trim()) return true;
  return matchHaystackWithAliases(getMajorHaystack(major), query);
}

/**
 * Matches a Career against a search query across title, English title, synonyms, skills, tools, subjects, and summary.
 */
export function matchCareer(career: Career, query: string): boolean {
  if (!query || !query.trim()) return true;
  return matchFieldsWithAliases(
    [
      career.id,
      career.title,
      career.englishTitle || '',
      career.categoryLabel,
      career.group || '',
      career.shortSummary,
      ...(career.synonyms || []),
      ...(career.coreSkills || []),
      ...(career.toolsUsed || []),
      ...(career.highSchoolSubjects || []),
    ],
    query,
  );
}

/**
 * Matches an AdmissionRecord against a search query across major name, codes, university, campus, method, and combinations.
 */
export function matchAdmissionRecord(
  rec: AdmissionRecord,
  query: string,
  university?: University,
): boolean {
  if (!query || !query.trim()) return true;
  const recHaystack = getAdmissionRecordHaystack(rec);
  const combined = university ? `${recHaystack} ${getUniversityHaystack(university)}` : recHaystack;
  return matchHaystackWithAliases(combined, query);
}

/**
 * Matches a UniversityProgram against a search query across program name, code, parent name, campus, and university.
 */
export function matchUniversityProgram(
  program: UniversityProgram,
  query: string,
  university?: University,
  canonicalMajor?: Major,
): boolean {
  if (!query || !query.trim()) return true;
  let combined = getUniversityProgramHaystack(program);
  if (canonicalMajor) {
    combined = `${combined} ${getMajorHaystack(canonicalMajor)}`;
  }
  if (university) {
    combined = `${combined} ${getUniversityHaystack(university)}`;
  }
  return matchHaystackWithAliases(combined, query);
}
