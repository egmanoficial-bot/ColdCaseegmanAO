import React, { useState, useMemo } from 'react';
import { ColdCaseItem } from '../types/case';
import { Search, ArrowRight, FileSearch, CheckCheck, Bookmark } from 'lucide-react';
import { RatingBadge } from './StarRating';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseNumberPlate, DifficultyPlate, LocationPlate } from './DossierMetaPlates';
import { SafeImage } from './SafeImage';

interface CatalogViewProps {
  cases: ColdCaseItem[];
  onSelectCase: (caseId: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({ cases, onSelectCase }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedMarkFilter, setSelectedMarkFilter] = useState<'all' | 'unplayed' | 'wishlist' | 'played'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'rating' | 'price-asc' | 'price-desc'>('recent');
  const { marks, toggleMark, playedCount, wishlistCount } = useVisitorMarks();

  const publishedCases = useMemo(() => {
    return cases.filter((c) => c.status === 'PUBLICADO');
  }, [cases]);

  const difficultyCounts = useMemo(() => {
    return {
      all: publishedCases.length,
      facil: publishedCases.filter((c) => c.difficulty === 'Fácil').length,
      intermedio: publishedCases.filter((c) => c.difficulty === 'Intermédio' || c.difficulty === 'Normal').length,
      dificil: publishedCases.filter((c) => c.difficulty === 'Difícil' || c.difficulty === 'Pericial').length
    };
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

  const filteredCases = useMemo(() => {
    return publishedCases.filter((c) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = c.title.toLowerCase().includes(q);
        const matchesNumber = c.caseNumber.toLowerCase().includes(q);
        const matchesVictim = c.victim.name.toLowerCase().includes(q);
        const matchesDesc = c.shortSummary.toLowerCase().includes(q);
        const matchesLoc = c.location.toLowerCase().includes(q);
        const matchesRegion = (c.countryRegion || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesNumber && !matchesVictim && !matchesDesc && !matchesLoc && !matchesRegion) {
          return false;
        }
      }

      if (selectedRegion !== 'all') {
        const isAngola = (c.countryRegion || '').toLowerCase().includes('angola');
        if (selectedRegion === 'angola' && !isAngola) return false;
        if (selectedRegion === 'internacional' && isAngola) return false;
      }

      if (selectedDifficulty !== 'all') {
        if (selectedDifficulty === 'Intermédio') {
          if (c.difficulty !== 'Intermédio' && c.difficulty !== 'Normal') return false;
        } else if (selectedDifficulty === 'Difícil') {
          if (c.difficulty !== 'Difícil' && c.difficulty !== 'Pericial') return false;
        } else if (c.difficulty !== selectedDifficulty) {
          return false;
        }
      }

      if (selectedCategory !== 'all' && c.category !== selectedCategory) {
        return false;
      }

      if (selectedMarkFilter !== 'all') {
        const mark = marks[c.id];
        if (selectedMarkFilter === 'played' && mark !== 'played') return false;
        if (selectedMarkFilter === 'wishlist' && mark !== 'wishlist') return false;
        if (selectedMarkFilter === 'unplayed' && mark === 'played') return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'rating') {
        const ratingDiff = (b.ratingAverage || 0) - (a.ratingAverage || 0);
        if (ratingDiff !== 0) return ratingDiff;
        const countDiff = (b.ratingCount || 0) - (a.ratingCount || 0);
        if (countDiff !== 0) return countDiff;
      }
      if (sortBy === 'price-asc') {
        return a.priceKz - b.priceKz;
      }
      if (sortBy === 'price-desc') {
        return b.priceKz - a.priceKz;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [publishedCases, searchQuery, selectedDifficulty, selectedCategory, selectedRegion, selectedMarkFilter, marks, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      {/* Editorial Header */}
      <header className="border-b border-stone-800 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="text-xs font-mono uppercase tracking-widest text-red-500">
            Arquivo Geral · {publishedCases.length} Inquéritos Publicados
          </div>
          <h1 className="text-3xl sm:text-4xl font-cinzel font-bold text-[#F2EFE9] tracking-tight">
            Catálogo de Dossiês Criminais
          </h1>
          <p className="text-sm text-stone-400 leading-relaxed">
            Escolha uma investigação por localização, dificuldade ou temática. Casos situados em Angola beneficiam de tarifa nacional reduzida.
          </p>
        </div>

        {/* Regional Segmented Filter */}
        <div className="flex flex-wrap items-center border border-stone-800 bg-[#111114] p-1 self-start lg:self-end max-w-full">
          <button
            onClick={() => setSelectedRegion('all')}
            type="button"
            className={`px-3.5 py-2 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
              selectedRegion === 'all'
                ? 'bg-red-700 text-white font-bold'
                : 'text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Todos ({regionCounts.all})
          </button>
          <button
            onClick={() => setSelectedRegion('angola')}
            type="button"
            className={`px-3.5 py-2 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
              selectedRegion === 'angola'
                ? 'bg-red-700 text-white font-bold'
                : 'text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Angola ({regionCounts.angola})
          </button>
          <button
            onClick={() => setSelectedRegion('internacional')}
            type="button"
            className={`px-3.5 py-2 text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
              selectedRegion === 'internacional'
                ? 'bg-red-700 text-white font-bold'
                : 'text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Internacional ({regionCounts.international})
          </button>
        </div>
      </header>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center border-b border-stone-800 pb-6">
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar número, título ou local..."
            className="w-full bg-[#111114] border border-stone-800 pl-10 pr-4 py-2.5 text-xs text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 font-mono transition-colors"
          />
        </div>

        <div className="lg:col-span-4 flex items-center gap-1.5 overflow-x-auto">
          <button
            onClick={() => setSelectedDifficulty('all')}
            type="button"
            className={`px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedDifficulty === 'all'
                ? 'border-red-600 bg-red-950/50 text-[#F2EFE9] font-bold'
                : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Todas ({difficultyCounts.all})
          </button>
          <button
            onClick={() => setSelectedDifficulty('Fácil')}
            type="button"
            className={`px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedDifficulty === 'Fácil'
                ? 'border-emerald-700 bg-emerald-950/40 text-emerald-300 font-bold'
                : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Fácil ({difficultyCounts.facil})
          </button>
          <button
            onClick={() => setSelectedDifficulty('Intermédio')}
            type="button"
            className={`px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedDifficulty === 'Intermédio'
                ? 'border-amber-700 bg-amber-950/40 text-amber-300 font-bold'
                : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Intermédio ({difficultyCounts.intermedio})
          </button>
          <button
            onClick={() => setSelectedDifficulty('Difícil')}
            type="button"
            className={`px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedDifficulty === 'Difícil'
                ? 'border-red-700 bg-red-950/40 text-red-300 font-bold'
                : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Difícil ({difficultyCounts.dificil})
          </button>
        </div>

        <div className="lg:col-span-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filtrar por Categoria"
            className="w-full bg-[#111114] border border-stone-800 px-3 py-2.5 text-xs text-[#F2EFE9] font-mono focus:outline-none focus:border-red-600 transition-colors cursor-pointer"
          >
            <option value="all">Todas as Categorias</option>
            <option value="Homicídio">Homicídio</option>
            <option value="Sobrenatural & Fantasmas">Sobrenatural & Fantasmas</option>
            <option value="Desaparecimento">Desaparecimento</option>
            <option value="Fraude & Roubo">Fraude & Roubo</option>
            <option value="Conspiração">Conspiração</option>
            <option value="Crime Passional">Crime Passional</option>
            <option value="Oculto & Paranormal">Oculto & Paranormal</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'rating' | 'price-asc' | 'price-desc')}
            aria-label="Ordenar casos"
            className="w-full bg-[#111114] border border-stone-800 px-3 py-2.5 text-xs text-[#F2EFE9] font-mono focus:outline-none focus:border-red-600 transition-colors cursor-pointer"
          >
            <option value="recent">Ordenar: Mais Recentes</option>
            <option value="rating">Mais Bem Avaliados 🌟</option>
            <option value="price-asc">Menor Preço (Kz)</option>
            <option value="price-desc">Maior Preço (Kz)</option>
          </select>
        </div>
      </div>

      {/* Discreet Personal Browser Progress Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-stone-500 uppercase text-[11px]">O seu registo:</span>
          <button
            onClick={() => setSelectedMarkFilter('all')}
            type="button"
            className={`px-2.5 py-1 border transition-colors cursor-pointer ${
              selectedMarkFilter === 'all'
                ? 'border-stone-500 text-[#F2EFE9] bg-[#111114]'
                : 'border-stone-800 text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Todos
          </button>
          <button
            onClick={() => setSelectedMarkFilter('unplayed')}
            type="button"
            className={`px-2.5 py-1 border transition-colors cursor-pointer ${
              selectedMarkFilter === 'unplayed'
                ? 'border-red-700 text-[#F2EFE9] bg-red-950/40'
                : 'border-stone-800 text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            Ainda por jogar
          </button>
          <button
            onClick={() => setSelectedMarkFilter('wishlist')}
            type="button"
            className={`px-2.5 py-1 border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              selectedMarkFilter === 'wishlist'
                ? 'border-amber-700 text-amber-300 bg-amber-950/30'
                : 'border-stone-800 text-stone-400 hover:text-amber-300'
            }`}
          >
            <Bookmark className="w-3 h-3" />
            <span>Quero Jogar ({wishlistCount})</span>
          </button>
          <button
            onClick={() => setSelectedMarkFilter('played')}
            type="button"
            className={`px-2.5 py-1 border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              selectedMarkFilter === 'played'
                ? 'border-emerald-700 text-emerald-300 bg-emerald-950/30'
                : 'border-stone-800 text-stone-400 hover:text-emerald-300'
            }`}
          >
            <CheckCheck className="w-3 h-3" />
            <span>Já Jogados ({playedCount})</span>
          </button>
        </div>
        <span className="text-[11px] text-stone-500">
          Marcadores guardados apenas neste navegador
        </span>
      </div>

      {/* Cases Grid */}
      {filteredCases.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredCases.map((c) => {
            return (
              <article
                key={c.id}
                onClick={() => onSelectCase(c.id)}
                className="group cursor-pointer flex flex-col justify-between bg-[#111114] border border-stone-800 hover:border-stone-600 transition-all duration-200 hover:-translate-y-0.5"
              >
                <div>
                  {/* Top Dossier Header Bar: High-Contrast Case Number + Difficulty */}
                  <div className="bg-[#0B0B0E] border-b border-stone-800 px-4 py-3 flex items-center justify-between gap-2">
                    <CaseNumberPlate caseNumber={c.caseNumber} />
                    <DifficultyPlate difficulty={c.difficulty} />
                  </div>

                  {/* Cover Image Frame */}
                  <div className="relative aspect-[4/3] bg-[#0A0A0C] border-b border-stone-800 overflow-hidden flex items-center justify-center">
                    {c.coverImage ? (
                      <SafeImage
                        src={c.coverImage}
                        alt={c.title}
                        fallbackLabel={c.caseNumber}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="text-center px-4 space-y-1.5">
                        <div className="text-xs font-mono text-red-400 font-bold">{c.caseNumber}</div>
                        <div className="text-[11px] font-mono text-stone-500 uppercase">Arquivo Confidencial</div>
                      </div>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-5 space-y-3.5">
                    {/* Prominent Colored Location Plate */}
                    <LocationPlate countryRegion={c.countryRegion} location={c.location} />

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                        {c.category} · {c.estimatedDuration}
                      </div>
                      <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug">
                        {c.title}
                      </h2>
                    </div>

                    <p className="text-xs sm:text-sm text-stone-300 leading-relaxed line-clamp-2">
                      {c.shortSummary}
                    </p>
                  </div>
                </div>

                {/* Bottom Baseline: Rating 🌟 + Price + Action + Personal Progress */}
                <div className="bg-[#0C0C0F] border-t border-stone-800 px-5 py-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <RatingBadge average={c.ratingAverage} count={c.ratingCount} compact />
                      <div className="font-mono text-lg font-bold text-[#F2EFE9] tabular-nums">
                        {c.priceKz.toLocaleString('pt-AO')}{' '}
                        <span className="text-xs text-emerald-400">Kz</span>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#19191F] group-hover:bg-red-700 border border-stone-700 group-hover:border-red-600 text-xs font-mono font-bold uppercase tracking-wider text-[#F2EFE9] transition-colors shrink-0">
                      <span>Abrir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  {/* Discreet Já Jogado / Quero Jogar buttons */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-2 pt-2.5 border-t border-stone-800/70"
                  >
                    <button
                      onClick={() => toggleMark(c.id, 'played')}
                      type="button"
                      aria-pressed={marks[c.id] === 'played'}
                      className={`flex-1 py-1.5 px-2 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        marks[c.id] === 'played'
                          ? 'border-emerald-600 bg-emerald-950/60 text-emerald-200 font-bold'
                          : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-stone-100 hover:border-stone-600'
                      }`}
                    >
                      <CheckCheck className="w-3 h-3 shrink-0" />
                      <span>Já Jogado</span>
                    </button>
                    <button
                      onClick={() => toggleMark(c.id, 'wishlist')}
                      type="button"
                      aria-pressed={marks[c.id] === 'wishlist'}
                      className={`flex-1 py-1.5 px-2 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        marks[c.id] === 'wishlist'
                          ? 'border-amber-600 bg-amber-950/60 text-amber-200 font-bold'
                          : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-stone-100 hover:border-stone-600'
                      }`}
                    >
                      <Bookmark className="w-3 h-3 shrink-0" />
                      <span>Quero Jogar</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="border border-stone-800 bg-[#111114] p-12 text-center space-y-4">
          <FileSearch className="w-8 h-8 text-stone-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Nenhum processo encontrado
            </h2>
            <p className="text-xs font-mono text-stone-400 max-w-sm mx-auto">
              Nenhum inquérito corresponde aos critérios seleccionados. Ajuste a pesquisa ou a região.
            </p>
          </div>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedDifficulty('all');
              setSelectedCategory('all');
              setSelectedRegion('all');
              setSelectedMarkFilter('all');
              setSortBy('recent');
            }}
            type="button"
            className="px-4 py-2 border border-stone-700 hover:border-stone-500 text-xs font-mono text-[#F2EFE9] transition-colors cursor-pointer"
          >
            Limpar Filtros
          </button>
        </div>
      )}
    </div>
  );
};
