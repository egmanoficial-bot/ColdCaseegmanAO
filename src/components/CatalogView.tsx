import React, { useState, useMemo, useRef, useEffect } from 'react';
import { CASE_CATEGORIES, ColdCaseItem } from '../types/case';
import {
  Search,
  FileSearch,
  CheckCheck,
  Bookmark,
  MapPin,
  Globe2,
  FolderOpen,
  Filter,
  Calendar,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  List,
  ShieldCheck,
  RotateCcw,
  Check,
  Layers,
  Gauge
} from 'lucide-react';
import { useVisitorMarks } from '../services/visitorProgress';
import { isCasePubliclyVisible } from '../utils/schedule';
import {
  ARCHIVE_VIEW_MODES,
  ArchiveViewMode,
  ArchiveFolderGridView,
  ArchiveCarouselView,
  ArchiveHoverListView,
  ArchiveModernGridView,
  ArchiveMagazineGridView,
  ArchiveImmersiveGridView,
  ArchiveCompactListView
} from './ArchiveViewModes';
import { getCategoryStyle, getCaseVictims, getDifficultyCardStyle, normalizeCaseCategory } from '../utils/caseStyles';
import { CurrencySelector } from './CurrencyControls';
import { useCurrency } from '../context/CurrencyContext';
import { CURRENCY_MAP, isFreeCasePrice } from '../utils/currency';
import { analyticsService } from '../services/analyticsService';

const ARCHIVE_DRAWER_IMG = '/assets/aistudio/archive_folders_drawer.jpg';
const VIEW_MODE_STORAGE_KEY = 'coldcase_archive_view_mode_v2';

const DIFFICULTY_LEVEL_MAP: Record<string, 1 | 2 | 3 | 4> = {
  'Fácil': 1,
  'Intermédio': 2,
  'Normal': 2,
  'Difícil': 3,
  'Pericial': 3,
  'Extremo': 4
};

function isValidArchiveViewMode(value: string | null): value is ArchiveViewMode {
  return Boolean(value && ARCHIVE_VIEW_MODES.some((mode) => mode.id === value));
}

interface DropdownOption {
  value: string;
  label: string;
  count?: number;
  colorDot?: string;
}

