import type {
  AdmissionExamMethod,
  AdmissionRecord,
  AdmissionScoreType,
  CanonicalMajor,
  SubjectCombinationCode,
  University,
  UniversityProgram,
} from '../types/index.ts';
import { ADMISSION_RECORDS } from '../data/admissions.ts';
import { MAJORS_DATA, getCanonicalMajorById } from '../data/majors.ts';
import {
  extractStrictMoetCode,
  mapAdmissionRecordToCanonicalMajor,
  mapProgramToCanonicalMajor,
} from '../data/programMajorMap.ts';
import {
  matchAdmissionRecord,
  matchUniversityProgram,
  removeVietnameseTones,
} from './vietnameseSearch.ts';

// This dataset covers the three requested admissions seasons. Keep an empty year
// selectable so missing data is explicit rather than silently selecting another year.
export const ADMISSION_YEARS = [2026, 2025, 2024] as const;

export const UNKNOWN_LOCATION_KEY = '__unknown__';
export const UNMAPPED_MAJOR_KEY = '__unmapped__';

export interface AdministrativeProvinceNote {
  historicalName: string;
  updatedName: string;
  effectiveFromYear: number;
  source: string;
}

/**
 * Explicit year-based administrative name reference notes.
 * Historical snapshot records retain their published source names; this table documents changes transparently.
 */
export const ADMINISTRATIVE_PROVINCE_NOTES: AdministrativeProvinceNote[] = [
  {
    historicalName: 'Thừa Thiên Huế',
    updatedName: 'Thành phố Huế',
    effectiveFromYear: 2025,
    source: 'Nghị quyết số 175/2024/QH15 của Quốc hội về thành lập thành phố Huế trực thuộc trung ương (hiệu lực 01/01/2025).',
  },
];

export interface AdmissionExamMethodOption {
  id: AdmissionExamMethod;
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
}

/**
 * Strictly separated exam/admission method taxonomy.
 * Never mixed with 3-subject combinations (A00, A01, D01...).
 */
export const ADMISSION_EXAM_METHODS: AdmissionExamMethodOption[] = [
  {
    id: 'THPT',
    labelVi: 'Điểm thi tốt nghiệp THPT (và quy đổi tương đương)',
    labelEn: 'High School Graduation Exam (THPT & equivalent)',
    shortVi: 'Thi THPT',
    shortEn: 'THPT Exam',
  },
  {
    id: 'HOC_BA',
    labelVi: 'Xét học bạ / Kết quả học tập THPT',
    labelEn: 'High School Transcript (Học bạ)',
    shortVi: 'Học bạ',
    shortEn: 'Transcript',
  },
  {
    id: 'TSA',
    labelVi: 'Đánh giá tư duy (TSA – ĐH Bách khoa Hà Nội)',
    labelEn: 'Thinking Skills Assessment (TSA – HUST)',
    shortVi: 'TSA',
    shortEn: 'TSA',
  },
  {
    id: 'HSA',
    labelVi: 'Đánh giá năng lực ĐHQG Hà Nội (HSA)',
    labelEn: 'VNU Hanoi Aptitude Test (HSA)',
    shortVi: 'HSA (ĐHQGHN)',
    shortEn: 'HSA (VNU-HN)',
  },
  {
    id: 'DGNL_HCM',
    labelVi: 'Đánh giá năng lực ĐHQG TP.HCM (V-ACT)',
    labelEn: 'VNU-HCM Aptitude Test (V-ACT)',
    shortVi: 'ĐGNL TP.HCM (V-ACT)',
    shortEn: 'VNU-HCM (V-ACT)',
  },
  {
    id: 'SPT',
    labelVi: 'Đánh giá năng lực ĐH Sư phạm (SPT / H-SCA)',
    labelEn: 'Pedagogical University Aptitude Test (SPT / H-SCA)',
    shortVi: 'SPT / H-SCA',
    shortEn: 'SPT / H-SCA',
  },
  {
    id: 'VSAT',
    labelVi: 'Đánh giá đầu vào đại học trên máy tính (V-SAT)',
    labelEn: 'Computer-Based University Entrance Assessment (V-SAT)',
    shortVi: 'V-SAT',
    shortEn: 'V-SAT',
  },
  {
    id: 'COMBINED',
    labelVi: 'Xét tuyển kết hợp / tổng hợp / chứng chỉ quốc tế',
    labelEn: 'Combined / Holistic / International Certificates',
    shortVi: 'Kết hợp / Tổng hợp',
    shortEn: 'Combined / Holistic',
  },
  {
    id: 'OTHER',
    labelVi: 'Phương thức khác',
    labelEn: 'Other Methods',
    shortVi: 'Khác',
    shortEn: 'Other',
  },
];

