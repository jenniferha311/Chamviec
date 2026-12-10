import { enterpriseCatalog, useCatalogVersion } from '../utils/catalog';
import React, { useState } from 'react';
import {
  Compass,
  BookOpen,
  PlayCircle,
  CheckCircle,
  ArrowRight,
  GraduationCap,
  Cpu,
  HeartHandshake,
  TrendingUp,
  Palette,
  Sprout,
  Wrench,
  Sparkles,
  Award,
  ShieldCheck,
  Briefcase,
  Search,
  Building2,
  MapPin,
  Users,
  Calendar,
} from 'lucide-react';
import { CAREERS_DATA } from '../data/careers';
import { UNIVERSITIES_DATA, UNIVERSITY_PROGRAMS } from '../data/admissions';
import { LAB_REGISTRY } from '../data/labRegistry';
import { VIDEO_STORIES_DATA } from '../data/videoStories';
import { useLanguage } from '../i18n/LanguageContext';
import { localizeCareer, localizeVideoStory } from '../utils/i18nData';
import { isNativeCapacitorApp } from '../utils/capacitorBridge';
import {
  KaioPressScale,
  KaioRollingCounter,
  KaioStaggeredGroup,
  KaioStaggeredItem,
} from './kaio';

interface HomeViewProps {
  onStartDiscovery: () => void;
  onExploreTasks: () => void;
  onWatchStories: () => void;
  onViewAdmissions: () => void;
  onViewRecommendations: () => void;
  onViewEnterprise?: () => void;
  onSelectCategory?: (categoryKey: string) => void;
}

/** Keyboard support for full-card tap targets. */
const tapProps = (fn: () => void) => ({
  role: 'button' as const,
  tabIndex: 0,
  onClick: fn,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  },
});

