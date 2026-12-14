import { authFetch } from '../utils/authSession';
import { useAuth } from './AuthContext';
import { gradeToEieLevel, loadStudentProfile } from '../utils/storage';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  GraduationCap, 
  BookOpen, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  ExternalLink, 
  ShieldCheck, 
  Gift, 
  FileText, 
  Play, 
  Pause, 
  ChevronRight, 
  ChevronLeft, 
  Sparkles, 
  Send, 
  HelpCircle, 
  Info, 
  Layers, 
  Check, 
  X,
  Target,
  BarChart,
  Award,
  ChevronDown
} from 'lucide-react';
import { 
  ADMISSION_TICKER_2026, 
  MOET_REGULATIONS_2026, 
  OFFICIAL_EXAM_LIBRARIES, 
  EXAM_TARGET_STATS, 
  PRACTICE_EXAM_SETS,
  PracticeExamSet,
  PracticeQuestion
} from '../data/admissions2026';
import { useLanguage } from '../i18n/LanguageContext';
import {
  getLocalizedTicker2026,
  getLocalizedMoetRegulations2026,
  getLocalizedOfficialExamLibraries,
  getLocalizedPracticeExamSets
} from '../utils/i18nData';

interface Admission2026CenterProps {
  onOpenChamAi?: (question: string) => void;
}