const EXAM_METHOD_BY_ID = new Map<AdmissionExamMethod, AdmissionExamMethodOption>(
  ADMISSION_EXAM_METHODS.map((m) => [m.id, m]),
);

export function getExamMethodMeta(method: AdmissionExamMethod): AdmissionExamMethodOption {
  return EXAM_METHOD_BY_ID.get(method) ?? ADMISSION_EXAM_METHODS[ADMISSION_EXAM_METHODS.length - 1];
}

export function latestAdmissionYear(records: AdmissionRecord[] = ADMISSION_RECORDS) {
  return ADMISSION_YEARS.find((year) => records.some((r) => r.year === year)) ?? 2026;
}

/**
 * Classifies an admission record or method string into a standardized AdmissionExamMethod.
 * Keeps HSA, V-ACT (ĐGNL TP.HCM), TSA, SPT, Học bạ, THPT, and Combined strictly separate.
 */
export function classifyAdmissionMethod(
  recordOrMethod: Pick<AdmissionRecord, 'method' | 'examMethod'> | string,
): AdmissionExamMethod {
  if (typeof recordOrMethod !== 'string' && recordOrMethod.examMethod) {
    return recordOrMethod.examMethod;
  }
  const raw = typeof recordOrMethod === 'string' ? recordOrMethod : recordOrMethod.method || '';
  const text = raw.trim();
  if (!text) return 'OTHER';

  if (/\bHSA\b|đánh giá năng lực\s*(?:đhqg\s*hà nội|đhqghn|hà nội)/i.test(text)) {
    return 'HSA';
  }
  if (/\bV-?ACT\b|đánh giá năng lực\s*(?:đhqg(?:\s*-\s*|\s+)tp\.?\s*hcm|tp\.?\s*hcm|hcm)/i.test(text)) {
    return 'DGNL_HCM';
  }
  if (/\bTSA\b|đánh giá tư duy/i.test(text)) {
    return 'TSA';
  }
  if (/\bV-?SAT\b|đánh giá đầu vào đại học trên máy tính/i.test(text)) {
    return 'VSAT';
  }
  if (/\bSPT\b|\bH-?SCA\b|đánh giá năng lực\s*(?:đhsp|sư phạm|chuyên biệt)/i.test(text)) {
    return 'SPT';
  }
  if (
    /kết hợp|tổng hợp|tích hợp|CCNNQT|chứng chỉ ngoại ngữ|chứng chỉ đánh giá năng lực quốc tế|\b(?:SAT|ACT|A-?Level|IB|IELTS)\b|\(PT2,3,4,5\)/i.test(
      text,
    )
  ) {
    return 'COMBINED';
  }
  if (/học bạ|kết quả học tập THPT/i.test(text)) {
    return 'HOC_BA';
  }
  if (/THPT|Điểm xét tuyển quy đổi tương đương/i.test(text)) {
    return 'THPT';
  }
  return 'OTHER';
}

const VALID_COMBINATION_CODE_RE = /^[ABCDHKMNTVX]\d{2}$/;
const NON_COMBINATION_EXAM_TOKENS = new Set([
  'TSA',
  'HSA',
  'DGNL',
  'ĐGNL',
  'SPT',
  'HSCA',
  'H-SCA',
  'VSAT',
  'V-SAT',
  'VACT',
  'V-ACT',
  'SAT',
  'ACT',
  'IB',
  'IELTS',
  'TOEFL',
  'THPT',
  'HB',
]);

/**
 * Strictly validates standard 3-character MOET subject combination codes (e.g. A00, A01, B00, C00, D01, K01, X06).
 * Explicitly rejects exam names such as TSA, HSA, ĐGNL, SPT, V-ACT, SAT, IELTS.
 */
export function isValidSubjectCombinationCode(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned || NON_COMBINATION_EXAM_TOKENS.has(cleaned)) return false;
  return VALID_COMBINATION_CODE_RE.test(cleaned);
}

/**
 * Extracts ONLY valid standard MOET subject combination codes from an admission record.
 * Never returns TSA, HSA, ĐGNL, SPT, or free-text exam descriptors.
 */
export function extractSubjectCombinations(
  record: Pick<AdmissionRecord, 'subjectCombination' | 'subjectCombinations'>,
): SubjectCombinationCode[] {
  const found = new Set<string>();
  const addCandidate = (token: string) => {
    const cleaned = token.trim().toUpperCase();
    if (isValidSubjectCombinationCode(cleaned)) {
      found.add(cleaned);
    }
  };

  if (Array.isArray(record.subjectCombinations)) {
    for (const item of record.subjectCombinations) {
      if (typeof item === 'string') addCandidate(item);
    }
  }

  if (typeof record.subjectCombination === 'string' && record.subjectCombination.trim()) {
    const matches = record.subjectCombination.toUpperCase().match(/\b[ABCDHKMNTVX]\d{2}\b/g);
    if (matches) {
      for (const m of matches) addCandidate(m);
    }
  }

  return Array.from(found).sort((a, b) => a.localeCompare(b));
}

