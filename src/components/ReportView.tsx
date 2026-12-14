import { IncompleteProfileNotice } from './IncompleteProfileNotice';
import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  FileText,
  Printer,
  Download,
  Copy,
  Share2,
  Check,
  Calendar,
  Bookmark,
  CheckCircle2,
  Clock,
  Sparkles,
  GraduationCap,
  ChevronDown
} from 'lucide-react';
import { StudentProfile } from '../types';
import { generateRecommendations, generateActionPlan } from '../utils/recommendation';
import { exportProfileToJson, formatGradeLabel, loadStudentProfile, normalizeGrade } from '../utils/storage';
import { ADMISSION_RECORDS } from '../data/admissions';
import { useCatalogVersion } from '../utils/catalog';
import { useLanguage } from '../i18n/LanguageContext';
import {
  localizeAdmissionRecord,
  localizeSubject,
  localizeRegion
} from '../utils/i18nData';

interface ReportViewProps {
  profile: StudentProfile;
}

/** Clipboard write that also works inside Android WebView / non-secure contexts. */
async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Accordion on mobile; always expanded on md+ and when printing. */
const CollapsibleSection: React.FC<{
  icon: React.ReactNode;
  title: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ icon, title, className = '', children }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className={`space-y-2 md:space-y-4 ${className}`}>
      <h3 className="cv-heading text-lg">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="w-full min-h-[44px] flex items-start gap-2 text-left md:cursor-default"
        >
          <span className="mt-0.5 shrink-0">{icon}</span>
          <span className="flex-1">{title}</span>
          <ChevronDown
            className={`w-5 h-5 mt-0.5 shrink-0 transition-transform md:hidden print:hidden ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </h3>
      <div className={`space-y-4 ${open ? '' : 'hidden md:block print:block'}`}>{children}</div>
    </section>
  );
};

export const ReportView: React.FC<ReportViewProps> = ({ profile }) => {
  const { language } = useLanguage();
  const vi = language === 'vi';
  const catalogVersion = useCatalogVersion();
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const snapshot = useMemo(
    () => generateRecommendations(profile, language),
    [profile, language, catalogVersion]
  );

  const actionPlan = useMemo(
    () => generateActionPlan(profile, language, snapshot),
    [profile, language, snapshot]
  );

  const savedAdmissionsRecords = useMemo(
    () =>
      ADMISSION_RECORDS.filter((r) => (profile.savedAdmissions || []).includes(r.id)).map((r) =>
        localizeAdmissionRecord(r, language)
      ),
    [profile.savedAdmissions, language, catalogVersion]
  );

  const localizedSubjects = useMemo(
    () => (profile.favoriteSubjects || []).map((s) => localizeSubject(s, language)),
    [profile.favoriteSubjects, language]
  );

  const localizedRegions = useMemo(
    () => (profile.preferredRegions || []).map((r) => localizeRegion(r, language)),
    [profile.preferredRegions, language]
  );

  const localizedValues = useMemo(() => {
    const valMap: Record<string, string> = {
      'Thu nhập tốt & cơ hội thăng tiến': 'Competitive Income & Career Growth',
      'Công việc ổn định, bền vững': 'Job Stability & Long-term Security',
      'Được sáng tạo & tự chủ': 'Creativity & Autonomy',
      'Giúp đỡ cộng đồng & xã hội': 'Helping People & Social Impact',
      'Làm việc với công nghệ hiện đại': 'Working with Advanced Technology',
      'Cân bằng công việc & cuộc sống': 'Work-Life Balance',
      'Môi trường năng động, hội nhập quốc tế': 'Dynamic & International Environment',
      'Gần gia đình / phát triển tại địa phương': 'Close to Family / Local Development',
    };
    return (profile.priorityValues || []).map((v) =>
      language === 'en' ? valMap[v] || v : v
    );
  }, [profile.priorityValues, language]);

  const localizedBudget = useMemo(() => {
    const raw = profile.budgetRange || '';
    if (!raw) return language === 'vi' ? 'Chưa ghi' : 'Not specified';
    if (language === 'vi') return raw;
    const budgetMap: Record<string, string> = {
      'Dưới 15 triệu/năm (Ưu tiên trường Công lập / Miễn học phí Sư phạm)':
        'Under 15M VND/yr (Public / Tuition-Exempt Pedagogy)',
      'Dưới 20 triệu/năm': 'Under 20M VND/year',
      'Từ 15 - 30 triệu/năm (Công lập tự chủ)': '15 - 30M VND/yr (Autonomous Public)',
      '20 - 40 triệu/năm': '20 - 40M VND/year',
      'Từ 30 - 60 triệu/năm (Chất lượng cao / Tư thục)':
        '30 - 60M VND/yr (High-Quality / Private)',
      '40 - 80 triệu/năm': '40 - 80M VND/year',
      'Trên 60 triệu/năm (Quốc tế / Liên kết)': 'Over 60M VND/yr (International / Joint)',
      'Trên 80 triệu/năm': 'Over 80M VND/year',
      'Cần hỗ trợ học bổng / Miễn giảm học phí': 'Needs Scholarship / Tuition Waiver Support',
    };
    return (
      budgetMap[raw] ||
      raw.replace(/triệu\/năm/gi, 'M VND/year').replace(/Dưới/gi, 'Under').replace(/Trên/gi, 'Over')
    );
  }, [profile.budgetRange, language]);

  const [profileSyncTick, setProfileSyncTick] = useState(0);
  useEffect(() => {
    const onUpdated = () => setProfileSyncTick((t) => t + 1);
    window.addEventListener('chamviec:profile-updated', onUpdated);
    return () => window.removeEventListener('chamviec:profile-updated', onUpdated);
  }, []);

  const effectiveProfile = useMemo(() => {
    try {
      const stored = loadStudentProfile(profile.id);
      if (stored.updatedAt && profile.updatedAt && stored.updatedAt > profile.updatedAt) {
        return {
          ...profile,
          name: stored.name ?? profile.name,
          email: stored.email ?? profile.email,
          grade: stored.grade ?? profile.grade,
          schoolName: stored.schoolName ?? profile.schoolName,
          phone: stored.phone ?? profile.phone,
        };
      }
    } catch {
      // ignore
    }
    return profile;
  }, [profile, profileSyncTick]);

  const normalizedGrade = normalizeGrade(effectiveProfile.grade);
  const gradeDisplay = formatGradeLabel(normalizedGrade, language);

  const buildSummaryText = () => {
    const studentNameLine = effectiveProfile.name?.trim()
      ? (language === 'vi' ? `Họ và tên: ${effectiveProfile.name.trim()}\n` : `Full Name: ${effectiveProfile.name.trim()}\n`)
      : '';
    const schoolLine = effectiveProfile.schoolName?.trim()
      ? (language === 'vi' ? `Trường THPT / Đơn vị: ${effectiveProfile.schoolName.trim()}\n` : `School / Affiliation: ${effectiveProfile.schoolName.trim()}\n`)
      : '';
    return language === 'vi'
      ? `BÁO CÁO HƯỚNG NGHIỆP & TUYỂN SINH - CHẠM VIỆC
Ngày lập: ${new Date().toLocaleDateString('vi-VN')}
${studentNameLine}${schoolLine}Khối lớp / Đối tượng: ${gradeDisplay}
Môn học yêu thích: ${localizedSubjects.join(', ') || 'Chưa ghi'}
Điểm sở thích RIASEC: R(${profile.riasecScores.R}), I(${profile.riasecScores.I}), A(${profile.riasecScores.A}), S(${profile.riasecScores.S}), E(${profile.riasecScores.E}), C(${profile.riasecScores.C})
Hướng nghề gợi ý: ${snapshot.recommendations.map(r => r.career.title).join('; ')}
Ngành & trường đã lưu: ${savedAdmissionsRecords.map(a => `${a.universityName} - ${a.majorName} (Điểm: ${a.cutoffScore})`).join('; ') || 'Chưa lưu'}
Kế hoạch 30 ngày: Khám phá 2 nghề và phỏng vấn người làm nghề.`
      : `VOCATIONAL GUIDANCE & ADMISSIONS DOSSIER - CHẠM VIỆC
Generated Date: ${new Date().toLocaleDateString('en-US')}
${studentNameLine}${schoolLine}Grade / Status: ${gradeDisplay}
Favorite Subjects: ${localizedSubjects.join(', ') || 'Not specified'}
RIASEC Scores: R(${profile.riasecScores.R}), I(${profile.riasecScores.I}), A(${profile.riasecScores.A}), S(${profile.riasecScores.S}), E(${profile.riasecScores.E}), C(${profile.riasecScores.C})
Suggested Careers: ${snapshot.recommendations.map(r => r.career.title).join('; ')}
Saved Majors & Universities: ${savedAdmissionsRecords.map(a => `${a.universityName} - ${a.majorName} (Cutoff: ${a.cutoffScore})`).join('; ') || 'None saved'}
30-Day Plan: Explore 2 simulation tasks and conduct informational interviews.`;
  };

  const handleCopySummary = async () => {
    const ok = await copyTextToClipboard(buildSummaryText());
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      showToast(vi ? 'Đã sao chép báo cáo tóm tắt' : 'Summary copied');
    } else {
      showToast(vi ? 'Không thể sao chép. Hãy thử lại.' : 'Could not copy. Please try again.');
    }
  };

  const handleShare = async () => {
    const text = buildSummaryText();
    const title = vi ? 'Báo cáo hướng nghiệp - CHẠM VIỆC' : 'Career dossier - CHẠM VIỆC';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        showToast(vi ? 'Đã mở hộp thoại chia sẻ' : 'Share dialog opened');
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return; // user dismissed the sheet
        // otherwise fall back to copying
      }
    }
    await handleCopySummary();
  };

  if (snapshot.recommendations.length === 0) return <IncompleteProfileNotice />;

  return (
    <div className="space-y-5 sm:space-y-6 pb-16 max-w-full">
      {/* Header & Actions */}
      <div className="cv-float-card p-4 sm:p-8 space-y-3 sm:space-y-4 print:hidden">
        <div className="space-y-2">
          <span className="cv-eyebrow hidden md:inline-flex">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{vi ? 'Hồ sơ Hướng nghiệp Cá nhân' : 'Personal Career Dossier'}</span>
          </span>
          <h1 className="cv-heading text-xl sm:text-3xl">
            {vi ? 'Báo cáo tổng hợp & Kế hoạch 30/60/90 ngày' : 'Comprehensive Dossier & 30/60/90 Day Action Plan'}
          </h1>
          <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-3xl">
            {vi ? 'Bản báo cáo này thuộc quyền sở hữu của em, dùng để thảo luận cùng cha mẹ hoặc thầy cô chủ nhiệm.' : 'This report is owned by you, designed for discussion with parents and educators.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {/* Mobile primary: Share (falls back to copy) */}
          <button
            type="button"
            onClick={handleShare}
            className="cv-btn cv-btn--filled min-h-[44px] sm:hidden"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span>{vi ? 'Chia sẻ' : 'Share'}</span>
          </button>

          {/* Desktop primary: Print */}
          <button
            type="button"
            onClick={() => window.print()}
            className="cv-btn cv-btn--filled min-h-[44px] hidden sm:inline-flex"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>{vi ? 'In / Lưu PDF' : 'Print / Save PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="cv-btn cv-btn--tonal min-h-[44px]"
          >
            {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            <span>{copied ? (vi ? 'Đã sao chép' : 'Copied') : (vi ? 'Sao chép tóm tắt' : 'Copy Summary')}</span>
          </button>

          <button
            type="button"
            onClick={() => exportProfileToJson(profile)}
            className="cv-btn cv-btn--outlined min-h-[44px]"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{vi ? 'Xuất JSON' : 'Export JSON'}</span>
          </button>
        </div>
      </div>

      {/* PRINTABLE DOSSIER CONTAINER */}
      <div className="cv-surface-card p-4 sm:p-8 space-y-8 sm:space-y-10 print:border-0">
        {/* Dossier Header */}
        <div className="border-b border-[var(--md-sys-color-outline-variant)] pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img
              src="/logo.png"
              alt="CHẠM VIỆC"
              className="w-14 h-14 object-contain rounded-2xl bg-white p-1 border border-[var(--md-sys-color-outline-variant)] shrink-0"
            />
            <div className="min-w-0">
              <span className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider">
                {vi ? 'CHẠM VIỆC • HƯỚNG NGHIỆP DỰA TRÊN TRẢI NGHIỆM' : 'CHẠM VIỆC • EXPERIENTIAL CAREER GUIDANCE'}
              </span>
              <h2 className="cv-heading text-xl sm:text-2xl mt-0.5">
                {vi ? 'Bản Tổng hợp Hồ sơ Khám phá & Lựa chọn Tuyển sinh' : 'Career Discovery & College Admissions Dossier'}
              </h2>
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1 break-words">
                {effectiveProfile.name?.trim() && (
                  <>
                    <strong className="text-[var(--md-sys-color-on-surface)]">{effectiveProfile.name.trim()}</strong>
                    {effectiveProfile.schoolName?.trim() ? ` • ${effectiveProfile.schoolName.trim()}` : ''} •{' '}
                  </>
                )}
                {vi ? 'Cập nhật lần cuối:' : 'Last updated:'} {new Date(profile.updatedAt).toLocaleDateString(vi ? 'vi-VN' : 'en-US')} • {vi ? 'Mã hồ sơ:' : 'Dossier ID:'} {profile.id}
              </p>
            </div>
          </div>
          <span className="self-start sm:self-auto shrink-0 px-3.5 min-h-[32px] inline-flex items-center rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
            {normalizedGrade === 'tu_do' ? gradeDisplay : `${vi ? 'Khối:' : 'Level:'} ${gradeDisplay}`}
          </span>
        </div>

        {/* Section 1: Sở thích & Bằng chứng học tập */}
        <section className="space-y-4">
          <h3 className="cv-heading text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0" aria-hidden="true" />
            <span>{vi ? '1. Sở thích nghề nghiệp & Nền tảng học tập' : '1. Career Interests & Academic Profile'}</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="cv-tonal-card p-4 space-y-2">
              <div className="font-bold text-[var(--md-sys-color-on-surface)]">{vi ? 'Điểm sở thích RIASEC tham khảo:' : 'Reference RIASEC Scores:'}</div>
              <div className="grid grid-cols-2 min-[400px]:grid-cols-3 gap-2 pt-1">
                {(Object.keys(profile.riasecScores) as (keyof typeof profile.riasecScores)[]).map((code) => (
                  <div key={code} className="p-2 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-center text-[13px]">
                    <span className="font-bold text-[var(--md-sys-color-primary)]">{vi ? 'Nhóm' : 'Group'} {code}:</span>{' '}
                    <span className="font-extrabold">{profile.riasecScores[code]} {vi ? 'điểm' : 'pts'}</span>
                  </div>
                ))}
              </div>
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] pt-1 leading-relaxed">
                {vi
                  ? '*Sở thích phản ánh xu hướng quan tâm ở thời điểm hiện tại, không phải thước đo cố định năng lực.'
                  : '*Interests reflect your current exploration preferences, not a fixed measure of ability.'}
              </p>
            </div>

            <div className="cv-tonal-card p-4 space-y-2">
              <div className="font-bold text-[var(--md-sys-color-on-surface)]">{vi ? 'Môn học yêu thích & Giá trị ưu tiên:' : 'Favorite Subjects & Priority Values:'}</div>
              <div className="text-[var(--md-sys-color-on-surface)] break-words">
                <strong>{vi ? 'Môn học:' : 'Subjects:'}</strong> {localizedSubjects.join(', ') || (vi ? 'Chưa cập nhật' : 'Not specified')}
              </div>
              <div className="text-[var(--md-sys-color-on-surface)] break-words">
                <strong>{vi ? 'Giá trị ưu tiên:' : 'Core Values:'}</strong> {localizedValues.join(', ') || (vi ? 'Chưa chọn' : 'Not selected')}
              </div>
              <div className="text-[var(--md-sys-color-on-surface)] break-words">
                <strong>{vi ? 'Ngân sách dự kiến:' : 'Estimated Budget:'}</strong> {localizedBudget}
              </div>
              <div className="text-[var(--md-sys-color-on-surface)] break-words">
                <strong>{vi ? 'Khu vực mong muốn:' : 'Preferred Region:'}</strong> {localizedRegions.join(', ') || (vi ? 'Chưa giới hạn' : 'No preference')}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Gợi ý hướng nghề có giải thích */}
        <CollapsibleSection
          icon={<GraduationCap className="w-5 h-5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />}
          title={vi ? '2. Danh sách hướng nghề gợi ý (Có lý do & Đánh đổi thực tế)' : '2. Recommended Career Options (With Rationale & Trade-offs)'}
        >
          <div className="space-y-3">
            {snapshot.recommendations.map((rec, i) => (
              <div key={rec.career.id} className="cv-tonal-card p-4 text-sm space-y-2">
                <div className="flex flex-col min-[480px]:flex-row min-[480px]:items-center justify-between gap-2">
                  <span className="font-bold text-base text-[var(--md-sys-color-on-surface)] leading-snug">
                    {i + 1}. {rec.career.title} ({rec.career.categoryLabel})
                  </span>
                  <span className="self-start shrink-0 text-xs font-bold px-3 min-h-[28px] inline-flex items-center rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                    {vi ? 'Phù hợp tham khảo:' : 'Match Score:'} {rec.matchScore}/100
                  </span>
                </div>
                <p className="text-[var(--md-sys-color-on-surface)] leading-relaxed font-medium">
                  <strong>{vi ? 'Lý do phù hợp:' : 'Fit Rationale:'}</strong> {rec.hollandFitReason}
                </p>
                <div className="p-3 rounded-xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] leading-relaxed">
                  <strong>{vi ? 'Khó khăn & Đánh đổi:' : 'Trade-offs & Hardships:'}</strong> {rec.valuesTradeoffs.join('; ')}
                </div>
                <div className="text-[var(--md-sys-color-on-surface-variant)] text-[13px]">
                  <strong>{vi ? 'Dữ liệu còn thiếu:' : 'Missing Information:'}</strong> {rec.missingInformation.join('; ') || (vi ? 'Đã có thông tin cơ bản' : 'Core baseline complete')}
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* Section 3: Ngành & Trường đại học đã lưu */}
        <CollapsibleSection
          icon={<Bookmark className="w-5 h-5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />}
          title={vi ? '3. Ngành & Trường đại học quan tâm (Điểm chuẩn chính thức)' : '3. Saved Majors & Universities (Verified Cutoff Scores)'}
        >

          {savedAdmissionsRecords.length === 0 ? (
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {vi
                ? 'Em chưa lưu bản ghi tuyển sinh nào. Hãy vào mục "Ngành & Điểm chuẩn" để bấm lưu các phương án quan tâm.'
                : 'No admission records saved yet. Visit "Majors & Cutoffs" to bookmark programs of interest.'}
            </p>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden print:hidden">
                {savedAdmissionsRecords.map((adm) => (
                  <div key={adm.id} className="cv-tonal-card p-4 text-sm space-y-1.5">
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] leading-snug">{adm.universityName}</div>
                    <div className="font-semibold text-[var(--md-sys-color-primary)]">{adm.majorName}</div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--md-sys-color-on-surface)]">
                      <span><strong>{vi ? 'Năm:' : 'Year:'}</strong> {adm.year}</span>
                      <span><strong>{vi ? 'Tổ hợp:' : 'Combo:'}</strong> {adm.subjectCombination}</span>
                      <span><strong>{vi ? 'Điểm chuẩn:' : 'Cutoff:'}</strong> <span className="font-extrabold text-[var(--md-sys-color-primary)]">{adm.cutoffScore}</span></span>
                    </div>
                    {adm.tuitionInfo && (
                      <div className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] break-words">{adm.tuitionInfo}</div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block print:block overflow-x-auto rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] font-bold border-b border-[var(--md-sys-color-outline-variant)]">
                      <th className="p-3">{vi ? 'Trường' : 'University'}</th>
                      <th className="p-3">{vi ? 'Ngành' : 'Major'}</th>
                      <th className="p-3">{vi ? 'Năm' : 'Year'}</th>
                      <th className="p-3">{vi ? 'Tổ hợp môn' : 'Subject Combo'}</th>
                      <th className="p-3">{vi ? 'Điểm chuẩn' : 'Cutoff Score'}</th>
                      <th className="p-3">{vi ? 'Học phí & Ghi chú' : 'Tuition & Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                    {savedAdmissionsRecords.map((adm) => (
                      <tr key={adm.id}>
                        <td className="p-3 font-bold text-[var(--md-sys-color-on-surface)]">{adm.universityName}</td>
                        <td className="p-3 text-[var(--md-sys-color-primary)] font-semibold">{adm.majorName}</td>
                        <td className="p-3 font-bold">{adm.year}</td>
                        <td className="p-3 text-[var(--md-sys-color-on-surface)]">{adm.subjectCombination}</td>
                        <td className="p-3 font-black text-[var(--md-sys-color-primary)]">{adm.cutoffScore}</td>
                        <td className="p-3 text-[var(--md-sys-color-on-surface-variant)]">{adm.tuitionInfo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CollapsibleSection>

        {/* Section 4: Lịch sử phản tư trải nghiệm */}
        <CollapsibleSection
          icon={<CheckCircle2 className="w-5 h-5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />}
          title={vi
            ? '4. Nhật ký phản tư sau các nhiệm vụ mô phỏng & chuyện nghề'
            : '4. Reflection Journal from Career Simulations & Stories'}
        >

          {profile.reflections.length === 0 ? (
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {vi
                ? 'Chưa có bản ghi phản tư. Hãy thử một nhiệm vụ trong phần "Chạm Nghề" hoặc xem video để ghi lại cảm nhận.'
                : 'No reflection entries yet. Complete a task in "Career Sim" or watch a practitioner story to record your insights.'}
            </p>
          ) : (
            <div className="space-y-3">
              {profile.reflections.map((ref) => (
                <div key={ref.id} className="p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-x-3">
                    <span className="font-bold text-base">{ref.title}</span>
                    <span className="text-xs font-medium opacity-80">{ref.date}</span>
                  </div>
                  <p className="break-words"><strong>{vi ? 'Cảm nhận & Đúc kết:' : 'Key Insights:'}</strong> {ref.keyInsights}</p>
                  <p className="break-words"><strong>{vi ? 'Khó khăn sẵn sàng đón nhận:' : 'Readiness for Challenges:'}</strong> {ref.readinessForChallenges}</p>
                  <p className="font-semibold break-words"><strong>{vi ? 'Hành động tiếp theo:' : 'Next Micro-Action:'}</strong> {ref.nextMicroAction}</p>
                </div>
              ))}
            </div>
          )}
        </CollapsibleSection>

        {/* Section 5: Kế hoạch hành động 30/60/90 ngày */}
        <CollapsibleSection
          className="pt-5 border-t border-[var(--md-sys-color-outline-variant)]"
          icon={<Calendar className="w-5 h-5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />}
          title={vi
            ? '5. Kế hoạch hành động tiếp theo (30 / 60 / 90 Ngày)'
            : '5. Next Action Plan (30 / 60 / 90 Days)'}
        >

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            {([
              { key: '30_days', label: vi ? 'Kế hoạch 30 ngày tới' : 'Next 30 Days Plan', box: 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]' },
              { key: '60_days', label: vi ? 'Kế hoạch 60 ngày tới' : 'Next 60 Days Plan', box: 'bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)]' },
              { key: '90_days', label: vi ? 'Kế hoạch 90 ngày tới' : 'Next 90 Days Plan', box: 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]' },
            ] as const).map((col) => (
              <div key={col.key} className={`p-4 rounded-2xl space-y-3 ${col.box}`}>
                <div className="font-bold uppercase tracking-wider text-[13px] flex items-center gap-1.5">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>{col.label}</span>
                </div>
                <div className="space-y-2">
                  {actionPlan.filter(p => p.timeframe === col.key).map(item => (
                    <div key={item.id} className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] space-y-1">
                      <div className="font-bold">{item.title}</div>
                      <div className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">{item.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* Dossier Footer & Signature */}
        <div className="pt-5 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
          <div>
            {vi
              ? 'CHẠM VIỆC — Chạm trải nghiệm – Hiểu bản thân – Chọn hướng đi.'
              : 'CHẠM VIỆC — Experience Work – Know Yourself – Choose Your Path.'}
          </div>
          <div className="italic">
            {vi
              ? 'Học sinh tự quản lý hồ sơ và quyết định thời điểm chia sẻ.'
              : 'Student-owned dossier; you decide when and with whom to share.'}
          </div>
        </div>
      </div>

      {/* Snackbar */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md bottom-[calc(88px+env(safe-area-inset-bottom))] md:bottom-6 z-50 px-5 min-h-[48px] py-3 rounded-2xl bg-[var(--md-sys-color-inverse-surface,#322f2a)] text-[var(--md-sys-color-inverse-on-surface,#fff)] text-sm font-semibold shadow-lg flex items-center gap-2 print:hidden"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
