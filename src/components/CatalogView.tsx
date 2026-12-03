import React, { useState, useMemo } from 'react';
import { ColdCaseItem } from '../types/case';
import { Search, FileSearch, CheckCheck, Bookmark, MapPin, Globe2, Bell } from 'lucide-react';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseFolderCard } from './CaseFolderCard';

const ARCHIVE_DRAWER_IMG = '/assets/aistudio/archive_folders_drawer.jpg';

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

  // Separação explícita entre Casos Nacionais (Angola) e Casos Internacionais
  const angolaCases = useMemo(
    () => filteredCases.filter((c) => (c.countryRegion || '').toLowerCase().includes('angola')),
    [filteredCases]
  );
  const internationalCases = useMemo(
    () => filteredCases.filter((c) => !(c.countryRegion || '').toLowerCase().includes('angola')),
    [filteredCases]
  );

  const showDualSections =
    selectedRegion === 'all' && angolaCases.length > 0 && internationalCases.length > 0;

  const newCasesAlertUrl = `https://wa.me/244942957433?text=${encodeURIComponent(
    'Olá! Quero ser avisado no WhatsApp sempre que sair um novo dossiê criminal da COLD CASE.'
  )}`;

  const ComingSoonArchiveCard = () => (
    <div className="border border-stone-800/90 bg-[#0E0E12] p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[300px] space-y-4">
      <div className="w-20 h-20 rounded-full border border-stone-800 bg-[#0A0A0C] flex items-center justify-center overflow-hidden opacity-75">
        <img
          src="/assets/aistudio/emblem_nav.webp"
          alt="COLD CASE"
          width={64}
          height={64}
          decoding="async"
          className="w-16 h-16 object-cover grayscale opacity-70"
        />
      </div>
      <div className="space-y-1.5 max-w-xs">
        <div className="text-[11px] font-mono uppercase tracking-widest text-stone-500">
          Arquivo em Expansão
        </div>
        <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
          Mais casos em breve
        </h3>
        <p className="text-xs text-stone-400 leading-relaxed">
          Novas investigações nacionais e internacionais estão a ser periciadas para publicação no arquivo.
        </p>
      </div>
      <a
        href={newCasesAlertUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 px-4 py-2 border border-stone-700 hover:border-red-600 text-xs font-mono text-stone-300 hover:text-[#F2EFE9] transition-colors"
      >
        <Bell className="w-3.5 h-3.5 text-red-500 shrink-0" />
        <span>Receber alerta de novos casos</span>
      </a>
    </div>
  );

  return (
    <div className="pb-20">
      {/* Banner Atmosférico do Arquivo de Casos */}
      <section className="relative overflow-hidden border-b border-stone-800/90 bg-[#0A0A0C]">
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={ARCHIVE_DRAWER_IMG}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-45 sm:opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/90 to-[#0A0A0C]/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-transparent to-[#0A0A0C]/55" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-red-500">
              ARQUIVO POLICIAL · {publishedCases.length} PROCESSOS PUBLICADOS
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-cinzel font-black text-[#F2EFE9] tracking-tight">
              Arquivo de Casos
            </h1>
            <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
              Explore a nossa colecção de processos criminais físicos digitalizados. Casos situados em Angola beneficiam de tarifa nacional acessível em Kwanzas.
            </p>
          </div>

          {/* Filtro Regional Segmentado */}
          <div className="flex flex-wrap items-center border border-stone-800 bg-[#0E0E12]/95 p-1 self-start lg:self-end max-w-full">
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
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Barra de Pesquisa, Dificuldade, Categoria e Ordenação */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center border-b border-stone-800 pb-6">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por título, caso, vítima ou local..."
              className="w-full bg-[#111116] border border-stone-800 pl-10 pr-4 py-2.5 text-xs text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 font-mono transition-colors"
            />
          </div>

          <div className="lg:col-span-4 flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            <button
              onClick={() => setSelectedDifficulty('all')}
              type="button"
              className={`px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDifficulty === 'all'
                  ? 'border-red-600 bg-red-950/50 text-[#F2EFE9] font-bold'
                  : 'border-stone-800 bg-[#111116] text-stone-400 hover:text-[#F2EFE9]'
              }`}
            >
              Todos ({difficultyCounts.all})
            </button>
            <button
              onClick={() => setSelectedDifficulty('Fácil')}
              type="button"
              className={`px-3 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDifficulty === 'Fácil'
                  ? 'border-emerald-700 bg-emerald-950/40 text-emerald-300 font-bold'
                  : 'border-stone-800 bg-[#111116] text-stone-400 hover:text-[#F2EFE9]'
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
                  : 'border-stone-800 bg-[#111116] text-stone-400 hover:text-[#F2EFE9]'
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
                  : 'border-stone-800 bg-[#111116] text-stone-400 hover:text-[#F2EFE9]'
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
              className="w-full bg-[#111116] border border-stone-800 px-3 py-2.5 text-xs text-[#F2EFE9] font-mono focus:outline-none focus:border-red-600 transition-colors cursor-pointer"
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
              className="w-full bg-[#111116] border border-stone-800 px-3 py-2.5 text-xs text-[#F2EFE9] font-mono focus:outline-none focus:border-red-600 transition-colors cursor-pointer"
            >
              <option value="recent">Ordenar: Mais Recentes</option>
              <option value="rating">Mais Bem Avaliados 🌟</option>
              <option value="price-asc">Menor Preço (Kz)</option>
              <option value="price-desc">Maior Preço (Kz)</option>
            </select>
          </div>
        </div>

        {/* Barra de Registo Pessoal no Navegador */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-stone-500 uppercase text-[11px]">O seu registo:</span>
            <button
              onClick={() => setSelectedMarkFilter('all')}
              type="button"
              className={`px-2.5 py-1 border transition-colors cursor-pointer ${
                selectedMarkFilter === 'all'
                  ? 'border-stone-500 text-[#F2EFE9] bg-[#111116]'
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

        {/* Listagem dos Processos em Pastas Físicas Digitalizadas */}
        {filteredCases.length > 0 ? (
          showDualSections ? (
            <div className="space-y-14">
              {/* Secção Nacional · Angola */}
              <section className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-800 pb-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-emerald-400">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Secção Nacional · Angola ({angolaCases.length})</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
                      Investigações em Angola
                    </h2>
                  </div>
                  <p className="text-xs font-mono text-stone-400">
                    Edições locais com tarifa reduzida em Kwanzas
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {angolaCases.map((c) => (
                    <CaseFolderCard
                      key={c.id}
                      caseItem={c}
                      onSelect={onSelectCase}
                      mark={marks[c.id] || null}
                      onToggleMark={toggleMark}
                      stampLabel="CONFIDENCIAL"
                    />
                  ))}
                </div>
              </section>

              {/* Secção Internacional */}
              <section className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-800 pb-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-red-400">
                      <Globe2 className="w-3.5 h-3.5" />
                      <span>Secção Internacional ({internationalCases.length})</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
                      Arquivos Internacionais
                    </h2>
                  </div>
                  <p className="text-xs font-mono text-stone-400">
                    Casos policiais internacionais traduzidos em português
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {internationalCases.map((c) => (
                    <CaseFolderCard
                      key={c.id}
                      caseItem={c}
                      onSelect={onSelectCase}
                      mark={marks[c.id] || null}
                      onToggleMark={toggleMark}
                      stampLabel="ARQUIVO CRIMINAL"
                    />
                  ))}
                  <ComingSoonArchiveCard />
                </div>
              </section>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredCases.map((c) => {
                const isAngola = (c.countryRegion || '').toLowerCase().includes('angola');
                return (
                  <CaseFolderCard
                    key={c.id}
                    caseItem={c}
                    onSelect={onSelectCase}
                    mark={marks[c.id] || null}
                    onToggleMark={toggleMark}
                    stampLabel={isAngola ? 'CONFIDENCIAL' : 'ARQUIVO CRIMINAL'}
                  />
                );
              })}
              <ComingSoonArchiveCard />
            </div>
          )
        ) : (
          <div className="border border-stone-800 bg-[#111116] p-12 text-center space-y-4">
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
    </div>
  );
};