const PRIORITY_COMBINATIONS = ['A00', 'A01', 'B00', 'B08', 'C00', 'D01', 'D07', 'D09', 'D14', 'K01', 'X06', 'X26'];

export function getAvailableSubjectCombinations(
  records: AdmissionRecord[] = ADMISSION_RECORDS,
): SubjectCombinationCode[] {
  const set = new Set<string>();
  for (const record of records) {
    for (const code of extractSubjectCombinations(record)) {
      set.add(code);
    }
  }
  return Array.from(set).sort((a, b) => {
    const ia = PRIORITY_COMBINATIONS.indexOf(a);
    const ib = PRIORITY_COMBINATIONS.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function getAvailableExamMethods(
  records: AdmissionRecord[] = ADMISSION_RECORDS,
): AdmissionExamMethod[] {
  const present = new Set<AdmissionExamMethod>();
  for (const record of records) {
    present.add(classifyAdmissionMethod(record));
  }
  return ADMISSION_EXAM_METHODS.map((m) => m.id).filter((id) => present.has(id));
}

/**
 * Guard ensuring user's estimated 30-point THPT score is ONLY compared against compatible
 * 30-point THPT cutoff records (never floor scores, HSA/TSA/V-ACT/SPT, unknown scales, or 40/100 scales).
 */
export function isThptComparable(record: AdmissionRecord): boolean {
  if (record.scoreType !== 'cutoff') return false;
  if (record.scoreScale !== 'Thang 30') return false;
  if (record.applicantGroup) return false;
  if (
    record.cutoffScore !== undefined &&
    (!Number.isFinite(record.cutoffScore) || record.cutoffScore <= 0 || record.cutoffScore > 30)
  ) {
    return false;
  }
  // A published 30-point cutoff may still double a subject before rescaling.
  const weighted = [record.method, record.calculationFormula, record.subCriteria, record.subjectCombination]
    .some((field) => {
      const text = (field || '').replace(/(?:không|chưa)\s+(?:nhân\s+)?(?:hệ\s*số\s*)?/gi, ' ');
      return /(?:nhân(?:\s+hệ\s*số)?|hệ\s*số|[×*]|\bx)\s*[:=]?\s*[2-9]\b/i.test(text);
    });
  if (weighted) return false;
  const methodText = record.method || '';
  if (
    /(?:học bạ|kết quả học tập|kết hợp|tích hợp|tổng hợp|\bHSA\b|\bTSA\b|\bV-?ACT\b|\bV-?SAT\b|\bSPT\b|\bH-?SCA\b|\bSAT\b|\bACT\b|\bIB\b|A-?Level|đánh giá năng lực|đánh giá tư duy|đánh giá đầu vào|chứng chỉ|\(PT2,3,4,5\))/i.test(
      methodText,
    )
  ) {
    return false;
  }
  return /THPT|Điểm xét tuyển quy đổi tương đương/i.test(methodText);
}

export interface ScoreBadgeInfo {
  scoreType: AdmissionScoreType;
  scoreTypeLabel: string;
  scaleLabel: string;
  isUnknownScale: boolean;
  isComparableToThpt30: boolean;
  sourceLabel: string;
  isVerifiedOfficial: boolean;
}

export function getScoreMetadata(
  record: AdmissionRecord,
  language: 'vi' | 'en' = 'vi',
): ScoreBadgeInfo {
  const scoreType: AdmissionScoreType = record.scoreType === 'floor' ? 'floor' : 'cutoff';
  const scoreTypeLabel =
    scoreType === 'floor'
      ? language === 'en'
        ? 'Minimum Floor Score'
        : 'Điểm sàn (ngưỡng đầu vào)'
      : language === 'en'
        ? 'Admission Cutoff'
        : 'Điểm trúng tuyển';
  const rawScale = (record.scoreScale || '').trim();
  const isUnknownScale =
    !rawScale || /chưa đối chiếu|chưa rõ|unknown/i.test(rawScale);
  const scaleLabel = isUnknownScale
    ? language === 'en'
      ? 'Scale unconfirmed (check source)'
      : 'Chưa rõ thang điểm (xem nguồn)'
    : rawScale;
  const sourceLabel = record.isVerifiedOfficial
    ? language === 'en'
      ? 'Official university source'
      : 'Nguồn chính thức của trường'
    : language === 'en'
      ? 'Reference source (verify officially)'
      : 'Nguồn tham khảo (cần đối chiếu)';

  return {
    scoreType,
    scoreTypeLabel,
    scaleLabel,
    isUnknownScale,
    isComparableToThpt30: isThptComparable(record),
    sourceLabel,
    isVerifiedOfficial: Boolean(record.isVerifiedOfficial),
  };
}

/**
 * Campus-first location resolver for AdmissionRecord.
 * When `campusProvince` exists on the record (including explicit `null`), it is respected strictly
 * and NEVER overridden with HQ province; missing campus location returns null ("Chưa rõ").
 */
export function admissionCampus(record: AdmissionRecord, university?: University) {
  const hasExplicitCampusField = 'campusProvince' in record || 'campusRegion' in record;
  const province = hasExplicitCampusField
    ? (record.campusProvince ?? null)
    : (university?.province ?? null);
  const region = hasExplicitCampusField
    ? (record.campusRegion ?? null)
    : (university?.region ?? null);
  return { province, region };
}

export function isUnknownCampusLocation(location: { province: string | null }): boolean {
  return !location.province;
}

const CAMPUS_LOCATION_RULES: Array<{ pattern: RegExp; province: string; region: 'Miền Bắc' | 'Miền Trung' | 'Miền Nam' }> = [
  // MIỀN BẮC (25 tỉnh / thành phố)
  { pattern: /\bha noi\b|\bhoa lac\b|\bcau giay\b|\bhai ba trung\b|\bdong da\b|\bgia lam\b/i, province: 'Hà Nội', region: 'Miền Bắc' },
  { pattern: /\bhai phong\b/i, province: 'Hải Phòng', region: 'Miền Bắc' },
  { pattern: /\bquang ninh\b|\buong bi\b|\bha long\b|\bcam pha\b/i, province: 'Quảng Ninh', region: 'Miền Bắc' },
  { pattern: /\bthai nguyen\b/i, province: 'Thái Nguyên', region: 'Miền Bắc' },
  { pattern: /\bvinh phuc\b|\bvinh yen\b|\bphuc yen\b/i, province: 'Vĩnh Phúc', region: 'Miền Bắc' },
  { pattern: /\bbac ninh\b|\btu son\b/i, province: 'Bắc Ninh', region: 'Miền Bắc' },
  { pattern: /\bbac giang\b/i, province: 'Bắc Giang', region: 'Miền Bắc' },
  { pattern: /\bhai duong\b|\bchi linh\b/i, province: 'Hải Dương', region: 'Miền Bắc' },
  { pattern: /\bhung yen\b|\bmy hao\b|\bkhoai chau\b/i, province: 'Hưng Yên', region: 'Miền Bắc' },
  { pattern: /\bnam dinh\b/i, province: 'Nam Định', region: 'Miền Bắc' },
  { pattern: /\bthai binh\b/i, province: 'Thái Bình', region: 'Miền Bắc' },
  { pattern: /\bha nam\b|\bphu ly\b/i, province: 'Hà Nam', region: 'Miền Bắc' },
  { pattern: /\bninh binh\b|\btam diep\b/i, province: 'Ninh Bình', region: 'Miền Bắc' },
  { pattern: /\bphu tho\b|\bviet tri\b/i, province: 'Phú Thọ', region: 'Miền Bắc' },
  { pattern: /\bhoa binh\b/i, province: 'Hòa Bình', region: 'Miền Bắc' },
  { pattern: /\bson la\b/i, province: 'Sơn La', region: 'Miền Bắc' },
  { pattern: /\bdien bien\b/i, province: 'Điện Biên', region: 'Miền Bắc' },
  { pattern: /\blai chau\b/i, province: 'Lai Châu', region: 'Miền Bắc' },
  { pattern: /\blao cai\b|\bsa pa\b/i, province: 'Lào Cai', region: 'Miền Bắc' },
  { pattern: /\byen bai\b/i, province: 'Yên Bái', region: 'Miền Bắc' },
  { pattern: /\bha giang\b/i, province: 'Hà Giang', region: 'Miền Bắc' },
  { pattern: /\bcao bang\b/i, province: 'Cao Bằng', region: 'Miền Bắc' },
  { pattern: /\bbac kan\b|\bbac can\b/i, province: 'Bắc Kạn', region: 'Miền Bắc' },
  { pattern: /\blang son\b/i, province: 'Lạng Sơn', region: 'Miền Bắc' },
  { pattern: /\btuyen quang\b/i, province: 'Tuyên Quang', region: 'Miền Bắc' },

  // MIỀN TRUNG & TÂY NGUYÊN (19 tỉnh / thành phố)
  { pattern: /\bthanh hoa\b|\bsam son\b/i, province: 'Thanh Hóa', region: 'Miền Trung' },
  { pattern: /\bnghe an\b|\btp\.?\s*vinh(?!\s+(?:yen|long|phuc|ninh|loc|bao|tuong|thanh))\b|\bthanh pho vinh(?!\s+(?:yen|long|phuc))\b|\bdh vinh\b|\bcua lo\b|^vinh$/i, province: 'Nghệ An', region: 'Miền Trung' },
  { pattern: /\bha tinh\b/i, province: 'Hà Tĩnh', region: 'Miền Trung' },
  { pattern: /\bquang binh\b|\bdong hoi\b/i, province: 'Quảng Bình', region: 'Miền Trung' },
  { pattern: /\bquang tri\b|\bdong ha\b/i, province: 'Quảng Trị', region: 'Miền Trung' },
  { pattern: /\bthua thien hue\b|\bthanh pho hue\b|\btp\.?\s*hue\b|\bhue\b/i, province: 'Thừa Thiên Huế', region: 'Miền Trung' },
  { pattern: /\bda nang\b|\blien chieu\b|\bngu hanh son\b|\bhai chau\b/i, province: 'Đà Nẵng', region: 'Miền Trung' },
  { pattern: /\bquang nam\b|\btam ky\b|\bhoi an\b/i, province: 'Quảng Nam', region: 'Miền Trung' },
  { pattern: /\bquang ngai\b/i, province: 'Quảng Ngãi', region: 'Miền Trung' },
  { pattern: /\bbinh dinh\b|\bquy nhon\b/i, province: 'Bình Định', region: 'Miền Trung' },
  { pattern: /\bphu yen\b|\btuy hoa\b/i, province: 'Phú Yên', region: 'Miền Trung' },
  { pattern: /\bkhanh hoa\b|\bnha trang\b|\bcam ranh\b/i, province: 'Khánh Hòa', region: 'Miền Trung' },
  { pattern: /\bninh thuan\b|\bphan rang\b/i, province: 'Ninh Thuận', region: 'Miền Trung' },
  { pattern: /\bbinh thuan\b|\bphan thiet\b/i, province: 'Bình Thuận', region: 'Miền Trung' },
  { pattern: /\bkon tum\b/i, province: 'Kon Tum', region: 'Miền Trung' },
  { pattern: /\bgia lai\b|\bpleiku\b/i, province: 'Gia Lai', region: 'Miền Trung' },
  { pattern: /\bdak lak\b|\bbuon ma thuot\b/i, province: 'Đắk Lắk', region: 'Miền Trung' },
  { pattern: /\bdak nong\b|\bgia nghia\b/i, province: 'Đắk Nông', region: 'Miền Trung' },
  { pattern: /\blam dong\b|\bda lat\b|\bbao loc\b/i, province: 'Lâm Đồng', region: 'Miền Trung' },

  // MIỀN NAM & ĐBSCL (19 tỉnh / thành phố)
  { pattern: /\btp\.?\s*hcm\b|\bho chi minh\b|\bthu duc\b|\bdi an\b|\bquan 1\b|\bquan 3\b|\bquan 5\b|\bquan 7\b|\bquan 10\b/i, province: 'TP. Hồ Chí Minh', region: 'Miền Nam' },
  { pattern: /\bbinh duong\b|\bthu dau mot\b|\bthuan an\b|\bben cat\b|\btan uyen\b/i, province: 'Bình Dương', region: 'Miền Nam' },
  { pattern: /\bdong nai\b|\bbien hoa\b|\blong khanh\b/i, province: 'Đồng Nai', region: 'Miền Nam' },
  { pattern: /\bba ria\b|\bvung tau\b/i, province: 'Bà Rịa - Vũng Tàu', region: 'Miền Nam' },
  { pattern: /\bbinh phuoc\b|\bdong xoai\b/i, province: 'Bình Phước', region: 'Miền Nam' },
  { pattern: /\btay ninh\b/i, province: 'Tây Ninh', region: 'Miền Nam' },
  { pattern: /\blong an\b|\btan an\b/i, province: 'Long An', region: 'Miền Nam' },
  { pattern: /\btien giang\b|\bmy tho\b/i, province: 'Tiền Giang', region: 'Miền Nam' },
  { pattern: /\bben tre\b/i, province: 'Bến Tre', region: 'Miền Nam' },
  { pattern: /\btra vinh\b/i, province: 'Trà Vinh', region: 'Miền Nam' },
  { pattern: /\bvinh long\b/i, province: 'Vĩnh Long', region: 'Miền Nam' },
  { pattern: /\bdong thap\b|\bcao lanh\b|\bsa dec\b/i, province: 'Đồng Tháp', region: 'Miền Nam' },
  { pattern: /\ban giang\b|\blong xuyen\b|\bchau doc\b/i, province: 'An Giang', region: 'Miền Nam' },
  { pattern: /\bkien giang\b|\brach gia\b|\bphu quoc\b/i, province: 'Kiên Giang', region: 'Miền Nam' },
  { pattern: /\bcan tho\b|\bninh kieu\b|\bhoa an\b/i, province: 'Cần Thơ', region: 'Miền Nam' },
  { pattern: /\bhau giang\b|\bvi thanh\b/i, province: 'Hậu Giang', region: 'Miền Nam' },
  { pattern: /\bsoc trang\b/i, province: 'Sóc Trăng', region: 'Miền Nam' },
  { pattern: /\bbac lieu\b/i, province: 'Bạc Liêu', region: 'Miền Nam' },
  { pattern: /\bca mau\b/i, province: 'Cà Mau', region: 'Miền Nam' },
];

/**
 * Campus-first location resolver for UniversityProgram.
 * Extracts location strictly from `program.campus` when explicitly named;
 * if missing or ambiguous, returns `province: null, region: null, isUnknown: true` (never blindly guesses HQ).
 */
export function resolveProgramCampusLocation(program: Pick<UniversityProgram, 'campus'>) {
  const text = removeVietnameseTones(program.campus || '');
  if (!text || /nhieu co so|toan quoc|chua ro/i.test(text)) {
    return { province: null as string | null, region: null as string | null, isUnknown: true };
  }
  const matched = CAMPUS_LOCATION_RULES.filter((rule) => rule.pattern.test(text));
  if (matched.length === 1) {
    return { province: matched[0].province, region: matched[0].region, isUnknown: false };
  }
  return { province: null as string | null, region: null as string | null, isUnknown: true };
}

/**
 * Resolves a major category from a strict 7-digit MOET code prefix (no loose substring matching).
 */
export function categoryFromMoetCode(rawCode: string | undefined | null): string | undefined {
  const code = extractStrictMoetCode(rawCode);
  if (!code) return undefined;
  if (code === '7510605') return 'kinh-te'; // Logistics & Supply Chain (editorial category kinh-te)
  if (code.startsWith('72202')) return 'ngon-ngu';
  const field3 = code.slice(0, 3);
  if (field3 === '714') return 'su-pham';
  if (field3 === '772') return 'suc-khoe';
  if (field3 === '734' || field3 === '781' || field3 === '784') return 'kinh-te';
  if (code.startsWith('73101')) return 'kinh-te'; // Kinh tế, Kinh tế quốc tế, Kinh tế số...
  if (['721', '722', '731', '732', '738', '776'].includes(field3)) return 'xa-hoi';
  if (['762', '764', '785'].includes(field3) || code === '7520320' || code === '7420201') {
    return 'nong-nghiep';
  }
  if (['742', '744', '746', '748', '751', '752', '754', '758'].includes(field3)) return 'cong-nghe';
  return undefined;
}

/**
 * Resolves canonical major category for an AdmissionRecord using deterministic canonical mapping
 * and verified MOET field code prefixes (no 2-way substring conflation).
 */
export function admissionCategory(record: AdmissionRecord): string | undefined {
  const mapped = mapAdmissionRecordToCanonicalMajor(record);
  if (mapped.canonicalMajorId) {
    const major = getCanonicalMajorById(mapped.canonicalMajorId);
    if (major) return major.category;
  }
  return categoryFromMoetCode(record.majorCode) ?? categoryFromMoetCode(record.admissionCode);
}

export function programCategory(program: UniversityProgram): string | undefined {
  const mapped = mapProgramToCanonicalMajor(program);
  if (mapped.canonicalMajorId) {
    const major = getCanonicalMajorById(mapped.canonicalMajorId);
    if (major) return major.category;
  }
  return categoryFromMoetCode(program.admissionCode);
}

export function getAvailableCanonicalMajorsForCategory(
  categoryId: string | undefined | null,
  majors: CanonicalMajor[] = MAJORS_DATA,
  includeComposite = false,
): CanonicalMajor[] {
  const filtered = majors.filter((m) => {
    if (!includeComposite && m.isCompositeLabel) return false;
    if (!categoryId || categoryId === 'all') return true;
    return m.category === categoryId;
  });
  return filtered.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

// ============================================================================
// STANDARDIZED FILTER ENGINE (AND across groups, OR within multi-select groups)
// ============================================================================

export interface AdmissionFilterState {
  year?: number | 'all';
  category?: string;
  categories?: string[];
  canonicalMajorId?: string;
  canonicalMajorIds?: string[];
  universityId?: string;
  universityIds?: string[];
  region?: string;
  province?: string;
  ownershipType?: string;
  examMethod?: AdmissionExamMethod | 'all';
  examMethods?: AdmissionExamMethod[];
  subjectCombination?: SubjectCombinationCode | 'all';
  subjectCombinations?: SubjectCombinationCode[];
  scoreType?: AdmissionScoreType | 'all';
  verifiedOnly?: boolean;
  enableScoreFilter?: boolean;
  estimatedScore?: number;
  scoreTolerance?: number;
  searchQuery?: string;
}

export interface ProgramFilterState {
  year?: number | 'all';
  category?: string;
  categories?: string[];
  canonicalMajorId?: string;
  canonicalMajorIds?: string[];
  universityId?: string;
  universityIds?: string[];
  region?: string;
  province?: string;
  ownershipType?: string;
  kind?: UniversityProgram['kind'] | 'all';
  kinds?: UniversityProgram['kind'][];
  verifiedOnly?: boolean;
  searchQuery?: string;
}

function activeSelection(single?: string, multi?: string[]): string[] {
  if (Array.isArray(multi) && multi.length > 0) {
    return multi.filter((v) => v && v !== 'all');
  }
  if (single && single !== 'all') {
    return [single];
  }
  return [];
}

/**
 * Filters AdmissionRecord entries cleanly:
 * - AND across filter groups; OR within multi-select groups.
 * - Canonical major filtering uses strict canonical ID mapping (never 2-way substring guessing).
 * - Unmapped records remain visible when major filter is 'all'.
 * - Estimated score comparison strictly enforces `isThptComparable`.
 */
export function filterAdmissionRecords(
  records: AdmissionRecord[],
  universities: University[],
  filters: AdmissionFilterState,
): AdmissionRecord[] {
  const uniById = new Map(universities.map((u) => [u.id, u]));
  const selectedCategories = activeSelection(filters.category, filters.categories);
  const selectedMajorIds = activeSelection(filters.canonicalMajorId, filters.canonicalMajorIds);
  const selectedUniIds = activeSelection(filters.universityId, filters.universityIds);
  const selectedMethods = activeSelection(
    filters.examMethod as string | undefined,
    filters.examMethods as string[] | undefined,
  );
  const selectedCombos = activeSelection(
    filters.subjectCombination,
    filters.subjectCombinations,
  ).map((c) => c.trim().toUpperCase());

  const query = (filters.searchQuery || '').trim();
  const tolerance = filters.scoreTolerance ?? 2.5;

  return records.filter((record) => {
    // 1. Year
    if (
      filters.year !== undefined &&
      filters.year !== 'all' &&
      filters.year !== 0 &&
      record.year !== filters.year
    ) {
      return false;
    }

    const uni = uniById.get(record.universityId);

    // 2. University
    if (selectedUniIds.length > 0 && !selectedUniIds.includes(record.universityId)) {
      return false;
    }

    // 3. Institution ownership type
    if (
      filters.ownershipType &&
      filters.ownershipType !== 'all' &&
      uni?.ownershipType !== filters.ownershipType
    ) {
      return false;
    }

    // 4. Campus-first region & province
    const loc = admissionCampus(record, uni);
    if (filters.region && filters.region !== 'all') {
      if (filters.region === UNKNOWN_LOCATION_KEY) {
        if (!isUnknownCampusLocation(loc)) return false;
      } else if (loc.region !== filters.region) {
        return false;
      }
    }
    if (filters.province && filters.province !== 'all') {
      if (filters.province === UNKNOWN_LOCATION_KEY) {
        if (!isUnknownCampusLocation(loc)) return false;
      } else if (loc.province !== filters.province) {
        return false;
      }
    }

    // 5. Major category / field
    if (selectedCategories.length > 0) {
      const cat = admissionCategory(record);
      if (!cat || !selectedCategories.includes(cat)) return false;
    }

    // 6. Canonical major (strict ID match via deterministic mapping — zero 2-way substring!)
    if (selectedMajorIds.length > 0) {
      const mapped = mapAdmissionRecordToCanonicalMajor(record);
      const recordMajorId = mapped.canonicalMajorId ?? UNMAPPED_MAJOR_KEY;
      if (!selectedMajorIds.includes(recordMajorId)) return false;
    }

    // 7. Exam / Admission method (strictly separate from subject combinations)
    if (selectedMethods.length > 0) {
      const method = classifyAdmissionMethod(record);
      if (!selectedMethods.includes(method)) return false;
    }

    // 8. Subject combinations (strictly standard MOET 3-char codes like A00, D01)
    if (selectedCombos.length > 0) {
      const recordCombos = extractSubjectCombinations(record);
      if (!selectedCombos.some((c) => recordCombos.includes(c))) return false;
    }

    // 9. Score type (cutoff vs floor)
    if (filters.scoreType && filters.scoreType !== 'all') {
      const st: AdmissionScoreType = record.scoreType === 'floor' ? 'floor' : 'cutoff';
      if (st !== filters.scoreType) return false;
    }

    // 10. Official verification filter
    if (filters.verifiedOnly && !record.isVerifiedOfficial) {
      return false;
    }

    // 11. Personal 30-point THPT estimated score filter (strict compatibility guard)
    if (filters.enableScoreFilter && typeof filters.estimatedScore === 'number') {
      if (!isThptComparable(record)) return false;
      if (Math.abs(record.cutoffScore - filters.estimatedScore) > tolerance) return false;
    }

    // 12. Accent-insensitive Vietnamese search
    if (query && !matchAdmissionRecord(record, query, uni)) {
      return false;
    }

    return true;
  });
}

/**
 * Filters UniversityProgram entries with the same deterministic canonical rules.
 */
export function filterUniversityPrograms(
  programs: UniversityProgram[],
  universities: University[],
  filters: ProgramFilterState,
): UniversityProgram[] {
  const uniById = new Map(universities.map((u) => [u.id, u]));
  const selectedCategories = activeSelection(filters.category, filters.categories);
  const selectedMajorIds = activeSelection(filters.canonicalMajorId, filters.canonicalMajorIds);
  const selectedUniIds = activeSelection(filters.universityId, filters.universityIds);
  const selectedKinds = activeSelection(
    filters.kind as string | undefined,
    filters.kinds as string[] | undefined,
  );
  const query = (filters.searchQuery || '').trim();

  return programs.filter((program) => {
    if (
      filters.year !== undefined &&
      filters.year !== 'all' &&
      filters.year !== 0 &&
      program.year !== filters.year
    ) {
      return false;
    }

    const uni = uniById.get(program.universityId);

    if (selectedUniIds.length > 0 && !selectedUniIds.includes(program.universityId)) {
      return false;
    }

    if (
      filters.ownershipType &&
      filters.ownershipType !== 'all' &&
      uni?.ownershipType !== filters.ownershipType
    ) {
      return false;
    }

    if (selectedKinds.length > 0 && !selectedKinds.includes(program.kind)) {
      return false;
    }

    if (filters.verifiedOnly && !program.isVerifiedOfficial) {
      return false;
    }

    const loc = resolveProgramCampusLocation(program);
    if (filters.region && filters.region !== 'all') {
      if (filters.region === UNKNOWN_LOCATION_KEY) {
        if (!loc.isUnknown) return false;
      } else if (loc.region !== filters.region) {
        return false;
      }
    }
    if (filters.province && filters.province !== 'all') {
      if (filters.province === UNKNOWN_LOCATION_KEY) {
        if (!loc.isUnknown) return false;
      } else if (loc.province !== filters.province) {
        return false;
      }
    }

    const mapping = mapProgramToCanonicalMajor(program);
    const canonicalMajor = mapping.canonicalMajorId
      ? getCanonicalMajorById(mapping.canonicalMajorId)
      : undefined;

    if (selectedCategories.length > 0) {
      const cat = canonicalMajor?.category ?? categoryFromMoetCode(program.admissionCode);
      if (!cat || !selectedCategories.includes(cat)) return false;
    }

    if (selectedMajorIds.length > 0) {
      const programMajorId = mapping.canonicalMajorId ?? UNMAPPED_MAJOR_KEY;
      if (!selectedMajorIds.includes(programMajorId)) return false;
    }

    if (query && !matchUniversityProgram(program, query, uni, canonicalMajor)) {
      return false;
    }

    return true;
  });
}

/**
 * Resets child filter values that become invalid after a parent filter changes
 * (e.g., changing category clears an incompatible canonicalMajorId; changing region clears an incompatible province).
 */
export function pruneInvalidChildFilters<T extends AdmissionFilterState | ProgramFilterState>(
  filters: T,
  options: {
    validMajorIds?: string[];
    validProvinces?: string[];
    validCombinations?: string[];
    validUniversityIds?: string[];
  },
): T {
  const next = { ...filters };

  if (options.validMajorIds) {
    const allowed = new Set([...options.validMajorIds, 'all', UNMAPPED_MAJOR_KEY]);
    if (next.canonicalMajorId && !allowed.has(next.canonicalMajorId)) {
      next.canonicalMajorId = 'all';
    }
    if (next.canonicalMajorIds?.length) {
      next.canonicalMajorIds = next.canonicalMajorIds.filter((id) => allowed.has(id));
    }
  }

  if (options.validProvinces) {
    const allowed = new Set([...options.validProvinces, 'all', UNKNOWN_LOCATION_KEY]);
    if (next.province && !allowed.has(next.province)) {
      next.province = 'all';
    }
  }

  if (options.validUniversityIds) {
    const allowed = new Set([...options.validUniversityIds, 'all']);
    if (next.universityId && !allowed.has(next.universityId)) {
      next.universityId = 'all';
    }
    if (next.universityIds?.length) {
      next.universityIds = next.universityIds.filter((id) => allowed.has(id));
    }
  }

  if (options.validCombinations && 'subjectCombination' in next) {
    const adm = next as AdmissionFilterState;
    const allowed = new Set([...options.validCombinations, 'all']);
    if (adm.subjectCombination && !allowed.has(adm.subjectCombination)) {
      adm.subjectCombination = 'all';
    }
    if (adm.subjectCombinations?.length) {
      adm.subjectCombinations = adm.subjectCombinations.filter((c) => allowed.has(c));
    }
  }

  return next;
}
