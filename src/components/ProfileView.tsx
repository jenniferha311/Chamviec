import { authFetch } from '../utils/authSession';
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { submitRiasecAttempt } from '../utils/riasecSubmission';
import {
  Sparkles,
  RefreshCw,
  Download,
  AlertCircle,
  BarChart3,
  ArrowRight,
  ShieldCheck,
  Check,
  Cloud
} from 'lucide-react';
import { CanonicalGrade, GradeLevel, RiasecCode, StudentProfile, TestQuotaInfo } from '../types';
import { RIASEC_INFO, RIASEC_QUESTIONS } from '../data/riasecQuestions';
import { exportProfileToJson, loadStudentProfile, normalizeGrade, ownerKey, saveStudentProfile } from '../utils/storage';
import { notifyCloudStateDirty } from '../utils/cloudSync';
import { getTestAttemptKey } from '../utils/testAttempt';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from './AuthContext';
import { isNativeCapacitorApp } from '../utils/capacitorBridge';
import { kaioHaptics } from '../utils/kaioHaptics';
import { KaioCelebrationBurst, KaioCheckmarkDraw, useKaioToast } from './kaio';

interface ProfileViewProps {
  profile: StudentProfile;
  setProfile: React.Dispatch<React.SetStateAction<StudentProfile>>;
  onGoToRecommendations: () => void;
}

