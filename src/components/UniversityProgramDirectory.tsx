import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ExternalLink,
  Filter,
  GraduationCap,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { UniversityProgram } from '../types/index.ts';
import {
  ADMISSION_COVERAGE,
  UNIVERSITY_PROGRAMS,
  UNIVERSITIES_DATA,
} from '../data/admissions.ts';
import {
  MAJOR_CATEGORIES,
  MAJORS_DATA,
  getCanonicalMajorById,
} from '../data/majors.ts';
import {
  mapProgramToCanonicalMajor,
  summarizeProgramMapping,
} from '../data/programMajorMap.ts';
import {
  ADMISSION_YEARS,
  UNMAPPED_MAJOR_KEY,
  UNKNOWN_LOCATION_KEY,
  filterUniversityPrograms,
  getAvailableCanonicalMajorsForCategory,
  pruneInvalidChildFilters,
  resolveProgramCampusLocation,
  type ProgramFilterState,
} from '../utils/admissionData.ts';
import { useCatalogVersion } from '../utils/catalog.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import { localizeMajorName, localizeOwnership, localizeRegion } from '../utils/i18nData.ts';

const CONTROL_CLASS =
  'min-h-[48px] w-full rounded-2xl border border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)] px-3.5 text-sm font-medium text-[var(--md-sys-color-on-surface)]';

const PAGE_SIZE = 12;

const PROGRAM_KINDS: Array<{
  id: UniversityProgram['kind'];
  labelVi: string;
  labelEn: string;
}> = [
  { id: 'program', labelVi: 'Ngành / Chương trình', labelEn: 'Program / Major' },
  { id: 'group', labelVi: 'Nhóm ngành tuyển sinh', labelEn: 'Admission Group' },
  { id: 'specialization', labelVi: 'Chuyên ngành', labelEn: 'Specialization' },
];

export interface UniversityProgramDirectoryProps {
  initialCanonicalMajorId?: string | null;
}