interface FilterDropdownProps {
  icon: React.ReactNode;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  alignRight?: boolean;
  isActiveFilter?: boolean;
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({
  icon,
  value,
  options,
  onChange,
  ariaLabel,
  alignRight = false,
  isActiveFilter = false
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const currentOption = options.find((opt) => opt.value === value) || options[0];

  return (
    <div ref={containerRef} className="relative min-w-0 lg:flex-auto">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`h-[46px] w-full flex items-center justify-between gap-2 rounded-lg border px-3 lg:px-2.5 xl:px-3 text-xs xl:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          open
            ? 'bg-[#13141B] border-red-600/80 text-white'
            : isActiveFilter
            ? 'bg-[#111218] border-red-700/70 text-[#F2EFE9] hover:border-red-600'
            : 'bg-[#0C0D12] border-stone-800/95 text-[#F2EFE9] hover:bg-[#12131A] hover:border-stone-700'
        }`}
      >
        <span className="flex items-center gap-2 lg:gap-1.5 xl:gap-2 min-w-0">
          {currentOption?.colorDot ? (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
              style={{ backgroundColor: currentOption.colorDot }}
              aria-hidden="true"
            />
          ) : (
            <span className="text-stone-300 shrink-0 flex items-center">{icon}</span>
          )}
          <span className="truncate">{currentOption?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-red-400' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full mt-1.5 z-50 min-w-full w-max max-w-[260px] rounded-lg bg-[#0E0F14] border border-stone-800 shadow-[0_16px_40px_rgba(0,0,0,0.82)] py-1.5 max-h-72 overflow-y-auto ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs xl:text-[13px] flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-red-950/45 text-white font-semibold'
                      : 'text-stone-300 hover:bg-[#171922] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-red-500 opacity-100' : 'opacity-0'
                      }`}
                    />
                    {opt.colorDot && (
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                        style={{ backgroundColor: opt.colorDot }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {typeof opt.count === 'number' && (
                    <span className="text-[11px] font-mono text-stone-500 shrink-0 tabular-nums">
                      {opt.count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const BASE_CATEGORIES: string[] = [...CASE_CATEGORIES];

interface CatalogViewProps {
  cases: ColdCaseItem[];
  onSelectCase: (caseId: string) => void;
  initialFreeOnly?: boolean;
  onFreeOnlySynced?: () => void;
}

function extractCaseYears(c: ColdCaseItem): string[] {
  const years = new Set<string>();
  const createdYear = new Date(c.createdAt).getFullYear();
  if (!Number.isNaN(createdYear) && createdYear >= 2000 && createdYear <= 2100) {
    years.add(String(createdYear));
  }
  const matches = (c.crimeDate || '').match(/\b(19\d{2}|20\d{2})\b/g);
  if (matches) {
    matches.forEach((y) => years.add(y));
  }
  return Array.from(years);
}

type ArchiveSortOption =
  | 'recent'
  | 'oldest'
  | 'case-asc'
  | 'case-desc'
  | 'price-asc'
  | 'price-desc'
  | 'difficulty-desc'
  | 'difficulty-asc'
  | 'rating';

function compareCaseNumbers(aNumStr: string, bNumStr: string): number {
  const aMatch = (aNumStr || '').match(/\d+/);
  const bMatch = (bNumStr || '').match(/\d+/);
  if (aMatch && bMatch) {
    const diff = Number(aMatch[0]) - Number(bMatch[0]);
    if (diff !== 0) return diff;
  } else if (aMatch) {
    return -1;
  } else if (bMatch) {
    return 1;
  }
  return (aNumStr || '').localeCompare(bNumStr || '', 'pt', {
    numeric: true,
    sensitivity: 'base'
  });
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  cases,
  onSelectCase,
  initialFreeOnly = false,
  onFreeOnlySynced
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('all');
  const [selectedMarkFilter, setSelectedMarkFilter] = useState<'all' | 'unplayed' | 'wishlist' | 'played'>('all');
  const [onlyFreeCases, setOnlyFreeCases] = useState<boolean>(initialFreeOnly);
  const [sortBy, setSortBy] = useState<ArchiveSortOption>('recent');

  useEffect(() => {
    if (initialFreeOnly) {
      setOnlyFreeCases(true);
      setCurrentPage(1);
      onFreeOnlySynced?.();
    }
  }, [initialFreeOnly, onFreeOnlySynced]);
  const [viewMode, setViewMode] = useState<ArchiveViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (isValidArchiveViewMode(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'folder-grid';
  });
  const [currentPage, setCurrentPage] = useState<number>(1);
  const gridTopRef = useRef<HTMLDivElement>(null);
  const modeStripRef = useRef<HTMLDivElement>(null);

  const { marks, toggleMark, playedCount, wishlistCount } = useVisitorMarks();
  const { currency } = useCurrency();
  const activeCurrencyMeta = CURRENCY_MAP[currency];

  const handleViewModeChange = (nextMode: ArchiveViewMode) => {
    setViewMode(nextMode);
    setCurrentPage(1);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage access errors
    }
  };

  const scrollModeStrip = (direction: 'left' | 'right') => {
    if (!modeStripRef.current) return;
    modeStripRef.current.scrollBy({
      left: direction === 'left' ? -240 : 240,
      behavior: 'smooth'
    });
  };

  const publishedCases = useMemo(() => {
    return cases.filter((c) => isCasePubliclyVisible(c));
  }, [cases]);

  const freeCasesCount = useMemo(
    () => publishedCases.filter((c) => isFreeCasePrice(c.priceKz)).length,
    [publishedCases]
  );

  const availableCategories = useMemo(() => {
    const set = new Set<string>(BASE_CATEGORIES);
    publishedCases.forEach((c) => {
      if (c.category) set.add(normalizeCaseCategory(c.category));
    });
    return Array.from(set);
  }, [publishedCases]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    publishedCases.forEach((c) => {
      extractCaseYears(c).forEach((y) => set.add(y));
    });
    return Array.from(set).sort((a, b) => Number(b) - Number(a));
  }, [publishedCases]);

  const regionCounts = useMemo(() => {
    const angola = publishedCases.filter((c) =>
      (c.countryRegion || '').toLowerCase().includes('angola')
    ).length;
    return {
      all: publishedCases.length,
      angola,
      international: publishedCases.length - angola
    };
  }, [publishedCases]);

  const availableRegions = useMemo(() => {
    const map = new Map<string, number>();
    publishedCases.forEach((c) => {
      const reg = (c.countryRegion || '').trim();
      if (!reg) return;
      const lower = reg.toLowerCase();
      if (lower === 'angola' || lower === 'internacional') return;
      map.set(reg, (map.get(reg) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [publishedCases]);

  const compactCategoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    publishedCases.forEach((c) => {
      const normCat = normalizeCaseCategory(c.category);
      counts.set(normCat, (counts.get(normCat) || 0) + 1);
    });
    return availableCategories.map((cat) => ({
      value: cat,
      label: cat,
      count: counts.get(cat) || 0,
      color: getCategoryStyle(cat).color
    }));
  }, [availableCategories, publishedCases]);

  const categoryOptions = useMemo<DropdownOption[]>(() => {
    return [
      { value: 'all', label: 'Todos os Casos', count: publishedCases.length },
      ...compactCategoryOptions.map((item) => ({
        value: item.value,
        label: item.label,
        count: item.count,
        colorDot: item.color
      }))
    ];
  }, [compactCategoryOptions, publishedCases.length]);

  const regionOptions = useMemo<DropdownOption[]>(() => {
    return [
      { value: 'all', label: 'Todas as Regiões', count: regionCounts.all },
      { value: 'angola', label: 'Angola', count: regionCounts.angola },
      { value: 'internacional', label: 'Internacional', count: regionCounts.international },
      ...availableRegions.map((reg) => ({
        value: `region:${reg.name}`,
        label: reg.name,
        count: reg.count
      }))
    ];
  }, [regionCounts, availableRegions]);

  const dateOptions = useMemo<DropdownOption[]>(() => {
    const currentYear = String(new Date().getFullYear());
    return [
      { value: 'all', label: 'Todas as Datas' },
      { value: 'last-30', label: 'Últimos 30 dias' },
      { value: 'last-90', label: 'Últimos 3 meses' },
      { value: 'this-year', label: `Este ano (${currentYear})` },
      ...availableYears.map((yr) => ({
        value: `year:${yr}`,
        label: `Ano ${yr}`
      }))
    ];
  }, [availableYears]);

  const difficultyOptions = useMemo<DropdownOption[]>(() => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
    publishedCases.forEach((c) => {
      const level = getDifficultyCardStyle(c.difficulty).level;
      counts[level] = (counts[level] || 0) + 1;
    });
    return [
      { value: 'all', label: 'Todas as Dificuldades', count: publishedCases.length },
      { value: 'Fácil', label: 'Fácil', count: counts[1], colorDot: '#15803D' },
      { value: 'Intermédio', label: 'Intermédio (Normal)', count: counts[2], colorDot: '#F59E0B' },
      { value: 'Difícil', label: 'Difícil', count: counts[3], colorDot: '#DC2626' },
      { value: 'Extremo', label: 'Extremo', count: counts[4], colorDot: '#7E22CE' }
    ];
  }, [publishedCases]);

  const sortOptions = useMemo<DropdownOption[]>(
    () => [
      { value: 'recent', label: 'Mais Recentes' },
      { value: 'oldest', label: 'Mais Antigos' },
      { value: 'case-asc', label: 'N.º do Caso (Crescente)' },
      { value: 'case-desc', label: 'N.º do Caso (Decrescente)' },
      { value: 'difficulty-desc', label: 'Mais Difíceis Primeiro' },
      { value: 'difficulty-asc', label: 'Mais Fáceis Primeiro' },
      { value: 'price-asc', label: `Menor Preço (${activeCurrencyMeta.symbol})` },
      { value: 'price-desc', label: `Maior Preço (${activeCurrencyMeta.symbol})` },
      { value: 'rating', label: 'Mais Bem Avaliados' }
    ],
    [activeCurrencyMeta.symbol]
  );

  const filteredCases = useMemo(() => {
    const nowMs = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
    const currentYearStr = String(new Date().getFullYear());

    return publishedCases
      .filter((c) => {
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const searchableFields = [
            c.title,
            c.subtitle,
            c.caseNumber,
            ...getCaseVictims(c).flatMap((v) => [
              v.name,
              v.occupation,
              v.location,
              v.circumstances,
              v.crimeDate
            ]),
            c.shortSummary,
            c.fullDescription,
            c.location,
            c.countryRegion,
            c.category,
            c.crimeDate,
            c.difficulty,
            getDifficultyCardStyle(c.difficulty).level === 2 ? 'normal' : ''
          ];
          const matches = searchableFields.some((field) =>
            (field || '').toLowerCase().includes(q)
          );
          if (!matches) {
            return false;
          }
        }

        if (selectedRegion !== 'all') {
          const countryLower = (c.countryRegion || '').trim().toLowerCase();
          const isAngola = countryLower.includes('angola');
          if (selectedRegion === 'angola' && !isAngola) return false;
          if (selectedRegion === 'internacional' && isAngola) return false;
          if (selectedRegion.startsWith('region:')) {
            const targetRegion = selectedRegion.slice('region:'.length).toLowerCase();
            if (countryLower !== targetRegion) return false;
          }
        }

        if (selectedCategory !== 'all' && normalizeCaseCategory(c.category) !== selectedCategory) {
          return false;
        }

        if (selectedDifficulty !== 'all') {
          const targetLevel = DIFFICULTY_LEVEL_MAP[selectedDifficulty];
          if (targetLevel && getDifficultyCardStyle(c.difficulty).level !== targetLevel) {
            return false;
          }
        }

        if (selectedDateFilter !== 'all') {
          if (selectedDateFilter === 'last-30') {
            const createdMs = new Date(c.createdAt).getTime();
            if (Number.isNaN(createdMs) || nowMs - createdMs > thirtyDaysMs) {
              return false;
            }
          } else if (selectedDateFilter === 'last-90') {
            const createdMs = new Date(c.createdAt).getTime();
            if (Number.isNaN(createdMs) || nowMs - createdMs > ninetyDaysMs) {
              return false;
            }
          } else if (selectedDateFilter === 'this-year') {
            const caseYears = extractCaseYears(c);
            if (!caseYears.includes(currentYearStr)) {
              return false;
            }
          } else if (selectedDateFilter.startsWith('year:')) {
            const targetYear = selectedDateFilter.slice('year:'.length);
            const caseYears = extractCaseYears(c);
            if (!caseYears.includes(targetYear)) {
              return false;
            }
          }
        }

        if (selectedMarkFilter !== 'all') {
          const mark = marks[c.id];
          if (selectedMarkFilter === 'played' && mark !== 'played') return false;
          if (selectedMarkFilter === 'wishlist' && mark !== 'wishlist') return false;
          if (selectedMarkFilter === 'unplayed' && mark === 'played') return false;
        }

        if (onlyFreeCases && !isFreeCasePrice(c.priceKz)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortBy === 'case-asc') {
          const cmp = compareCaseNumbers(a.caseNumber, b.caseNumber);
          if (cmp !== 0) return cmp;
        }
        if (sortBy === 'case-desc') {
          const cmp = compareCaseNumbers(b.caseNumber, a.caseNumber);
          if (cmp !== 0) return cmp;
        }
        if (sortBy === 'difficulty-desc') {
          const levelDiff =
            getDifficultyCardStyle(b.difficulty).level -
            getDifficultyCardStyle(a.difficulty).level;
          if (levelDiff !== 0) return levelDiff;
        }
        if (sortBy === 'difficulty-asc') {
          const levelDiff =
            getDifficultyCardStyle(a.difficulty).level -
            getDifficultyCardStyle(b.difficulty).level;
          if (levelDiff !== 0) return levelDiff;
        }
        if (sortBy === 'price-asc') {
          return a.priceKz - b.priceKz;
        }
        if (sortBy === 'price-desc') {
          return b.priceKz - a.priceKz;
        }
        if (sortBy === 'rating') {
          const ratingDiff = (b.ratingAverage || 0) - (a.ratingAverage || 0);
          if (ratingDiff !== 0) return ratingDiff;
          const countDiff = (b.ratingCount || 0) - (a.ratingCount || 0);
          if (countDiff !== 0) return countDiff;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [
    publishedCases,
    searchQuery,
    selectedCategory,
    selectedDifficulty,
    selectedRegion,
    selectedDateFilter,
    selectedMarkFilter,
    onlyFreeCases,
    marks,
    sortBy
  ]);

  const angolaCasesAll = useMemo(
    () => filteredCases.filter((c) => (c.countryRegion || '').toLowerCase().includes('angola')),
    [filteredCases]
  );
  const internationalCasesAll = useMemo(
    () => filteredCases.filter((c) => !(c.countryRegion || '').toLowerCase().includes('angola')),
    [filteredCases]
  );

  const showDualSections =
    selectedRegion === 'all' &&
    sortBy === 'recent' &&
    angolaCasesAll.length > 0 &&
    internationalCasesAll.length > 0;

  const orderedCases = useMemo(() => {
    if (showDualSections) {
      return [...angolaCasesAll, ...internationalCasesAll];
    }
    return filteredCases;
  }, [showDualSections, angolaCasesAll, internationalCasesAll, filteredCases]);

  const pageSize = useMemo(() => {
    if (viewMode === 'carousel') return Math.max(1, orderedCases.length);
    if (viewMode === 'magazine-grid' || viewMode === 'immersive-grid') return 8;
    if (viewMode === 'compact-list') return 10;
    return 6;
  }, [viewMode, orderedCases.length]);

  const totalPages = Math.max(1, Math.ceil(orderedCases.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedCases = orderedCases.slice(startIndex, startIndex + pageSize);

  const pageAngolaCases = useMemo(
    () => paginatedCases.filter((c) => (c.countryRegion || '').toLowerCase().includes('angola')),
    [paginatedCases]
  );
  const pageInternationalCases = useMemo(
    () => paginatedCases.filter((c) => !(c.countryRegion || '').toLowerCase().includes('angola')),
    [paginatedCases]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'all' ||
    selectedDifficulty !== 'all' ||
    selectedRegion !== 'all' ||
    selectedDateFilter !== 'all' ||
    selectedMarkFilter !== 'all' ||
    onlyFreeCases ||
    sortBy !== 'recent';

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedDifficulty('all');
    setSelectedRegion('all');
    setSelectedDateFilter('all');
    setSelectedMarkFilter('all');
    setOnlyFreeCases(false);
    setSortBy('recent');
    setCurrentPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput);
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    setCurrentPage(clamped);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const newCasesAlertUrl = `https://wa.me/244942957433?text=${encodeURIComponent(
    'Olá! Quero ser avisado no WhatsApp sempre que sair um novo dossiê criminal da COLD CASE.'
  )}`;

  const showingFrom = orderedCases.length === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + pageSize, orderedCases.length);
  const activeViewMeta =
    ARCHIVE_VIEW_MODES.find((mode) => mode.id === viewMode) || ARCHIVE_VIEW_MODES[0];

  const handleSelectCaseCard = (caseId: string) => {
    analyticsService.trackClick('catalog_case_card');
    onSelectCase(caseId);
  };

  const renderGridCases = (items: ColdCaseItem[]) => {
    if (viewMode === 'folder-grid') {
      return (
        <ArchiveFolderGridView
          cases={items}
          onSelectCase={handleSelectCaseCard}
          marks={marks}
          onToggleMark={toggleMark}
        />
      );
    }
    if (viewMode === 'magazine-grid') {
      return (
        <ArchiveMagazineGridView
          cases={items}
          onSelectCase={handleSelectCaseCard}
          marks={marks}
          onToggleMark={toggleMark}
        />
      );
    }
    if (viewMode === 'immersive-grid') {
      return (
        <ArchiveImmersiveGridView
          cases={items}
          onSelectCase={handleSelectCaseCard}
          marks={marks}
          onToggleMark={toggleMark}
        />
      );
    }
    return (
      <ArchiveModernGridView
        cases={items}
        onSelectCase={handleSelectCaseCard}
        marks={marks}
        onToggleMark={toggleMark}
      />
    );
  };

  return (
    <div className="pb-16 bg-[#08080B]">
      {/* SECÇÃO PRINCIPAL + BARRA HORIZONTAL DE PESQUISA E FILTROS */}
      <section className="relative z-20 border-b border-stone-800/80 bg-[#070709]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
          <img
            src={ARCHIVE_DRAWER_IMG}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-65 sm:opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070709] via-[#070709]/85 to-[#070709]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080B] via-[#08080B]/35 to-[#070709]/65" />
        </div>

        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-14 pt-14 sm:pt-20 lg:pt-24 pb-9 sm:pb-12 space-y-9">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="flex items-start gap-4 sm:gap-5 max-w-2xl">
              <div className="shrink-0 pt-1">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-red-950/55 border border-red-700/45 flex items-center justify-center shadow-[0_8px_24px_rgba(185,28,28,0.22)]">
                  <FolderOpen className="w-8 h-8 sm:w-9 sm:h-9 text-red-500" />
                </div>
              </div>

              <div className="space-y-2.5">
                <h1 className="text-3xl sm:text-5xl font-cinzel font-black tracking-tight uppercase leading-none text-[#F2EFE9]">
                  ARQUIV<span className="text-red-500">OS</span>
                </h1>
                <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl">
                  Nem todos os mistérios foram resolvidos. Explore os nossos arquivos, examine as evidências e descubra a verdade por trás de cada caso.
                </p>
              </div>
            </div>

            {/* Frase de Destaque + Seletor Visível de Moeda à Direita */}
            <div className="lg:text-right shrink-0 space-y-3.5">
              <p className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] tracking-tight">
                Investigue, Descubra,{' '}
                <span className="relative inline-block text-red-500 italic font-black">
                  Resolva.
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 12"
                    className="w-full h-2.5 text-red-600 mt-0.5"
                    fill="none"
                  >
                    <path
                      d="M3 8.5C36 2.5 82 2 117 6.5"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center lg:justify-end gap-2">
                <CurrencySelector />
              </div>
            </div>
          </div>

          {/* Barra Horizontal Única de Pesquisa e Filtros */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col lg:flex-row lg:items-center gap-2.5 lg:gap-1.5 xl:gap-2.5 w-full"
          >
            {/* 1. Campo de Pesquisa (~28% em desktop) + 2. Botão Pesquisar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:gap-1.5 xl:gap-2 lg:contents">
              <div className="relative flex-1 lg:flex-none lg:w-[25%] xl:w-[28%] min-w-0">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchInput(val);
                    setSearchQuery(val);
                    setCurrentPage(1);
                  }}
                  placeholder="Pesquisar por nome do caso, local ou vítima..."
                  aria-label="Pesquisar por nome do caso, local ou vítima"
                  className="w-full h-[46px] bg-[#121318]/95 backdrop-blur-sm border border-stone-800/95 rounded-lg pl-10 pr-4 text-xs xl:text-[13px] text-stone-200 placeholder-stone-400 focus:outline-none focus:border-stone-600 transition-colors"
                />
              </div>

              <button
                type="submit"
                className="h-[46px] px-5 lg:px-3.5 xl:px-5 rounded-lg bg-red-700 hover:bg-red-600 active:bg-red-800 text-white text-xs xl:text-[13px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_rgba(185,28,28,0.28)]"
              >
                Pesquisar
              </button>
            </div>

            {/* 3, 4, 5, 6, 7. Cinco Botões de Filtro Independentes na mesma linha em computadores */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-1 lg:items-center gap-2.5 lg:gap-1.5 xl:gap-2 min-w-0">
              <FilterDropdown
                icon={<Filter className="w-3.5 h-3.5" />}
                value={selectedCategory}
                options={categoryOptions}
                onChange={(val) => {
                  setSelectedCategory(val);
                  setCurrentPage(1);
                }}
                ariaLabel="Filtrar por categoria de crime"
                isActiveFilter={selectedCategory !== 'all'}
              />

              <FilterDropdown
                icon={<Gauge className="w-3.5 h-3.5" />}
                value={selectedDifficulty}
                options={difficultyOptions}
                onChange={(val) => {
                  setSelectedDifficulty(val);
                  setCurrentPage(1);
                }}
                ariaLabel="Filtrar por nível de dificuldade"
                isActiveFilter={selectedDifficulty !== 'all'}
              />

              <FilterDropdown
                icon={<MapPin className="w-3.5 h-3.5" />}
                value={selectedRegion}
                options={regionOptions}
                onChange={(val) => {
                  setSelectedRegion(val);
                  setCurrentPage(1);
                }}
                ariaLabel="Filtrar por região"
                isActiveFilter={selectedRegion !== 'all'}
              />

              <FilterDropdown
                icon={<Calendar className="w-3.5 h-3.5" />}
                value={selectedDateFilter}
                options={dateOptions}
                onChange={(val) => {
                  setSelectedDateFilter(val);
                  setCurrentPage(1);
                }}
                ariaLabel="Filtrar por data"
                isActiveFilter={selectedDateFilter !== 'all'}
              />

              <FilterDropdown
                icon={<ArrowUpDown className="w-3.5 h-3.5" />}
                value={sortBy}
                options={sortOptions}
                onChange={(val) => {
                  setSortBy(val as ArchiveSortOption);
                  setCurrentPage(1);
                }}
                ariaLabel="Ordenar casos"
                alignRight
                isActiveFilter={sortBy !== 'recent'}
              />
            </div>
          </form>
        </div>
      </section>

      <div ref={gridTopRef} className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 pt-6 space-y-6">
        {/* Marcadores locais no navegador + Limpar Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-stone-500 text-[11px] font-bold uppercase tracking-wider">
              O seu registo:
            </span>
            <button
              onClick={() => {
                setSelectedMarkFilter('all');
                setCurrentPage(1);
              }}
              type="button"
              className={`px-3 py-1.5 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                selectedMarkFilter === 'all'
                  ? 'border-stone-500 text-[#F2EFE9] bg-[#14151B] font-bold'
                  : 'border-stone-800 text-stone-400 hover:text-[#F2EFE9]'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => {
                setSelectedMarkFilter('unplayed');
                setCurrentPage(1);
              }}
              type="button"
              className={`px-3 py-1.5 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                selectedMarkFilter === 'unplayed'
                  ? 'border-red-600 text-red-300 bg-red-950/35 font-bold'
                  : 'border-stone-800 text-stone-400 hover:text-[#F2EFE9]'
              }`}
            >
              Ainda por jogar
            </button>
            <button
              onClick={() => {
                setSelectedMarkFilter('wishlist');
                setCurrentPage(1);
              }}
              type="button"
              className={`px-3 py-1.5 rounded-md border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                selectedMarkFilter === 'wishlist'
                  ? 'border-red-500 text-red-300 bg-red-950/35 font-bold'
                  : 'border-stone-800 text-stone-400 hover:text-red-300'
              }`}
            >
              <Bookmark className="w-3 h-3" />
              <span>Quero Jogar ({wishlistCount})</span>
            </button>
            <button
              onClick={() => {
                setSelectedMarkFilter('played');
                setCurrentPage(1);
              }}
              type="button"
              className={`px-3 py-1.5 rounded-md border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                selectedMarkFilter === 'played'
                  ? 'border-emerald-600 text-emerald-300 bg-emerald-950/35 font-bold'
                  : 'border-stone-800 text-stone-400 hover:text-emerald-300'
              }`}
            >
              <CheckCheck className="w-3 h-3" />
              <span>Já Jogados ({playedCount})</span>
            </button>

            {freeCasesCount > 0 && (
              <button
                onClick={() => {
                  analyticsService.trackClick('catalog_free_filter');
                  setOnlyFreeCases((prev) => !prev);
                  setCurrentPage(1);
                }}
                type="button"
                aria-pressed={onlyFreeCases}
                className={`px-3 py-1.5 rounded-md border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  onlyFreeCases
                    ? 'border-emerald-500 text-white bg-emerald-700 font-bold shadow-[0_0_14px_rgba(16,185,129,0.28)]'
                    : 'border-emerald-800/70 bg-emerald-950/25 text-emerald-300 hover:bg-emerald-950/50 hover:border-emerald-600'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0" aria-hidden="true" />
                <span>Grátis ({freeCasesCount})</span>
              </button>
            )}

            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                type="button"
                className="px-2.5 py-1.5 rounded-md border border-stone-800 hover:border-stone-600 text-stone-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 text-red-400" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>

          <span className="text-[11px] text-stone-500">
            Marcadores guardados apenas neste navegador
          </span>
        </div>

        {/* Barra Seletora de Modo de Visualização (7 Formatos com Barra de Rolagem Inferior) */}
        <div className="rounded-xl bg-[#0D0E13] border border-stone-800/90 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-md bg-red-950/50 border border-red-700/40 flex items-center justify-center shrink-0">
                <Layers className="w-3.5 h-3.5 text-red-500" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#F2EFE9]">
                  Apresentação do Arquivo ({ARCHIVE_VIEW_MODES.length} Modos)
                </p>
                <p className="text-[11px] font-mono text-stone-400 truncate">
                  {activeViewMeta.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono text-stone-400 tabular-nums">
                {orderedCases.length} {orderedCases.length === 1 ? 'caso' : 'casos'}
              </span>

              <div className="hidden sm:inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollModeStrip('left')}
                  aria-label="Rolar opções de visualização para a esquerda"
                  className="w-7 h-7 rounded-md bg-[#121319] hover:bg-[#191B24] border border-stone-800 hover:border-stone-600 text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollModeStrip('right')}
                  aria-label="Rolar opções de visualização para a direita"
                  className="w-7 h-7 rounded-md bg-[#121319] hover:bg-[#191B24] border border-stone-800 hover:border-stone-600 text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={modeStripRef}
            role="group"
            aria-label="Escolher formato de apresentação dos casos"
            className="flex items-center gap-2 overflow-x-auto pb-2.5 archive-mode-scrollbar"
          >
            {ARCHIVE_VIEW_MODES.map((mode, idx) => {
              const Icon = mode.icon;
              const isActive = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={(e) => {
                    handleViewModeChange(mode.id);
                    e.currentTarget.scrollIntoView({
                      behavior: 'smooth',
                      inline: 'nearest',
                      block: 'nearest'
                    });
                  }}
                  aria-pressed={isActive}
                  title={mode.description}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-red-700 border-red-500 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.32)]'
                      : 'bg-[#121319] border-stone-800 text-stone-300 hover:text-white hover:border-stone-600'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                      isActive ? 'bg-black/25 text-white' : 'bg-[#090A0D] text-stone-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Apresentação Dinâmica dos Casos conforme Modo Selecionado */}
        {orderedCases.length > 0 ? (
          viewMode === 'carousel' ? (
            <ArchiveCarouselView
              cases={orderedCases}
              onSelectCase={handleSelectCaseCard}
              marks={marks}
              onToggleMark={toggleMark}
            />
          ) : viewMode === 'hover-list' ? (
            <ArchiveHoverListView
              cases={paginatedCases}
              onSelectCase={handleSelectCaseCard}
              marks={marks}
              onToggleMark={toggleMark}
            />
          ) : viewMode === 'compact-list' ? (
            <ArchiveCompactListView
              cases={paginatedCases}
              onSelectCase={handleSelectCaseCard}
              marks={marks}
              onToggleMark={toggleMark}
              allPublishedCount={publishedCases.length}
              categoryFilterOptions={compactCategoryOptions}
              selectedCategory={selectedCategory}
              onSelectCategory={(cat) => {
                setSelectedCategory(cat);
                setCurrentPage(1);
              }}
              selectedDifficulty={selectedDifficulty}
              onSelectDifficulty={(diff) => {
                setSelectedDifficulty(diff);
                setCurrentPage(1);
              }}
              onClearAdvancedFilters={() => {
                setSelectedCategory('all');
                setSelectedDifficulty('all');
                setCurrentPage(1);
              }}
            />
          ) : showDualSections ? (
            <div className="space-y-10">
              {pageAngolaCases.length > 0 && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-800/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                      <h2 className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] tracking-tight">
                        Investigações em Angola ({angolaCasesAll.length})
                      </h2>
                    </div>
                    <p className="text-xs font-mono text-stone-400">
                      Edições nacionais com tarifa acessível em Kwanzas
                    </p>
                  </div>

                  {renderGridCases(pageAngolaCases)}
                </section>
              )}

              {pageInternationalCases.length > 0 && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-800/80 pb-3">
                    <div className="flex items-center gap-2.5">
                      <Globe2 className="w-4 h-4 text-red-400 shrink-0" />
                      <h2 className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] tracking-tight">
                        Arquivos Internacionais ({internationalCasesAll.length})
                      </h2>
                    </div>
                    <p className="text-xs font-mono text-stone-400">
                      Casos policiais internacionais traduzidos em português
                    </p>
                  </div>

                  {renderGridCases(pageInternationalCases)}
                </section>
              )}
            </div>
          ) : (
            renderGridCases(paginatedCases)
          )
        ) : (
          <div className="space-y-4">
            {viewMode === 'compact-list' && (
              <ArchiveCompactListView
                cases={[]}
                onSelectCase={onSelectCase}
                marks={marks}
                onToggleMark={toggleMark}
                allPublishedCount={publishedCases.length}
                categoryFilterOptions={compactCategoryOptions}
                selectedCategory={selectedCategory}
                onSelectCategory={(cat) => {
                  setSelectedCategory(cat);
                  setCurrentPage(1);
                }}
                selectedDifficulty={selectedDifficulty}
                onSelectDifficulty={(diff) => {
                  setSelectedDifficulty(diff);
                  setCurrentPage(1);
                }}
                onClearAdvancedFilters={() => {
                  setSelectedCategory('all');
                  setSelectedDifficulty('all');
                  setCurrentPage(1);
                }}
              />
            )}

            <div className="rounded-xl border border-stone-800 bg-[#111216] p-12 text-center space-y-4">
              <FileSearch className="w-9 h-9 text-red-500/80 mx-auto" />
              <div className="space-y-1.5">
                <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
                  Nenhum processo encontrado
                </h2>
                <p className="text-xs sm:text-sm font-mono text-stone-400 max-w-md mx-auto">
                  Nenhum inquérito corresponde aos critérios seleccionados. Ajuste a pesquisa, a categoria, a dificuldade, a região ou a data.
                </p>
              </div>
              <button
                onClick={handleResetFilters}
                type="button"
                className="px-4 py-2 rounded-lg border border-red-600/80 text-red-400 hover:bg-red-700 hover:text-white text-xs font-mono font-bold uppercase transition-colors cursor-pointer"
              >
                Limpar Filtros
              </button>
            </div>
          </div>
        )}

        {/* Paginação e Resultados */}
        {orderedCases.length > 0 && (
          <div className="pt-4 border-t border-stone-800/80 flex flex-col md:flex-row items-center justify-between gap-4 font-mono">
            <div className="flex items-center gap-2.5 text-xs text-stone-400 tabular-nums">
              <div className="w-7 h-7 rounded-md bg-[#111216] border border-stone-800 flex items-center justify-center shrink-0">
                <List className="w-3.5 h-3.5 text-stone-400" />
              </div>
              {viewMode === 'carousel' ? (
                <span>
                  A apresentar <strong className="text-[#F2EFE9]">{orderedCases.length}</strong>{' '}
                  {orderedCases.length === 1 ? 'caso no carrossel' : 'casos no carrossel'}
                </span>
              ) : (
                <span>
                  Mostrando <strong className="text-[#F2EFE9]">{showingFrom} – {showingTo}</strong> de{' '}
                  <strong className="text-[#F2EFE9]">{orderedCases.length}</strong>{' '}
                  {orderedCases.length === 1 ? 'caso' : 'casos'}
                </span>
              )}
            </div>

            {viewMode !== 'carousel' && (
              <nav aria-label="Paginação do arquivo" className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  aria-label="Página anterior"
                  className="w-9 h-9 rounded-lg border border-stone-800 bg-[#111216] hover:border-stone-600 disabled:opacity-40 disabled:cursor-not-allowed text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => handlePageChange(pageNum)}
                    aria-current={pageNum === safePage ? 'page' : undefined}
                    className={`w-9 h-9 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                      pageNum === safePage
                        ? 'bg-red-700 border-red-600 text-white shadow-[0_4px_14px_rgba(185,28,28,0.35)]'
                        : 'bg-[#111216] border-stone-800 text-stone-300 hover:border-stone-600 hover:text-white'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  aria-label="Página seguinte"
                  className="w-9 h-9 rounded-lg border border-stone-800 bg-[#111216] hover:border-stone-600 disabled:opacity-40 disabled:cursor-not-allowed text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}

            <a
              href={newCasesAlertUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111216] border border-stone-800 hover:border-red-600/60 text-xs text-stone-300 hover:text-[#F2EFE9] transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-red-500 shrink-0" />
              <span>Receber alerta de novos casos via WhatsApp</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
