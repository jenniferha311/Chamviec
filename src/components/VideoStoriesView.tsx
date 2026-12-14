import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  BookOpen,
  ExternalLink,
  Play,
  Clock,
  ShieldCheck,
  HelpCircle,
  CheckCircle2,
  Bookmark,
  X,
  Search,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { VideoStory, StudentProfile, ReflectionRecord } from '../types';
import { listenForVideoDismiss, newVideoSession } from '../utils/videoSession';
import { VIDEO_STORIES_DATA } from '../data/videoStories';
import { saveStudentProfile } from '../utils/storage';
import { useLanguage } from '../i18n/LanguageContext';
import { localizeVideoStory } from '../utils/i18nData';

interface VideoStoriesViewProps {
  profile: StudentProfile;
  setProfile: React.Dispatch<React.SetStateAction<StudentProfile>>;
  onOpenTask: (taskId: string) => void;
}

const pillBtn = (active: boolean) =>
  `min-h-[44px] px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
    active
      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
  }`;

export const VideoStoriesView: React.FC<VideoStoriesViewProps> = ({
  profile,
  setProfile,
  onOpenTask
}) => {
  const { t, language } = useLanguage();
  const vi = language === 'vi';
  const [session, setSession] = useState<ReturnType<typeof newVideoSession> | null>(null);
  const selectedVideo = session?.video;
  const openModal = (video: VideoStory) => setSession(newVideoSession(video));
  const closeModal = useCallback(() => setSession(null), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedLangFilter, setSelectedLangFilter] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(6);

  useEffect(() => {
    setVisibleCount(6);
  }, [searchQuery, selectedCategory, selectedLangFilter, language]);

  useEffect(() => {
    if (selectedVideo) return listenForVideoDismiss(window, closeModal);
  }, [selectedVideo, closeModal]);

  const categories = useMemo(() => [
    { id: 'ALL', label: t.stories.categoryAll },
    { id: 'CongNghe', label: t.stories.categoryTech },
    { id: 'YTe', label: t.stories.categoryHealth },
    { id: 'GiaoDuc', label: t.stories.categoryEdu },
    { id: 'TruyenThong', label: t.stories.categoryMedia },
    { id: 'NongNghiep', label: t.stories.categoryAgri },
    { id: 'DichVu', label: t.stories.categoryService },
    { id: 'ThuCong', label: language === 'vi' ? 'Thủ công truyền thống' : 'Traditional Crafts' },
  ], [t, language]);

  const localizedVideos = useMemo(() => {
    return VIDEO_STORIES_DATA.map((v) => localizeVideoStory(v, language));
  }, [language]);

  const activeSelectedVideo = useMemo(() => {
    if (!selectedVideo) return null;
    const raw = VIDEO_STORIES_DATA.find((v) => v.id === selectedVideo.id) || selectedVideo;
    return localizeVideoStory(raw, language);
  }, [selectedVideo, language]);

  const filteredVideos = useMemo(() => {
    return localizedVideos.filter((video) => {
      // Category filter
      if (selectedCategory !== 'ALL') {
        if (selectedCategory === 'CongNghe' && video.category !== 'CongNghe' && video.category !== 'KyThuat') return false;
        if (selectedCategory === 'TruyenThong' && video.category !== 'TruyenThong' && video.category !== 'NghiepThu') return false;
        if (selectedCategory === 'DichVu' && video.category !== 'DichVu' && video.category !== 'ThuCong') return false;
        if (selectedCategory === 'ThuCong' && video.category !== 'ThuCong') return false;
        if (selectedCategory !== 'CongNghe' && selectedCategory !== 'TruyenThong' && selectedCategory !== 'DichVu' && selectedCategory !== 'ThuCong' && video.category !== selectedCategory) return false;
      }

      // Language filter
      if (selectedLangFilter !== 'ALL') {
        if (selectedLangFilter === 'VI' && video.language !== 'Tiếng Việt') return false;
        if (selectedLangFilter === 'EN' && video.language !== 'Tiếng Anh') return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = video.title.toLowerCase().includes(q);
        const matchCareer = video.careerTitle.toLowerCase().includes(q);
        const matchChannel = video.channelName.toLowerCase().includes(q);
        const matchSummary = video.summary.toLowerCase().includes(q);
        const matchPerson = (video.personName || video.characterName || '').toLowerCase().includes(q);
        if (!matchTitle && !matchCareer && !matchChannel && !matchSummary && !matchPerson) {
          return false;
        }
      }

      return true;
    });
  }, [localizedVideos, selectedCategory, selectedLangFilter, searchQuery]);

  const visibleVideos = useMemo(() => filteredVideos.slice(0, visibleCount), [filteredVideos, visibleCount]);

  const handleToggleSaveVideo =(videoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const current = [...profile.savedVideos];
    const index = current.indexOf(videoId);
    if (index > -1) {
      current.splice(index, 1);
    } else {
      current.push(videoId);
    }
    const updated = { ...profile, savedVideos: current };
    setProfile(updated);
    saveStudentProfile(updated);
  };

  const handleSaveVideoReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVideo || !session) return;

    const newRef: ReflectionRecord = {
      id: 'ref_video_' + Date.now(),
      videoId: selectedVideo.id,
      date: new Date().toISOString().slice(0, 10),
      title: `${language === 'vi' ? 'Phản tư video' : 'Video Reflection'}: ${selectedVideo.title}`,
      keyInsights: session.answer,
      readinessForChallenges: selectedVideo.realHardships.join('; '),
      differencesNoticed: `${language === 'vi' ? 'Nhân vật' : 'Professional'}: ${selectedVideo.characterName}`,
      nextMicroAction: language === 'vi' ? 'Tìm hiểu thêm về ngành đào tạo và điểm chuẩn của nghề này.' : 'Explore academic programs and cutoffs for this career.'
    };

    const updatedProfile = {
      ...profile,
      reflections: [newRef, ...profile.reflections]
    };
    setProfile(updatedProfile);
    saveStudentProfile(updatedProfile);
    setSession({ ...session, saved: true });
  };

  return (
    <div className="space-y-5 sm:space-y-6 pb-16 max-w-full">
      {/* Header */}
      <div className="cv-float-card p-4 sm:p-8 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="cv-eyebrow hidden md:inline-flex">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.stories.subtitle}</span>
          </span>
          <span className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
            {vi ? `Hiển thị ${filteredVideos.length}/${VIDEO_STORIES_DATA.length} video đã xác minh` : `Showing ${filteredVideos.length}/${VIDEO_STORIES_DATA.length} verified videos`}
          </span>
        </div>

        <h1 className="cv-heading text-2xl sm:text-3xl flex items-center gap-2">
          <span>{t.stories.title}</span>
          <Sparkles className="w-5 h-5 text-[var(--cv-amber)] hidden sm:inline" aria-hidden="true" />
        </h1>

        <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed max-w-3xl">
          {vi
            ? 'Kho tư liệu video người thật – việc thật từ các chương trình của Đài Truyền hình Việt Nam (VTV7, VTV24) và các chuyên gia đầu ngành. Mỗi video đều có mốc thời gian đáng xem, phân tích thách thức thực tế và 5 câu hỏi phản tư theo mô hình SCCT.'
            : 'Authentic documentary videos featuring real professionals from official educational channels (VTV7, VTV24) and industry leaders. Each video contains key timestamps, realistic hardships, and 5 guided SCCT reflection prompts.'}
        </p>

        {/* Search */}
        <div className="relative">
          <Search className="w-5 h-5 text-[var(--md-sys-color-on-surface-variant)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={vi ? 'Tìm video' : 'Search videos'}
            placeholder={vi ? 'Tìm theo tên nghề, nhân vật, kênh...' : 'Search career, person, channel...'}
            className="w-full min-h-[48px] pl-12 pr-12 rounded-full border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t.common.reset}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full inline-flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Language pills */}
        <div className="cv-chip-scroll" role="group" aria-label={vi ? 'Ngôn ngữ' : 'Language'}>
          {[
            { id: 'ALL', label: vi ? 'Mọi ngôn ngữ' : 'All Languages' },
            { id: 'VI', label: vi ? 'Tiếng Việt' : 'Vietnamese' },
            { id: 'EN', label: 'English' },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={selectedLangFilter === l.id}
              onClick={() => setSelectedLangFilter(l.id)}
              className={pillBtn(selectedLangFilter === l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>

        {/* Category Pills */}
        <div className="cv-chip-scroll cv-chip-scroll--wrap" role="group" aria-label={vi ? 'Lĩnh vực' : 'Category'}>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={pillBtn(selectedCategory === cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Video Grid */}
      {filteredVideos.length === 0 ? (
        <div className="cv-tonal-card p-8 sm:p-12 text-center space-y-3">
          <BookOpen className="w-12 h-12 text-[var(--md-sys-color-outline)] mx-auto" aria-hidden="true" />
          <h3 className="cv-heading text-lg">
            {vi ? 'Không tìm thấy video phù hợp' : 'No matching videos found'}
          </h3>
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-md mx-auto">
            {vi ? 'Hãy thử đổi từ khóa tìm kiếm hoặc chọn danh mục "Tất cả lĩnh vực".' : 'Try searching for different keywords or resetting filters.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedLangFilter('ALL');
            }}
            className="cv-btn cv-btn--tonal"
          >
            {t.common.reset}
          </button>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {visibleVideos.map((video) => {
            const isSaved = profile.savedVideos.includes(video.id);

            return (
              <div
                key={video.id}
                className="cv-surface-card overflow-hidden flex flex-col group min-w-0"
              >
                {/* Thumbnail / Header */}
                <div
                  className="relative bg-slate-900 aspect-video flex items-center justify-center overflow-hidden rounded-t-[16px] cursor-pointer"
                  onClick={() => openModal(video)}
                >
                  <img
                    src={`https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                    alt={video.title}
                    loading="lazy"
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent pointer-events-none" />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openModal(video);
                    }}
                    className="absolute w-14 h-14 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shadow-lg z-10"
                    aria-label={`${t.stories.watchAndReflect}: ${video.title}`}
                  >
                    <Play className="w-6 h-6 ml-0.5 fill-current" aria-hidden="true" />
                  </button>

                  <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2 text-xs text-white">
                    <span className="truncate font-semibold">{video.channelName}</span>
                    <span className="shrink-0 font-bold bg-black/55 px-2 py-0.5 rounded-full">
                      ✓ {t.common.verified}
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between text-sm">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="cv-eyebrow">{video.careerTitle}</span>
                      <span className="hidden md:inline text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono">
                        {video.publishDate}
                      </span>
                    </div>

                    <h3 className="cv-heading text-base leading-snug line-clamp-2">
                      {video.title}
                    </h3>

                    <div className="text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
                      <strong className="text-[var(--md-sys-color-on-surface)]">{vi ? 'Nhân vật / Chuyên gia:' : 'Featuring:'}</strong> {video.characterName}
                    </div>

                    <p className="text-[var(--md-sys-color-on-surface)] line-clamp-2 md:line-clamp-3 leading-relaxed">
                      {video.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] space-y-2.5">
                    <span className="hidden md:block text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      {vi ? `Kiểm duyệt: ${video.verifiedDate}` : `Verified: ${video.verifiedDate}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openModal(video)}
                        className="cv-btn cv-btn--filled flex-1 min-w-0"
                      >
                        <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t.stories.watchAndReflect}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleSaveVideo(video.id, e)}
                        aria-pressed={isSaved}
                        aria-label={isSaved ? (vi ? 'Đã lưu' : 'Saved') : (vi ? 'Lưu video' : 'Save video')}
                        className={`shrink-0 w-12 h-12 rounded-full inline-flex items-center justify-center transition-colors ${
                          isSaved
                            ? 'bg-[var(--cv-amber-container)] text-[var(--cv-amber)]'
                            : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                        }`}
                      >
                        <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {filteredVideos.length > visibleVideos.length && (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 6)}
              className="cv-btn cv-btn--tonal min-h-[48px] px-6"
            >
              {vi ? 'Xem thêm video' : 'Show more videos'}
            </button>
            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              {visibleVideos.length}/{filteredVideos.length}
            </span>
          </div>
        )}
        </>
      )}

      {/* DETAIL & REFLECTION MODAL (WITH PROMINENT CLOSE BUTTON) */}
      {activeSelectedVideo && session && (
        <div
          onClick={closeModal}
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-end sm:items-center justify-center sm:p-6 animate-fade-in"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeSelectedVideo.title}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--md-sys-color-surface)] rounded-t-[28px] sm:rounded-[28px] max-w-4xl w-full max-h-[92dvh] overflow-y-auto overflow-x-hidden shadow-2xl border border-[var(--md-sys-color-outline-variant)] p-4 sm:p-8 pb-[calc(16px+env(safe-area-inset-bottom))] space-y-5"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)] gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="cv-eyebrow">
                    {activeSelectedVideo.careerTitle}
                  </span>
                  <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    {vi ? `Kênh: ${activeSelectedVideo.channelName}` : `Channel: ${activeSelectedVideo.channelName}`}
                  </span>
                </div>
                <h3 className="cv-heading text-lg sm:text-xl leading-snug">
                  {activeSelectedVideo.title}
                </h3>
              </div>

              {/* Explicit Close Button (X) */}
              <button
                type="button"
                onClick={closeModal}
                className="w-12 h-12 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] inline-flex items-center justify-center shrink-0"
                aria-label={t.common.close}
                title={t.common.close}
              >
                <X className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
              </button>
            </div>

            {/* Video Player */}
            <div className="space-y-3">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${activeSelectedVideo.youtubeId}?rel=0&modestbranding=1`}
                  title={activeSelectedVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full border-0"
                />
              </div>

              {/* Notice & Direct Platform Button */}
              <div className="cv-tonal-card p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm">
                <div className="flex items-start gap-2 text-[var(--md-sys-color-on-surface)]">
                  <AlertCircle className="w-4 h-4 mt-0.5 text-[var(--cv-amber)] shrink-0" aria-hidden="true" />
                  <span>
                    {vi
                      ? 'Nếu video gặp hạn chế nhúng từ YouTube, bạn luôn có thể xem trực tiếp qua nút bên cạnh:'
                      : 'If iframe playback is restricted by YouTube, you can open it directly on YouTube:'}
                  </span>
                </div>

                <a
                  href={`https://www.youtube.com/watch?v=${activeSelectedVideo.youtubeId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cv-btn cv-btn--outlined min-h-[44px] shrink-0 w-full sm:w-auto"
                >
                  <span>{t.stories.openYoutube}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Takeaway & Real Hardships */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="cv-surface-card p-4 space-y-2">
                <h4 className="font-bold text-[var(--md-sys-color-on-surface)]">
                  {vi ? 'Tóm tắt bài học cốt lõi:' : 'Core Lesson Takeaway:'}
                </h4>
                <p className="text-[var(--md-sys-color-on-surface)] leading-relaxed">
                  {activeSelectedVideo.takeaway || activeSelectedVideo.summary}
                </p>

                <h4 className="font-bold text-[var(--md-sys-color-on-surface)] pt-2">
                  {t.stories.hardships}
                </h4>
                <ul className="list-disc list-inside space-y-1 text-[var(--md-sys-color-on-surface)]">
                  {activeSelectedVideo.realHardships.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>

              <div className="cv-surface-card p-4 space-y-2">
                <h4 className="font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                  <span>{t.stories.keyTimestamps}</span>
                </h4>
                <div className="space-y-2">
                  {activeSelectedVideo.keyTimestamps.map((ts, i) => (
                    <div key={i} className="flex items-start gap-2 text-[var(--md-sys-color-on-surface)]">
                      <span className="font-mono font-bold text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] px-2 py-0.5 rounded-full text-xs shrink-0">
                        {ts.time}
                      </span>
                      <span>{ts.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 5 SCCT Reflection Questions */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] space-y-3">
              <h4 className="font-bold text-base flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4" aria-hidden="true" />
                <span>{t.stories.reflectionsTitle}</span>
              </h4>
              <ol className="list-decimal list-inside space-y-1.5 text-sm leading-relaxed font-medium">
                {activeSelectedVideo.reflectionQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </div>

            {/* Reflection Note Input Form */}
            <form onSubmit={handleSaveVideoReflection} className="space-y-3">
              <label htmlFor="video-reflection" className="block text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                {vi
                  ? `Ghi lại suy nghĩ của em sau khi xem câu chuyện của ${activeSelectedVideo.characterName}:`
                  : `Record your personal reflection after watching ${activeSelectedVideo.characterName}:`}
              </label>
              <textarea
                id="video-reflection"
                required
                value={session.answer}
                onChange={(e) => setSession({ ...session, answer: e.target.value, saved: false })}
                placeholder={
                  vi
                    ? 'Điều gì khiến em ấn tượng nhất? Khó khăn nào em sẵn sàng chấp nhận? Hành động nhỏ em muốn thử tuần này là gì?'
                    : 'What resonated with you the most? Which trade-off are you willing to accept? What is your next micro-action?'
                }
                className="w-full min-h-[112px] p-3 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-base text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {session.saved ? (
                  <span role="status" className="text-sm font-bold text-[var(--md-sys-color-primary)] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> {t.stories.reflectionSuccess}
                  </span>
                ) : (
                  <span className="text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
                    {vi ? 'Ghi chú sẽ được lưu vào Hồ sơ Báo cáo hướng nghiệp của bạn.' : 'Notes will be securely saved into your career dossier.'}
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="cv-btn cv-btn--outlined flex-1 sm:flex-none"
                  >
                    {t.common.close}
                  </button>
                  <button
                    type="submit"
                    className="cv-btn cv-btn--filled flex-1 sm:flex-none"
                  >
                    {t.stories.saveReflection}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
