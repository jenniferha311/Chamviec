import React, { useState, useMemo, useEffect, useDeferredValue } from 'react';
import {
  GraduationCap,
  Search,
  Filter,
  ExternalLink,
  AlertTriangle,
  Bookmark,
  Layers,
  X,
  Check,
  RotateCcw,
  Sparkles,
  MapPin,
  ChevronDown,
  SlidersHorizontal,
  Info,
} from 'lucide-react';
import type {
  AdmissionExamMethod,
  AdmissionRecord,
  AdmissionScoreType,
  StudentProfile,
} from '../types/index.ts';
import { ADMISSION_RECORDS, UNIVERSITIES_DATA } from '../data/admissions.ts';
import {
  ADMISSION_YEARS,
  UNMAPPED_MAJOR_KEY,
  UNKNOWN_LOCATION_KEY,
  admissionCampus,
  classifyAdmissionMethod,
  extractSubjectCombinations,
  filterAdmissionRecords,
  getAvailableCanonicalMajorsForCategory,
  getAvailableExamMethods,
  getAvailableSubjectCombinations,
  getExamMethodMeta,
  getScoreMetadata,
  isThptComparable,
  latestAdmissionYear,
  pruneInvalidChildFilters,
  type AdmissionFilterState,
} from '../utils/admissionData.ts';
import { mapAdmissionRecordToCanonicalMajor } from '../data/programMajorMap.ts';
import {
  UniversityProgramDirectory,
  AdmissionsCoverage,
} from './UniversityProgramDirectory.tsx';
import { catalogState, useCatalogVersion } from '../utils/catalog.ts';
import {
  MAJORS_DATA,
  MAJOR_CATEGORIES,
  getCanonicalMajorById,
} from '../data/majors.ts';
import { saveStudentProfile } from '../utils/storage.ts';
import { Admission2026Center } from './Admission2026Center.tsx';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import { isNativeCapacitorApp } from '../utils/capacitorBridge.ts';
import { KaioGlassTabs } from './kaio/index.ts';
import {
  localizeUniversity,
  localizeAdmissionRecord,
  localizeMajorName,
  localizeRegion,
  localizeOwnership,
} from '../utils/i18nData.ts';

const SELECT_CLASS =
  'w-full min-h-[48px] px-3 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-sm font-medium text-[var(--md-sys-color-on-surface)]';

interface UniversityAdmissionsViewProps {
  profile: StudentProfile;
  setProfile: React.Dispatch<React.SetStateAction<StudentProfile>>;
  selectedMajorFilter?: string | null;
  onAskAiAboutSchool?: (question: string) => void;
}