export function UniversityProgramDirectory({
  initialCanonicalMajorId = null,
}: UniversityProgramDirectoryProps = {}) {
  const { t, language } = useLanguage();
  const catalogVersion = useCatalogVersion();
  const vi = language === 'vi';

  const [filters, setFilters] = useState<ProgramFilterState>({
    year: 'all',
    universityId: 'all',
    category: 'all',
    canonicalMajorId: initialCanonicalMajorId || 'all',
    ownershipType: 'all',
    region: 'all',
    province: 'all',
    kinds: [],
    searchQuery: '',
  });
  const [page, setPage] = useState(0);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const deferredSearchQuery = useDeferredValue(filters.searchQuery || '');

  // Sync external canonical major filter if passed
  useEffect(() => {
    if (!initialCanonicalMajorId) return;
    const major = getCanonicalMajorById(initialCanonicalMajorId);
    setFilters((prev) => ({
      ...prev,
      category: major ? major.category : 'all',
      canonicalMajorId: major ? major.id : 'all',
    }));
  }, [initialCanonicalMajorId]);

  // Dynamic years present in UNIVERSITY_PROGRAMS
  const availableYears = useMemo(() => {
    const years = Array.from(new Set(UNIVERSITY_PROGRAMS.map((p) => p.year))).sort(
      (a, b) => b - a,
    );
    return years;
  }, [catalogVersion]);

  const uniById = useMemo(
    () => new Map(UNIVERSITIES_DATA.map((u) => [u.id, u])),
    [catalogVersion],
  );

  // Dynamic campus provinces strictly from program.campus filtered by selected region (never blindly guessing HQ)
  const campusProvinceMeta = useMemo(() => {
    const provinces = new Set<string>();
    let hasUnknownRegion = false;
    let hasUnknownProvinceInRegion = false;
    for (const p of UNIVERSITY_PROGRAMS) {
      const loc = resolveProgramCampusLocation(p);
      if (loc.isUnknown) {
        hasUnknownRegion = true;
      }
      const matchesRegion =
        !filters.region ||
        filters.region === 'all' ||
        (filters.region === UNKNOWN_LOCATION_KEY
          ? loc.isUnknown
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
  }, [filters.region, catalogVersion]);

  // Dynamic canonical majors filtered by selected category
  const availableMajors = useMemo(
    () => getAvailableCanonicalMajorsForCategory(filters.category, MAJORS_DATA, false),
    [filters.category, catalogVersion],
  );

  // Dynamic university list filtered by active region/province & grouped by region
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

  // Auto-prune invalid child filters when parent group or catalog changes
  useEffect(() => {
    setFilters((prev) => {
      const pruned = pruneInvalidChildFilters(prev, {
        validMajorIds: availableMajors.map((m) => m.id),
        validProvinces: campusProvinceMeta.provinces,
        validUniversityIds: sortedUniversities.map((u) => u.id),
      });
      if (
        pruned.canonicalMajorId === prev.canonicalMajorId &&
        pruned.province === prev.province &&
        pruned.universityId === prev.universityId
      ) {
        return prev;
      }
      return pruned;
    });
  }, [availableMajors, campusProvinceMeta.provinces, sortedUniversities, catalogVersion]);

  // Reset pagination whenever any filter or catalog version changes
  useEffect(() => {
    setPage(0);
  }, [filters, catalogVersion]);

  const mappingSummary = useMemo(
    () => summarizeProgramMapping(UNIVERSITY_PROGRAMS),
    [catalogVersion],
  );

  const rows = useMemo(() => {
    return filterUniversityPrograms(UNIVERSITY_PROGRAMS, UNIVERSITIES_DATA, {
      ...filters,
      searchQuery: deferredSearchQuery,
    }).sort(
      (a, b) =>
        a.universityId.localeCompare(b.universityId) ||
        a.name.localeCompare(b.name, 'vi'),
    );
  }, [filters, deferredSearchQuery, catalogVersion]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const visibleRows = rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  const handleToggleKind = (kind: UniversityProgram['kind']) => {
    setFilters((prev) => {
      const current = prev.kinds ?? [];
      const next = current.includes(kind)
        ? current.filter((item) => item !== kind)
        : [...current, kind];
      return { ...prev, kinds: next };
    });
  };

  const handleReset = () => {
    setFilters({
      year: 'all',
      universityId: 'all',
      category: 'all',
      canonicalMajorId: 'all',
      ownershipType: 'all',
      region: 'all',
      province: 'all',
      kinds: [],
      searchQuery: '',
    });
    setPage(0);
  };

  const appliedChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];

    if (filters.searchQuery?.trim()) {
      chips.push({
        id: 'search',
        label: `${vi ? 'Tìm' : 'Search'}: "${filters.searchQuery.trim()}"`,
        onRemove: () => setFilters((p) => ({ ...p, searchQuery: '' })),
      });
    }
    if (filters.year && filters.year !== 'all') {
      chips.push({
        id: 'year',
        label: `${vi ? 'Năm' : 'Year'}: ${filters.year}`,
        onRemove: () => setFilters((p) => ({ ...p, year: 'all' })),
      });
    }
    if (filters.universityId && filters.universityId !== 'all') {
      const uni = UNIVERSITIES_DATA.find((u) => u.id === filters.universityId);
      chips.push({
        id: 'uni',
        label: `${vi ? 'Trường' : 'University'}: ${uni?.shortName || filters.universityId}`,
        onRemove: () => setFilters((p) => ({ ...p, universityId: 'all' })),
      });
    }
    if (filters.category && filters.category !== 'all') {
      const cat = MAJOR_CATEGORIES.find((c) => c.id === filters.category);
      chips.push({
        id: 'cat',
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
        label: `${vi ? 'Ngành chuẩn' : 'Canonical major'}: ${majorLabel}`,
        onRemove: () => setFilters((p) => ({ ...p, canonicalMajorId: 'all' })),
      });
    }
    if (filters.ownershipType && filters.ownershipType !== 'all') {
      chips.push({
        id: 'type',
        label: `${vi ? 'Loại hình' : 'Type'}: ${localizeOwnership(filters.ownershipType, language)}`,
        onRemove: () => setFilters((p) => ({ ...p, ownershipType: 'all' })),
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
        label: `${vi ? 'Cơ sở' : 'Location'}: ${
          filters.province === UNKNOWN_LOCATION_KEY
            ? t.admissions.unknownLocation
            : filters.province
        }`,
        onRemove: () => setFilters((p) => ({ ...p, province: 'all' })),
      });
    }
    for (const kind of filters.kinds ?? []) {
      const meta = PROGRAM_KINDS.find((k) => k.id === kind);
      chips.push({
        id: `kind:${kind}`,
        label: `${vi ? 'Loại mục' : 'Item type'}: ${vi ? meta?.labelVi : meta?.labelEn}`,
        onRemove: () => handleToggleKind(kind),
      });
    }
    return chips;
  }, [filters, vi, language, t]);

  const activeFilterCount = appliedChips.filter((c) => c.id !== 'search').length;

  const kindLabel = (kind: UniversityProgram['kind']) => {
    const found = PROGRAM_KINDS.find((item) => item.id === kind);
    return found ? (vi ? found.labelVi : found.labelEn) : kind;
  };

  return (
    <section className="cv-surface-card p-4 sm:p-6 space-y-4 md:space-y-5 min-w-0">
      <div className="space-y-1.5">
        <h2 className="cv-heading text-lg sm:text-xl flex items-center gap-2">
          <GraduationCap
            className="w-5 h-5 shrink-0 text-[var(--md-sys-color-primary)]"
            aria-hidden="true"
          />
          <span>
            {vi
              ? 'Danh mục ngành, nhóm ngành & chương trình đào tạo'
              : 'Majors, Admission Groups & Study Programs'}
          </span>
        </h2>
        <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 md:line-clamp-none">
          {vi
            ? `${UNIVERSITY_PROGRAMS.length} mục công bố của ${UNIVERSITIES_DATA.length} trường (${mappingSummary.mapped} mục đã ánh xạ ngành chuẩn Bộ GD&ĐT, ${mappingSummary.unmapped} mục nhóm ngành / chuyên biệt / quốc tế giữ nguyên tên gốc).`
            : `${UNIVERSITY_PROGRAMS.length} published entries across ${UNIVERSITIES_DATA.length} universities (${mappingSummary.mapped} mapped to official MOET canonical majors, ${mappingSummary.unmapped} multi-major / pilot / international entries kept with original titles).`}
        </p>
      </div>

      {/* Search bar + Mobile filter drawer button */}
      <div className="space-y-3">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)]"
          />
          <input
            type="search"
            aria-label={vi ? 'Tìm ngành, chương trình đào tạo' : 'Search study programs'}
            value={filters.searchQuery || ''}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))
            }
            placeholder={
              vi
                ? 'Tìm tên ngành, mã xét tuyển, điện / dien / HVAC, 7520201, tên trường…'
                : 'Search program name, code, electrical/HVAC, 7520201, university…'
            }
            className={`${CONTROL_CLASS} pl-10 pr-11`}
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
              aria-label={t.common.reset}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full inline-flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Mobile collapsible filter toggle */}
        <div className="md:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            aria-expanded={showMobileFilters}
            aria-controls="program-directory-filters"
            className="cv-btn cv-btn--tonal !min-h-[44px] flex-1 min-w-0"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{vi ? 'Bộ lọc danh mục' : 'Directory filters'}</span>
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
          {appliedChips.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              aria-label={t.admissions.clearAllFilters}
              className="shrink-0 w-11 h-11 rounded-full inline-flex items-center justify-center border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Filter Controls Grid */}
        <div
          id="program-directory-filters"
          className={`${showMobileFilters ? 'block' : 'hidden'} md:block space-y-3`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* University */}
            <select
              aria-label={vi ? 'Lọc theo trường đại học' : 'Filter by university'}
              value={filters.universityId || 'all'}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, universityId: e.target.value }))
              }
              className={CONTROL_CLASS}
            >
              <option value="all">
                {vi
                  ? `Tất cả ${sortedUniversities.length} trường`
                  : `All ${sortedUniversities.length} universities`}
              </option>
              {groupedUniversities.map((group) => (
                <optgroup
                  key={group.region}
                  label={`${localizeRegion(group.region, language)} (${group.items.length})`}
                >
                  {group.items.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.officialName} ({u.institutionCode})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            {/* Field / Category */}
            <select
              aria-label={vi ? 'Lọc theo khối ngành' : 'Filter by major field'}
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
              className={CONTROL_CLASS}
            >
              {MAJOR_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {vi ? c.name : c.nameEn || c.name}
                </option>
              ))}
            </select>

            {/* Canonical Major by ID */}
            <select
              aria-label={vi ? 'Lọc theo ngành chuẩn' : 'Filter by canonical major'}
              value={filters.canonicalMajorId || 'all'}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, canonicalMajorId: e.target.value }))
              }
              className={CONTROL_CLASS}
            >
              <option value="all">
                {vi
                  ? 'Ngành chuẩn: Tất cả (gồm mục chưa ánh xạ)'
                  : 'Canonical major: All (including unmapped)'}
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

            {/* Institution Type */}
            <select
              aria-label={vi ? 'Lọc theo loại hình trường' : 'Filter by institution type'}
              value={filters.ownershipType || 'all'}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, ownershipType: e.target.value }))
              }
              className={CONTROL_CLASS}
            >
              <option value="all">
                {vi ? 'Loại hình trường: Tất cả' : 'Institution type: All'}
              </option>
              <option value="Công lập">{t.admissions.typePublic}</option>
              <option value="Tư thục">{t.admissions.typePrivate}</option>
              <option value="Quốc tế">{t.admissions.typeInternational}</option>
            </select>

            {/* Region (narrows campus provinces & universities) */}
            <select
              aria-label={vi ? 'Lọc theo khu vực cơ sở' : 'Filter by campus region'}
              value={filters.region || 'all'}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  region: e.target.value,
                  province: 'all',
                }))
              }
              className={CONTROL_CLASS}
            >
              <option value="all">
                {vi ? 'Khu vực cơ sở: Toàn quốc' : 'Campus region: Nationwide'}
              </option>
              <option value="Miền Bắc">{vi ? 'Miền Bắc' : 'Northern Vietnam'}</option>
              <option value="Miền Trung">{vi ? 'Miền Trung' : 'Central Vietnam'}</option>
              <option value="Miền Nam">{vi ? 'Miền Nam' : 'Southern Vietnam'}</option>
              {campusProvinceMeta.hasUnknownRegion && (
                <option value={UNKNOWN_LOCATION_KEY}>
                  {vi ? 'Chưa rõ khu vực / Nhiều cơ sở' : 'Unspecified / Multi-campus'}
                </option>
              )}
            </select>

            {/* Campus Location (only real campus data; missing explicitly labeled Chưa rõ) */}
            <select
              aria-label={vi ? 'Lọc theo cơ sở / địa điểm' : 'Filter by campus location'}
              value={filters.province || 'all'}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, province: e.target.value }))
              }
              className={CONTROL_CLASS}
            >
              <option value="all">
                {vi ? 'Cơ sở / Địa điểm: Tất cả' : 'Campus location: All'}
              </option>
              {campusProvinceMeta.provinces.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
              {campusProvinceMeta.hasUnknownProvinceInRegion && (
                <option value={UNKNOWN_LOCATION_KEY}>
                  {vi ? 'Chưa rõ cơ sở / Nhiều cơ sở' : 'Not specified / Multi-campus'}
                </option>
              )}
            </select>

            {/* Year selector when years exist */}
            {availableYears.length > 0 && (
              <select
                aria-label={vi ? 'Lọc theo năm công bố' : 'Filter by catalog year'}
                value={filters.year === 'all' || !filters.year ? 'all' : String(filters.year)}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    year: e.target.value === 'all' ? 'all' : Number(e.target.value),
                  }))
                }
                className={CONTROL_CLASS}
              >
                <option value="all">
                  {vi
                    ? `Năm công bố: Tất cả (${availableYears.join(', ')})`
                    : `Catalog year: All (${availableYears.join(', ')})`}
                </option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {vi ? `Năm ${y}` : `Year ${y}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Item / Program Kind Multi-Select (OR within group) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{vi ? 'Loại mục:' : 'Item type:'}</span>
            </span>
            {PROGRAM_KINDS.map((kind) => {
              const active = (filters.kinds ?? []).includes(kind.id);
              return (
                <button
                  key={kind.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleToggleKind(kind.id)}
                  className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  {vi ? kind.labelVi : kind.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Applied Filter Chips + Clear All */}
      {appliedChips.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--md-sys-color-outline-variant)]"
          aria-label={t.admissions.appliedFilters}
        >
          {appliedChips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold"
            >
              <span className="max-w-[220px] truncate">{chip.label}</span>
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
            onClick={handleReset}
            className="min-h-[36px] px-3 rounded-full text-xs font-semibold text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-surface-container)] inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.admissions.clearAllFilters}</span>
          </button>
        </div>
      )}

      {filters.universityId === 'rmit-vn' && (
        <p className="rounded-2xl bg-[var(--md-sys-color-primary-container)] p-4 text-sm leading-relaxed text-[var(--md-sys-color-on-primary-container)]">
          {vi
            ? 'RMIT xét điều kiện học thuật và tiếng Anh của từng chương trình. Không có một mức điểm chuẩn THPT chung để so sánh với các trường khác.'
            : 'RMIT applies program-specific academic and English requirements. A single shared THPT cutoff does not apply.'}
        </p>
      )}

      <p className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
        <strong>{rows.length}</strong> / {UNIVERSITY_PROGRAMS.length}{' '}
        {vi
          ? 'mục phù hợp. Danh mục không đồng nghĩa với việc đang còn chỉ tiêu tuyển sinh.'
          : 'matching entries. A listed program does not imply that places are currently available.'}
      </p>

      {/* Program Cards Grid */}
      {visibleRows.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleRows.map((p) => {
            const uni = uniById.get(p.universityId);
            const mapping = mapProgramToCanonicalMajor(p);
            const canonicalMajor = mapping.canonicalMajorId
              ? getCanonicalMajorById(mapping.canonicalMajorId)
              : undefined;
            const campusLoc = resolveProgramCampusLocation(p);

            return (
              <article key={p.id} className="cv-tonal-card min-w-0 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
                    {uni?.shortName}
                    {uni?.ownershipType
                      ? ` · ${localizeOwnership(uni.ownershipType, language)}`
                      : ''}
                  </p>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-[11px] font-semibold">
                    {kindLabel(p.kind)}
                  </span>
                </div>

                <h3 className="cv-heading text-base break-words line-clamp-2 md:line-clamp-none">
                  {p.name}
                </h3>

                {p.parentName && (
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] break-words line-clamp-1 md:line-clamp-none">
                    {p.parentName}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  {p.admissionCode && (
                    <span className="font-mono font-semibold text-[var(--md-sys-color-on-surface)]">
                      {p.admissionCode}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>
                      {p.campus?.trim()
                        ? p.campus
                        : campusLoc.province || t.admissions.unknownLocation}
                    </span>
                  </span>
                </div>

                {/* Canonical Major Mapping Status */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {canonicalMajor ? (
                    <span
                      title={mapping.reason}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-[11px] font-semibold"
                    >
                      {localizeMajorName(canonicalMajor.name, language)}
                      {canonicalMajor.officialCode ? ` · ${canonicalMajor.officialCode}` : ''}
                    </span>
                  ) : (
                    <span
                      title={mapping.reason}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--cv-amber-container)] text-[var(--cv-on-amber-container)] text-[11px] font-semibold"
                    >
                      {t.admissions.unmappedMajorBadge}
                    </span>
                  )}
                </div>

                <a
                  href={p.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-primary)] underline underline-offset-2"
                >
                  {p.isVerifiedOfficial
                    ? vi
                      ? 'Nguồn của trường'
                      : 'University source'
                    : vi
                      ? 'Nguồn tổng hợp · chưa đối chiếu chính thức'
                      : 'Reference · official check pending'}
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
            {vi
              ? 'Không có mục ngành hoặc chương trình nào khớp bộ lọc hiện tại.'
              : 'No matching programs for your current filters.'}
          </p>
          {appliedChips.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="cv-btn cv-btn--tonal !min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{t.admissions.clearAllFilters}</span>
            </button>
          )}
        </div>
      )}

      {rows.length > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-3 text-sm pt-2">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            className="cv-btn cv-btn--outlined !min-h-[44px] !px-5 disabled:opacity-40"
          >
            {vi ? 'Trang trước' : 'Previous'}
          </button>
          <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
            {currentPage + 1} / {pages}
          </span>
          <button
            type="button"
            disabled={currentPage + 1 >= pages}
            onClick={() => setPage(currentPage + 1)}
            className="cv-btn cv-btn--tonal !min-h-[44px] !px-5 disabled:opacity-40"
          >
            {vi ? 'Trang sau' : 'Next'}
          </button>
        </div>
      )}
    </section>
  );
}

export function AdmissionsCoverage() {
  const { language } = useLanguage();
  const catalogVersion = useCatalogVersion();
  const vi = language === 'vi';
  const uniById = useMemo(
    () => new Map(UNIVERSITIES_DATA.map((u) => [u.id, u])),
    [catalogVersion],
  );
  if (!ADMISSION_COVERAGE.length) return null;
  return (
    <details className="cv-surface-card min-w-0 p-4 text-sm">
      <summary className="flex min-h-[44px] cursor-pointer items-center font-bold text-[var(--md-sys-color-ink)]">
        {vi
          ? `Phạm vi cập nhật & nguồn dữ liệu (${ADMISSION_COVERAGE.length} trường)`
          : `Coverage & data sources (${ADMISSION_COVERAGE.length} universities)`}
      </summary>
      <p className="mt-3 text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
        {vi
          ? 'Số dưới đây là bản ghi theo năm, phương thức và tổ hợp, không phải số ngành duy nhất. Nguồn tổng hợp được giữ riêng với dữ liệu đã đối chiếu văn bản của trường. Bản ghi chưa rõ thang điểm hoặc điểm sàn không được dùng cho bộ lọc điểm THPT dự kiến.'
          : 'Counts represent year/method/combination records, not unique majors. References are distinguished from university-verified records. Records with an unconfirmed scale or floor scores are excluded from the estimated THPT score filter.'}
      </p>
      <div className="mt-3 max-h-[400px] max-w-full overflow-auto rounded-xl border border-[var(--md-sys-color-outline-variant)]">
        <table className="w-full min-w-[420px] text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--md-sys-color-surface)]">
            <tr className="border-b border-[var(--md-sys-color-outline-variant)]">
              <th className="p-2">{vi ? 'Trường' : 'University'}</th>
              {ADMISSION_YEARS.map((y) => (
                <th key={y} className="p-2">
                  {y}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ADMISSION_COVERAGE.map((c) => {
              const uni = uniById.get(c.universityId);
              return (
                <tr
                  key={c.id}
                  className="border-b border-[var(--md-sys-color-outline-variant)]"
                >
                  <th className="p-2 font-medium">
                    {uni?.shortName || c.universityId}
                  </th>
                  {ADMISSION_YEARS.map((y) => {
                    const entry = c.years.find((e) => e.year === y);
                    return (
                      <td key={y} className="p-2">
                        {entry?.status === 'criteria_based' ? (
                          vi ? (
                            'Điều kiện riêng'
                          ) : (
                            'Program requirements'
                          )
                        ) : entry?.status === 'not_published' ? (
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            {vi ? 'Chưa công bố' : 'Not published'}
                          </span>
                        ) : (
                          <>
                            {entry?.records ?? 0}
                            <span className="block text-[var(--md-sys-color-on-surface-variant)]">
                              {entry?.referenceRecords
                                ? vi
                                  ? `${entry.referenceRecords} từ nguồn tổng hợp`
                                  : `${entry.referenceRecords} from references`
                                : vi
                                  ? 'Nguồn của trường'
                                  : 'University source'}
                            </span>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
