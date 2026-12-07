import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ColdCaseItem } from '../types/case';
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
  Check
} from 'lucide-react';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseFolderCard } from './CaseFolderCard';

const HERO_DETECTIVE_BOARD_IMG = '/assets/aistudio/hero_detective_board.jpg';
const PAGE_SIZE = 6;

interface DropdownOption {
  value: string;
  label: string;
  count?: number;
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
        className={`h-[46px] w-full flex items-center justify-between gap-2 rounded-lg border px-3 lg:px-2.5 xl:px-3.5 text-xs xl:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          open
            ? 'bg-[#13141B] border-red-600/80 text-white'
            : isActiveFilter
            ? 'bg-[#111218] border-red-700/70 text-[#F2EFE9] hover:border-red-600'
            : 'bg-[#0C0D12] border-stone-800/95 text-[#F2EFE9] hover:bg-[#12131A] hover:border-stone-700'
        }`}
      >
        <span className="flex items-center gap-2 lg:gap-1.5 xl:gap-2 min-w-0">
          <span className="text-stone-300 shrink-0 flex items-center">{icon}</span>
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

const BASE_CATEGORIES = [
  'Homicídio',
  'Desaparecimento',
  'Fraude & Roubo',
  'Conspiração',
  'Crime Passional',
  'Sobrenatural & Fantasmas',
  'Oculto & Paranormal'
];

interface CatalogViewProps {
  cases: ColdCaseItem[];
  onSelectCase: (caseId: string) => void;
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

export const CatalogView: React.FC<CatalogViewProps> = ({ cases, onSelectCase }) => {
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('all');
  const [selectedMarkFilter, setSelectedMarkFilter] = useState<'all' | 'unplayed' | 'wishlist' | 'played'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'oldest' | 'price-asc' | 'price-desc' | 'rating'>('recent');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const gridTopRef = useRef<HTMLDivElement>(null);

  const { marks, toggleMark, playedCount, wishlistCount } = useVisitorMarks();

  const publishedCases = useMemo(() => {
    return cases.filter((c) => c.status === 'PUBLICADO');
  }, [cases]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(BASE_CATEGORIES);
    publishedCases.forEach((c) => {
      if (c.category) set.add(c.category);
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

  const categoryOptions = useMemo<DropdownOption[]>(() => {
    const counts = new Map<string, number>();
    publishedCases.forEach((c) => {
      if (c.category) counts.set(c.category, (counts.get(c.category) || 0) + 1);
    });
    return [
      { value: 'all', label: 'Todos os Casos', count: publishedCases.length },
      ...availableCategories.map((cat) => ({
        value: cat,
        label: cat,
        count: counts.get(cat) || 0
      }))
    ];
  }, [availableCategories, publishedCases]);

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

  const sortOptions = useMemo<DropdownOption[]>(
    () => [
      { value: 'recent', label: 'Mais Recentes' },
      { value: 'oldest', label: 'Mais Antigos' },
      { value: 'price-asc', label: 'Menor Preço (Kz)' },
      { value: 'price-desc', label: 'Maior Preço (Kz)' },
      { value: 'rating', label: 'Mais Bem Avaliados' }
    ],
    []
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
            c.victim?.name,
            c.shortSummary,
            c.fullDescription,
            c.location,
            c.countryRegion,
            c.category,
            c.crimeDate,
            c.difficulty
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

        if (selectedCategory !== 'all' && c.category !== selectedCategory) {
          return false;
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

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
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
    selectedRegion,
    selectedDateFilter,
    selectedMarkFilter,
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

  const totalPages = Math.max(1, Math.ceil(orderedCases.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedCases = orderedCases.slice(startIndex, startIndex + PAGE_SIZE);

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
    selectedRegion !== 'all' ||
    selectedDateFilter !== 'all' ||
    selectedMarkFilter !== 'all' ||
    sortBy !== 'recent';

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedRegion('all');
    setSelectedDateFilter('all');
    setSelectedMarkFilter('all');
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
  const showingTo = Math.min(startIndex + PAGE_SIZE, orderedCases.length);

  return (
    <div className="pb-16 bg-[#08080B]">
      {/* SECÇÃO PRINCIPAL + BARRA HORIZONTAL DE PESQUISA E FILTROS */}
      <section className="relative z-20 border-b border-stone-800/80 bg-[#070709]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
          <img
            src={HERO_DETECTIVE_BOARD_IMG}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-[78%_28%] opacity-50 sm:opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070709] via-[#070709]/85 to-[#070709]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080B] via-[#08080B]/35 to-[#070709]/65" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-6 sm:pb-7 space-y-7">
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
                  Explore todos os casos disponíveis e escolha o seu desafio. Cada caso é uma{' '}
                  <span className="text-red-400 font-semibold">história real</span> à espera de ser resolvida.
                </p>
              </div>
            </div>

            {/* Frase de Destaque à Direita */}
            <div className="lg:text-right shrink-0">
              <p className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] tracking-tight">
                Pense. Investigue.{' '}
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
            </div>
          </div>

          {/* Barra Horizontal Única de Pesquisa e Filtros */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col lg:flex-row lg:items-center gap-2.5 lg:gap-1.5 xl:gap-2.5 w-full"
          >
            {/* 1. Campo de Pesquisa (~36% em desktop) + 2. Botão Pesquisar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:gap-1.5 xl:gap-2.5 lg:contents">
              <div className="relative flex-1 lg:flex-none lg:w-[34%] xl:w-[36%] min-w-0">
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
                className="h-[46px] px-5 lg:px-4 xl:px-5 rounded-lg bg-red-700 hover:bg-red-600 active:bg-red-800 text-white text-xs xl:text-[13px] font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_rgba(185,28,28,0.28)]"
              >
                Pesquisar
              </button>
            </div>

            {/* 3, 4, 5, 6. Quatro Botões de Filtro Independentes na mesma linha em computadores */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 lg:flex lg:flex-1 lg:items-center gap-2.5 lg:gap-1.5 xl:gap-2.5 min-w-0">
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
                  setSortBy(
                    val as 'recent' | 'oldest' | 'price-asc' | 'price-desc' | 'rating'
                  );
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

      <div ref={gridTopRef} className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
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

        {/* Grelha de Casos (3 colunas desktop) */}
        {orderedCases.length > 0 ? (
          showDualSections ? (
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

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {pageAngolaCases.map((c) => (
                      <CaseFolderCard
                        key={c.id}
                        caseItem={c}
                        onSelect={onSelectCase}
                        mark={marks[c.id] || null}
                        onToggleMark={toggleMark}
                      />
                    ))}
                  </div>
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

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {pageInternationalCases.map((c) => (
                      <CaseFolderCard
                        key={c.id}
                        caseItem={c}
                        onSelect={onSelectCase}
                        mark={marks[c.id] || null}
                        onToggleMark={toggleMark}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedCases.map((c) => (
                <CaseFolderCard
                  key={c.id}
                  caseItem={c}
                  onSelect={onSelectCase}
                  mark={marks[c.id] || null}
                  onToggleMark={toggleMark}
                />
              ))}
            </div>
          )
        ) : (
          <div className="rounded-xl border border-stone-800 bg-[#111216] p-12 text-center space-y-4">
            <FileSearch className="w-9 h-9 text-red-500/80 mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
                Nenhum processo encontrado
              </h2>
              <p className="text-xs sm:text-sm font-mono text-stone-400 max-w-md mx-auto">
                Nenhum inquérito corresponde aos critérios seleccionados. Ajuste a pesquisa, a categoria, a região ou a data.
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
        )}

        {/* Paginação e Resultados */}
        {orderedCases.length > 0 && (
          <div className="pt-4 border-t border-stone-800/80 flex flex-col md:flex-row items-center justify-between gap-4 font-mono">
            <div className="flex items-center gap-2.5 text-xs text-stone-400 tabular-nums">
              <div className="w-7 h-7 rounded-md bg-[#111216] border border-stone-800 flex items-center justify-center shrink-0">
                <List className="w-3.5 h-3.5 text-stone-400" />
              </div>
              <span>
                Mostrando <strong className="text-[#F2EFE9]">{showingFrom} – {showingTo}</strong> de{' '}
                <strong className="text-[#F2EFE9]">{orderedCases.length}</strong>{' '}
                {orderedCases.length === 1 ? 'caso' : 'casos'}
              </span>
            </div>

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