export const HomeView: React.FC<HomeViewProps> = ({
  onStartDiscovery,
  onExploreTasks,
  onWatchStories,
  onViewAdmissions,
  onViewRecommendations,
  onViewEnterprise,
  onSelectCategory,
}) => {
  const { language, t } = useLanguage();
  useCatalogVersion();
  const [isNativeApp] = useState(() => isNativeCapacitorApp());
  const isEn = language === 'en';
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const featuredEnterprises = enterpriseCatalog.slice(0,3).map((batch,index)=>({
    id:batch.id,name:batch.programName,partner:batch.enterpriseName,location:batch.location,
    date:new Date(`${batch.scheduleDate}T12:00:00+07:00`).toLocaleDateString(isEn?'en-US':'vi-VN'),
    slotsLeft:Math.max(0,batch.totalSlots-batch.registeredSlots),totalSlots:batch.totalSlots,
    badge:batch.careerCategory,color:['teal','blue','amber'][index],
  }));

  const careerCategories = [
    {
      id: 'ALL',
      name: isEn ? 'All Fields' : 'Tất cả nhóm ngành',
      icon: <Briefcase className="w-4 h-4" />,
      count: CAREERS_DATA.length,
    },
    {
      id: 'CongNghe',
      name: isEn ? 'IT & AI' : 'Công nghệ thông tin & AI',
      icon: <Cpu className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'CongNghe').length,
    },
    {
      id: 'KyThuat',
      name: isEn ? 'Engineering & Automation' : 'Kỹ thuật, Cơ khí & Tự động hóa',
      icon: <Wrench className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'KyThuat').length,
    },
    {
      id: 'KinhTe',
      name: isEn ? 'Economics, Finance & Mgmt' : 'Kinh tế, Tài chính & Quản trị',
      icon: <TrendingUp className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'KinhTe').length,
    },
    {
      id: 'YTe',
      name: isEn ? 'Healthcare & Medicine' : 'Y tế & Chăm sóc sức khỏe',
      icon: <HeartHandshake className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'YTe').length,
    },
    {
      id: 'GiaoDuc',
      name: isEn ? 'Education & Training' : 'Giáo dục & Đào tạo',
      icon: <BookOpen className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'GiaoDuc').length,
    },
    {
      id: 'Marketing',
      name: isEn ? 'Media, Journalism & Marketing' : 'Truyền thông, Báo chí & Marketing',
      icon: <Palette className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'Marketing').length,
    },
    {
      id: 'ThietKe',
      name: isEn ? 'Design, Arts & Creative' : 'Thiết kế, Nghệ thuật & Sáng tạo',
      icon: <Sparkles className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'ThietKe').length,
    },
    {
      id: 'NongNghiep',
      name: isEn ? 'High-Tech Agriculture & Env.' : 'Nông - Lâm - Ngư nghiệp & Môi trường',
      icon: <Sprout className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'NongNghiep').length,
    },
    {
      id: 'DuLich',
      name: isEn ? 'Tourism, Hospitality & Services' : 'Du lịch, Khách sạn & Dịch vụ',
      icon: <Compass className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'DuLich').length,
    },
    {
      id: 'XaHoi',
      name: isEn ? 'Law, Public Admin & Social Sci.' : 'Luật, Hành chính & Khoa học Xã hội',
      icon: <ShieldCheck className="w-4 h-4" />,
      count: CAREERS_DATA.filter((c) => c.category === 'XaHoi').length,
    },
  ];

  const displayedCareers = (
    selectedCategory === 'ALL'
      ? CAREERS_DATA.slice(0, 8)
      : CAREERS_DATA.filter((c) => c.category === selectedCategory)
  ).map((c) => localizeCareer(c, language));

  const featuredVideos = VIDEO_STORIES_DATA.slice(0, 3).map((v) =>
    localizeVideoStory(v, language)
  );

  const journey = [
    {
      key: 'discover',
      onClick: onStartDiscovery,
      img: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=600&q=80',
      imgAlt: isEn ? 'Self-Discovery Assessment' : 'Trắc nghiệm khám phá bản thân',
      step: isEn ? 'Step 1 • Self-Discovery' : 'Bước 1 • Thấu hiểu mình',
      title: isEn ? '24-Question Holland RIASEC Test' : 'Trắc Nghiệm 24 Câu Holland',
      desc: isEn
        ? 'Assess 6 career interest dimensions (R-I-A-S-E-C) with 4 questions per group, combined with your favorite high school subjects and core values.'
        : 'Đánh giá 6 nhóm sở thích nghề nghiệp (R-I-A-S-E-C) với 4 câu hỏi/nhóm, kết hợp môn học yêu thích và điều kiện gia đình.',
      cta: isEn ? 'Start Assessment' : 'Làm bài khảo sát ngay',
    },
    {
      key: 'match',
      onClick: onViewRecommendations,
      img: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=600&q=80',
      imgAlt: isEn ? 'Career & Major Exploration' : 'Khám phá nghề nghiệp và ngành học',
      step: isEn ? 'Step 2 • Career Matching' : 'Bước 2 • Định hướng nghề',
      title: isEn
        ? `Directory of ${CAREERS_DATA.length} Careers & 20 Fields`
        : `Kho ${CAREERS_DATA.length} Nghề & 20 Nhóm Ngành`,
      desc: isEn
        ? 'Analyze fit scores transparently across Technology, Engineering, Economics, Pedagogy, Healthcare, Arts, and Agriculture.'
        : 'Phân tích mức độ phù hợp minh bạch; khám phá đa dạng từ Công nghệ, Kỹ thuật, Kinh tế đến Sư phạm, Y tế, Nghệ thuật, Nông nghiệp.',
      cta: isEn ? 'View Matched Careers' : 'Xem danh mục nghề phù hợp',
    },
    {
      key: 'try',
      onClick: onExploreTasks,
      img: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
      imgAlt: isEn ? 'Interactive Career Simulations' : 'Mô phỏng nhiệm vụ nghề nghiệp thực tế',
      step: isEn ? 'Step 3 • Career Simulation' : 'Bước 3 • Chạm thử việc thật',
      title: isEn ? 'Interactive 3D & Case Simulations' : 'Mô Phỏng Nhiệm Vụ Nghề',
      desc: isEn
        ? 'Step into the shoes of a Teacher, Engineer, Designer, Nurse, Data Analyst, or Agronomist through realistic 3-stage challenges and 3D WebGL labs.'
        : 'Thử đóng vai Giáo viên, Kỹ sư, Thiết kế, Điều dưỡng, Phân tích dữ liệu... giải quyết tình huống thực tế qua 3 giai đoạn.',
      cta: isEn ? 'Try Simulations Now' : 'Trải nghiệm thử thách',
    },
    {
      key: 'choose',
      onClick: onViewAdmissions,
      img: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=600&q=80',
      imgAlt: isEn ? 'University Admissions & Cutoff Scores' : 'Tra cứu điểm chuẩn đại học học viện',
      step: isEn ? 'Step 4 • University Lookup' : 'Bước 4 • Chọn trường & ngành',
      title: isEn ? 'Admissions & Cutoff Scores (2023–2026)' : 'Điểm Chuẩn Đại Học 2022–2024',
      desc: isEn
        ? 'Look up 3-year cutoff trends, subject combinations (A00, A01, D01, K01...), tuition fees, and 2026 MOET admission regulations across Northern, Central, and Southern Vietnam.'
        : 'Tra cứu xu hướng điểm chuẩn 3 năm, tổ hợp xét tuyển (A00, A01, D01, C00...), học phí và học bổng của các trường ĐH cả 3 miền.',
      cta: isEn ? 'Look Up Cutoff Scores' : 'Tra cứu điểm chuẩn',
    },
  ];

  const nativeMetrics = isNativeApp
    ? [
        {
          key: 'unis',
          value: UNIVERSITIES_DATA.length,
          suffix: '',
          label: isEn ? 'Universities' : 'Trường ĐH & HV',
          icon: <GraduationCap className="w-4 h-4" aria-hidden="true" />,
          onClick: onViewAdmissions,
        },
        {
          key: 'careers',
          value: CAREERS_DATA.length,
          suffix: '+',
          label: isEn ? 'Careers' : 'Nghề thực chứng',
          icon: <Briefcase className="w-4 h-4" aria-hidden="true" />,
          onClick: onViewRecommendations,
        },
        {
          key: 'labs',
          value: LAB_REGISTRY.length,
          suffix: '',
          label: isEn ? '3D Studios' : 'Xưởng 3D',
          icon: <Wrench className="w-4 h-4" aria-hidden="true" />,
          onClick: onExploreTasks,
        },
        {
          key: 'programs',
          value: UNIVERSITY_PROGRAMS.length || 4606,
          suffix: '',
          label: isEn ? 'Degree Programs' : 'Ngành tuyển sinh',
          icon: <Building2 className="w-4 h-4" aria-hidden="true" />,
          onClick: onViewAdmissions,
        },
      ]
    : [];

  const heroSection = (
      <section
        className="md-tone-host relative overflow-hidden rounded-[28px] text-white"
        style={{ background: 'linear-gradient(135deg, #0b3c5d 0%, #0f5c57 100%)' }}
      >
        <span
          className="md-screentone"
          data-fade="end"
          aria-hidden="true"
          style={{ ['--md-comp-manga-ink' as string]: '#ffffff' }}
        />
        <div className="relative p-5 sm:p-8 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-7 space-y-3 md:space-y-5">
            <span className="cv-eyebrow !bg-white/15 !text-white">
              <Sparkles className="w-4 h-4 text-amber-200" aria-hidden="true" />
              <span className="md:hidden">
                {isEn ? 'CHẠM VIỆC • High school guidance' : 'CHẠM VIỆC • Hướng nghiệp THPT'}
              </span>
              <span className="hidden md:inline">{t.home.badge}</span>
            </span>

            <h1 className="cv-font-display">
              <span className="block text-[2rem] sm:text-6xl font-extrabold leading-[1.15] tracking-tight text-(--cv-amber-container)">
                CHẠM VIỆC
              </span>
              <span className="block mt-1 md:mt-2 text-lg sm:text-3xl font-bold leading-snug text-white">
                {t.home.titleSub}
              </span>
            </h1>

            <p className="hidden md:block text-base leading-relaxed text-white/90 max-w-2xl">
              {t.home.description}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-1">
              <KaioPressScale enabled={isNativeApp} haptic="action">
                <button
                  onClick={onStartDiscovery}
                  className="cv-btn w-full sm:w-auto bg-(--cv-amber-container) text-(--cv-on-amber-container) font-bold"
                >
                  <Compass className="w-5 h-5" aria-hidden="true" />
                  <span>{t.home.ctaStart}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </KaioPressScale>
              <div className={isNativeApp ? 'grid grid-cols-1 min-[400px]:grid-cols-2 sm:flex gap-2.5 sm:gap-3' : 'grid grid-cols-2 sm:flex gap-2.5 sm:gap-3'}>
                <KaioPressScale enabled={isNativeApp} haptic="selection">
                  <button
                    onClick={onExploreTasks}
                    className={`cv-btn w-full sm:w-auto bg-white/15 text-white ${isNativeApp ? 'py-3 px-4 sm:px-5' : 'px-4 sm:px-5'}`}
                  >
                    <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.home.ctaSimulate}</span>
                  </button>
                </KaioPressScale>
                <KaioPressScale enabled={isNativeApp} haptic="selection">
                  <button
                    onClick={onViewAdmissions}
                    className={`cv-btn w-full sm:w-auto text-white ${isNativeApp ? 'py-3 px-4 sm:px-5' : 'px-4 sm:px-5'} shadow-[inset_0_0_0_1px_rgb(255_255_255/0.5)]`}
                  >
                    <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.home.ctaAdmissions}</span>
                  </button>
                </KaioPressScale>
              </div>
            </div>

            <details className="md:hidden rounded-2xl bg-white/10 px-4 text-sm text-white/95">
              <summary className="min-h-11 flex items-center cursor-pointer font-semibold">
                {isEn ? 'Why CHẠM VIỆC?' : 'Vì sao chọn CHẠM VIỆC?'}
              </summary>
              <div className="pb-3 space-y-2 leading-snug">
                <p>{t.home.description}</p>
                <p className="text-white/85">
                  {isEn
                    ? `24 RIASEC questions • ${CAREERS_DATA.length} careers • 3-year cutoff lookup`
                    : `24 câu RIASEC • ${CAREERS_DATA.length} nghề • Điểm chuẩn 3 năm`}
                </p>
              </div>
            </details>

            <ul className="hidden md:flex flex-wrap gap-2 pt-4 border-t border-white/20 text-sm text-white/95 list-none m-0 p-0">
              {[
                isEn ? '24 Scientific RIASEC Questions' : '24 Câu hỏi RIASEC khoa học',
                isEn
                  ? `${CAREERS_DATA.length} Careers & 20 Major Fields`
                  : `${CAREERS_DATA.length} Nghề & 20 Nhóm ngành`,
                isEn ? '3-Year Cutoff Lookup (2024–2026)' : 'Tra cứu điểm chuẩn 3 năm',
              ].map((label) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 leading-snug"
                >
                  <CheckCircle className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="hidden md:block lg:col-span-5">
            <div className="relative rounded-3xl overflow-hidden border border-white/20 bg-(--md-sys-color-ink)">
              <img
                src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1000&q=80"
                alt={
                  isEn
                    ? 'Vietnamese high school students exploring future career paths'
                    : 'Học sinh THPT Việt Nam cùng nhau thảo luận định hướng nghề nghiệp tương lai'
                }
                loading="lazy"
                className="w-full h-52 sm:h-72 object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b3c5d] via-[#0b3c5d]/30 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 p-3.5 rounded-2xl bg-[#0b3c5d]/90 text-white">
                <div className="flex items-center gap-2 text-(--cv-amber-container) text-xs font-bold mb-1">
                  <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isEn ? 'Experiential Career Philosophy' : 'Triết lý Hướng nghiệp Thực chứng'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm leading-snug text-white/90">
                  {isEn
                    ? '"Every student has unique potential. Career guidance is not locking you into a mold—it is giving you real experiences to decide with confidence."'
                    : '“Mỗi học sinh đều có tiềm năng riêng. Hướng nghiệp không phải là gán nhãn ép buộc, mà là trao cho em cơ hội trải nghiệm thực tế để tự tin lựa chọn.”'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
  );

  return (
    <div className="space-y-12 sm:space-y-16 pb-8 font-(family-name:--font-body)">
      {/* 1. HERO (+ 2x2 metrics grid on native app) */}
      {isNativeApp ? (
        <KaioStaggeredGroup className="space-y-4">
          <KaioStaggeredItem>{heroSection}</KaioStaggeredItem>
          <section
            aria-label={isEn ? 'Platform highlights' : 'Số liệu nổi bật'}
            className="grid grid-cols-2 gap-3"
          >
            {nativeMetrics.map((metric) => (
              <KaioStaggeredItem key={metric.key}>
                <KaioPressScale haptic="selection" className="h-full">
                  <button
                    type="button"
                    onClick={metric.onClick}
                    className="cv-glass-card w-full h-full p-3.5 sm:p-4 text-left flex flex-col justify-between gap-2 min-h-[96px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-9 h-9 rounded-xl bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) grid place-items-center shrink-0">
                        {metric.icon}
                      </span>
                      <ArrowRight className="w-4 h-4 text-(--md-sys-color-primary) shrink-0" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="cv-font-display text-xl sm:text-2xl font-extrabold text-(--md-sys-color-ink) leading-tight">
                        <KaioRollingCounter value={metric.value} suffix={metric.suffix} />
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-(--md-sys-color-on-surface-variant) leading-snug mt-0.5">
                        {metric.label}
                      </div>
                    </div>
                  </button>
                </KaioPressScale>
              </KaioStaggeredItem>
            ))}
          </section>
        </KaioStaggeredGroup>
      ) : (
        heroSection
      )}

      {/* 2. FOUR-STEP JOURNEY */}
      <section className="space-y-6">
        <div className="max-w-3xl space-y-2 sm:mx-auto sm:text-center">
          <span className="cv-eyebrow">
            {isEn ? 'Complete 4-Step Journey' : 'Hành trình 4 bước toàn diện'}
          </span>
          <h2 className="cv-heading text-2xl sm:text-4xl">
            {isEn
              ? 'From Self-Understanding to University & College Decisions'
              : 'Từ Thấu Hiểu Bản Thân Đến Quyết Định Chọn Trường'}
          </h2>
          <p className="hidden md:block text-sm sm:text-base leading-relaxed font-medium text-(--md-sys-color-on-surface-variant)">
            {isEn
              ? 'Scientifically designed for high school students across both urban centers and rural/highland provinces.'
              : 'Được thiết kế khoa học dành riêng cho học sinh THPT ở cả thành thị, nông thôn và miền núi.'}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {journey.map((card) => (
            <KaioPressScale key={card.key} enabled={isNativeApp} haptic="selection" className="flex">
              <div
                {...tapProps(card.onClick)}
                className={`group ${
                  isNativeApp ? 'cv-glass-card' : 'cv-surface-card active:scale-[0.99] transition-transform'
                } !rounded-[20px] w-full overflow-hidden flex flex-col cursor-pointer min-h-12`}
              >
                <div className="hidden md:block relative aspect-[16/10] overflow-hidden bg-(--md-sys-color-surface-container)">
                  <img
                    src={card.img}
                    alt={card.imgAlt}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 cv-eyebrow !bg-(--md-sys-color-surface-container-lowest) shadow-sm">
                    {card.step}
                  </span>
                </div>
                <div className="p-3 sm:p-4 md:p-5 flex-1 flex flex-col justify-between gap-2 md:gap-4">
                  <div className="space-y-1.5 md:space-y-2">
                    <span className="md:hidden block text-[11px] font-bold uppercase tracking-wide text-(--md-sys-color-primary)">
                      {card.step.split('•')[0].trim()}
                    </span>
                    <h3 className="cv-heading text-sm md:text-lg leading-snug line-clamp-3 md:line-clamp-none">{card.title}</h3>
                    <p className="hidden md:block text-sm leading-relaxed text-(--md-sys-color-on-surface-variant) font-medium">
                      {card.desc}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 min-h-11 text-xs md:text-sm font-bold text-(--md-sys-color-primary)">
                    <span>{card.cta}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </KaioPressScale>
          ))}
        </div>
      </section>

      {/* 3. CAREER GROUPS */}
      <section className="cv-tonal-card !rounded-[28px] p-4 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <span className="cv-eyebrow cv-eyebrow--amber">
              {isEn ? 'Comprehensive Career Ecosystem' : 'Hệ sinh thái nghề nghiệp đa dạng'}
            </span>
            <h2 className="cv-heading text-2xl sm:text-3xl">
              {isEn
                ? 'Explore Careers Across 10 Core Industry Groups'
                : 'Khám Phá Các Nhóm Ngành Nghề Tiêu Biểu'}
            </h2>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed font-medium text-(--md-sys-color-on-surface-variant) max-w-2xl">
              {isEn
                ? 'Not just IT or Business—CHẠM VIỆC provides balanced, in-depth guidance across Pedagogy, Healthcare, Engineering, Journalism, Arts, Social Sciences, and High-Tech Agriculture.'
                : 'Không chỉ có Công nghệ thông tin hay Kinh tế, CHẠM VIỆC giới thiệu đầy đủ các lĩnh vực Sư phạm, Y dược, Kỹ thuật, Báo chí, Nghệ thuật, Luật và Nông nghiệp công nghệ cao.'}
            </p>
          </div>
          <KaioPressScale enabled={isNativeApp} haptic="selection">
            <button onClick={onViewRecommendations} className="cv-btn cv-btn--tonal self-start md:self-auto shrink-0">
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>
                {isEn ? `View All ${CAREERS_DATA.length} Careers` : `Xem toàn bộ ${CAREERS_DATA.length} nghề`}
              </span>
            </button>
          </KaioPressScale>
        </div>

        <div
          className="cv-chip-scroll cv-chip-scroll--wrap scrollbar-none -mx-1 px-1 pb-1"
          role="group"
          aria-label={isEn ? 'Filter careers by field' : 'Lọc nghề theo nhóm ngành'}
        >
          {careerCategories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <KaioPressScale key={cat.id} enabled={isNativeApp} haptic="selection">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={
                    isNativeApp
                      ? 'cv-glass-chip text-[13px] font-semibold'
                      : 'md-chip !h-auto min-h-11 !py-2 !text-(--md-sys-color-on-surface) aria-pressed:!bg-(--md-sys-color-primary) aria-pressed:!text-white !bg-(--md-sys-color-surface-container-lowest)'
                  }
                >
                  {cat.icon}
                  <span>{cat.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      active
                        ? 'bg-white/25 text-white'
                        : 'bg-(--md-sys-color-surface-container) text-(--md-sys-color-on-surface-variant)'
                    }`}
                  >
                    {cat.count}
                  </span>
                </button>
              </KaioPressScale>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {displayedCareers.map((career, idx) => (
            <KaioPressScale
              key={career.id}
              enabled={isNativeApp}
              haptic="selection"
              className={idx >= 4 ? 'hidden md:flex' : 'flex'}
            >
              <div
                {...tapProps(() => {
                  if (onSelectCategory) onSelectCategory(career.category);
                  else onViewRecommendations();
                })}
                className={`group ${
                  isNativeApp ? 'cv-glass-card' : 'cv-surface-card active:scale-[0.99] transition-transform'
                } !rounded-[20px] p-4 sm:p-5 w-full flex flex-col justify-between cursor-pointer min-w-0`}
              >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="cv-eyebrow !min-h-0 !py-1 min-w-0 truncate">{career.categoryLabel}</span>
                  <div className="flex gap-1 shrink-0">
                    {career.riasecCodes.map((code) => (
                      <span
                        key={code}
                        className="w-6 h-6 rounded-full bg-(--md-sys-color-ink) text-white text-xs font-bold flex items-center justify-center"
                        title={isEn ? `Holland Group ${code}` : `Nhóm Holland ${code}`}
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
                <h3 className="cv-heading text-lg">{career.title}</h3>
                <p className="text-sm leading-relaxed line-clamp-2 md:line-clamp-3 text-(--md-sys-color-on-surface-variant) font-medium">
                  {career.shortSummary}
                </p>
              </div>
              <div className="pt-3 mt-4 border-t border-(--md-sys-color-outline-variant) space-y-2">
                <div className="hidden md:block text-xs leading-snug text-(--md-sys-color-on-surface-variant)">
                  <strong className="text-(--md-sys-color-on-surface)">
                    {isEn ? 'Suggested Subjects:' : 'Môn gợi ý:'}
                  </strong>{' '}
                  {career.highSchoolSubjects.slice(0, 3).join(', ')}
                </div>
                <div className="flex items-center justify-between min-h-9 text-sm font-bold text-(--md-sys-color-primary)">
                  <span>{isEn ? 'Explore Training Roadmap' : 'Tìm hiểu lộ trình đào tạo'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </div>
              </div>
              </div>
            </KaioPressScale>
          ))}
        </div>
      </section>

      {/* 4. 3D LAB & ADMISSIONS 2026 */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <KaioPressScale enabled={isNativeApp} haptic="action" className="flex">
          <div
            {...tapProps(onExploreTasks)}
            className="relative overflow-hidden rounded-[28px] bg-(--md-sys-color-ink) text-white p-5 sm:p-8 w-full flex flex-col justify-between cursor-pointer"
          >
          <div className="space-y-4">
            <span className="cv-eyebrow !bg-white/15 !text-white">
              <Wrench className="w-4 h-4" aria-hidden="true" />
              <span>
                {isEn
                  ? '3D Interactive Career Lab (Three.js WebGL)'
                  : 'Trạm Chạm Nghề 3D Tương Tác (Three.js WebGL)'}
              </span>
            </span>
            <h3 className="cv-font-display text-2xl sm:text-3xl font-bold leading-snug">
              {isEn
                ? '3D Simulation: Automotive Diagnostic & Repair Technician'
                : 'Mô Phỏng 3D: Kỹ Thuật Viên Chẩn Đoán & Sửa Chữa Ô Tô'}
            </h3>
            <p className="text-sm leading-relaxed text-white/85 line-clamp-2 md:line-clamp-none">
              {isEn
                ? 'Rotate the 3D engine bay 360°, measure 12V battery voltage, inspect spark plugs, air filter, coolant, and lubricating oil, then test-start the engine right in your browser.'
                : 'Xoay 360° khoang máy động cơ, đo kiểm ắc-quy 12V, kiểm tra cụm bugi đánh lửa, lọc gió, nước làm mát, dầu bôi trơn và đề nổ máy thực tế ngay trên trình duyệt.'}
            </p>
          </div>
          <div className="pt-5 mt-6 border-t border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="hidden md:block text-sm font-medium text-white/90 leading-snug">
              {isEn
                ? '✓ Includes Kolb Experiential Learning Reflection'
                : '✓ Có hướng dẫn phản tư theo chu trình học tập trải nghiệm Kolb'}
            </span>
            <span className="cv-btn bg-(--cv-amber-container) text-(--cv-on-amber-container) font-bold shrink-0 self-start sm:self-auto">
              <span>{isEn ? 'Enter 3D Workshop' : 'Vào Xưởng 3D Ngay'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          </div>
        </KaioPressScale>

        <KaioPressScale enabled={isNativeApp} haptic="action" className="flex">
          <div
            {...tapProps(onViewAdmissions)}
            className="relative overflow-hidden rounded-[28px] bg-(--md-sys-color-primary) text-white p-5 sm:p-8 w-full flex flex-col justify-between cursor-pointer"
          >
          <div className="space-y-4">
            <span className="cv-eyebrow !bg-white/15 !text-white">
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
              <span>
                {isEn
                  ? '2026 Admissions & Aptitude Exam Hub'
                  : 'Cập nhật Quy chế Tuyển sinh 2026 & Thi ĐGNL'}
              </span>
            </span>
            <h3 className="cv-font-display text-2xl sm:text-3xl font-bold leading-snug">
              {isEn
                ? '2026 Admissions Center & Official Exam Repository (HSA, TSA, V-ACT, SPT)'
                : 'Tâm Điểm Tuyển Sinh 2026 & Kho Đề HSA, TSA, V-ACT, SPT'}
            </h3>
            <p className="text-sm leading-relaxed text-white/90 line-clamp-2 md:line-clamp-none">
              {isEn
                ? 'Track the 6 latest MOET 2026 regulation updates (max 15 preferences, 6-semester transcript rules), access official sample papers, and practice curated tests with instant grading.'
                : 'Cập nhật 6 điểm mới Quy chế Bộ GD&ĐT 2026 (giới hạn 15 nguyện vọng, xét học bạ đủ 6 học kỳ), kho đề minh họa chính thức và phòng luyện đề tự chấm điểm.'}
            </p>
          </div>
          <div className="pt-5 mt-6 border-t border-white/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="hidden md:block text-sm font-medium text-white leading-snug">
              {isEn
                ? '🎁 Includes 100% Free EIE IELTS & SAT Prep Scholarship'
                : '🎁 Tặng tài khoản luyện IELTS & SAT miễn phí cùng EIE Education'}
            </span>
            <span className="cv-btn bg-white text-(--md-sys-color-primary) font-bold shrink-0 self-start sm:self-auto">
              <span>{isEn ? 'Explore 2026 Hub' : 'Tra Cứu & Luyện Đề'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          </div>
        </KaioPressScale>
      </section>

      {/* 5. ENTERPRISE EXPERIENCE */}
      {onViewEnterprise && (
        <section className="cv-float-card !rounded-[28px] p-4 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <span className="cv-eyebrow cv-eyebrow--amber">
                <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Connecting Schools & Partner Enterprises'
                    : 'Kết nối nhà trường & Doanh nghiệp đối tác'}
                </span>
              </span>
              <h2 className="cv-heading text-2xl sm:text-3xl">
                {isEn
                  ? 'Register for Real-World Enterprise Career Tours'
                  : 'Đăng Ký Trải Nghiệm Thực Tế Tại Doanh Nghiệp'}
              </h2>
              <p className="hidden md:block text-sm sm:text-base leading-relaxed font-medium text-(--md-sys-color-on-surface-variant) max-w-2xl">
                {isEn
                  ? 'Go beyond online tests—register for Factory Tours, Studio Visits, and Half-Day Job Shadowing to observe professionals in action.'
                  : 'Học sinh không chỉ làm trắc nghiệm trên máy mà còn có cơ hội đăng ký tham gia các đợt tham quan nhà máy (Factory Tour) và quan sát nghề nghiệp thực tế (Job Shadowing).'}
              </p>
            </div>
            <KaioPressScale enabled={isNativeApp} haptic="selection">
              <button onClick={onViewEnterprise} className="cv-btn cv-btn--filled self-start md:self-auto shrink-0">
                <span>{isEn ? 'View All Open Batches' : 'Xem tất cả đợt đăng ký'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </KaioPressScale>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {featuredEnterprises.map((batch, idx) => (
              <KaioPressScale
                key={batch.id}
                enabled={isNativeApp}
                haptic="selection"
                className={idx >= 2 ? 'hidden md:flex' : 'flex'}
              >
                <div
                  {...tapProps(onViewEnterprise)}
                  className={`${
                    isNativeApp ? 'cv-glass-card' : 'cv-tonal-card active:scale-[0.99] transition-transform'
                  } !rounded-[20px] p-4 sm:p-5 w-full flex flex-col justify-between gap-4 cursor-pointer min-w-0`}
                >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="cv-eyebrow !min-h-0 !py-1">{batch.badge}</span>
                    <span className="cv-eyebrow cv-eyebrow--amber !min-h-0 !py-1">
                      {isEn
                        ? `${batch.slotsLeft}/${batch.totalSlots} slots left`
                        : `Còn ${batch.slotsLeft}/${batch.totalSlots} suất`}
                    </span>
                  </div>
                  <h3 className="cv-heading text-lg">{batch.name}</h3>
                  <div className="space-y-1.5 text-sm text-(--md-sys-color-on-surface-variant)">
                    <div className="flex items-start gap-2">
                      <Building2 className="w-4 h-4 mt-0.5 text-(--md-sys-color-primary) shrink-0" aria-hidden="true" />
                      <span className="min-w-0">{batch.partner}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 mt-0.5 text-(--md-sys-color-primary) shrink-0" aria-hidden="true" />
                      <span className="min-w-0">{batch.location}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Calendar className="w-4 h-4 mt-0.5 text-(--md-sys-color-primary) shrink-0" aria-hidden="true" />
                      <span>{batch.date}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-(--md-sys-color-outline-variant) flex items-center justify-between gap-2 text-xs font-bold text-(--md-sys-color-primary)">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isEn ? '100% Sponsored for High School Students' : 'Miễn phí 100% cho học sinh THPT'}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </div>
              </div>
              </KaioPressScale>
            ))}
          </div>
        </section>
      )}

      {/* 6. REAL CAREER STORIES */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <span className="cv-eyebrow cv-eyebrow--amber">
              {isEn ? 'Real People – Real Work – Real Perspectives' : 'Người thật – Việc thật – Góc nhìn thật'}
            </span>
            <h2 className="cv-heading text-2xl sm:text-3xl">
              {isEn ? 'Listen to Career Stories Across Vietnam' : 'Lắng Nghe Câu Chuyện Nghề Nghiệp Thực Tế'}
            </h2>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed font-medium text-(--md-sys-color-on-surface-variant) max-w-2xl">
              {isEn
                ? 'Understand both the pride and the real unseen hardships behind every profession before making your choice.'
                : 'Hiểu cả những niềm vui lẫn góc khuất vất vả của từng nghề qua chia sẻ từ người trong cuộc trước khi đưa ra quyết định.'}
            </p>
          </div>
          <KaioPressScale enabled={isNativeApp} haptic="selection">
            <button onClick={onWatchStories} className="cv-btn cv-btn--tonal self-start md:self-auto shrink-0">
              <PlayCircle className="w-4 h-4" aria-hidden="true" />
              <span>
                {isEn ? `Watch All ${VIDEO_STORIES_DATA.length} Videos` : `Xem tất cả ${VIDEO_STORIES_DATA.length} video`}
              </span>
            </button>
          </KaioPressScale>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {featuredVideos.map((video, idx) => (
            <KaioPressScale
              key={video.id}
              enabled={isNativeApp}
              haptic="selection"
              className={idx >= 2 ? 'hidden md:flex' : 'flex'}
            >
              <div
                {...tapProps(onWatchStories)}
                className={`group ${
                  isNativeApp ? 'cv-glass-card' : 'cv-surface-card active:scale-[0.99] transition-transform'
                } !rounded-[20px] w-full overflow-hidden flex flex-col justify-between cursor-pointer min-w-0`}
              >
              <div>
                <div className="relative aspect-video bg-(--md-sys-color-ink) overflow-hidden">
                  <img
                    src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                    alt={video.title}
                    loading="lazy"
                    className="w-full h-full object-cover opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b3c5d]/80 via-transparent to-transparent flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-(--cv-amber-container) text-(--cv-on-amber-container) grid place-items-center">
                      <PlayCircle className="w-7 h-7" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white text-xs">
                    <span className="rounded-full bg-(--md-sys-color-primary) px-2.5 py-1 font-semibold truncate">
                      {video.careerTitle}
                    </span>
                    <span className="text-white/90 truncate">{video.channelName}</span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-2">
                  <h3 className="cv-heading text-base line-clamp-2">{video.title}</h3>
                  <p className="text-xs font-semibold text-(--md-sys-color-on-surface-variant)">
                    {isEn ? 'Featured Guest:' : 'Khách mời:'} {video.characterName} ({video.organization})
                  </p>
                  <p className="text-sm leading-relaxed line-clamp-2 text-(--md-sys-color-on-surface-variant)">
                    {video.summary}
                  </p>
                </div>
              </div>

              <div className="px-4 sm:px-5 min-h-12 bg-(--md-sys-color-surface-container-low) border-t border-(--md-sys-color-outline-variant) flex items-center justify-between gap-2 text-sm font-bold text-(--md-sys-color-primary)">
                <span>{isEn ? 'Watch & Answer Reflection Questions' : 'Xem & Trả lời câu hỏi phản tư'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </div>
            </div>
            </KaioPressScale>
          ))}
        </div>
      </section>

      {/* 7. ETHICS */}
      <section className="cv-tonal-card !rounded-[24px] p-5 sm:p-8">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5">
          <span className="w-12 h-12 rounded-2xl bg-(--md-sys-color-primary) text-white grid place-items-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h3 className="cv-heading text-lg">{t.home.ethicsTitle}</h3>
            <p className="text-sm leading-relaxed font-medium text-(--md-sys-color-on-surface-variant)">
              {t.home.ethicsDesc}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