const FIELD_CLASS =
  'w-full min-h-[48px] px-4 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base text-[var(--md-sys-color-on-surface)] font-medium placeholder:text-[var(--md-sys-color-on-surface-variant)]';

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  setProfile,
  onGoToRecommendations
}) => {
  const { t, language } = useLanguage();
  const { user, openAuthModal } = useAuth();
  const { showToast } = useKaioToast();
  const vi = language === 'vi';
  const [isNativeApp] = useState(() => isNativeCapacitorApp());
  const [justCompletedRiasec, setJustCompletedRiasec] = useState(false);
  const [activeTab, setActiveTab] = useState<'riasec' | 'profile'>('riasec');
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, { rating: number; hasTried: boolean }>>(() => {
    // Restore past answers if saved
    try {
      const saved = localStorage.getItem(ownerKey('cham_viec_riasec_answers', profile.id));
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // ignore
    }
    return {};
  });
  const [saveToast, setSaveToast] = useState(false);
  const GROUP_ORDER: RiasecCode[] = ['R', 'I', 'A', 'S', 'E', 'C'];
  const [activeGroup, setActiveGroup] = useState<RiasecCode>('R');
  const [showAllQuestions, setShowAllQuestions] = useState(false);

  // Quota & Retake Policy State
  const [quotaInfo, setQuotaInfo] = useState<TestQuotaInfo | null>(null);
  const [isSubmittingAttempt, setIsSubmittingAttempt] = useState(false);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);


  const pendingAttempt = useRef<AbortController | null>(null);
  // Each submission belongs to one draft. Invalidate it on edits, hydration or unmount.
  useLayoutEffect(() => {
    setIsSubmittingAttempt(false);
    return () => {
      pendingAttempt.current?.abort();
      pendingAttempt.current = null;
    };
  }, [questionAnswers]);

  // Fetch quota from server on mount & keep basic profile synced with Auth signup
  useEffect(() => {
    fetchQuota();
    try {
      const stored = loadStudentProfile(user?.id);
      if (stored.updatedAt && profile.updatedAt && stored.updatedAt > profile.updatedAt) {
        setProfile((prev) => ({
          ...prev,
          name: stored.name ?? prev.name,
          email: stored.email ?? prev.email,
          grade: normalizeGrade(stored.grade),
          schoolName: stored.schoolName ?? prev.schoolName,
          phone: stored.phone ?? prev.phone,
          updatedAt: stored.updatedAt,
        }));
      }
    } catch {
      // ignore
    }

    const onProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<StudentProfile>).detail;
      const latest = detail || loadStudentProfile(user?.id);
      if (latest.id !== profile.id) return;
      setProfile((prev) => ({
        ...prev,
        name: latest.name ?? prev.name,
        email: latest.email ?? prev.email,
        grade: normalizeGrade(latest.grade),
        schoolName: latest.schoolName ?? prev.schoolName,
        phone: latest.phone ?? prev.phone,
        updatedAt: latest.updatedAt || prev.updatedAt,
      }));
    };
    window.addEventListener('chamviec:profile-updated', onProfileUpdated);
    const onCloudHydrated = () => {
      try {
        const saved = localStorage.getItem(ownerKey('cham_viec_riasec_answers', profile.id));
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object') {
            setQuestionAnswers(parsed);
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('cham-cloud-hydrated', onCloudHydrated);
    return () => {
      window.removeEventListener('chamviec:profile-updated', onProfileUpdated);
      window.removeEventListener('cham-cloud-hydrated', onCloudHydrated);
    };
  }, []);

  const fetchQuota = async () => {
    try {
      const res = await authFetch('/api/test-quota');
      const data = await res.json();
      if (data.success && data.data) {
        setQuotaInfo(data.data);
      }
    } catch (e) {
      console.warn('Could not fetch test quota:', e);
    }
  };

  // 5-point Likert Scale options
  const SCALE_OPTIONS = [
    { val: 1, label: t.riasec.scale1, shortLabel: '1' },
    { val: 2, label: t.riasec.scale2, shortLabel: '2' },
    { val: 3, label: t.riasec.scale3, shortLabel: '3' },
    { val: 4, label: t.riasec.scale4, shortLabel: '4' },
    { val: 5, label: t.riasec.scale5, shortLabel: '5' },
  ];

  // Subject options
  const SUBJECT_OPTIONS = language === 'vi' ? [
    'Toán học', 'Ngữ văn', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Sinh học',
    'Lịch sử', 'Địa lý', 'Tin học', 'Giáo dục kinh tế & Pháp luật', 'Công nghệ', 'Mỹ thuật / Âm nhạc'
  ] : [
    'Mathematics', 'Literature', 'English', 'Physics', 'Chemistry', 'Biology',
    'History', 'Geography', 'Informatics / CS', 'Economics & Law', 'Technology / Engineering', 'Arts / Music'
  ];

  const handleUpdateField = (key: keyof StudentProfile, value: any) => {
    const updated = { ...profile, [key]: value };
    setProfile(updated);
    saveStudentProfile(updated);
    showSavedIndicator();
  };

  const showSavedIndicator = () => {
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  const handleAnswerQuestion = (qId: string, code: RiasecCode, rating: number, hasTried: boolean) => {
    const prevCount = Object.keys(questionAnswers).length;
    const nextAnswers = {
      ...questionAnswers,
      [qId]: { rating, hasTried }
    };
    const nextCount = Object.keys(nextAnswers).length;
    setQuestionAnswers(nextAnswers);
    try {
      localStorage.setItem(ownerKey('cham_viec_riasec_answers', profile.id), JSON.stringify(nextAnswers));
    } catch (e) {
      // ignore
    }

    // Recalculate scores for RIASEC
    const newScores: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    RIASEC_QUESTIONS.forEach((q) => {
      const ans = nextAnswers[q.id];
      if (ans) {
        newScores[q.code] += ans.rating;
      }
    });

    const updatedProfile = {
      ...profile,
      riasecScores: newScores,
      riasecAnswerCount: nextCount
    };
    setProfile(updatedProfile);
    saveStudentProfile(updatedProfile);
    notifyCloudStateDirty();
    showSavedIndicator();

    if (isNativeApp) {
      kaioHaptics.selection();
      if (prevCount < RIASEC_QUESTIONS.length && nextCount === RIASEC_QUESTIONS.length) {
        setJustCompletedRiasec(true);
        kaioHaptics.action();
        showToast(
          vi
            ? 'Tuyệt vời! Em đã hoàn thành 24 câu trắc nghiệm RIASEC'
            : 'Awesome! You completed all 24 RIASEC questions',
          { icon: <Check className="w-4 h-4" /> }
        );
      }
    }
  };

  const handleSubmitCompleteTest = async () => {
    if (Object.keys(questionAnswers).length !== RIASEC_QUESTIONS.length || isSubmittingAttempt) return;
    const controller = new AbortController();
    pendingAttempt.current = controller;
    setIsSubmittingAttempt(true);
    setQuotaNotice(null);

    const newScores: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    RIASEC_QUESTIONS.forEach((q) => {
      const ans = questionAnswers[q.id];
      if (ans) {
        newScores[q.code] += ans.rating;
      }
    });

    try {
      const result = await submitRiasecAttempt(controller.signal, () => authFetch('/api/test-attempts', {
        signal: controller.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: questionAnswers,
          idempotencyKey: getTestAttemptKey(questionAnswers, sessionStorage, profile.id),
          riasecScores: newScores,
        })
      }));
      if (controller.signal.aborted || result.status === 'cancelled') return;
      if (result.status === 'refused') {
        const notice = vi
          ? 'Máy chủ từ chối lượt nộp này. Hãy kiểm tra hạn mức làm bài.'
          : 'The server declined this submission. Please check your retake allowance.';
        setQuotaNotice(notice);
        showToast(notice, { icon: <AlertCircle className="w-4 h-4" /> });
        void fetchQuota();
        return;
      }
      // App persists the latest profile; never overwrite edits made during the request.
      const finalScores = result.status === 'recorded' ? result.scores : newScores;
      setProfile(prev => ({ ...prev, riasecScores: finalScores, riasecAnswerCount: RIASEC_QUESTIONS.length }));
      if (isNativeApp) kaioHaptics.action();
      if (result.status === 'recorded') {
        showToast(
          vi ? 'Đã lưu kết quả RIASEC vào lịch sử' : 'RIASEC results saved to history',
          { icon: <Check className="w-4 h-4" /> }
        );
      } else {
        showToast(
          vi ? 'Dùng kết quả trên máy. Chưa xác nhận lưu vào lịch sử.' : 'Using local results. Saving to history is unconfirmed.',
          { icon: <AlertCircle className="w-4 h-4" />, durationMs: 5000 }
        );
      }
      onGoToRecommendations();
    } finally {
      if (pendingAttempt.current === controller) {
        pendingAttempt.current = null;
        setIsSubmittingAttempt(false);
      }
    }
  };

  const handleResetData = () => {
    const confirmMessage = isNativeApp
      ? language === 'vi'
        ? 'Bắt đầu khảo sát mới? Lịch sử bài đã nộp trước đó vẫn được lưu giữ và hoàn toàn miễn phí trên ứng dụng.'
        : 'Start a new survey? Your previous submission history is retained, and retakes are free in the app.'
      : language === 'vi'
        ? 'Bắt đầu khảo sát mới? Lịch sử bài đã nộp và hạn mức vẫn được giữ. Từ lượt thứ hai cần 1 tín chỉ (50.000đ).'
        : 'Start a new survey? Submitted history and quota are retained. Retakes require one credit (50,000 VND).';
    if (window.confirm(confirmMessage)) {
      pendingAttempt.current?.abort();
      setQuotaNotice(null);
      const clean = {...profile,riasecScores:{R:0,I:0,A:0,S:0,E:0,C:0},riasecAnswerCount:0};
      setProfile(clean);
      setQuestionAnswers({});
      setJustCompletedRiasec(false);
      localStorage.removeItem(ownerKey('cham_viec_riasec_answers', profile.id));
      sessionStorage.removeItem(ownerKey('cham_viec_test_idem_key', profile.id));
      notifyCloudStateDirty();
    }
  };

  // Count answered questions
  const answeredCount = Object.keys(questionAnswers).length;
  const progressPercent = Math.round((answeredCount / RIASEC_QUESTIONS.length) * 100);

  // Find top RIASEC dimensions
  const sortedRiasec = (Object.keys(profile.riasecScores) as RiasecCode[]).sort(
    (a, b) => (profile.riasecScores[b] || 0) - (profile.riasecScores[a] || 0)
  );

  const tabBtn = (active: boolean) =>
    `flex-1 min-h-[44px] px-3 sm:px-5 rounded-full text-[13px] sm:text-sm font-semibold leading-tight transition-colors ${
      active
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
        : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
    }`;

  const chipBtn = (active: boolean) =>
    `min-h-[40px] px-4 rounded-full text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
      active
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
        : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
    }`;

  return (
    <div className="space-y-5 sm:space-y-6 pb-16 max-w-full">
      {/* Header & Tabs */}
      <div className="cv-float-card p-4 sm:p-8 space-y-3 sm:space-y-4">
        <div className="space-y-2">
          <span className="cv-eyebrow hidden md:inline-flex">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{vi ? 'Cơ sở khoa học: RIASEC (John Holland) & SCCT' : 'Scientific Framework: RIASEC (John Holland) & SCCT'}</span>
          </span>
          <h1 className="cv-heading text-xl sm:text-3xl">
            {t.riasec.title}
          </h1>
          <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-3xl leading-relaxed">
            {t.riasec.subtitle}
          </p>
        </div>

        {/* Segmented switcher */}
        <div
          role="tablist"
          aria-label={vi ? 'Chọn phần' : 'Choose section'}
          className="flex gap-1 p-1 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'riasec'}
            onClick={() => {
              if (isNativeApp && activeTab !== 'riasec') kaioHaptics.selection();
              setActiveTab('riasec');
            }}
            className={tabBtn(activeTab === 'riasec')}
          >
            {vi ? 'Trắc nghiệm RIASEC 24 câu' : 'RIASEC 24-question test'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => {
              if (isNativeApp && activeTab !== 'profile') kaioHaptics.selection();
              setActiveTab('profile');
            }}
            className={tabBtn(activeTab === 'profile')}
          >
            {vi ? 'Hồ sơ & Nguyện vọng' : 'Profile & Goals'}
          </button>
        </div>

        {/* Retake Policy & Attempt Quota Banner */}
        <details className="md:hidden rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm px-4">
          <summary className="min-h-[44px] flex items-center gap-2 cursor-pointer font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isNativeApp
                ? vi
                  ? 'Hướng dẫn làm trắc nghiệm RIASEC (Miễn phí)'
                  : 'RIASEC Survey Guide (Free)'
                : vi
                  ? 'Hướng dẫn & Chính sách thi lại (Miễn phí lần 1)'
                  : 'Guide & Retake Policy (1st attempt free)'}
            </span>
          </summary>
          <div className="pb-3 space-y-2">
            <div className="font-bold">
              {isNativeApp
                ? vi
                  ? 'Khảo sát RIASEC hoàn toàn miễn phí trên ứng dụng'
                  : 'RIASEC survey is completely free in the app'
                : t.riasec.freeFirstAttempt}{' '}
              <span className="text-xs font-medium">
                ({t.riasec.attemptUsed} <strong>{quotaInfo?.totalAttempts ?? 0}</strong> {vi ? 'lần' : 'times'})
              </span>
            </div>
            <p className="text-[13px] leading-relaxed">
              {isNativeApp
                ? vi
                  ? 'Bạn có thể làm và làm lại trắc nghiệm RIASEC miễn phí ngay trong ứng dụng để cập nhật gợi ý nghề nghiệp theo từng giai đoạn học tập.'
                  : 'You can take and retake the RIASEC survey for free in the app to refresh your career recommendations anytime.'
                : t.riasec.retakePrompt}
            </p>
            {!isNativeApp && (
              <span className="inline-block text-xs font-bold bg-white/70 px-3 py-1.5 rounded-full">
                {t.riasec.retakeCreditStatus} {quotaInfo?.retakeCredits ?? 0}
              </span>
            )}
          </div>
        </details>

        <div className="hidden md:flex p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="font-bold flex flex-wrap items-center gap-x-2">
                <span>
                  {isNativeApp
                    ? vi
                      ? 'Khảo sát RIASEC hoàn toàn miễn phí trên ứng dụng'
                      : 'RIASEC survey is completely free in the app'
                    : t.riasec.freeFirstAttempt}
                </span>
                <span className="text-xs font-medium">
                  ({t.riasec.attemptUsed} <strong>{quotaInfo?.totalAttempts ?? 0}</strong> {vi ? 'lần' : 'times'})
                </span>
              </div>
              <p className="text-[13px] leading-relaxed">
                {isNativeApp
                  ? vi
                    ? 'Bạn có thể làm và làm lại trắc nghiệm RIASEC miễn phí ngay trong ứng dụng để cập nhật gợi ý nghề nghiệp theo từng giai đoạn học tập.'
                    : 'You can take and retake the RIASEC survey for free in the app to refresh your career recommendations anytime.'
                  : t.riasec.retakePrompt}
              </p>
            </div>
          </div>

          {!isNativeApp && (
            <span className="shrink-0 text-xs font-bold bg-white/70 px-3 py-1.5 rounded-full">
              {t.riasec.retakeCreditStatus} {quotaInfo?.retakeCredits ?? 0}
            </span>
          )}
        </div>

        {quotaNotice && (
          <div role="alert" className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{quotaNotice}</span>
          </div>
        )}

        {/* Progress Bar */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2 text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
            <span>{t.riasec.progress}: {answeredCount} / {RIASEC_QUESTIONS.length} {vi ? 'câu' : 'questions'}</span>
            <span className="font-mono text-[var(--md-sys-color-primary)]">{progressPercent}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            className="w-full h-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden"
          >
            <div
              className="h-full bg-[var(--md-sys-color-primary)] transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Optional lightweight guest sync prompt */}
        {!user && (
          <div className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <span className="flex items-center gap-2 min-w-0">
              <Cloud className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" aria-hidden="true" />
              <span className={isNativeApp ? 'leading-snug' : 'truncate'}>
                {isNativeApp
                  ? vi
                    ? 'Lưu & đồng bộ đám mây'
                    : 'Cloud profile sync'
                  : vi
                    ? 'Đăng nhập để đồng bộ hồ sơ trên Web & Android'
                    : 'Sign in to sync profile across Web & Android'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="shrink-0 min-h-[36px] px-3 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-semibold text-xs"
            >
              {vi ? 'Đăng nhập' : 'Sign in'}
            </button>
          </div>
        )}
      </div>

      {/* Saved indicator */}
      <div role="status" aria-live="polite" className="sr-only">
        {saveToast ? (vi ? 'Đã lưu' : 'Saved') : ''}
      </div>
      {saveToast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-[calc(88px+env(safe-area-inset-bottom))] md:bottom-6 z-40 px-4 min-h-[40px] inline-flex items-center gap-2 rounded-full bg-[var(--md-sys-color-inverse-surface,#322f2a)] text-[var(--md-sys-color-inverse-on-surface,#fff)] text-sm font-semibold shadow-lg" aria-hidden="true">
          <Check className="w-4 h-4" />
          <span>{vi ? 'Đã lưu' : 'Saved'}</span>
        </div>
      )}

      {/* TAB 1: RIASEC QUESTIONNAIRE */}
      {activeTab === 'riasec' && (
        <div className="space-y-5">
          {/* Top RIASEC Summary Card (when all answered) */}
          {answeredCount === RIASEC_QUESTIONS.length && profile.riasecAnswerCount === RIASEC_QUESTIONS.length && (
            <div className="cv-tonal-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3">
                {isNativeApp && (
                  <KaioCelebrationBurst active={justCompletedRiasec}>
                    <KaioCheckmarkDraw size={38} />
                  </KaioCelebrationBurst>
                )}
                <h2 className="cv-heading text-lg flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                  <span>{t.riasec.resultsTitle}</span>
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {sortedRiasec.map((code) => {
                  const info = RIASEC_INFO[code];
                  const score = profile.riasecScores[code] || 0;
                  return (
                    <div
                      key={code}
                      className={`p-3 rounded-2xl border text-center space-y-0.5 ${info.bgLight}`}
                    >
                      <div className="font-extrabold text-lg font-mono text-slate-900">
                        {code}
                      </div>
                      <div className={`font-bold text-xs leading-tight ${info.color}`}>
                        {vi ? info.title.vi : info.title.en}
                      </div>
                      <div className="font-extrabold text-sm text-slate-800">
                        {score} {vi ? 'đ' : 'pts'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scale legend + reset */}
          <div className="cv-surface-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] leading-snug">
                {vi
                  ? 'Chọn mức độ em thích từng hoạt động dưới đây:'
                  : 'Rate how much you like each activity below:'}
              </p>
              <button
                type="button"
                onClick={handleResetData}
                className="shrink-0 min-h-[44px] px-3 rounded-full text-sm font-semibold text-[var(--md-sys-color-error)] inline-flex items-center gap-1.5 hover:bg-[var(--md-sys-color-error-container)] transition-colors"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>{vi ? 'Làm mới' : 'Reset'}</span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 text-[13px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              <span><strong className="text-[var(--md-sys-color-on-surface)]">1:</strong> {t.riasec.scale1}</span>
              <span className="text-right"><strong className="text-[var(--md-sys-color-on-surface)]">5:</strong> {t.riasec.scale5}</span>
            </div>
          </div>

          {/* Holland methodology (collapsed on mobile) */}
          <div className="hidden md:grid grid-cols-3 gap-3">
            {GROUP_ORDER.map((code) => (
              <div key={code} className={`p-3 rounded-2xl border space-y-1 ${RIASEC_INFO[code].bgLight}`}>
                <div className={`font-bold text-sm ${RIASEC_INFO[code].color}`}>
                  {code} – {vi ? RIASEC_INFO[code].title.vi : RIASEC_INFO[code].title.en}
                </div>
                <p className="text-xs leading-snug text-slate-800">
                  {vi ? RIASEC_INFO[code].description.vi : RIASEC_INFO[code].description.en}
                </p>
              </div>
            ))}
          </div>
          <details className="md:hidden cv-surface-card px-4">
            <summary className="min-h-[44px] flex items-center cursor-pointer text-sm font-semibold">
              {vi ? 'Giải thích 6 nhóm RIASEC' : 'Explain the 6 RIASEC groups'}
            </summary>
            <div className="pb-3 space-y-2">
              {GROUP_ORDER.map((code) => (
                <div key={code} className={`p-3 rounded-2xl border space-y-1 ${RIASEC_INFO[code].bgLight}`}>
                  <div className={`font-bold text-sm ${RIASEC_INFO[code].color}`}>
                    {code} – {vi ? RIASEC_INFO[code].title.vi : RIASEC_INFO[code].title.en}
                  </div>
                  <p className="text-xs leading-snug text-slate-800">
                    {vi ? RIASEC_INFO[code].description.vi : RIASEC_INFO[code].description.en}
                  </p>
                </div>
              ))}
            </div>
          </details>

          {/* Group stepper */}
          <div
            className="flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1 md:hidden"
            role="group"
            aria-label={vi ? 'Chọn nhóm câu hỏi' : 'Choose question group'}
          >
            {GROUP_ORDER.map((code) => {
              const done = RIASEC_QUESTIONS.filter((q) => q.code === code && questionAnswers[q.id]?.rating > 0).length;
              const total = RIASEC_QUESTIONS.filter((q) => q.code === code).length;
              const active = !showAllQuestions && activeGroup === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    if (isNativeApp) kaioHaptics.selection();
                    setShowAllQuestions(false);
                    setActiveGroup(code);
                  }}
                  className={`shrink-0 min-h-[44px] px-4 rounded-full text-sm font-bold font-mono transition-colors ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : done === total && total > 0
                        ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                        : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {code} {done}/{total}
                </button>
              );
            })}
          </div>

          {/* Questions */}
          <div className="space-y-3">
            {RIASEC_QUESTIONS.map((q, idx) => {
              const hiddenOnMobile = !showAllQuestions && q.code !== activeGroup;
              const ans = questionAnswers[q.id] || { rating: 0, hasTried: false };
              const info = RIASEC_INFO[q.code];

              return (
                <div
                  key={q.id}
                  className={`cv-surface-card p-4 sm:p-5 space-y-3 ${hiddenOnMobile ? 'hidden md:block' : ''} ${
                    ans.rating > 0 ? 'bg-[var(--md-sys-color-surface-container-low)]' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="shrink-0 min-w-9 h-9 px-2 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold font-mono inline-flex items-center justify-center">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 space-y-1.5">
                      <span className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full border ${info.bgLight} ${info.color}`}>
                        {vi ? `Nhóm ${q.code} - ${info.title.vi}` : `Group ${q.code} – ${info.title.en}`}
                      </span>
                      <p className="text-[15px] font-semibold text-[var(--md-sys-color-on-surface)] leading-snug">
                        {q.text[language]}
                      </p>
                      <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-snug">
                        {vi ? `💡 Gợi ý thực tế: ${q.hint.vi}` : `💡 Practical example: ${q.hint.en}`}
                      </p>
                    </div>
                  </div>

                  {/* 5-point Likert Scale Buttons */}
                  <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={q.text[language]}>
                    {SCALE_OPTIONS.map((btn) => {
                      const active = ans.rating === btn.val;
                      return (
                        <button
                          key={btn.val}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleAnswerQuestion(q.id, q.code, btn.val, ans.hasTried)}
                          className={`min-h-[48px] rounded-2xl text-base font-bold transition-colors ${
                            active
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                              : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                          }`}
                          title={btn.label}
                          aria-label={`${btn.shortLabel} – ${btn.label}`}
                        >
                          {btn.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tried-it checkbox */}
                  <label
                    className={`flex items-center gap-3 min-h-[44px] text-sm font-medium text-[var(--md-sys-color-on-surface)] ${
                      ans.rating === 0 ? 'opacity-60' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={ans.hasTried}
                      disabled={ans.rating === 0}
                      onChange={() => handleAnswerQuestion(q.id, q.code, ans.rating, !ans.hasTried)}
                      className="w-5 h-5 shrink-0 accent-[var(--md-sys-color-primary)]"
                    />
                    <span>{vi ? 'Đã từng thử qua' : "I've tried this before"}</span>
                  </label>
                </div>
              );
            })}
          </div>

          {/* Group navigation (mobile) */}
          <div className="md:hidden space-y-2">
            {!showAllQuestions && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={activeGroup === GROUP_ORDER[0]}
                  onClick={() => {
                    if (isNativeApp) kaioHaptics.selection();
                    setActiveGroup(GROUP_ORDER[Math.max(0, GROUP_ORDER.indexOf(activeGroup) - 1)]);
                  }}
                  className="cv-btn cv-btn--outlined min-h-[44px] disabled:opacity-40"
                >
                  {vi ? 'Nhóm trước' : 'Previous group'}
                </button>
                <button
                  type="button"
                  disabled={activeGroup === GROUP_ORDER[GROUP_ORDER.length - 1]}
                  onClick={() => {
                    if (isNativeApp) kaioHaptics.selection();
                    setActiveGroup(GROUP_ORDER[Math.min(GROUP_ORDER.length - 1, GROUP_ORDER.indexOf(activeGroup) + 1)]);
                  }}
                  className="cv-btn cv-btn--filled min-h-[44px] disabled:opacity-40"
                >
                  <span>{vi ? 'Nhóm tiếp theo' : 'Next group'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (isNativeApp) kaioHaptics.selection();
                setShowAllQuestions((v) => !v);
              }}
              className="w-full min-h-[44px] text-sm font-medium text-[var(--md-sys-color-on-surface-variant)] underline underline-offset-2"
            >
              {showAllQuestions
                ? (vi ? 'Quay lại từng nhóm' : 'Back to step-by-step')
                : (vi ? 'Xem tất cả 24 câu' : 'Show all 24 questions')}
            </button>
          </div>

          {/* Bottom Next Step Trigger */}
          <div className="cv-tonal-card p-5 space-y-3">
            {isNativeApp && answeredCount === RIASEC_QUESTIONS.length && (
              <div className="flex items-center gap-3 pb-1">
                <KaioCelebrationBurst active={justCompletedRiasec}>
                  <KaioCheckmarkDraw size={40} />
                </KaioCelebrationBurst>
                <div>
                  <div className="font-bold text-sm text-[var(--md-sys-color-ink)]">
                    {vi ? 'Hoàn thành 24/24 câu trắc nghiệm RIASEC!' : 'Completed 24/24 RIASEC questions!'}
                  </div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    {vi ? 'Nhấn bên dưới để xem danh sách nghề phù hợp nhất.' : 'Tap below to explore your best-fit careers.'}
                  </div>
                </div>
              </div>
            )}
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {vi ? 'Lần làm bài đầu tiên miễn phí 100%. Đổi ngôn ngữ giữa chừng không làm mất câu trả lời.' : 'First assessment is 100% free. Switching languages will not affect your answers.'}
            </p>
            <button
              type="button"
              disabled={isSubmittingAttempt || answeredCount !== RIASEC_QUESTIONS.length}
              onClick={handleSubmitCompleteTest}
              className="cv-btn cv-btn--filled w-full sm:w-auto disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>{isSubmittingAttempt ? (vi ? 'Đang xác nhận kết quả...' : 'Validating results...') : (vi ? 'Xem gợi ý nghề có giải thích' : 'View Recommended Careers')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: ACADEMIC PROFILE & CONDITIONS */}
      {activeTab === 'profile' && (() => {
        const currentGrade = normalizeGrade(profile.grade);
        const isIndependent = currentGrade === 'tu_do';
        const gradeChoices: Array<{ id: CanonicalGrade; label: string }> = [
          { id: '10', label: vi ? 'Lớp 10 (Mới bắt đầu)' : 'Grade 10 (Foundation)' },
          { id: '11', label: vi ? 'Lớp 11 (Xây dựng năng lực)' : 'Grade 11 (Skill Building)' },
          { id: '12', label: vi ? 'Lớp 12 (Chuẩn bị tuyển sinh)' : 'Grade 12 (College Prep)' },
          { id: 'tu_do', label: vi ? 'Thí sinh tự do' : 'Independent candidate' },
        ];
        return (
        <div className="cv-surface-card p-5 sm:p-8 space-y-6">
          {/* Grade selection */}
          <fieldset className="space-y-3 min-w-0">
            <legend className="cv-heading text-base">
              {vi ? '1. Khối lớp / Đối tượng hiện tại của em?' : '1. Current grade level or candidate status?'}
            </legend>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 gap-2.5">
              {gradeChoices.map((g) => (
                <button
                  type="button"
                  key={g.id}
                  aria-pressed={currentGrade === g.id}
                  onClick={() => handleUpdateField('grade', g.id as GradeLevel)}
                  className={`min-h-[52px] p-3 rounded-2xl text-sm text-left border transition-colors ${
                    currentGrade === g.id
                      ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] font-bold'
                      : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Compact basic info: Full name, School (optional for tu_do), Phone (optional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-fullname" className="block text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                {vi ? 'Họ và tên' : 'Full name'}
              </label>
              <input
                id="profile-fullname"
                type="text"
                autoComplete="name"
                value={profile.name || ''}
                onChange={(e) => handleUpdateField('name', e.target.value)}
                placeholder={vi ? 'VD: Nguyễn Minh Anh' : 'e.g. Nguyen Minh Anh'}
                className={FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-phone" className="block text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                {vi ? 'Số điện thoại (tùy chọn)' : 'Phone number (optional)'}
              </label>
              <input
                id="profile-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={profile.phone || ''}
                onChange={(e) => handleUpdateField('phone', e.target.value)}
                placeholder={vi ? 'Không bắt buộc' : 'Optional'}
                className={FIELD_CLASS}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="profile-school" className="block text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                {isIndependent
                  ? vi
                    ? 'Trường THPT cũ / Đang học hoặc làm việc (tùy chọn)'
                    : 'Former high school / Current study or work (optional)'
                  : vi
                    ? 'Trường THPT đang theo học'
                    : 'Current high school'}
              </label>
              <input
                id="profile-school"
                type="text"
                autoComplete="organization"
                value={profile.schoolName || ''}
                onChange={(e) => handleUpdateField('schoolName', e.target.value)}
                placeholder={
                  isIndependent
                    ? vi
                      ? 'Có thể bỏ trống nếu không còn học THPT'
                      : 'Optional if no longer in high school'
                    : vi
                      ? 'VD: THPT Chuyên Hà Nội - Amsterdam'
                      : 'e.g. Hanoi - Amsterdam High School'
                }
                className={FIELD_CLASS}
              />
            </div>
          </div>

          {/* Favorite Subjects */}
          <fieldset className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <legend className="cv-heading text-base">
                {vi ? '2. Các môn học em yêu thích hoặc có hứng thú nhất (Chọn tối đa 4 môn)' : '2. Academic subjects you enjoy or excel at (Select up to 4)'}
              </legend>
              <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                {profile.favoriteSubjects.length} {vi ? 'môn đã chọn' : 'selected'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_OPTIONS.map((sub, idx) => {
                const viSubjects = [
                  'Toán học', 'Ngữ văn', 'Tiếng Anh', 'Vật lý', 'Hóa học', 'Sinh học',
                  'Lịch sử', 'Địa lý', 'Tin học', 'Giáo dục kinh tế & Pháp luật', 'Công nghệ', 'Mỹ thuật / Âm nhạc'
                ];
                const enSubjects = [
                  'Mathematics', 'Literature', 'English', 'Physics', 'Chemistry', 'Biology',
                  'History', 'Geography', 'Informatics / CS', 'Economics & Law', 'Technology / Engineering', 'Arts / Music'
                ];
                const isSelected =
                  profile.favoriteSubjects.includes(sub) ||
                  profile.favoriteSubjects.includes(viSubjects[idx]) ||
                  profile.favoriteSubjects.includes(enSubjects[idx]);
                return (
                  <button
                    type="button"
                    key={sub}
                    aria-pressed={isSelected}
                    onClick={() => {
                      const current = [...profile.favoriteSubjects];
                      const existingIdx = current.findIndex(
                        (item) => item === sub || item === viSubjects[idx] || item === enSubjects[idx]
                      );
                      if (existingIdx > -1) {
                        current.splice(existingIdx, 1);
                      } else {
                        current.push(viSubjects[idx]);
                      }
                      handleUpdateField('favoriteSubjects', current);
                    }}
                    className={chipBtn(isSelected)}
                  >
                    {isSelected && <Check className="w-4 h-4" aria-hidden="true" />}
                    <span>{sub}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Estimated Score & Target Combination */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label htmlFor="profile-score" className="block cv-heading text-base">
                {vi ? '3. Điểm thi tốt nghiệp THPT dự kiến (Thang 30):' : '3. Estimated Graduation Exam Score (Scale 30):'}
              </label>
              <input
                id="profile-score"
                type="number"
                inputMode="decimal"
                min={10}
                max={30}
                step={0.25}
                value={profile.estimatedScore || 24}
                onChange={(e) => handleUpdateField('estimatedScore', parseFloat(e.target.value) || 24)}
                className={`${FIELD_CLASS} font-mono font-bold`}
              />
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)]">{vi ? 'Dùng để gợi ý danh sách trường vừa sức năm 2024–2025.' : 'Used to suggest realistic target universities for 2024–2025.'}</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="profile-combos" className="block cv-heading text-base">
                {vi ? '4. Tổ hợp môn xét tuyển mục tiêu:' : '4. Target Subject Combinations:'}
              </label>
              <input
                id="profile-combos"
                type="text"
                value={(profile.targetCombinations || ['A00', 'D01']).join(', ')}
                onChange={(e) => handleUpdateField('targetCombinations', e.target.value.split(',').map(s => s.trim()))}
                placeholder={vi ? 'Ví dụ: A00, A01, D01, K01...' : 'E.g.: A00, A01, D01, K01...'}
                className={`${FIELD_CLASS} font-mono`}
              />
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)]">{vi ? 'Bao gồm cả các tổ hợp mới 2025 (K01 Toán-Lý-Tin).' : 'Includes new 2025 combinations (K01 Math-Physics-Informatics).'}</p>
            </div>
          </div>

          {/* Secondary actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleResetData}
              className="cv-btn cv-btn--outlined min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{vi ? 'Làm mới kết quả' : 'Reset results'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportProfileToJson(profile)}
              className="cv-btn cv-btn--tonal min-h-[44px]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{vi ? 'Xuất hồ sơ JSON' : 'Export profile JSON'}</span>
            </button>
          </div>

          {/* Next Step */}
          <div className="pt-5 border-t border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {vi ? 'Thông tin học tập được đồng bộ vào tài khoản trên Supabase.' : 'Academic details are synced to your account in Supabase.'}
            </span>
            <button
              type="button"
              onClick={onGoToRecommendations}
              className="cv-btn cv-btn--filled w-full sm:w-auto"
            >
              <span>{vi ? 'Xem gợi ý ngành & nghề phù hợp' : 'View Matching Careers & Majors'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