export const Admission2026Center: React.FC<Admission2026CenterProps> = ({ onOpenChamAi }) => {
  const { t, language } = useLanguage();
  const { user, openAuthModal } = useAuth();
  const eieGradeTouchedRef = useRef(false);
  // Navigation inside Admission 2026 Center
  const [activeSubTab, setActiveSubTab] = useState<'regulations' | 'exam_repo' | 'eie_gift' | 'practice_arena'>('regulations');

  // Localized Data
  const localizedTickers = useMemo(() => getLocalizedTicker2026(ADMISSION_TICKER_2026, language), [language]);
  const localizedRegulations = useMemo(() => getLocalizedMoetRegulations2026(MOET_REGULATIONS_2026, language), [language]);
  const localizedLibraries = useMemo(() => getLocalizedOfficialExamLibraries(OFFICIAL_EXAM_LIBRARIES, language), [language]);
  const localizedPracticeSets = useMemo(() => getLocalizedPracticeExamSets(PRACTICE_EXAM_SETS, language), [language]);

  // Live Ticker State
  const [tickerIndex, setTickerIndex] = useState(0);
  const [isTickerPlaying, setIsTickerPlaying] = useState(true);

  // Practice Exam State
  const [selectedExamSetId, setSelectedExamSetId] = useState<string | null>(null);
  const selectedExamSet = useMemo(
    () => localizedPracticeSets.find((s) => s.id === selectedExamSetId) || null,
    [localizedPracticeSets, selectedExamSetId]
  );
  const [practiceMode, setPracticeMode] = useState<'study' | 'timed'>('study'); // study: instant explanations; timed: test with timer
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState(600);
  const [examScore, setExamScore] = useState<{ correct: number; total: number; percentage: number } | null>(null);

  // EIE Education English Account Registration State
  const [eieFullName, setEieFullName] = useState(() => loadStudentProfile(user?.id).name?.trim() || '');
  const [eieGradeLevel, setEieGradeLevel] = useState<'lop_10' | 'lop_11' | 'lop_12' | 'thi_sinh_tu_do'>(() =>
    gradeToEieLevel(loadStudentProfile(user?.id).grade)
  );
  const [eieEmail, setEieEmail] = useState(() => loadStudentProfile(user?.id).email?.trim() || '');
  const [eieSubmitting, setEieSubmitting] = useState(false);
  const [eieSuccessData, setEieSuccessData] = useState<{ registrationCode: string; message: string } | null>(null);
  const [eieErrorMessage, setEieErrorMessage] = useState<string | null>(null);

  // Keep EIE form prefilled from saved profile / signed-in user
  useEffect(() => {
    const syncEiePrefill = () => {
      const saved = loadStudentProfile(user?.id);
      setEieFullName((prev) => prev || saved.name?.trim() || '');
      setEieEmail((prev) => prev || user?.email || saved.email?.trim() || '');
      if (!eieGradeTouchedRef.current && saved.grade) {
        setEieGradeLevel(gradeToEieLevel(saved.grade));
      }
    };
    syncEiePrefill();
    window.addEventListener('chamviec:profile-updated', syncEiePrefill);
    return () => window.removeEventListener('chamviec:profile-updated', syncEiePrefill);
  }, [user]);

  // Ticker timer
  useEffect(() => {
    if (!isTickerPlaying) return;
    const interval = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % localizedTickers.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [isTickerPlaying, localizedTickers.length]);

  // Timed exam countdown
  useEffect(() => {
    if (selectedExamSet && practiceMode === 'timed' && !isSubmitted && timeRemainingSeconds > 0) {
      const timer = setInterval(() => {
        setTimeRemainingSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleSubmitExam();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [selectedExamSet, practiceMode, isSubmitted, timeRemainingSeconds]);

  // Handle start practice exam
  const handleStartExam = (set: PracticeExamSet, mode: 'study' | 'timed') => {
    setSelectedExamSetId(set.id);
    setPracticeMode(mode);
    setUserAnswers({});
    setIsSubmitted(false);
    setTimeRemainingSeconds(set.durationMinutes * 60);
    setExamScore(null);
    setActiveSubTab('practice_arena');
  };

  // Handle select question option
  const handleSelectOption = (questionId: string, optionId: string) => {
    if (isSubmitted && practiceMode === 'timed') return;
    setUserAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  // Submit and grade exam
  const handleSubmitExam = () => {
    if (!selectedExamSet) return;
    let correctCount = 0;
    selectedExamSet.questions.forEach((q) => {
      if (userAnswers[q.id] === q.correctOptionId) {
        correctCount += 1;
      }
    });
    const total = selectedExamSet.questions.length;
    const percentage = Math.round((correctCount / total) * 100);
    setExamScore({ correct: correctCount, total, percentage });
    setIsSubmitted(true);
  };

  // Submit EIE Registration
  const handleRegisterEie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setEieErrorMessage(
        language === 'vi'
          ? 'Vui lòng đăng nhập tài khoản CHẠM VIỆC để gửi đăng ký nhận tài khoản tiếng Anh EIE.'
          : 'Please sign in to your CHẠM VIỆC account to register for the free EIE English account.'
      );
      openAuthModal('login');
      return;
    }
    if (!eieFullName.trim() || !eieEmail.trim() || !eieEmail.includes('@')) {
      setEieErrorMessage(
        language === 'vi'
          ? 'Vui lòng điền đầy đủ họ tên và email liên hệ hợp lệ.'
          : 'Please enter a valid full name and contact email address.'
      );
      return;
    }

    setEieSubmitting(true);
    setEieErrorMessage(null);

    try {
      const res = await authFetch('/api/eie/register-english-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: eieFullName,
          gradeLevel: eieGradeLevel,
          contactEmail: eieEmail
        })
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        setEieErrorMessage(
          data?.message ||
            (language === 'vi'
              ? 'Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập lại để gửi đăng ký.'
              : 'Your session expired or you are not signed in. Please sign in again to submit your registration.')
        );
        openAuthModal('login');
        return;
      }
      if (res.ok && data?.success) {
        setEieSuccessData({
          registrationCode: data.data.registrationCode,
          message: data.message
        });
      } else {
        setEieErrorMessage(
          data?.message || (language === 'vi' ? 'Không thể gửi đăng ký lúc này.' : 'Unable to submit registration right now.')
        );
      }
    } catch (err) {
      setEieErrorMessage(
        language === 'vi' ? 'Lỗi kết nối máy chủ. Vui lòng thử lại sau.' : 'Server connection error. Please try again later.'
      );
    } finally {
      setEieSubmitting(false);
    }
  };

  const currentTicker = localizedTickers[tickerIndex] || localizedTickers[0];

  return (
    <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-300 min-w-0 overflow-x-clip">
      {/* 1. DẢI CẬP NHẬT TUYỂN SINH 2026 (Live Ticker with Pause/Resume) */}
      <div className="bg-[var(--md-sys-color-ink)] text-white rounded-3xl p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#fbbf24] animate-pulse" />
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-white text-xs font-bold">
              {language === 'vi' ? 'Tin Tuyển Sinh 2026' : '2026 Admissions Live'}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsTickerPlaying(!isTickerPlaying)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white"
                aria-label={isTickerPlaying ? (language === 'vi' ? 'Tạm dừng chạy tin' : 'Pause ticker') : (language === 'vi' ? 'Tiếp tục chạy tin' : 'Resume ticker')}
                title={isTickerPlaying ? (language === 'vi' ? 'Tạm dừng chạy tin' : 'Pause ticker') : (language === 'vi' ? 'Tiếp tục chạy tin' : 'Resume ticker')}
              >
                {isTickerPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setTickerIndex((prev) => (prev - 1 + localizedTickers.length) % localizedTickers.length)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white"
                aria-label={language === 'vi' ? 'Tin trước' : 'Previous update'}
                title={language === 'vi' ? 'Tin trước' : 'Previous update'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setTickerIndex((prev) => (prev + 1) % localizedTickers.length)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white"
                aria-label={language === 'vi' ? 'Tin tiếp theo' : 'Next update'}
                title={language === 'vi' ? 'Tin tiếp theo' : 'Next update'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-white">
            <div className="font-medium line-clamp-2 min-w-0">
              {currentTicker.text}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 shrink-0 text-xs text-white/80">
              <span>{language === 'vi' ? 'Kiểm tra:' : 'Verified:'} {currentTicker.verifiedDate}</span>
              {currentTicker.sourceUrl.startsWith('http') && (
                <a
                  href={currentTicker.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 underline text-[#fcd34d] font-bold"
                >
                  <span>{currentTicker.sourceLabel}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. HEADER BANNER & GIFT TEASER */}
      <div className="cv-float-card p-4 sm:p-8 space-y-3 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-5">
          <div className="space-y-2 sm:space-y-3 max-w-3xl min-w-0">
            <div className="cv-eyebrow hidden md:inline-flex">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{language === 'vi' ? 'Chính sách đồng hành miễn phí 100% cho học sinh THPT' : '100% Free Support Policy for High School Students'}</span>
            </div>
            <h2 className="cv-heading text-xl sm:text-3xl">
              {language === 'vi' ? 'Tuyển sinh 2026 — Quy chế, Thư viện đề ĐGNL & Quà tặng EIE Education' : 'Admissions 2026 — Regulations, Exam Library & EIE Education Gift'}
            </h2>
            <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {language === 'vi' ? 'CHẠM VIỆC tặng học sinh cẩm nang tuyển sinh, thư viện đề tham khảo chính thức và các bài luyện tư duy miễn phí, giúp các em chủ động chuẩn bị cho lựa chọn tương lai.' : 'CHẠM VIỆC provides students with enrollment handbooks, verified standardized exam libraries, and free thinking skills practice to prepare proactively for their future.'}
            </p>
          </div>

          <button
            onClick={() => setActiveSubTab('eie_gift')}
            className="cv-btn cv-btn--filled !h-auto !py-3 !justify-start !text-left shrink-0 w-full lg:w-auto"
          >
            <Gift className="w-6 h-6 shrink-0" />
            <span className="text-left">
              <span className="block text-xs font-medium opacity-90">{language === 'vi' ? 'Đồng hành bởi EIE Education' : 'Partnered with EIE Education'}</span>
              <span className="block text-sm font-bold">{language === 'vi' ? 'Nhận Tài Khoản Tiếng Anh Miễn Phí' : 'Get Free English Prep Account'}</span>
            </span>
          </button>
        </div>

        {/* SUB NAVIGATION TABS */}
        <div className="cv-chip-scroll cv-chip-scroll--wrap pt-4 border-t border-[var(--md-sys-color-outline-variant)]" role="tablist">
          <button
            role="tab"
            aria-selected={activeSubTab === 'regulations'}
            onClick={() => setActiveSubTab('regulations')}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
              activeSubTab === 'regulations'
                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>{language === 'vi' ? 'Quy chế & Kế hoạch Bộ GD&ĐT 2026' : 'MOET 2026 Regulations & Timeline'}</span>
          </button>

          <button
            role="tab"
            aria-selected={activeSubTab === 'exam_repo'}
            onClick={() => setActiveSubTab('exam_repo')}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
              activeSubTab === 'exam_repo'
                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>{language === 'vi' ? 'Kho Đề ĐGNL / TSA (Mục tiêu 100 đề)' : 'HSA / TSA Exam Repo (100-Exam Target)'}</span>
          </button>

          <button
            role="tab"
            aria-selected={activeSubTab === 'eie_gift'}
            onClick={() => setActiveSubTab('eie_gift')}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
              activeSubTab === 'eie_gift'
                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                : 'bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)]'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>{language === 'vi' ? 'Quà tặng EIE Education' : 'EIE Education Free Prep Grant'}</span>
          </button>

          {selectedExamSet && (
            <button
              role="tab"
              aria-selected={activeSubTab === 'practice_arena'}
              onClick={() => setActiveSubTab('practice_arena')}
              className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
                activeSubTab === 'practice_arena'
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <Play className="w-4 h-4 shrink-0" />
              <span>{language === 'vi' ? 'Phòng luyện đề đang mở' : 'Active Practice Room'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. CONTENT AREA BASED ON SUB-TAB */}
      {activeSubTab === 'regulations' && (
        <div className="space-y-6">
          {/* Transparency & Ethical Principle */}
          <div className="p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="w-5 h-5 text-[var(--cv-amber)] shrink-0" />
              <span>
                {language === 'vi'
                  ? 'NGUYÊN TẮC ĐỐI CHIẾU QUY CHẾ TUYỂN SINH NĂM 2026:'
                  : '2026 ADMISSIONS REGULATION VERIFICATION PRINCIPLES:'}
              </span>
            </div>
            <p className="leading-relaxed">
              {language === 'vi'
                ? 'Mọi nội dung dưới đây được đối chiếu trực tiếp từ văn bản quy phạm pháp luật của Bộ GD&ĐT (Thông tư 06/2026/TT-BGDĐT, Quyết định 3037/QĐ-BGDĐT, Công văn 2304/BGDĐT-GDĐH). Hệ thống phân biệt rõ quy chế chung của Bộ với đề án riêng của từng trường đại học. Tuyệt đối không tự suy diễn điểm chuẩn cũ thành cam kết trúng tuyển.'
                : 'All regulations below are verified directly against official legal documents issued by the Ministry of Education and Training (Circular 06/2026/TT-BGDDT, Decision 3037/QD-BGDDT, Official Dispatch 2304/BGDDT-GDDH). The system clearly distinguishes national MOET regulations from individual university enrollment schemes and never extrapolates past cutoff scores as admission guarantees.'}
            </p>
          </div>

          {/* List of MOET Documents */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6">
            {localizedRegulations.map((doc) => {
              const ruleCards = doc.keyRules.map((rule, idx) => (
                <div
                  key={idx}
                  className="cv-tonal-card min-w-0 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="cv-heading text-sm break-words">
                      {rule.ruleTitle}
                    </span>
                    <span className="text-xs font-mono font-bold text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] px-2 py-0.5 rounded-md shrink-0">
                      {rule.articleRef}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed">
                    {rule.description}
                  </p>
                  <div className="p-3 rounded-xl bg-white border border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)] italic">
                    <strong>{language === 'vi' ? 'Lưu ý & Ngoại lệ: ' : 'Notes & Exceptions: '}</strong> {rule.exceptionsAndNotes}
                  </div>
                </div>
              ));
              return (
              <div
                key={doc.id}
                className="cv-surface-card min-w-0 p-4 sm:p-8 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="cv-eyebrow !min-h-[24px] break-all">
                        {doc.documentNumber}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'Ban hành:' : 'Issued:'} {doc.issueDate}</span>
                      <span>•</span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'Hiệu lực:' : 'Effective:'} {doc.effectiveDate}</span>
                      <span>•</span>
                      <span className="text-[var(--md-sys-color-primary)] font-semibold">{language === 'vi' ? 'Áp dụng tuyển sinh:' : 'Admission Cycle:'} {doc.applicableYear}</span>
                    </div>
                    <h3 className="cv-heading text-lg sm:text-xl break-words">
                      {doc.title}
                    </h3>
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                      <strong>{language === 'vi' ? 'Phạm vi áp dụng: ' : 'Scope of Application: '}</strong> {doc.scope}
                    </p>
                  </div>

                  <a
                    href={doc.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cv-btn cv-btn--outlined !px-4 !text-[13px] shrink-0"
                  >
                    <span>{language === 'vi' ? 'Xem toàn văn gốc' : 'View Official Document'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>

                {/* Key Rules Accordion/Cards */}
                <details className="md:hidden group">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-full bg-[var(--md-sys-color-surface-container)] px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    <span>{language === 'vi' ? `Xem ${doc.keyRules.length} quy định chính` : `View ${doc.keyRules.length} key rules`}</span>
                    <ChevronDown className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="grid grid-cols-1 gap-3 pt-3">{ruleCards}</div>
                </details>
                <div className="hidden md:grid grid-cols-2 gap-4">
                  {ruleCards}
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* EXAM REPOSITORY & 100 EXAM GOAL DASHBOARD */}
      {activeSubTab === 'exam_repo' && (
        <div className="space-y-6">
          {/* Target 100 Dashboard */}
          <div className="cv-surface-card p-4 sm:p-8 space-y-6 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="cv-eyebrow mb-1">
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {language === 'vi'
                      ? 'Mục Tiêu Xây Dựng 100 Đề ĐGNL / Đánh Giá Tư Duy Hoàn Chỉnh'
                      : 'Target: 100 Complete Aptitude & Thinking Skills Exam Sets'}
                  </span>
                </div>
                <h3 className="cv-heading text-xl sm:text-2xl">
                  {language === 'vi'
                    ? 'Dashboard Kiểm Kê Kho Đề & Phân Loại Minh Bạch'
                    : 'Exam Repository Inventory & Transparent Classification'}
                </h3>
                <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1 max-w-3xl">
                  {language === 'vi'
                    ? 'Hệ thống phân tách rạch ròi giữa đề chính thức dẫn nguồn gốc, đề tự biên soạn luyện kỹ năng làm trực tiếp trên app và hàng chờ duyệt học thuật. Tuyệt đối không đếm giả hoặc chia vụn câu hỏi demo để thổi phồng số lượng.'
                    : 'Our platform strictly separates official source-linked reference exams, in-app curated skill practice sets, and academic review queues. We never inflate numbers or fragment demo questions.'}
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-center shrink-0">
                <div className="cv-font-display text-2xl font-bold">
                  {EXAM_TARGET_STATS.totalTarget} {language === 'vi' ? 'Đề' : 'Sets'}
                </div>
                <div className="text-xs font-bold">
                  {language === 'vi' ? 'Mục tiêu toàn kho' : 'Repository Target'}
                </div>
              </div>
            </div>

            {/* 4 Organizers Breakdown Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="cv-tonal-card p-4 text-center space-y-1 min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'HSA — ĐHQG Hà Nội' : 'HSA — VNU Hanoi'}</div>
                <div className="cv-font-display text-xl font-bold text-[var(--md-sys-color-ink)]">{EXAM_TARGET_STATS.hsaTarget} {language === 'vi' ? 'đề' : 'sets'}</div>
                <div className="text-xs text-[var(--md-sys-color-primary)] font-semibold">{language === 'vi' ? 'Mục tiêu phân bổ' : 'Allocated Target'}</div>
              </div>

              <div className="cv-tonal-card p-4 text-center space-y-1 min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'ĐGNL — ĐHQG TP.HCM' : 'V-ACT — VNU-HCM'}</div>
                <div className="cv-font-display text-xl font-bold text-[var(--md-sys-color-ink)]">{EXAM_TARGET_STATS.dgnlHcmTarget} {language === 'vi' ? 'đề' : 'sets'}</div>
                <div className="text-xs text-[var(--md-sys-color-primary)] font-semibold">{language === 'vi' ? 'Mục tiêu phân bổ' : 'Allocated Target'}</div>
              </div>

              <div className="cv-tonal-card p-4 text-center space-y-1 min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'TSA — ĐH Bách khoa' : 'TSA — HUST'}</div>
                <div className="cv-font-display text-xl font-bold text-[var(--md-sys-color-ink)]">{EXAM_TARGET_STATS.tsaTarget} {language === 'vi' ? 'đề' : 'sets'}</div>
                <div className="text-xs text-[var(--md-sys-color-primary)] font-semibold">{language === 'vi' ? 'Mục tiêu phân bổ' : 'Allocated Target'}</div>
              </div>

              <div className="cv-tonal-card p-4 text-center space-y-1 min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'SPT — ĐH Sư phạm' : 'SPT — HNUE'}</div>
                <div className="cv-font-display text-xl font-bold text-[var(--md-sys-color-ink)]">{EXAM_TARGET_STATS.sptTarget} {language === 'vi' ? 'đề' : 'sets'}</div>
                <div className="text-xs text-[var(--md-sys-color-primary)] font-semibold">{language === 'vi' ? 'Theo từng môn' : 'By Subject'}</div>
              </div>
            </div>

            {/* Realistic Status Counts */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
              <div className="p-4 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold">{language === 'vi' ? 'Làm trực tiếp trên app' : 'Interactive In-App Sets'}</div>
                  <div className="text-xs">{language === 'vi' ? 'Tự biên soạn & giáo viên duyệt' : 'Curated & faculty-reviewed'}</div>
                </div>
                <div className="cv-font-display text-xl font-bold shrink-0">{EXAM_TARGET_STATS.currentAppSets} {language === 'vi' ? 'bộ' : 'sets'}</div>
              </div>

              <div className="cv-tonal-card p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[var(--md-sys-color-ink)]">{language === 'vi' ? 'Nguồn chính thức (Website gốc)' : 'Official Sources (Direct Links)'}</div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'Đề tham khảo & hướng dẫn gốc' : 'Official sample papers & guides'}</div>
                </div>
                <div className="cv-font-display text-xl font-bold text-[var(--md-sys-color-ink)] shrink-0">{EXAM_TARGET_STATS.currentOfficialSources} {language === 'vi' ? 'mục' : 'items'}</div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold">{language === 'vi' ? 'Hàng chờ thẩm định học thuật' : 'Academic Review Queue'}</div>
                  <div className="text-xs">{language === 'vi' ? 'Đang rà soát ma trận & đáp án' : 'Verifying blueprints & solutions'}</div>
                </div>
                <div className="cv-font-display text-xl font-bold shrink-0">{EXAM_TARGET_STATS.currentPendingReview} {language === 'vi' ? 'bộ' : 'sets'}</div>
              </div>
            </div>
          </div>

          {/* Section: Bài luyện kỹ năng tự biên soạn miễn phí (Làm trực tiếp trên app) */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="cv-heading text-lg flex flex-wrap items-center gap-2">
                <span>
                  {language === 'vi'
                    ? 'Bộ Đề Tự Luyện Kỹ Năng Miễn Phí (Làm Trực Tiếp Trên App)'
                    : 'Free Interactive Skill Practice Sets (Take Directly In-App)'}
                </span>
                <span className="cv-eyebrow !min-h-[24px]">
                  {language === 'vi' ? 'MIỄN PHÍ 100%' : '100% FREE'}
                </span>
              </h4>
              <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                {language === 'vi' ? 'Chấm điểm mã nguồn • Có giải thích chi tiết' : 'Deterministic Grading • Detailed Explanations'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {localizedPracticeSets.map((set) => (
                <div
                  key={set.id}
                  className="cv-surface-card min-w-0 p-4 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="cv-eyebrow">
                        {language === 'vi' ? `Chuẩn cấu trúc ${set.examCode}` : `${set.examCode} Standard Format`}
                      </span>
                      <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{set.durationMinutes} {language === 'vi' ? 'phút' : 'mins'}</span>
                      </span>
                    </div>

                    <h5 className="cv-heading text-base">
                      {set.title}
                    </h5>
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed line-clamp-2 md:line-clamp-none">
                      {set.subtitle}
                    </p>

                    <details className="md:hidden group">
                      <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] [&::-webkit-details-marker]:hidden">
                        <span>{language === 'vi' ? 'Chi tiết bộ đề' : 'Set details'}</span>
                        <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="cv-tonal-card p-3 text-xs text-[var(--md-sys-color-on-surface-variant)] space-y-1">
                        <div><strong>{language === 'vi' ? 'Biên soạn:' : 'Compiled by:'}</strong> {set.organizer}</div>
                        <div><strong>{language === 'vi' ? 'Ma trận chấm:' : 'Scoring Matrix:'}</strong> {set.scoringMatrix}</div>
                      </div>
                    </details>
                    <div className="hidden md:block cv-tonal-card p-3 text-xs text-[var(--md-sys-color-on-surface-variant)] space-y-1">
                      <div><strong>{language === 'vi' ? 'Biên soạn:' : 'Compiled by:'}</strong> {set.organizer}</div>
                      <div><strong>{language === 'vi' ? 'Ma trận chấm:' : 'Scoring Matrix:'}</strong> {set.scoringMatrix}</div>
                    </div>
                  </div>

                  {/* 2 Buttons: Luyện tập (Study mode) vs Thi thử (Timed mode) */}
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2 pt-2">
                    <button
                      onClick={() => handleStartExam(set, 'study')}
                      className="cv-btn cv-btn--tonal !px-3 !text-[13px]"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>{language === 'vi' ? 'Chế độ Luyện tập' : 'Study Mode'}</span>
                    </button>

                    <button
                      onClick={() => handleStartExam(set, 'timed')}
                      className="cv-btn cv-btn--filled !px-3 !text-[13px]"
                    >
                      <Play className="w-4 h-4" />
                      <span>{language === 'vi' ? 'Làm bài tính giờ' : 'Timed Exam Mode'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section: Thư viện nguồn chính thức (Mở website gốc) */}
          <div className="space-y-4 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h4 className="cv-heading text-lg">
                {language === 'vi'
                  ? 'Thư Viện Tài Liệu Tham Khảo Chính Thức Từ Các Trường & Trung Tâm Khảo Thí'
                  : 'Official Reference Library From Universities & Testing Centers'}
              </h4>
              <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                {language === 'vi' ? 'Bảo hộ bản quyền • Dẫn nguồn gốc' : 'Copyright Compliant • Direct Official Links'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {localizedLibraries.map((lib) => (
                <div
                  key={lib.id}
                  className="cv-surface-card min-w-0 p-4 sm:p-5 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[var(--md-sys-color-surface-container)] px-2.5 py-1 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                        {lib.documentType} ({lib.actualYear})
                      </span>
                      <span className="text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] px-2 py-1 rounded-md">
                        {lib.accessCondition}
                      </span>
                    </div>

                    <h5 className="cv-heading text-base">
                      {lib.examName}
                    </h5>
                    <div className="text-sm font-semibold text-[var(--md-sys-color-primary)]">
                      {lib.organizer}
                    </div>
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed line-clamp-2 md:line-clamp-none">
                      {lib.description}
                    </p>
                  </div>

                  <a
                    href={lib.officialSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cv-btn cv-btn--outlined w-full"
                  >
                    <span>{language === 'vi' ? 'Mở nguồn chính thức' : 'Open Official Source'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. PHÒNG LUYỆN ĐỀ ĐANG MỞ (PRACTICE ARENA) */}
      {activeSubTab === 'practice_arena' && selectedExamSet && (
        <div className="cv-surface-card p-4 sm:p-8 space-y-6 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="cv-eyebrow">
                  {selectedExamSet.examCode}
                </span>
                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                  {practiceMode === 'study'
                    ? (language === 'vi' ? 'Chế độ luyện tập (Xem giải thích ngay)' : 'Study Mode (Instant Explanations)')
                    : (language === 'vi' ? 'Chế độ làm bài tính giờ' : 'Timed Exam Mode')}
                </span>
              </div>
              <h3 className="cv-heading text-xl mt-1 break-words">
                {selectedExamSet.title}
              </h3>
            </div>

            {practiceMode === 'timed' && (
              <div className="sticky top-2 z-10 flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--md-sys-color-ink)] text-white px-4 shrink-0">
                <Clock className="w-5 h-5 text-[#fcd34d]" />
                <div>
                  <div className="text-xs text-white/80 font-bold">
                    {language === 'vi' ? 'Thời gian còn lại' : 'Time Remaining'}
                  </div>
                  <div className="text-lg font-mono font-black text-[#fcd34d]">
                    {Math.floor(timeRemainingSeconds / 60)}:{(timeRemainingSeconds % 60).toString().padStart(2, '0')}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Exam Questions List */}
          <div className="space-y-6">
            {selectedExamSet.questions.map((q, index) => {
              const selectedOption = userAnswers[q.id];
              const isCorrect = selectedOption === q.correctOptionId;
              const showExplanation = practiceMode === 'study' ? !!selectedOption : isSubmitted;

              return (
                <div
                  key={q.id}
                  className="cv-tonal-card min-w-0 p-4 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-[var(--md-sys-color-ink)]">
                      <span className="w-7 h-7 rounded-full bg-[var(--md-sys-color-primary)] text-white flex items-center justify-center font-bold shrink-0">
                        {index + 1}
                      </span>
                      <span>{language === 'vi' ? 'Kỹ năng:' : 'Skill:'} {q.skillDomainLabel}</span>
                    </div>
                    <span className="px-2 py-1 rounded-md bg-[var(--md-sys-color-surface-container)] font-medium">
                      {language === 'vi' ? 'Mức độ:' : 'Difficulty:'} {q.difficulty}
                    </span>
                  </div>

                  {q.stimulusText && (
                    <div className="p-3.5 rounded-xl bg-white border border-[var(--md-sys-color-outline-variant)] text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed italic">
                      {q.stimulusText}
                    </div>
                  )}

                  <div className="font-bold text-base text-[var(--md-sys-color-ink)] whitespace-pre-line break-words">
                    {q.questionText}
                  </div>

                  {/* Options */}
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt) => {
                      const isChosen = selectedOption === opt.id;
                      let optionStyle = 'bg-white border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]';

                      if (showExplanation) {
                        if (opt.id === q.correctOptionId) {
                          optionStyle = 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] font-bold';
                        } else if (isChosen && !isCorrect) {
                          optionStyle = 'bg-[var(--md-sys-color-error-container)] border-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error-container)]';
                        }
                      } else if (isChosen) {
                        optionStyle = 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] font-bold';
                      }

                      return (
                        <button
                          key={opt.id}
                          onClick={() => handleSelectOption(q.id, opt.id)}
                          className={`flex items-start gap-3 min-h-[48px] p-3 rounded-2xl border text-left text-sm transition-colors ${optionStyle}`}
                        >
                          <span className="w-6 h-6 rounded-full border flex items-center justify-center shrink-0 text-xs font-bold font-mono">
                            {opt.id}
                          </span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Detailed Explanation */}
                  {showExplanation && (
                    <div className="p-4 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-sm space-y-1 animate-in fade-in">
                      <div className="font-bold flex items-start gap-1.5">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>{language === 'vi' ? `Lời giải chi tiết & Đáp án đúng: ${q.correctOptionId}` : `Detailed Solution & Correct Answer: ${q.correctOptionId}`}</span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-line">
                        {q.detailedExplanation}
                      </p>
                      <div className="text-xs opacity-80 pt-1">
                        {language === 'vi' ? `Biên soạn: ${q.authorLabel} • Thẩm định: ${q.reviewedBy}` : `Authored by: ${q.authorLabel} • Reviewed by: ${q.reviewedBy}`}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[var(--md-sys-color-outline-variant)]">
            <button
              onClick={() => setActiveSubTab('exam_repo')}
              className="cv-btn cv-btn--outlined"
            >
              {language === 'vi' ? 'Quay lại danh mục đề' : 'Back to Exam Catalog'}
            </button>

            {!isSubmitted && practiceMode === 'timed' && (
              <button
                onClick={handleSubmitExam}
                className="cv-btn cv-btn--filled"
              >
                {language === 'vi' ? 'Nộp bài & Chấm điểm tự động' : 'Submit & Grade Exam'}
              </button>
            )}

            {isSubmitted && examScore && (
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{language === 'vi' ? 'Kết quả bài làm:' : 'Exam Result:'}</div>
                  <div className="cv-heading text-sm text-[var(--md-sys-color-primary)]">
                    {language === 'vi' ? `Đúng ${examScore.correct}/${examScore.total} câu (${examScore.percentage}%)` : `${examScore.correct}/${examScore.total} correct (${examScore.percentage}%)`}
                  </div>
                </div>
                <button
                  onClick={() => handleStartExam(selectedExamSet, practiceMode)}
                  className="cv-btn cv-btn--tonal"
                >
                  {language === 'vi' ? 'Làm lại bài này' : 'Retake Exam'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. ĐĂNG KÝ NHẬN TÀI KHOẢN TIẾNG ANH MIỄN PHÍ — EIE EDUCATION */}
      {activeSubTab === 'eie_gift' && (
        <div className="cv-surface-card p-4 sm:p-8 space-y-6 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="space-y-1 min-w-0">
              <div className="cv-eyebrow cv-eyebrow--amber">
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {language === 'vi'
                    ? 'Chương trình đồng hành vì cộng đồng học sinh THPT'
                    : 'Community Academic Grant for High School Students'}
                </span>
              </div>
              <h3 className="cv-heading text-xl sm:text-2xl">
                {language === 'vi'
                  ? 'Đăng ký nhận tài khoản tiếng Anh miễn phí — Đồng hành bởi EIE Education'
                  : 'Register for a Free Academic English Prep Account — Partnered with EIE Education'}
              </h3>
              <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-3xl leading-relaxed">
                {language === 'vi'
                  ? 'EIE Education đồng hành cùng CHẠM VIỆC tài trợ gói học và luyện kỹ năng tiếng Anh học thuật cho học sinh chuẩn bị xét tuyển đại học và thi ĐGNL/TSA 2026.'
                  : 'EIE Education partners with CHẠM VIỆC to sponsor academic English learning and test-prep accounts for students preparing for 2026 university admissions and HSA/TSA exams.'}
              </p>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-center shrink-0 self-start">
              <span className="text-sm font-bold">{language === 'vi' ? '100% Miễn phí' : '100% Free'}</span>
            </div>
          </div>

          {/* Privacy & Safety commitments */}
          <details className="md:hidden cv-tonal-card text-sm text-[var(--md-sys-color-on-surface)]">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--md-sys-color-primary)]" />
              <span className="min-w-0 flex-1">{language === 'vi' ? 'Quyền lợi & cam kết bảo vệ dữ liệu' : 'Benefits & privacy commitment'}</span>
              <ChevronDown className="w-4 h-4 shrink-0" />
            </summary>
            <div className="space-y-2 px-4 pb-4 leading-relaxed">
              <p>
                {language === 'vi'
                  ? 'EIE Education đồng hành cùng CHẠM VIỆC tài trợ gói học và luyện kỹ năng tiếng Anh học thuật cho học sinh chuẩn bị xét tuyển đại học và thi ĐGNL/TSA 2026.'
                  : 'EIE Education partners with CHẠM VIỆC to sponsor academic English learning and test-prep accounts for students preparing for 2026 university admissions and HSA/TSA exams.'}
              </p>
              <p>
                {language === 'vi'
                  ? 'Hệ thống chỉ thu thập họ tên hiển thị, khối lớp và 01 email liên hệ (có thể dùng email phụ huynh). Tuyệt đối không thu số CCCD, địa chỉ nhà riêng hay ngày sinh đầy đủ. Dữ liệu chỉ dùng để tiếp nhận và gửi mã tài khoản từ đối tác đồng hành EIE Education.'
                  : 'We only collect your display name, grade level, and a single contact email (parent email is accepted). We never collect national ID numbers, home addresses, or full dates of birth. Data is strictly used to issue your EIE Education scholarship account.'}
              </p>
            </div>
          </details>
          <div className="hidden md:block cv-tonal-card p-4 text-sm text-[var(--md-sys-color-on-surface)] space-y-1.5">
            <div className="font-bold text-[var(--md-sys-color-ink)] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-[var(--md-sys-color-primary)]" />
              <span>
                {language === 'vi'
                  ? 'Chính sách dữ liệu tối thiểu & Bảo vệ học sinh:'
                  : 'Minimal Data Collection & Student Privacy Commitment:'}
              </span>
            </div>
            <p>
              {language === 'vi'
                ? 'Hệ thống chỉ thu thập họ tên hiển thị, khối lớp và 01 email liên hệ (có thể dùng email phụ huynh). Tuyệt đối không thu số CCCD, địa chỉ nhà riêng hay ngày sinh đầy đủ. Dữ liệu chỉ dùng để tiếp nhận và gửi mã tài khoản từ đối tác đồng hành EIE Education.'
                : 'We only collect your display name, grade level, and a single contact email (parent email is accepted). We never collect national ID numbers, home addresses, or full dates of birth. Data is strictly used to issue your EIE Education scholarship account.'}
            </p>
          </div>

          {/* Registration Form */}
          {eieSuccessData ? (
            <div className="p-5 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] space-y-3">
              <div className="flex items-center gap-2 font-bold text-base">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{language === 'vi' ? 'ĐÃ TIẾP NHẬN ĐĂNG KÝ THÀNH CÔNG!' : 'REGISTRATION RECEIVED SUCCESSFULLY!'}</span>
              </div>
              <p className="text-sm leading-relaxed">
                {language === 'vi' ? 'Mã tiếp nhận của em là:' : 'Your confirmation code is:'}{' '}
                <strong className="font-mono text-sm px-2 py-0.5 rounded-md bg-white border border-[var(--md-sys-color-primary)] break-all">{eieSuccessData.registrationCode}</strong>.
              </p>
              <p className="text-sm leading-relaxed">
                {language === 'vi'
                  ? 'Thông tin đã được ghi nhận trên máy chủ CHẠM VIỆC và chuyển tới ban hỗ trợ học thuật EIE Education để xử lý kích hoạt tài khoản theo đợt.'
                  : 'Your request has been logged by CHẠM VIỆC and forwarded to the EIE Education Academic Support team for batch account activation.'}
              </p>
              <button
                onClick={() => setEieSuccessData(null)}
                className="cv-btn cv-btn--outlined !bg-white"
              >
                {language === 'vi' ? 'Đăng ký cho học sinh khác' : 'Register another student'}
              </button>
            </div>
          ) : !user ? (
            <div className="cv-tonal-card p-5 sm:p-6 space-y-3 max-w-xl">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[var(--md-sys-color-primary)] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h4 className="cv-heading text-base">
                    {language === 'vi'
                      ? 'Đăng nhập để đăng ký tài khoản tiếng Anh EIE miễn phí'
                      : 'Sign in to Register for Your Free EIE English Account'}
                  </h4>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    {language === 'vi'
                      ? 'Để đảm bảo mã tiếp nhận EIE được lưu an toàn trên hệ thống và tránh thất lạc dữ liệu, em vui lòng đăng nhập hoặc tạo tài khoản CHẠM VIỆC miễn phí trước khi gửi đăng ký.'
                      : 'To ensure your EIE confirmation code is securely saved on our server, please sign in or create a free CHẠM VIỆC account before submitting.'}
                  </p>
                </div>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="cv-btn cv-btn--filled"
                >
                  {language === 'vi' ? 'Đăng nhập / Đăng ký để tiếp tục' : 'Sign in / Sign up to continue'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegisterEie} className="space-y-4 max-w-xl">
              <div>
                <label className="text-sm font-semibold text-[var(--md-sys-color-ink)] block mb-1">
                  {language === 'vi' ? '1. Họ và tên hiển thị của học sinh:' : '1. Student Display Name:'}
                </label>
                <input
                  type="text"
                  value={eieFullName}
                  onChange={(e) => setEieFullName(e.target.value)}
                  placeholder={language === 'vi' ? 'Ví dụ: Nguyễn Minh Châu' : 'e.g., Nguyen Minh Chau'}
                  className="w-full min-h-[48px] px-3 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                  required
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-[var(--md-sys-color-ink)] block mb-1">
                  {language === 'vi' ? '2. Khối lớp / Đối tượng hiện tại:' : '2. Current Grade Level / Status:'}
                </label>
                <select
                  value={eieGradeLevel}
                  onChange={(e) => {
                    eieGradeTouchedRef.current = true;
                    setEieGradeLevel(e.target.value as 'lop_10' | 'lop_11' | 'lop_12' | 'thi_sinh_tu_do');
                  }}
                  className="w-full min-h-[48px] px-3 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                >
                  <option value="lop_12">{language === 'vi' ? 'Lớp 12 (Thi tuyển sinh 2026)' : 'Grade 12 (2026 University Applicant)'}</option>
                  <option value="lop_11">{language === 'vi' ? 'Lớp 11 (Chuẩn bị sớm)' : 'Grade 11 (Early Preparation)'}</option>
                  <option value="lop_10">{language === 'vi' ? 'Lớp 10 (Làm quen)' : 'Grade 10 (Foundation Exploration)'}</option>
                  <option value="thi_sinh_tu_do">{language === 'vi' ? 'Thí sinh tự do' : 'Independent candidate'}</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-semibold text-[var(--md-sys-color-ink)] block mb-1">
                  {language === 'vi'
                    ? '3. Email liên hệ nhận tài khoản (Email học sinh hoặc phụ huynh):'
                    : '3. Contact Email for Account Delivery (Student or Parent Email):'}
                </label>
                <input
                  type="email"
                  value={eieEmail}
                  onChange={(e) => setEieEmail(e.target.value)}
                  placeholder={language === 'vi' ? 'hocsinh@example.com' : 'student@example.com'}
                  className="w-full min-h-[48px] px-3 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base sm:text-sm"
                  required
                />
              </div>

              {eieErrorMessage && (
                <div className="p-3 rounded-xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-sm" role="alert">
                  {eieErrorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={eieSubmitting}
                className="cv-btn cv-btn--filled w-full disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>
                  {eieSubmitting
                    ? (language === 'vi' ? 'Đang gửi đăng ký...' : 'Submitting registration...')
                    : (language === 'vi' ? 'Xác nhận Đăng Ký Tài Khoản EIE Education' : 'Confirm EIE Education Free Account Registration')}
                </span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
