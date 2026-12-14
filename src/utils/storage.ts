import { CanonicalGrade, StudentProfile } from '../types';

const STORAGE_KEY = 'cham_viec_student_profile_v2';

export function normalizeGrade(grade?: string | null): CanonicalGrade {
  const g = String(grade || '').trim().toLowerCase();
  if (g === '10' || g === 'lop_10' || g === 'lớp 10') return '10';
  if (g === '11' || g === 'lop_11' || g === 'lớp 11') return '11';
  if (g === '12' || g === 'lop_12' || g === 'lớp 12') return '12';
  if (
    g === 'tu_do' ||
    g === 'da_tot_nghiep' ||
    g === 'thi_sinh_tu_do' ||
    g === 'thí sinh tự do' ||
    g === 'sinh viên / tự do' ||
    g === 'chua_biet'
  ) {
    return 'tu_do';
  }
  return '11';
}

export function formatGradeLabel(grade?: string | null, language: 'vi' | 'en' = 'vi'): string {
  const norm = normalizeGrade(grade);
  if (norm === '10') return language === 'vi' ? 'Lớp 10' : 'Grade 10';
  if (norm === '11') return language === 'vi' ? 'Lớp 11' : 'Grade 11';
  if (norm === '12') return language === 'vi' ? 'Lớp 12' : 'Grade 12';
  return language === 'vi' ? 'Thí sinh tự do' : 'Independent candidate';
}

export function gradeToEieLevel(grade?: string | null): 'lop_10' | 'lop_11' | 'lop_12' | 'thi_sinh_tu_do' {
  const norm = normalizeGrade(grade);
  if (norm === '10') return 'lop_10';
  if (norm === '11') return 'lop_11';
  if (norm === '12') return 'lop_12';
  return 'thi_sinh_tu_do';
}

export function gradeToEnterpriseLabel(grade?: string | null): string {
  const norm = normalizeGrade(grade);
  if (norm === '10') return 'Lớp 10';
  if (norm === '11') return 'Lớp 11';
  if (norm === '12') return 'Lớp 12';
  return 'Thí sinh tự do';
}

export const DEFAULT_PROFILE: StudentProfile = {
  id: 'guest_' + Math.random().toString(36).substring(2, 9),
  updatedAt: new Date().toISOString(),
  name: '',
  email: '',
  schoolName: '',
  phone: '',
  grade: '11',
  favoriteSubjects: [],
  academicStrengths: [],
  activities: [],
  careersExplored: [],
  priorityValues: [],
  preferredRegions: [],
  preferredProvinces: [],
  budgetRange: '',
  scholarshipInterest: false,
  notes: '',
  riasecScores: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
  riasecAnswerCount: 0,
  completedTasks: [],
  savedAdmissions: [],
  savedCareers: [],
  savedMajors: [],
  savedUniversities: [],
  savedVideos: [],
  targetCombinations: [],
  reflections: []
};

// Guest IDs are generated locally; authenticated IDs come from the account API.
export function ownerKey(key: string, id?: string): string {
  return key + (id && !id.startsWith('guest_') ? ':user:' + id : ':guest');
}

export function sameOwner(id?: string, userId?: string): boolean {
  return ownerKey('', id) === ownerKey('', userId);
}

export function removeStudentProfile(userId: string): void {
  localStorage.removeItem(ownerKey(STORAGE_KEY, userId));
  const legacy = localStorage.getItem(STORAGE_KEY);
  if (legacy && JSON.parse(legacy)?.id === userId) localStorage.removeItem(STORAGE_KEY);
}

export function loadStudentProfile(userId?: string): StudentProfile {
  const fresh = userId ? { ...DEFAULT_PROFILE, id: userId } : DEFAULT_PROFILE;
  try {
    // Legacy profiles carry an owner ID. Never infer ownership of untagged drafts.
    const raw = localStorage.getItem(ownerKey(STORAGE_KEY, userId)) ?? localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    if (!parsed?.id || !sameOwner(parsed.id, userId)) return fresh;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      grade: normalizeGrade(parsed.grade),
      savedMajors: parsed.savedMajors || [],
      savedUniversities: parsed.savedUniversities || [],
      targetCombinations: parsed.targetCombinations || [],
      riasecAnswerCount: parsed.riasecAnswerCount
    };
  } catch (err) {
    console.error('Failed to load profile from localStorage', err);
    return fresh;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    const toSave = { ...profile, updatedAt: new Date().toISOString() };
    localStorage.setItem(ownerKey(STORAGE_KEY, profile.id), JSON.stringify(toSave));
  } catch (err) {
    console.error('Failed to save profile to localStorage', err);
  }
}

export function exportProfileToJson(profile: StudentProfile): void {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(profile, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `Ho_so_CHAM_VIEC_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function resetProfile(): StudentProfile {
  localStorage.removeItem(ownerKey(STORAGE_KEY));
  const cleanProfile: StudentProfile = {
    ...DEFAULT_PROFILE,
    id: 'guest_' + Math.random().toString(36).substring(2, 9),
    updatedAt: new Date().toISOString(),
    favoriteSubjects: [],
    academicStrengths: [],
    activities: [],
    careersExplored: [],
    priorityValues: [],
    preferredRegions: [],
    preferredProvinces: [],
    budgetRange: '',
    scholarshipInterest: false,
    notes: '',
    riasecScores: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
    riasecAnswerCount: 0,
    completedTasks: [],
    savedAdmissions: [],
    savedCareers: [],
    savedMajors: [],
    savedUniversities: [],
    savedVideos: [],
    estimatedScore: undefined,
    targetCombinations: [],
    reflections: []
  };
  saveStudentProfile(cleanProfile);
  return cleanProfile;
}