export const UniversityAdmissionsView: React.FC<UniversityAdmissionsViewProps> = ({
  profile,
  setProfile,
  selectedMajorFilter = null,
  onAskAiAboutSchool,
}) => {
  const { t, language } = useLanguage();
  // App only: the web footer (which carries this disclaimer) is hidden in the native shell
  const [isNativeApp] = useState(() => isNativeCapacitorApp());
  const vi = language === 'vi';
  const catalogVersion = useCatalogVersion();

  const defaultYear = useMemo(() => latestAdmissionYear(), [catalogVersion]);

  // Standardized Filter State (AND across groups, OR within multi-select groups)
  const [filters, setFilters] = useState<AdmissionFilterState>(() => {
    const initialMajor = selectedMajorFilter
      ? getCanonicalMajorById(selectedMajorFilter)
      : undefined;
    return {
      searchQuery: '',
      year: latestAdmissionYear(),
      universityId: 'all',
      region: 'all',
      province: 'all',
      ownershipType: 'all',
      category: initialMajor ? initialMajor.category : 'all',
      canonicalMajorId: initialMajor && !initialMajor.isCompositeLabel ? initialMajor.id : 'all',
      examMethods: [],
      subjectCombinations: [],
      scoreType: 'all',
      enableScoreFilter: false,
      estimatedScore: profile.estimatedScore || 25.0,
    };
  });

  const [viewMode, setViewMode] = useState<'admissions2026' | 'search' | 'programs'>(
    'search',
  );
  const [sortBy, setSortBy] = useState<'default' | 'score_desc' | 'score_asc' | 'name_asc'>('default');
  const [resultsPage, setResultsPage] = useState(0);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const deferredSearchQuery = useDeferredValue(filters.searchQuery || '');

  // Comparison & Saved
  const [comparisonList, setComparisonList] = useState<string[]>([]);
  const [showComparisonModal, setShowComparisonModal] = useState<boolean>(false);

  // Sync incoming canonical major selection from RecommendationsView
  useEffect(() => {
    if (!selectedMajorFilter) return;
    const targetMajor = getCanonicalMajorById(selectedMajorFilter);
    if (!targetMajor) return;
    setViewMode('search');
    setFilters((prev) => ({
      ...prev,
      category: targetMajor.category,
      canonicalMajorId: targetMajor.isCompositeLabel ? 'all' : targetMajor.id,
      searchQuery: targetMajor.isCompositeLabel ? targetMajor.name : prev.searchQuery,
    }));
  }, [selectedMajorFilter]);

  const uniById = useMemo(
    () => new Map(UNIVERSITIES_DATA.map((u) => [u.id, u])),
    [catalogVersion],
  );

  // Dynamic universities filtered by active region/province & grouped by region for scalable 100+ school dropdown
  const sortedUniversities = useMemo(() => {
    const regionFilter = filters.region;
    const provinceFilter = filters.province;
    return UNIVERSITIES_DATA.filter((u) => {
      if (regionFilter && regionFilter !== 'all' && regionFilter !== UNKNOWN_LOCATION_KEY) {
        if (u.region !== regionFilter) return false;
      }
      if (provinceFilter && provinceFilter !== 'all' && provinceFilter !== UNKNOWN_LOCATION_KEY) {
        if (u.province !== provinceFilter) return false;
      }
      return true;
    }).sort((a, b) => a.officialName.localeCompare(b.officialName, 'vi'));
  }, [filters.region, filters.province, catalogVersion]);

  const groupedUniversities = useMemo(() => {
    const regions = ['Miền Bắc', 'Miền Trung', 'Miền Nam'] as const;
    return regions
      .map((region) => ({
        region,
        items: sortedUniversities.filter((u) => u.region === region),
      }))
      .filter((group) => group.items.length > 0);
  }, [sortedUniversities]);

  // Dynamic campus-first province list based on selectedRegion (never blindly guessing HQ)
  const campusLocationMeta = useMemo(() => {
    const provinces = new Set<string>();
    let hasUnknownRegion = false;
    let hasUnknownProvinceInRegion = false;

    for (const record of ADMISSION_RECORDS) {
      const uni = uniById.get(record.universityId);
      const loc = admissionCampus(record, uni);
      const isUnknownLoc = !loc.province;
      if (isUnknownLoc) {
        hasUnknownRegion = true;
      }
      const matchesRegion =
        !filters.region ||
        filters.region === 'all' ||
        (filters.region === UNKNOWN_LOCATION_KEY
          ? isUnknownLoc
          : loc.region === filters.region);
      if (matchesRegion) {
        if (loc.province) provinces.add(loc.province);
        else hasUnknownProvinceInRegion = true;
      }
    }

    return {
      provinces: Array.from(provinces).sort((a, b) => a.localeCompare(b, 'vi')),
      hasUnknownRegion,
      hasUnknownProvinceInRegion,
    };
  }, [filters.region, uniById, catalogVersion]);

  // Dynamic canonical majors based on selected category (no loose `name:` entries!)
  const availableMajors = useMemo(
    () => getAvailableCanonicalMajorsForCategory(filters.category, MAJORS_DATA, false),
    [filters.category, catalogVersion],
  );

  // Strictly separated Exam Methods & Subject Combinations from admissionData.ts
  const availableExamMethods = useMemo(
    () => getAvailableExamMethods(ADMISSION_RECORDS),
    [catalogVersion],
  );

  const availableCombinations = useMemo(
    () => getAvailableSubjectCombinations(ADMISSION_RECORDS),
    [catalogVersion],
  );

  // Auto-prune invalid child filters whenever parent groups or catalog sync changes
  useEffect(() => {
    setFilters((prev) => {
      const pruned = pruneInvalidChildFilters(prev, {
        validMajorIds: availableMajors.map((m) => m.id),
        validProvinces: campusLocationMeta.provinces,
        validCombinations: availableCombinations,
        validUniversityIds: sortedUniversities.map((u) => u.id),
      });
      if (
        pruned.canonicalMajorId === prev.canonicalMajorId &&
        pruned.province === prev.province &&
        pruned.universityId === prev.universityId &&
        (pruned.subjectCombinations?.length ?? 0) ===
          (prev.subjectCombinations?.length ?? 0)
      ) {
        return prev;
      }
      return pruned;
    });
  }, [availableMajors, campusLocationMeta.provinces, availableCombinations, sortedUniversities, catalogVersion]);

  // Escape & Android back close comparison modal cleanly
  useEffect(() => {
    if (!showComparisonModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowComparisonModal(false);
    };
    const onHardwareBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setShowComparisonModal(false);
    };
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('chamviec:back', onHardwareBack, { capture: true });
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('chamviec:back', onHardwareBack, { capture: true });
    };
  }, [showComparisonModal]);

  const handleToggleSaveAdmission = (id: string) => {
    const current = [...profile.savedAdmissions];
    const index = current.indexOf(id);
    if (index > -1) current.splice(index, 1);
    else current.push(id);
    const updated = { ...profile, savedAdmissions: current };
    setProfile(updated);
    saveStudentProfile(updated);
  };

  const handleToggleComparison = (id: string) => {
    if (comparisonList.includes(id)) {
      setComparisonList(comparisonList.filter((item) => item !== id));
    } else {
      if (comparisonList.length >= 3) return;
      setComparisonList([...comparisonList, id]);
    }
  };

  const handleToggleExamMethod = (method: AdmissionExamMethod) => {
    setFilters((prev) => {
      const current = prev.examMethods ?? [];
      const next = current.includes(method)
        ? current.filter((m) => m !== method)
        : [...current, method];
      return { ...prev, examMethods: next };
    });
  };

  const handleToggleCombination = (combo: string) => {
    setFilters((prev) => {
      const current = prev.subjectCombinations ?? [];
      const next = current.includes(combo)
        ? current.filter((c) => c !== combo)
        : [...current, combo];
      return { ...prev, subjectCombinations: next };
    });
  };

  const handleResetFilters = () => {
    setFilters({
      searchQuery: '',
      year: defaultYear,
      universityId: 'all',
      region: 'all',
      province: 'all',
      ownershipType: 'all',
      category: 'all',
      canonicalMajorId: 'all',
      examMethods: [],
      subjectCombinations: [],
      scoreType: 'all',
      enableScoreFilter: false,
      estimatedScore: profile.estimatedScore || 25.0,
    });
    setSortBy('default');
    setResultsPage(0);
  };

  // Run standardized filter engine with deferred search query so typing stays smooth at 10,000+ records
  const filteredRecords = useMemo(() => {
    return filterAdmissionRecords(ADMISSION_RECORDS, UNIVERSITIES_DATA, {
      ...filters,
      searchQuery: deferredSearchQuery,
      scoreTolerance: 30,
    });
  }, [filters, deferredSearchQuery, catalogVersion]);

  const sortedRecords = useMemo(() => {
    if (sortBy === 'default') return filteredRecords;
    const copy = [...filteredRecords];
    if (sortBy === 'score_desc') {
      copy.sort(
        (a, b) =>
          (b.cutoffScore || 0) - (a.cutoffScore || 0) ||
          b.year - a.year ||
          a.universityName.localeCompare(b.universityName, 'vi'),
      );
    } else if (sortBy === 'score_asc') {
      copy.sort(
        (a, b) =>
          (a.cutoffScore || 0) - (b.cutoffScore || 0) ||
          b.year - a.year ||
          a.universityName.localeCompare(b.universityName, 'vi'),
      );
    } else if (sortBy === 'name_asc') {
      copy.sort(
        (a, b) =>
          a.universityName.localeCompare(b.universityName, 'vi') ||
          a.majorName.localeCompare(b.majorName, 'vi'),
      );
    }
    return copy;
  }, [filteredRecords, sortBy]);

  // When active year yields 0 matches, check if other years have data for the same filters
  const otherYearsCount = useMemo(() => {
    if (
      filteredRecords.length > 0 ||
      filters.year === 'all' ||
      filters.year === 0 ||
      !ADMISSION_RECORDS.length
    ) {
      return 0;
    }
    return filterAdmissionRecords(ADMISSION_RECORDS, UNIVERSITIES_DATA, {
      ...filters,
      year: 'all',
      searchQuery: deferredSearchQuery,
      scoreTolerance: 30,
    }).length;
  }, [filteredRecords.length, filters, deferredSearchQuery, catalogVersion]);

  // Reset pagination on EVERY filter/sort change AND catalog sync
  useEffect(() => {
    setResultsPage(0);
  }, [filters, sortBy, catalogVersion]);

  const PAGE_SIZE = 15;
  const resultPages = Math.max(1, Math.ceil(sortedRecords.length / PAGE_SIZE));
  const resultPage = Math.min(resultsPage, resultPages - 1);
  const visibleRecords = sortedRecords.slice(
    resultPage * PAGE_SIZE,
    (resultPage + 1) * PAGE_SIZE,
  );

  // Split THPT-comparable records into Reachable vs Reach when score filter is enabled
  const estimatedScore = filters.estimatedScore ?? 25.0;
  const categorizedRecords = useMemo(() => {
    if (!filters.enableScoreFilter) {
      return { reachable: filteredRecords, consider: [] as AdmissionRecord[] };
    }
    const reachable: AdmissionRecord[] = [];
    const consider: AdmissionRecord[] = [];
    for (const rec of filteredRecords) {
      if (isThptComparable(rec) && rec.cutoffScore <= estimatedScore) {
        reachable.push(rec);
      } else {
        consider.push(rec);
      }
    }
    return { reachable, consider };
  }, [filteredRecords, filters.enableScoreFilter, estimatedScore]);

  // Applied filter chips with individual remove handlers
  const appliedChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];

    if (filters.searchQuery?.trim()) {
      chips.push({
        id: 'search',
        label: `${vi ? 'Từ khóa' : 'Search'}: "${filters.searchQuery.trim()}"`,
        onRemove: () => setFilters((p) => ({ ...p, searchQuery: '' })),
      });
    }
    if (filters.year !== defaultYear) {
      chips.push({
        id: 'year',
        label:
          filters.year === 'all' || filters.year === 0
            ? vi
              ? 'Năm: Tất cả'
              : 'Year: All'
            : `${vi ? 'Năm' : 'Year'}: ${filters.year}`,
        onRemove: () => setFilters((p) => ({ ...p, year: defaultYear })),
      });
    }
    if (filters.universityId && filters.universityId !== 'all') {
      const uni = UNIVERSITIES_DATA.find((u) => u.id === filters.universityId);
      chips.push({
        id: 'university',
        label: `${vi ? 'Trường' : 'University'}: ${uni?.shortName || filters.universityId}`,
        onRemove: () => setFilters((p) => ({ ...p, universityId: 'all' })),
      });
    }
    if (filters.region && filters.region !== 'all') {
      chips.push({
        id: 'region',
        label: `${vi ? 'Khu vực' : 'Region'}: ${
          filters.region === UNKNOWN_LOCATION_KEY
            ? t.admissions.unknownLocation
            : localizeRegion(filters.region, language)
        }`,
        onRemove: () =>
          setFilters((p) => ({ ...p, region: 'all', province: 'all' })),
      });
    }
    if (filters.province && filters.province !== 'all') {
      chips.push({
        id: 'province',
        label: `${vi ? 'Cơ sở' : 'Campus'}: ${
          filters.province === UNKNOWN_LOCATION_KEY
            ? t.admissions.unknownLocation
            : filters.province
        }`,
        onRemove: () => setFilters((p) => ({ ...p, province: 'all' })),
      });
    }
    if (filters.ownershipType && filters.ownershipType !== 'all') {
      chips.push({
        id: 'type',
        label: `${vi ? 'Loại hình' : 'Type'}: ${localizeOwnership(filters.ownershipType, language)}`,
        onRemove: () => setFilters((p) => ({ ...p, ownershipType: 'all' })),
      });
    }
    if (filters.category && filters.category !== 'all') {
      const cat = MAJOR_CATEGORIES.find((c) => c.id === filters.category);
      chips.push({
        id: 'category',
        label: `${vi ? 'Khối ngành' : 'Field'}: ${vi ? cat?.name : cat?.nameEn || cat?.name}`,
        onRemove: () =>
          setFilters((p) => ({ ...p, category: 'all', canonicalMajorId: 'all' })),
      });
    }
    if (filters.canonicalMajorId && filters.canonicalMajorId !== 'all') {
      const majorLabel =
        filters.canonicalMajorId === UNMAPPED_MAJOR_KEY
          ? t.admissions.unmappedMajorBadge
          : (() => {
              const m = getCanonicalMajorById(filters.canonicalMajorId);
              return m ? localizeMajorName(m.name, language) : filters.canonicalMajorId;
            })();
      chips.push({
        id: 'major',
        label: `${vi ? 'Ngành chuẩn' : 'Major'}: ${majorLabel}`,
        onRemove: () => setFilters((p) => ({ ...p, canonicalMajorId: 'all' })),
      });
    }
    for (const method of filters.examMethods ?? []) {
      const meta = getExamMethodMeta(method);
      chips.push({
        id: `method:${method}`,
        label: `${vi ? 'Phương thức' : 'Method'}: ${vi ? meta.shortVi : meta.shortEn}`,
        onRemove: () => handleToggleExamMethod(method),
      });
    }
    for (const combo of filters.subjectCombinations ?? []) {
      chips.push({
        id: `combo:${combo}`,
        label: `${vi ? 'Tổ hợp' : 'Combo'}: ${combo}`,
        onRemove: () => handleToggleCombination(combo),
      });
    }
    if (filters.scoreType && filters.scoreType !== 'all') {
      chips.push({
        id: 'scoreType',
        label:
          filters.scoreType === 'floor'
            ? t.admissions.scoreFloorBadge
            : t.admissions.scoreCutoffBadge,
        onRemove: () => setFilters((p) => ({ ...p, scoreType: 'all' })),
      });
    }
    if (filters.enableScoreFilter) {
      chips.push({
        id: 'scoreFilter',
        label: vi
          ? `Điểm THPT dự kiến: ${estimatedScore} (Thang 30)`
          : `Estimated THPT: ${estimatedScore} (30-pt)`,
        onRemove: () => setFilters((p) => ({ ...p, enableScoreFilter: false })),
      });
    }
    return chips;
  }, [filters, defaultYear, vi, language, t, estimatedScore]);

  const activeFilterCount = appliedChips.filter((c) => c.id !== 'search').length;
  const minYear = Math.min(...ADMISSION_YEARS);
  const maxYear = Math.max(...ADMISSION_YEARS);

  return (
    <div className="space-y-5 sm:space-y-8 pb-16 min-w-0 overflow-x-clip">
      {/* Header & Official Warning Banner */}
      <div className="cv-float-card p-4 sm:p-8 space-y-3 sm:space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="cv-eyebrow mb-2">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {vi
                  ? `${UNIVERSITIES_DATA.length} trường · Dữ liệu ${minYear}–${maxYear}`
                  : `${UNIVERSITIES_DATA.length} universities · ${minYear}–${maxYear} data`}
              </span>
            </div>
            <h1 className="cv-heading text-2xl sm:text-3xl">{t.admissions.title}</h1>
            <p className="hidden md:block text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-3xl mt-1 leading-relaxed">
              {vi
                ? 'Tra cứu điểm trúng tuyển và điểm sàn theo năm, phương thức/kỳ thi (tách riêng tổ hợp môn), ngành chuẩn Bộ GD&ĐT và thang điểm. Mọi bản ghi ghi rõ nguồn công bố.'
                : 'Browse cutoffs and floor scores by year, exam method (strictly separated from subject combinations), canonical MOET major, and score scale with transparent provenance.'}
            </p>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetFilters}
              className="cv-btn cv-btn--outlined !min-h-[44px] !px-4 !text-[13px]"
              title={t.admissions.resetFilters}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{t.admissions.resetFilters}</span>
            </button>
          </div>
        </div>

        {/* VIEW NAVIGATION TABS */}
        <div className="space-y-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
          {isNativeApp ? (
            <KaioGlassTabs
              ariaLabel={vi ? 'Chế độ xem tuyển sinh' : 'Admissions section'}
              layoutId="admissions-section-tabs"
              activeId={viewMode}
              onChange={(id) => setViewMode(id as 'admissions2026' | 'search' | 'programs')}
              tabs={[
                {
                  id: 'search',
                  label: vi ? 'Điểm chuẩn' : 'Cutoffs',
                },
                {
                  id: 'programs',
                  label: vi
                    ? `Ngành (${UNIVERSITIES_DATA.length})`
                    : `Majors (${UNIVERSITIES_DATA.length})`,
                },
                {
                  id: 'admissions2026',
                  label: vi ? 'ĐGNL 2026' : '2026 Exams',
                  badge: vi ? 'MỚI' : 'NEW',
                },
              ]}
            />
          ) : (
            <div className="cv-chip-scroll cv-chip-scroll--wrap -mx-1 px-1" role="tablist">
              {(
                [
                  ['search', <Search key="s" className="w-4 h-4 shrink-0" aria-hidden="true" />, t.admissions.tabSearch],
                  ['admissions2026', <Sparkles key="a" className="w-4 h-4 shrink-0" aria-hidden="true" />, t.admissions.tab2026],
                  [
                    'programs',
                    <Layers key="p" className="w-4 h-4 shrink-0" aria-hidden="true" />,
                    vi
                      ? `Danh mục ngành (${UNIVERSITIES_DATA.length} trường)`
                      : `Programs (${UNIVERSITIES_DATA.length} universities)`,
                  ],
                ] as const
              ).map(([mode, icon, label]) => (
                <button
                  type="button"
                  key={mode}
                  role="tab"
                  aria-selected={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${
                    viewMode === mode
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  {icon}
                  <span>{label}</span>
                  {mode === 'admissions2026' && (
                    <span className="rounded-md bg-[var(--cv-amber-container)] px-1.5 py-0.5 text-[11px] font-black text-[var(--cv-on-amber-container)]">
                      {vi ? 'MỚI' : 'NEW'}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium hidden md:block">
            {viewMode === 'admissions2026'
              ? vi
                ? 'Quy chế Bộ GD&ĐT 2026, Kho 100 Đề ĐGNL & Quà tặng EIE Education'
                : 'MOET 2026 Regulations, 100+ Competency Exams & EIE Scholarships'
              : viewMode === 'search'
                ? vi
                  ? `Hiển thị ${filteredRecords.length} / ${ADMISSION_RECORDS.length} bản ghi tuyển sinh`
                  : `Showing ${filteredRecords.length} of ${ADMISSION_RECORDS.length} admission records`
                : ''}
          </div>
        </div>

        {/* Mandatory Regulatory Warning */}
        <details className="md:hidden rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
            <AlertTriangle className="w-4 h-4 text-[var(--cv-amber)] shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              {vi
                ? 'Lưu ý quan trọng về dữ liệu điểm chuẩn'
                : 'Important notes on cutoff data'}
            </span>
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          </summary>
          <div className="space-y-1 px-4 pb-4 leading-relaxed">
            <div className="font-bold">{t.admissions.rulesWarningTitle}</div>
            <p>
              {t.admissions.rulesWarning1} <br />
              {t.admissions.rulesWarning2}
            </p>
          </div>
        </details>
        <div className="hidden md:block p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-sm space-y-1">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-[var(--cv-amber)] shrink-0" aria-hidden="true" />
            <span>{t.admissions.rulesWarningTitle}</span>
          </div>
          <p className="leading-relaxed pl-6">
            {t.admissions.rulesWarning1} <br />
            {t.admissions.rulesWarning2}
          </p>
        </div>
      </div>

      {catalogState.loading && (
        <p
          className="rounded-2xl bg-[var(--md-sys-color-primary-container)] p-4 text-sm text-[var(--md-sys-color-on-primary-container)] animate-pulse"
          role="status"
        >
          {vi
            ? 'Đang đồng bộ dữ liệu điểm chuẩn và ngành đào tạo mới nhất…'
            : 'Syncing the latest admission cutoffs and university program directory…'}
        </p>
      )}
      {!catalogState.loading && catalogState.source !== 'database' && (
        <p
          className="rounded-2xl bg-[var(--cv-amber-container)] p-4 text-sm text-[var(--cv-on-amber-container)]"
          role="status"
        >
          {catalogState.source === 'bundled'
            ? vi
              ? 'Chưa tải được danh mục mới. Đang xem bản lưu tham khảo đóng gói.'
              : 'The live catalog is unavailable. Showing the bundled reference snapshot.'
            : vi
              ? 'Chưa tải được dữ liệu tuyển sinh. Vui lòng thử tải lại trang.'
              : 'Admission data is unavailable. Please reload the page.'}
        </p>
      )}
      {isNativeApp && (
        <p className="cv-admissions-note flex items-start gap-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-4 py-3 text-[13px] leading-relaxed text-[var(--md-sys-color-on-surface)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
          <span>{t.footer.disclaimer}</span>
        </p>
      )}
      <AdmissionsCoverage />

      {viewMode === 'admissions2026' ? (
        <Admission2026Center onOpenChamAi={onAskAiAboutSchool} />
      ) : viewMode === 'programs' ? (
        <UniversityProgramDirectory initialCanonicalMajorId={selectedMajorFilter} />
      ) : (
        <>
          {/* Comparison Floating Bar */}
          {comparisonList.length > 0 && (
            <div className="fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] md:inset-x-auto md:right-6 md:bottom-6 md:max-w-xl z-30 bg-[var(--md-sys-color-ink)] text-white p-3 sm:p-4 rounded-3xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Layers className="w-5 h-5 text-[var(--md-sys-color-primary-container)] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-sm font-bold">
                    {vi
                      ? `Đang chọn ${comparisonList.length}/3 phương án để so sánh`
                      : `Selected ${comparisonList.length}/3 admission options to compare`}
                  </div>
                  <div className="text-xs text-white/70 hidden sm:block">
                    {vi
                      ? 'Đối chiếu điểm chuẩn, phương thức, tổ hợp, học phí và điều kiện phụ.'
                      : 'Compare cutoffs, methods, combinations, tuition, and sub-criteria side by side.'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setComparisonList([])}
                  className="min-h-[44px] rounded-full px-4 text-sm font-semibold text-white ring-1 ring-white/40"
                >
                  {vi ? 'Hủy' : 'Clear'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowComparisonModal(true)}
                  className="min-h-[44px] flex-1 sm:flex-none rounded-full px-5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] font-bold text-sm"
                >
                  {vi ? 'Xem bảng so sánh' : 'Open Comparison'}
                </button>
              </div>
            </div>
          )}

          {/* STANDARDIZED MULTI-GROUP FILTER PANEL */}
          <div className="cv-tonal-card p-4 sm:p-6 space-y-4 min-w-0">
            <div className="hidden md:flex flex-wrap items-center justify-between gap-2 border-b border-[var(--md-sys-color-outline-variant)] pb-3">
              <div className="cv-heading flex items-center gap-2 text-sm">
                <Filter className="w-4 h-4 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
                <span>
                  {vi
                    ? 'Bộ lọc tuyển sinh chuẩn hóa (kết hợp AND giữa các nhóm)'
                    : 'Standardized Admissions Filter (AND across groups)'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <select
                  aria-label={vi ? 'Sắp xếp kết quả' : 'Sort results'}
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as 'default' | 'score_desc' | 'score_asc' | 'name_asc',
                    )
                  }
                  className="min-h-[38px] px-3 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  <option value="default">{vi ? 'Sắp xếp: Mặc định' : 'Sort: Default'}</option>
                  <option value="score_desc">{vi ? 'Điểm: Cao → Thấp' : 'Score: High → Low'}</option>
                  <option value="score_asc">{vi ? 'Điểm: Thấp → Cao' : 'Score: Low → High'}</option>
                  <option value="name_asc">{vi ? 'Tên trường: A → Z' : 'University: A → Z'}</option>
                </select>
                <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  {vi ? (
                    <>
                      Hiển thị <strong>{filteredRecords.length}</strong> /{' '}
                      {ADMISSION_RECORDS.length} bản ghi
                    </>
                  ) : (
                    <>
                      Showing <strong>{filteredRecords.length}</strong> of{' '}
                      {ADMISSION_RECORDS.length} records
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Search bar + Mobile filter drawer button */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>*]:min-w-0">
              <div className="relative sm:col-span-2">
                <Search
                  className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label={t.admissions.searchPlaceholder}
                  value={filters.searchQuery || ''}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
                  }
                  placeholder={
                    vi
                      ? 'Tìm trường, mã (BKA, FTU, 7520201...), ngành, điện/dien/HVAC, tổ hợp…'
                      : 'Search university, code (BKA, 7520201...), major, electrical/HVAC…'
                  }
                  className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-sm"
                />
                {filters.searchQuery && (
                  <button
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({ ...prev, searchQuery: '' }))
                    }
                    aria-label={t.common.reset}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full inline-flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Mobile filter drawer toggle + reset */}
              <div className="md:hidden sm:col-span-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMobileFilters((v) => !v)}
                  aria-expanded={showMobileFilters}
                  aria-controls="admissions-filters-panel"
                  className="cv-btn cv-btn--tonal !min-h-[44px] flex-1 min-w-0"
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{vi ? 'Bộ lọc' : 'Filters'}</span>
                  {activeFilterCount > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold inline-flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${showMobileFilters ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  aria-label={t.admissions.resetFilters}
                  title={t.admissions.resetFilters}
                  className="shrink-0 w-11 h-11 rounded-full inline-flex items-center justify-center border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="md:hidden sm:col-span-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <span>
                  {vi ? (
                    <>
                      Hiển thị <strong>{filteredRecords.length}</strong> /{' '}
                      {ADMISSION_RECORDS.length} bản ghi phù hợp
                    </>
                  ) : (
                    <>
                      Showing <strong>{filteredRecords.length}</strong> of{' '}
                      {ADMISSION_RECORDS.length} matching records
                    </>
                  )}
                </span>
                <select
                  aria-label={vi ? 'Sắp xếp kết quả' : 'Sort results'}
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as 'default' | 'score_desc' | 'score_asc' | 'name_asc',
                    )
                  }
                  className="min-h-[36px] px-2.5 rounded-xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                >
                  <option value="default">{vi ? 'Mặc định' : 'Default'}</option>
                  <option value="score_desc">{vi ? 'Điểm: Cao → Thấp' : 'Score: High → Low'}</option>
                  <option value="score_asc">{vi ? 'Điểm: Thấp → Cao' : 'Score: Low → High'}</option>
                  <option value="name_asc">{vi ? 'Tên trường A → Z' : 'University A → Z'}</option>
                </select>
              </div>

              {/* Year & University in Row 1 on Desktop */}
              <div
                className={`${showMobileFilters ? 'contents' : 'hidden'} md:contents`}
              >
                <div>
                  <select
                    aria-label={vi ? 'Năm tuyển sinh' : 'Admission year'}
                    value={filters.year === 'all' ? 0 : Number(filters.year)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setFilters((prev) => ({
                        ...prev,
                        year: val === 0 ? 'all' : val,
                      }));
                    }}
                    className={SELECT_CLASS}
                  >
                    {ADMISSION_YEARS.map((year) => (
                      <option key={year} value={year}>
                        {vi ? `Năm dữ liệu: ${year}` : `Data year: ${year}`}
                      </option>
                    ))}
                    <option value={0}>
                      {vi
                        ? `Tất cả các năm (${minYear}–${maxYear})`
                        : `All years (${minYear}–${maxYear})`}
                    </option>
                  </select>
                </div>

                <div>
                  <select
                    aria-label={vi ? 'Chọn trường đại học' : 'Select university'}
                    value={filters.universityId || 'all'}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, universityId: e.target.value }))
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="all">
                      {vi
                        ? `Trường: Tất cả (${sortedUniversities.length})`
                        : `University: All (${sortedUniversities.length})`}
                    </option>
                    {groupedUniversities.map((group) => (
                      <optgroup
                        key={group.region}
                        label={`${localizeRegion(group.region, language)} (${group.items.length})`}
                      >
                        {group.items.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.shortName} ({u.institutionCode})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div
              id="admissions-filters-panel"
              className={`${showMobileFilters ? 'block' : 'hidden'} md:block space-y-4`}
            >
              {/* Row 2: Field/Category, Canonical Major, Region, Campus Province, Institution Type, Score Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>*]:min-w-0">
                {/* Field / Major Category */}
                <select
                  aria-label={vi ? 'Khối / Lĩnh vực ngành' : 'Major field'}
                  value={filters.category || 'all'}
                  onChange={(e) => {
                    const nextCategory = e.target.value;
                    const validForNext = getAvailableCanonicalMajorsForCategory(
                      nextCategory,
                      MAJORS_DATA,
                      false,
                    ).map((m) => m.id);
                    setFilters((prev) =>
                      pruneInvalidChildFilters(
                        { ...prev, category: nextCategory },
                        { validMajorIds: validForNext },
                      ),
                    );
                  }}
                  className={SELECT_CLASS}
                >
                  {MAJOR_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {vi ? c.name : c.nameEn || c.name}
                    </option>
                  ))}
                </select>

                {/* Canonical Major (strict ID matching — zero 2-way substring!) */}
                <select
                  aria-label={vi ? 'Ngành chuẩn Bộ GD&ĐT' : 'Canonical MOET major'}
                  value={filters.canonicalMajorId || 'all'}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      canonicalMajorId: e.target.value,
                    }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="all">
                    {vi
                      ? 'Ngành chuẩn: Tất cả ngành'
                      : 'Canonical Major: All Majors'}
                  </option>
                  {availableMajors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {localizeMajorName(m.name, language)}
                      {m.officialCode ? ` (${m.officialCode})` : ''}
                    </option>
                  ))}
                  <option value={UNMAPPED_MAJOR_KEY}>
                    {t.admissions.unmappedMajorBadge}
                  </option>
                </select>

                {/* Institution Ownership Type */}
                <select
                  aria-label={vi ? 'Loại hình trường' : 'Institution type'}
                  value={filters.ownershipType || 'all'}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      ownershipType: e.target.value,
                    }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="all">
                    {vi ? 'Loại hình trường: Tất cả' : 'Institution Type: All'}
                  </option>
                  <option value="Công lập">{t.admissions.typePublic}</option>
                  <option value="Tư thục">{t.admissions.typePrivate}</option>
                  <option value="Quốc tế">{t.admissions.typeInternational}</option>
                </select>

                {/* Region (campus-first) */}
                <select
                  aria-label={vi ? 'Khu vực cơ sở tuyển sinh' : 'Campus region'}
                  value={filters.region || 'all'}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      region: e.target.value,
                      province: 'all',
                    }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="all">
                    {vi ? 'Khu vực cơ sở: Toàn quốc' : 'Campus region: Nationwide'}
                  </option>
                  <option value="Miền Bắc">
                    {vi ? 'Miền Bắc' : 'Northern Vietnam'}
                  </option>
                  <option value="Miền Trung">
                    {vi ? 'Miền Trung' : 'Central Vietnam'}
                  </option>
                  <option value="Miền Nam">
                    {vi ? 'Miền Nam' : 'Southern Vietnam'}
                  </option>
                  {campusLocationMeta.hasUnknownRegion && (
                    <option value={UNKNOWN_LOCATION_KEY}>
                      {vi ? 'Chưa rõ khu vực' : 'Region not specified'}
                    </option>
                  )}
                </select>

                {/* Province / Campus Location */}
                <select
                  aria-label={vi ? 'Tỉnh / Thành phố cơ sở' : 'Campus province / city'}
                  value={filters.province || 'all'}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, province: e.target.value }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="all">
                    {vi
                      ? `Tỉnh / Thành phố: ${
                          !filters.region || filters.region === 'all'
                            ? 'Tất cả'
                            : filters.region === UNKNOWN_LOCATION_KEY
                              ? 'Chưa rõ'
                              : filters.region
                        }`
                      : `Province / City: ${
                          !filters.region || filters.region === 'all'
                            ? 'All'
                            : filters.region === UNKNOWN_LOCATION_KEY
                              ? 'Not specified'
                              : localizeRegion(filters.region, 'en')
                        }`}
                  </option>
                  {campusLocationMeta.provinces.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                  {campusLocationMeta.hasUnknownProvinceInRegion && (
                    <option value={UNKNOWN_LOCATION_KEY}>
                      {t.admissions.unknownLocation}
                    </option>
                  )}
                </select>

                {/* Score Type: Cutoff vs Floor */}
                <select
                  aria-label={vi ? 'Loại điểm' : 'Score type'}
                  value={filters.scoreType || 'all'}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      scoreType: e.target.value as AdmissionScoreType | 'all',
                    }))
                  }
                  className={SELECT_CLASS}
                >
                  <option value="all">
                    {vi
                      ? 'Loại điểm: Tất cả (Điểm chuẩn & Điểm sàn)'
                      : 'Score type: All (Cutoffs & Floor scores)'}
                  </option>
                  <option value="cutoff">{t.admissions.scoreCutoffBadge}</option>
                  <option value="floor">{t.admissions.scoreFloorBadge}</option>
                </select>
              </div>

              {/* Row 3: STRICTLY SEPARATED Exam/Admission Method (Multi-select OR) */}
              <div className="space-y-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface)]">
                    {t.admissions.examMethodLabel}
                  </span>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {vi
                      ? 'Chọn nhiều để lọc HOẶC (tách riêng khỏi tổ hợp môn A00/D01)'
                      : 'Multi-select OR (strictly separated from subject combinations)'}
                  </span>
                </div>
                <div
                  className="cv-chip-scroll cv-chip-scroll--wrap pb-1"
                  role="group"
                  aria-label={t.admissions.examMethodLabel}
                >
                  <button
                    type="button"
                    aria-pressed={(filters.examMethods ?? []).length === 0}
                    onClick={() =>
                      setFilters((prev) => ({ ...prev, examMethods: [] }))
                    }
                    className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                      (filters.examMethods ?? []).length === 0
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                    }`}
                  >
                    {t.admissions.allMethods}
                  </button>
                  {availableExamMethods.map((methodId) => {
                    const meta = getExamMethodMeta(methodId);
                    const active = (filters.examMethods ?? []).includes(methodId);
                    return (
                      <button
                        type="button"
                        key={methodId}
                        aria-pressed={active}
                        onClick={() => handleToggleExamMethod(methodId)}
                        title={vi ? meta.labelVi : meta.labelEn}
                        className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                        }`}
                      >
                        {vi ? meta.shortVi : meta.shortEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 4: STRICTLY SEPARATED Subject Combinations (MOET 3-char codes ONLY — NEVER TSA/HSA!) */}
              <div className="space-y-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface)]">
                    {t.admissions.combinationLabel}
                  </span>
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {vi
                      ? 'Chỉ gồm mã tổ hợp môn chuẩn (A00, A01, D01, K01...) · Chọn nhiều để lọc HOẶC'
                      : 'Standard MOET subject combinations only (A00, A01, D01, K01...) · Multi-select OR'}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div
                    className="cv-chip-scroll cv-chip-scroll--wrap flex-1 pb-1"
                    role="group"
                    aria-label={t.admissions.combinationLabel}
                  >
                    <button
                      type="button"
                      aria-pressed={(filters.subjectCombinations ?? []).length === 0}
                      onClick={() =>
                        setFilters((prev) => ({ ...prev, subjectCombinations: [] }))
                      }
                      className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                        (filters.subjectCombinations ?? []).length === 0
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      {t.admissions.allCombinations}
                    </button>
                    {availableCombinations.slice(0, 12).map((code) => {
                      const active = (filters.subjectCombinations ?? []).includes(code);
                      return (
                        <button
                          type="button"
                          key={code}
                          aria-pressed={active}
                          onClick={() => handleToggleCombination(code)}
                          className={`min-h-[40px] px-3 rounded-full text-xs font-mono font-bold whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                              : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                          }`}
                        >
                          {code}
                        </button>
                      );
                    })}
                  </div>

                  {availableCombinations.length > 12 && (
                    <select
                      aria-label={
                        vi ? 'Thêm mã tổ hợp môn khác' : 'Add another subject combination'
                      }
                      value=""
                      onChange={(e) => {
                        if (e.target.value) handleToggleCombination(e.target.value);
                      }}
                      className="min-h-[44px] px-3 rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] shrink-0"
                    >
                      <option value="">
                        {vi
                          ? `+ Tổ hợp khác (${availableCombinations.length - 12})`
                          : `+ More combos (${availableCombinations.length - 12})`}
                      </option>
                      {availableCombinations.slice(12).map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Row 5: ESTIMATED THPT SCORE FILTER (strictly guarded by isThptComparable!) */}
              <div className="p-4 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="enableScore"
                      checked={Boolean(filters.enableScoreFilter)}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          enableScoreFilter: e.target.checked,
                        }))
                      }
                      className="w-5 h-5 shrink-0 rounded accent-[var(--md-sys-color-primary)]"
                    />
                    <label
                      htmlFor="enableScore"
                      className="text-sm font-bold cursor-pointer min-h-[44px] flex items-center"
                    >
                      {vi
                        ? 'Lọc theo Điểm thi tốt nghiệp THPT dự kiến (Thang 30)'
                        : 'Filter by Estimated High School Exam Score (30-Point Scale)'}
                    </label>
                  </div>

                  {filters.enableScoreFilter && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium">
                        {vi ? 'Mức điểm của bạn:' : 'Your estimated score:'}
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        min="10"
                        max="30"
                        aria-label={vi ? 'Nhập điểm thi THPT dự kiến' : 'Estimated THPT score'}
                        value={estimatedScore}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            estimatedScore: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className="w-20 min-h-[44px] px-2 rounded-xl border border-[var(--md-sys-color-outline)] text-sm font-bold text-center text-[var(--md-sys-color-ink)] bg-white"
                      />
                      <span className="text-xs font-bold">
                        {vi ? 'điểm' : 'pts'}
                      </span>
                    </div>
                  )}
                </div>

                {filters.enableScoreFilter && (
                  <div className="space-y-1.5 pt-1 text-xs">
                    <input
                      type="range"
                      min="15"
                      max="30"
                      step="0.25"
                      aria-label={vi ? 'Thanh chọn điểm THPT dự kiến' : 'Estimated THPT score slider'}
                      value={estimatedScore}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          estimatedScore: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full h-8 accent-[var(--md-sys-color-primary)] cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-xs">
                      <span>15 {vi ? 'điểm' : 'pts'}</span>
                      <span className="font-semibold">
                        {vi
                          ? `Đang chọn: ${estimatedScore} điểm · Chỉ so sánh Điểm trúng tuyển THPT thang 30`
                          : `Selected: ${estimatedScore} pts · 30-pt THPT cutoffs only`}
                      </span>
                      <span>30 {vi ? 'điểm' : 'pts'}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* APPLIED FILTER CHIPS WITH INDIVIDUAL REMOVE + CLEAR ALL */}
            {appliedChips.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]"
                aria-label={t.admissions.appliedFilters}
              >
                {appliedChips.map((chip) => (
                  <span
                    key={chip.id}
                    className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold"
                  >
                    <span className="max-w-[240px] truncate">{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`${vi ? 'Xóa bộ lọc' : 'Remove filter'}: ${chip.label}`}
                      className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-black/10"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[36px] px-3 rounded-full text-xs font-semibold text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-surface-container)] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.admissions.clearAllFilters}</span>
                </button>
              </div>
            )}
          </div>

          {/* RESULTS LIST */}
          <div className="space-y-6">
            {filters.enableScoreFilter && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  <div className="font-bold text-sm flex items-center gap-1.5">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {vi
                        ? `Có thể tham khảo (${categorizedRecords.reachable.length})`
                        : `Within Reach / Target (${categorizedRecords.reachable.length})`}
                    </span>
                  </div>
                  <p className="text-xs mt-1 leading-normal">
                    {vi
                      ? `Điểm chuẩn THPT thang 30 không vượt quá mức điểm dự kiến ${estimatedScore} của bạn.`
                      : `30-point THPT cutoffs at or below your estimated score (${estimatedScore}).`}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)]">
                  <div className="font-bold text-sm flex items-center gap-1.5">
                    <AlertTriangle
                      className="w-4 h-4 text-[var(--cv-amber)]"
                      aria-hidden="true"
                    />
                    <span>
                      {vi
                        ? `Cần cân nhắc & Nỗ lực thêm (${categorizedRecords.consider.length})`
                        : `Reach / Ambitious Options (${categorizedRecords.consider.length})`}
                    </span>
                  </div>
                  <p className="text-xs mt-1 leading-normal">
                    {vi
                      ? 'Điểm chuẩn lịch sử cao hơn mức dự kiến; cần có phương án dự phòng. Điểm sàn, HSA/TSA và thang điểm khác đã được loại tự động.'
                      : 'Historical cutoffs exceed your estimate; keep backup options. Floor scores, HSA/TSA, and non-30 scales are automatically excluded.'}
                  </p>
                </div>
              </div>
            )}

            {/* RESULTS CARD LIST (MOBILE) & TABLE (DESKTOP) */}
            <div className="cv-surface-card overflow-hidden">
              {/* Mobile / tablet card list */}
              <div className="md:hidden p-3 space-y-3">
                {filteredRecords.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                      {otherYearsCount > 0
                        ? vi
                          ? `Không có bản ghi năm ${filters.year} cho bộ lọc này, nhưng có ${otherYearsCount} bản ghi ở các năm khác.`
                          : `No ${filters.year} records match these filters, but ${otherYearsCount} records exist in other years.`
                        : vi
                          ? 'Không tìm thấy bản ghi tuyển sinh nào khớp bộ lọc hiện tại.'
                          : 'No admission records match your current filters.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {otherYearsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setFilters((p) => ({ ...p, year: 'all' }))}
                          className="cv-btn cv-btn--filled !min-h-[44px]"
                        >
                          <span>
                            {vi
                              ? `Xem tất cả các năm (${otherYearsCount})`
                              : `View all years (${otherYearsCount})`}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="cv-btn cv-btn--tonal !min-h-[44px]"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>{t.admissions.clearAllFilters}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  visibleRecords.map((rawRec) => {
                    const rec = localizeAdmissionRecord(rawRec, language);
                    const rawUni = uniById.get(rawRec.universityId);
                    const uni = rawUni ? localizeUniversity(rawUni, language) : undefined;
                    const campusLoc = admissionCampus(rawRec, rawUni);
                    const scoreMeta = getScoreMetadata(rawRec, language);
                    const methodMeta = getExamMethodMeta(classifyAdmissionMethod(rawRec));
                    const validCombos = extractSubjectCombinations(rawRec);
                    const majorMapping = mapAdmissionRecordToCanonicalMajor(rawRec);
                    const isSaved = profile.savedAdmissions.includes(rec.id);
                    const isCompared = comparisonList.includes(rec.id);

                    return (
                      <article
                        key={rec.id}
                        className={`cv-surface-card min-w-0 p-4 space-y-3 ${isCompared ? '!bg-[var(--cv-amber-container)]' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="cv-heading text-base break-words">
                                {rec.universityName}
                              </span>
                              {uni?.institutionCode && (
                                <span className="text-xs font-mono font-bold bg-[var(--md-sys-color-surface-container)] px-1.5 py-0.5 rounded">
                                  {uni.institutionCode}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>
                                {rec.campus?.trim()
                                  ? rec.campus
                                  : campusLoc.province || t.admissions.unknownLocation}
                              </span>
                              {uni?.ownershipType && (
                                <>
                                  <span>•</span>
                                  <span className="font-semibold">{uni.ownershipType}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div
                            className={`shrink-0 rounded-2xl px-3 py-2 text-center ${
                              scoreMeta.scoreType === 'floor'
                                ? 'bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)]'
                                : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                            }`}
                          >
                            <div className="cv-font-display text-xl font-bold leading-none">
                              {rec.cutoffScore}
                            </div>
                            <div className="mt-1 text-[11px] font-semibold">
                              {scoreMeta.scoreType === 'floor'
                                ? vi
                                  ? 'Điểm sàn'
                                  : 'Floor'
                                : vi
                                  ? 'Điểm chuẩn'
                                  : 'Cutoff'}
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="font-bold text-[var(--md-sys-color-primary)] break-words">
                            {rec.majorName}
                          </div>
                          <div className="text-xs font-mono text-[var(--md-sys-color-on-surface-variant)]">
                            {vi ? 'Mã:' : 'Code:'} {rec.admissionCode || rec.majorCode} ·{' '}
                            {rec.year}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-xs">
                          <span className="rounded-full bg-[var(--md-sys-color-surface-container)] px-2.5 py-1 font-semibold">
                            {vi ? methodMeta.shortVi : methodMeta.shortEn}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 font-semibold ${
                              scoreMeta.isUnknownScale
                                ? 'bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)]'
                                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                            }`}
                          >
                            {scoreMeta.scaleLabel}
                          </span>
                          {validCombos.length > 0 && (
                            <span className="rounded-full bg-[var(--md-sys-color-surface-container)] px-2.5 py-1 font-mono font-semibold">
                              {validCombos.slice(0, 4).join(', ')}
                              {validCombos.length > 4
                                ? ` +${validCombos.length - 4}`
                                : ''}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-1 font-semibold ${
                              scoreMeta.isVerifiedOfficial
                                ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                                : 'bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)]'
                            }`}
                          >
                            {scoreMeta.sourceLabel}
                          </span>
                          {!majorMapping.canonicalMajorId && (
                            <span className="rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-1 font-medium text-[var(--md-sys-color-on-surface-variant)]">
                              {t.admissions.unmappedMajorBadge}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2">
                          {rec.programName || rec.program} · {rec.method}
                          {rec.calculationFormula ? ` · ${rec.calculationFormula}` : ''}
                          {rec.tuitionInfo || rec.tuition
                            ? ` · ${rec.tuitionInfo || rec.tuition}`
                            : ''}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleSaveAdmission(rec.id)}
                            aria-pressed={isSaved}
                            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold ${
                              isSaved
                                ? 'bg-[var(--md-sys-color-primary)] text-white'
                                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                            }`}
                          >
                            <Bookmark className="w-4 h-4 fill-current" aria-hidden="true" />
                            <span>
                              {isSaved
                                ? vi
                                  ? 'Đã lưu'
                                  : 'Saved'
                                : vi
                                  ? 'Lưu'
                                  : 'Save'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleComparison(rec.id)}
                            aria-pressed={isCompared}
                            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold ${
                              isCompared
                                ? 'bg-[var(--cv-amber)] text-white'
                                : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]'
                            }`}
                          >
                            <Layers className="w-4 h-4" aria-hidden="true" />
                            <span>{vi ? 'So sánh' : 'Compare'}</span>
                          </button>
                          <a
                            href={rec.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1 px-2 text-sm font-semibold text-[var(--md-sys-color-primary)] underline underline-offset-2"
                            title={rec.sourceDocument}
                          >
                            <span>{vi ? 'Nguồn' : 'Source'}</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                          {onAskAiAboutSchool && (
                            <button
                              type="button"
                              onClick={() =>
                                onAskAiAboutSchool(
                                  vi
                                    ? `Hãy giải thích chi tiết về cơ hội việc làm và chương trình đào tạo ngành ${rec.majorName} tại ${rec.universityName}?`
                                    : `Please explain the curriculum and career opportunities for ${rec.majorName} at ${rec.universityName}.`,
                                )
                              }
                              className="cv-btn cv-btn--tonal !min-h-[44px] !px-4 !text-[13px]"
                            >
                              <Sparkles className="w-4 h-4" aria-hidden="true" />
                              <span>{vi ? 'Hỏi Lumi' : 'Ask Lumi'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-ink)] border-b border-[var(--md-sys-color-outline-variant)] font-bold uppercase tracking-wider text-[11px]">
                      <th className="p-3.5 whitespace-nowrap">
                        {vi ? 'Chọn / Lưu' : 'Compare / Save'}
                      </th>
                      <th className="p-3.5 min-w-[200px]">
                        {vi ? 'Trường / Cơ sở' : 'University / Campus'}
                      </th>
                      <th className="p-3.5 min-w-[190px]">
                        {vi ? 'Ngành & Mã xét tuyển' : 'Major & Code'}
                      </th>
                      <th className="p-3.5 whitespace-nowrap">
                        {vi ? 'Năm' : 'Year'}
                      </th>
                      <th className="p-3.5 min-w-[150px]">
                        {vi ? 'Phương thức / Kỳ thi' : 'Exam Method'}
                      </th>
                      <th className="p-3.5 min-w-[140px]">
                        {vi ? 'Tổ hợp môn' : 'Combinations'}
                      </th>
                      <th className="p-3.5 whitespace-nowrap text-teal-800 font-extrabold">
                        {vi ? 'Điểm & Loại' : 'Score & Type'}
                      </th>
                      <th className="p-3.5 min-w-[145px]">
                        {vi ? 'Thang & Cách tính' : 'Scale & Formula'}
                      </th>
                      <th className="p-3.5 min-w-[155px]">
                        {vi ? 'Học phí & Tiêu chí phụ' : 'Tuition & Sub-criteria'}
                      </th>
                      <th className="p-3.5 whitespace-nowrap">
                        {vi ? 'Nguồn & Trợ lý' : 'Source & AI'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {filteredRecords.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="p-8 text-center space-y-3">
                          <div className="text-slate-500">
                            {otherYearsCount > 0
                              ? vi
                                ? `Không có bản ghi năm ${filters.year} cho bộ lọc này, nhưng có ${otherYearsCount} bản ghi ở các năm khác.`
                                : `No ${filters.year} records match these filters, but ${otherYearsCount} records exist in other years.`
                              : vi
                                ? 'Không tìm thấy dữ liệu nào phù hợp với bộ lọc hiện tại.'
                                : 'No admission records match your current filters.'}
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            {otherYearsCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setFilters((p) => ({ ...p, year: 'all' }))}
                                className="cv-btn cv-btn--filled !min-h-[44px]"
                              >
                                <span>
                                  {vi
                                    ? `Xem tất cả các năm (${otherYearsCount})`
                                    : `View all years (${otherYearsCount})`}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleResetFilters}
                              className="cv-btn cv-btn--tonal !min-h-[44px]"
                            >
                              <RotateCcw className="w-4 h-4" aria-hidden="true" />
                              <span>{t.admissions.clearAllFilters}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      visibleRecords.map((rawRec) => {
                        const rec = localizeAdmissionRecord(rawRec, language);
                        const rawUni = uniById.get(rawRec.universityId);
                        const uni = rawUni
                          ? localizeUniversity(rawUni, language)
                          : undefined;
                        const campusLoc = admissionCampus(rawRec, rawUni);
                        const scoreMeta = getScoreMetadata(rawRec, language);
                        const methodMeta = getExamMethodMeta(
                          classifyAdmissionMethod(rawRec),
                        );
                        const validCombos = extractSubjectCombinations(rawRec);
                        const majorMapping = mapAdmissionRecordToCanonicalMajor(rawRec);
                        const isSaved = profile.savedAdmissions.includes(rec.id);
                        const isCompared = comparisonList.includes(rec.id);

                        return (
                          <tr
                            key={rec.id}
                            className={`hover:bg-teal-50/40 transition-colors ${
                              isCompared ? 'bg-amber-50/70' : ''
                            }`}
                          >
                            <td className="p-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleComparison(rec.id)}
                                  aria-pressed={isCompared}
                                  className={`p-2 rounded-lg text-xs font-semibold border transition-all ${
                                    isCompared
                                      ? 'bg-amber-500 text-slate-950 border-amber-600'
                                      : 'bg-white text-slate-600 hover:bg-slate-100 border-slate-200'
                                  }`}
                                  title={
                                    vi ? 'Thêm vào so sánh' : 'Add to comparison'
                                  }
                                >
                                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSaveAdmission(rec.id)}
                                  aria-pressed={isSaved}
                                  className={`p-2 rounded-lg text-xs transition-colors ${
                                    isSaved
                                      ? 'text-teal-700 bg-teal-100'
                                      : 'text-slate-400 hover:text-slate-600 bg-slate-50'
                                  }`}
                                  title={
                                    isSaved
                                      ? vi
                                        ? 'Đã lưu'
                                        : 'Saved'
                                      : vi
                                        ? 'Lưu lại'
                                        : 'Save'
                                  }
                                >
                                  <Bookmark
                                    className="w-3.5 h-3.5 fill-current"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </td>

                            <td className="p-3.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-slate-900 leading-snug">
                                  {rec.universityName}
                                </span>
                                {uni?.institutionCode && (
                                  <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                    {uni.institutionCode}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <MapPin
                                  className="w-3 h-3 text-slate-400 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {rec.campus?.trim()
                                    ? rec.campus
                                    : campusLoc.province ||
                                      t.admissions.unknownLocation}
                                </span>
                                {uni?.ownershipType && (
                                  <>
                                    <span>•</span>
                                    <span className="font-semibold text-slate-600">
                                      {uni.ownershipType}
                                    </span>
                                  </>
                                )}
                              </div>
                            </td>

                            <td className="p-3.5">
                              <div className="font-bold text-teal-800 leading-snug">
                                {rec.majorName}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                {vi ? 'Mã:' : 'Code:'}{' '}
                                {rec.admissionCode || rec.majorCode}
                                {rec.programName || rec.program
                                  ? ` · ${rec.programName || rec.program}`
                                  : ''}
                              </div>
                              {!majorMapping.canonicalMajorId && (
                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                                  {t.admissions.unmappedMajorBadge}
                                </span>
                              )}
                            </td>

                            <td className="p-3.5 whitespace-nowrap">
                              <span className="font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-900 border border-teal-200 text-xs">
                                {rec.year}
                              </span>
                            </td>

                            <td className="p-3.5 text-slate-700">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 font-semibold text-[11px] mb-1">
                                {vi ? methodMeta.shortVi : methodMeta.shortEn}
                              </span>
                              <div className="text-[11px] text-slate-500 leading-snug">
                                {rec.method}
                              </div>
                            </td>

                            <td className="p-3.5 font-medium text-slate-800">
                              {validCombos.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {validCombos.map((c) => (
                                    <span
                                      key={c}
                                      className="px-1.5 py-0.5 rounded bg-slate-100 font-mono font-bold text-[11px] text-slate-800"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-500">
                                  {rec.subjectCombination ||
                                    (vi ? 'Theo phương thức' : 'Per method')}
                                </span>
                              )}
                            </td>

                            <td className="p-3.5 whitespace-nowrap">
                              <span
                                className={`font-black text-sm ${
                                  scoreMeta.scoreType === 'floor'
                                    ? 'text-amber-700'
                                    : 'text-teal-700'
                                }`}
                              >
                                {rec.cutoffScore}
                              </span>
                              <span
                                className={`block text-[10px] font-semibold mt-0.5 ${
                                  scoreMeta.scoreType === 'floor'
                                    ? 'text-amber-700'
                                    : 'text-teal-700'
                                }`}
                              >
                                {scoreMeta.scoreTypeLabel}
                              </span>
                            </td>

                            <td className="p-3.5 text-slate-600">
                              <div
                                className={`font-semibold ${
                                  scoreMeta.isUnknownScale
                                    ? 'text-amber-700'
                                    : 'text-slate-800'
                                }`}
                              >
                                {scoreMeta.scaleLabel}
                              </div>
                              <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                                {rec.calculationFormula}
                              </div>
                            </td>

                            <td className="p-3.5 text-slate-600">
                              <div className="text-[11px] text-slate-700 font-medium">
                                {rec.tuitionInfo || rec.tuition}
                              </div>
                              {rec.subCriteria && (
                                <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                                  <strong>{vi ? 'Phụ:' : 'Sub:'}</strong>{' '}
                                  {rec.subCriteria}
                                </div>
                              )}
                            </td>

                            <td className="p-3.5 whitespace-nowrap space-y-1">
                              <div>
                                <a
                                  href={rec.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900 underline"
                                  title={rec.sourceDocument}
                                >
                                  <span>{scoreMeta.sourceLabel} ↗</span>
                                </a>
                                <div className="text-[10px] text-slate-400">
                                  {vi ? 'Đối chiếu:' : 'Reviewed:'} {rec.verifiedDate}
                                </div>
                              </div>

                              {onAskAiAboutSchool && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAskAiAboutSchool(
                                      vi
                                        ? `Hãy giải thích chi tiết về cơ hội việc làm và chương trình đào tạo ngành ${rec.majorName} tại ${rec.universityName}?`
                                        : `Please explain the curriculum and career opportunities for ${rec.majorName} at ${rec.universityName}.`,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-200"
                                >
                                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                                  <span>{vi ? 'Hỏi Lumi' : 'Ask Lumi'}</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {filteredRecords.length > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--md-sys-color-outline-variant)] p-4 text-sm">
                  <span>
                    {vi ? 'Trang' : 'Page'} {resultPage + 1} / {resultPages} ·{' '}
                    {filteredRecords.length} {vi ? 'kết quả' : 'results'}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={resultPage === 0}
                      onClick={() => setResultsPage(resultPage - 1)}
                      className="cv-btn cv-btn--outlined !min-h-[44px] !px-5 disabled:opacity-40"
                    >
                      {vi ? 'Trước' : 'Previous'}
                    </button>
                    <button
                      type="button"
                      disabled={resultPage + 1 === resultPages}
                      onClick={() => setResultsPage(resultPage + 1)}
                      className="cv-btn cv-btn--tonal !min-h-[44px] !px-5 disabled:opacity-40"
                    >
                      {vi ? 'Sau' : 'Next'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* COMPARISON MODAL */}
      {showComparisonModal && (
        <div
          className="fixed inset-0 z-50 bg-[rgb(11_60_93/0.55)] backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
          onClick={() => setShowComparisonModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              vi
                ? 'Bảng so sánh phương án tuyển sinh'
                : 'Side-by-Side Admissions Comparison'
            }
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--md-sys-color-surface)] rounded-t-[28px] sm:rounded-[28px] max-w-5xl w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden p-5 sm:p-8 pb-[calc(16px+env(safe-area-inset-bottom))] space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="min-w-0">
                <h3 className="cv-heading text-lg sm:text-xl flex items-start gap-2">
                  <Layers
                    className="w-5 h-5 shrink-0 mt-0.5 text-[var(--md-sys-color-primary)]"
                    aria-hidden="true"
                  />
                  <span>
                    {vi
                      ? 'Bảng so sánh phương án tuyển sinh (Tối đa 3 trường/ngành)'
                      : 'Side-by-Side Admissions Comparison (Up to 3 Majors/Universities)'}
                  </span>
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
                  {vi
                    ? 'Đối chiếu khách quan từ cơ sở dữ liệu đã xác minh; không so sánh trực tiếp điểm của các thang điểm hoặc phương thức khác nhau.'
                    : 'Objective comparison from verified data; never compare scores across different scales or methods directly.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowComparisonModal(false)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)]"
                aria-label={vi ? 'Đóng bảng so sánh' : 'Close Comparison'}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {comparisonList.map((id) => {
                const rawRec = ADMISSION_RECORDS.find((r) => r.id === id);
                if (!rawRec) return null;
                const rec = localizeAdmissionRecord(rawRec, language);
                const rawUni = UNIVERSITIES_DATA.find(
                  (u) => u.id === rawRec.universityId,
                );
                const uni = rawUni ? localizeUniversity(rawUni, language) : undefined;
                const campusLoc = admissionCampus(rawRec, rawUni);
                const scoreMeta = getScoreMetadata(rawRec, language);
                const methodMeta = getExamMethodMeta(classifyAdmissionMethod(rawRec));

                return (
                  <div
                    key={rec.id}
                    className="cv-tonal-card min-w-0 p-4 space-y-4 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="cv-heading text-base break-words">
                        {rec.majorName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleComparison(rec.id)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--md-sys-color-on-surface-variant)]"
                        aria-label={vi ? 'Xóa khỏi so sánh' : 'Remove from comparison'}
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="font-bold text-[var(--md-sys-color-ink)]">
                        {rec.universityName}
                      </div>
                      <div className="text-[var(--md-sys-color-on-surface-variant)] text-xs">
                        {campusLoc.province || t.admissions.unknownLocation}
                        {uni?.ownershipType ? ` • ${uni.ownershipType}` : ''}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-[var(--md-sys-color-outline-variant)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">
                          {scoreMeta.scoreTypeLabel} ({rec.year}):
                        </span>
                        <span className="cv-font-display font-bold text-xl text-[var(--md-sys-color-primary)]">
                          {rec.cutoffScore}
                        </span>
                      </div>
                      <div className="text-xs">
                        <strong>{vi ? 'Phương thức:' : 'Method:'}</strong>{' '}
                        {vi ? methodMeta.shortVi : methodMeta.shortEn}
                      </div>
                      <div className="text-xs">
                        <strong>{vi ? 'Thang điểm:' : 'Scale:'}</strong>{' '}
                        {scoreMeta.scaleLabel}
                      </div>
                      <div className="text-xs">
                        <strong>{vi ? 'Tổ hợp:' : 'Combinations:'}</strong>{' '}
                        {rec.subjectCombination}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-bold text-[var(--md-sys-color-ink)]">
                        {vi ? 'Học phí:' : 'Tuition:'}
                      </div>
                      <p className="leading-normal break-words">
                        {rec.tuitionInfo || rec.tuition}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <div className="font-bold text-[var(--md-sys-color-ink)]">
                        {vi ? 'Điều kiện phụ:' : 'Sub-criteria:'}
                      </div>
                      <p className="leading-normal break-words">
                        {rec.subCriteria || (vi ? 'Không áp dụng' : 'Not applicable')}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between">
                      <a
                        href={rec.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1 text-[var(--md-sys-color-primary)] font-semibold underline underline-offset-2"
                      >
                        <span>{scoreMeta.sourceLabel}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-[var(--md-sys-color-outline-variant)]">
              <button
                type="button"
                onClick={() => setShowComparisonModal(false)}
                className="cv-btn cv-btn--filled w-full sm:w-auto"
              >
                {vi ? 'Đóng bảng so sánh' : 'Close Comparison'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
