import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ColdCaseItem } from '../types/case';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Brain,
  FileCheck2,
  Award,
  MapPin,
  Clock,
  Users
} from 'lucide-react';
import { RatingBadge } from './StarRating';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseFolderCard } from './CaseFolderCard';
import { SafeImage } from './SafeImage';
import { CategoryBadge, DifficultyPlate } from './DossierMetaPlates';
import { formatCasePlayers } from '../utils/caseStyles';
import { CurrencyPrice, CurrencySelector, FreeCaseBadge } from './CurrencyControls';
import { isFreeCasePrice, isPromotionalCase } from '../utils/currency';
import { HeroNoirAnimatedBackdrop } from './HeroNoirAnimatedBackdrop';
import { analyticsService } from '../services/analyticsService';
import simpleImmersiveDeskImg from '../assets/images/simple_immersive_desk_1796628524328.jpg';

interface HomeViewProps {
  featuredCase: ColdCaseItem | null;
  featuredCases?: ColdCaseItem[];
  freeCases?: ColdCaseItem[];
  latestCases: ColdCaseItem[];
  onSelectCase: (caseId: string) => void;
  onExploreCatalog: () => void;
  onHowItWorks: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  featuredCase,
  featuredCases = [],
  freeCases = [],
  latestCases,
  onSelectCase,
  onExploreCatalog,
  onHowItWorks
}) => {
  const { marks, toggleMark } = useVisitorMarks();

  const activeFeaturedList = (
    featuredCases.length > 0
      ? featuredCases
      : featuredCase
      ? [featuredCase]
      : []
  )
    .filter((c) => !isPromotionalCase(c))
    .slice(0, 3);

  const [activeFeaturedIndex, setActiveFeaturedIndex] = useState(0);

  useEffect(() => {
    if (activeFeaturedIndex >= activeFeaturedList.length && activeFeaturedList.length > 0) {
      setActiveFeaturedIndex(0);
    }
  }, [activeFeaturedIndex, activeFeaturedList.length]);

  const safeFeaturedIndex =
    activeFeaturedList.length > 0
      ? Math.min(activeFeaturedIndex, activeFeaturedList.length - 1)
      : 0;
  const currentFeatured = activeFeaturedList[safeFeaturedIndex] || null;

  const handlePrevFeatured = () => {
    if (activeFeaturedList.length <= 1) return;
    setActiveFeaturedIndex((prev) =>
      prev <= 0 ? activeFeaturedList.length - 1 : prev - 1
    );
  };

  const handleNextFeatured = () => {
    if (activeFeaturedList.length <= 1) return;
    setActiveFeaturedIndex((prev) =>
      prev >= activeFeaturedList.length - 1 ? 0 : prev + 1
    );
  };

  // Carrossel horizontal deslizável e navegável por setas para Casos Promocionais
  const freeTrackRef = useRef<HTMLDivElement>(null);
  const freeDragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ isDown: false, startX: 0, startScrollLeft: 0, moved: false });
  const suppressFreeClickRef = useRef(false);
  const [freeCanScrollLeft, setFreeCanScrollLeft] = useState(false);
  const [freeCanScrollRight, setFreeCanScrollRight] = useState(false);
  const [freeScrollRatio, setFreeScrollRatio] = useState(0);
  const [freeThumbWidthPct, setFreeThumbWidthPct] = useState(100);

  const syncFreeScrollState = useCallback(() => {
    const el = freeTrackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setFreeCanScrollLeft(el.scrollLeft > 4);
    setFreeCanScrollRight(el.scrollLeft < maxScroll - 4);
    if (el.scrollWidth > 0) {
      const visiblePct = Math.min(100, Math.max(18, (el.clientWidth / el.scrollWidth) * 100));
      setFreeThumbWidthPct(visiblePct);
    }
    setFreeScrollRatio(maxScroll > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll)) : 0);
  }, []);

  useEffect(() => {
    syncFreeScrollState();
    const handleResize = () => syncFreeScrollState();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [freeCases.length, syncFreeScrollState]);

  const handleScrollFree = (direction: 'left' | 'right') => {
    const el = freeTrackRef.current;
    if (!el) return;
    const firstSlide = el.firstElementChild as HTMLElement | null;
    const step = firstSlide ? firstSlide.offsetWidth + 24 : Math.max(280, Math.round(el.clientWidth * 0.8));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth'
    });
  };

  const handleFreePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = freeTrackRef.current;
    if (!el) return;
    freeDragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false
    };
    suppressFreeClickRef.current = false;
  };

  const handleFreePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = freeDragStateRef.current;
    if (!drag.isDown || e.pointerType !== 'mouse') return;
    const el = freeTrackRef.current;
    if (!el) return;
    const deltaX = e.clientX - drag.startX;
    if (Math.abs(deltaX) > 6) {
      drag.moved = true;
      suppressFreeClickRef.current = true;
      el.scrollLeft = drag.startScrollLeft - deltaX;
    }
  };

  const handleFreePointerEnd = () => {
    const drag = freeDragStateRef.current;
    if (!drag.isDown) return;
    drag.isDown = false;
    if (drag.moved) {
      window.setTimeout(() => {
        suppressFreeClickRef.current = false;
      }, 120);
    }
  };

  // Casos exibidos na grelha de pastas físicas da página inicial (estritamente casos normais)
  const paidLatestCases = latestCases.filter((c) => !isPromotionalCase(c));
  const nonFeaturedPaidPool = paidLatestCases.filter(
    (c) => !activeFeaturedList.some((f) => f.id === c.id)
  );
  const showcaseCases = (
    nonFeaturedPaidPool.length >= 3
      ? nonFeaturedPaidPool
      : nonFeaturedPaidPool.length > 0
      ? nonFeaturedPaidPool
      : paidLatestCases
  ).slice(0, 3);

  return (
    <div className="pb-20">
      {/* 1. HERO NOIR CINEMATOGRÁFICO ANIMADO */}
      <section className="relative overflow-hidden border-b border-stone-800/90 bg-[#0A0A0C]">
        <HeroNoirAnimatedBackdrop
          suggestedCases={[...freeCases, ...activeFeaturedList, ...latestCases]}
          onSelectCase={onSelectCase}
        />

        <div className="relative z-10 pointer-events-none w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl space-y-6 pointer-events-auto">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.26em] text-red-500">
              COLD CASE · ARQUIVO CRIMINAL
            </div>

            <h1
              className="text-3xl sm:text-5xl lg:text-[3.5rem] font-cinzel font-black text-[#F2EFE9] tracking-tight leading-[1.08] uppercase"
              style={{ textWrap: 'balance' }}
            >
              INVESTIGUE OS CASOS. DESCUBRA A{' '}
              <span className="text-red-600">VERDADE.</span>
            </h1>

            <p className="text-base sm:text-lg text-stone-300 leading-relaxed max-w-xl">
              Dossiês criminais detalhados, pistas forenses, depoimentos contraditórios e um só objectivo: descobrir quem cometeu o crime.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                onClick={() => {
                  analyticsService.trackClick('hero_explore');
                  onExploreCatalog();
                }}
                type="button"
                className="inline-flex items-center gap-3 px-6 py-3.5 bg-red-700 hover:bg-red-600 active:bg-red-800 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_24px_rgba(185,28,28,0.35)]"
              >
                <span>Explorar Casos</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  analyticsService.trackClick('hero_how_it_works');
                  onHowItWorks();
                }}
                type="button"
                className="inline-flex items-center gap-2 px-5 py-3.5 border border-stone-700 hover:border-stone-500 bg-[#0A0A0C]/70 text-stone-200 hover:text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Como Funciona</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FAIXA EDITORIAL DE 3 PILARES */}
      <section className="border-b border-stone-800/90 bg-[#0D0D11]">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-stone-800/80">
            <div className="py-6 md:pr-8 flex items-center gap-4">
              <div className="w-10 h-10 border border-stone-800 bg-[#121217] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <div className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                  Dossiês Reais e Detalhados
                </div>
                <div className="text-xs font-mono text-stone-400 mt-0.5">
                  Laudos, álibis e provas materiais completas
                </div>
              </div>
            </div>

            <div className="py-6 md:px-8 flex items-center gap-4">
              <div className="w-10 h-10 border border-stone-800 bg-[#121217] flex items-center justify-center shrink-0">
                <Brain className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <div className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                  Desafie a sua Mente
                </div>
                <div className="text-xs font-mono text-stone-400 mt-0.5">
                  Ideal para noites a dois ou investigação a solo
                </div>
              </div>
            </div>

            <div className="py-6 md:pl-8 flex items-center gap-4">
              <div className="w-10 h-10 border border-stone-800 bg-[#121217] flex items-center justify-center shrink-0">
                <FileCheck2 className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <div className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                  Envio Manual do PDF
                </div>
                <div className="text-xs font-mono text-stone-400 mt-0.5">
                  Encomenda no WhatsApp · entrega até 24h
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. COMO FUNCIONA? — SECÇÃO EDITORIAL SOBREPOSTA À IMAGEM DE FUNDO */}
      <section className="relative overflow-hidden border-b border-stone-800/90 bg-[#0A0A0C]">
        {/* Imagem de fundo cinematográfica ancorada à direita */}
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={simpleImmersiveDeskImg}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-55 sm:opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/90 lg:via-[#0A0A0C]/78 to-[#0A0A0C]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-transparent to-[#0A0A0C]/70" />
        </div>

        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-16 lg:py-24">
          <div className="max-w-2xl space-y-5">
            <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-red-500">
              COMO FUNCIONA?
            </div>
            <h2
              className="text-2xl sm:text-3xl lg:text-4xl font-cinzel font-bold text-[#F2EFE9] leading-tight"
              style={{ textWrap: 'balance' }}
            >
              É Simples e Imersivo
            </h2>
            <p className="text-sm sm:text-base text-stone-200 leading-relaxed max-w-xl">
              Receba o dossiê completo em PDF, analise os laudos periciais, estude cada contradição nos depoimentos dos suspeitos e resolva o caso no seu ritmo antes de abrir o Envelope Selado final.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-stone-800/80 text-xs font-mono">
              <div className="pt-2">
                <span className="text-red-500 font-bold block">01. AUTOS INICIAIS</span>
                <span className="text-stone-300 mt-1 block">Cena do crime e autópsia</span>
              </div>
              <div className="pt-2">
                <span className="text-red-500 font-bold block">02. CONTRADIÇÕES</span>
                <span className="text-stone-300 mt-1 block">Álibis, CCTV e vestígios</span>
              </div>
              <div className="pt-2">
                <span className="text-red-500 font-bold block">03. ÚLTIMO ENVELOPE</span>
                <span className="text-stone-300 mt-1 block">Veredicto oficial lacrado</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={onHowItWorks}
                type="button"
                className="inline-flex items-center gap-2.5 px-5 py-3 border border-stone-700 hover:border-red-600 bg-[#0A0A0C]/80 hover:bg-red-950/40 text-[#F2EFE9] text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <span>Saber Mais</span>
                <ArrowRight className="w-4 h-4 text-red-500" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. PROCESSOS EM DESTAQUE (CARROSSEL ATÉ 3 CASOS) */}
      {activeFeaturedList.length > 0 && (
        <section className="border-b border-stone-800/90 bg-[#0D0D11]">
          <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-14 lg:py-16 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-800 pb-5">
              <div>
                <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-red-500 mb-1">
                  Processos Prioritários em Arquivo
                </div>
                <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                  Investigações em Destaque
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <CurrencySelector compact label="Moeda" />
                {/* Controlos de navegação frente / trás e selector numérico */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrevFeatured}
                    disabled={activeFeaturedList.length <= 1}
                    type="button"
                    aria-label="Caso em destaque anterior"
                    title="Anterior"
                    className="w-10 h-10 border border-stone-700 bg-[#121216] hover:border-red-600 hover:bg-red-950/30 disabled:opacity-40 disabled:cursor-not-allowed text-[#F2EFE9] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {activeFeaturedList.length > 1 && (
                    <div className="flex items-center gap-1" role="tablist" aria-label="Selecionar destaque">
                      {activeFeaturedList.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={idx === safeFeaturedIndex}
                          onClick={() => setActiveFeaturedIndex(idx)}
                          className={`h-10 px-3 border text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                            idx === safeFeaturedIndex
                              ? 'border-red-600 bg-red-700 text-white'
                              : 'border-stone-800 bg-[#121216] text-stone-400 hover:text-white hover:border-stone-600'
                          }`}
                        >
                          0{idx + 1}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={handleNextFeatured}
                    disabled={activeFeaturedList.length <= 1}
                    type="button"
                    aria-label="Próximo caso em destaque"
                    title="Seguinte"
                    className="w-10 h-10 border border-stone-700 bg-[#121216] hover:border-red-600 hover:bg-red-950/30 disabled:opacity-40 disabled:cursor-not-allowed text-[#F2EFE9] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={onExploreCatalog}
                  type="button"
                  className="text-xs font-mono text-stone-300 hover:text-red-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span>Ver arquivo completo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Pista deslizante horizontal */}
            <div className="overflow-hidden border border-stone-800 bg-[#121216]">
              <div
                className="flex transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${safeFeaturedIndex * 100}%)` }}
              >
                {activeFeaturedList.map((item, idx) => {
                  const rankNumber = idx + 1;
                  return (
                    <div
                      key={item.id}
                      className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch p-5 sm:p-7"
                    >
                      {/* Fotografia do processo */}
                      <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[300px] bg-[#0A0A0C] border border-stone-800 overflow-hidden">
                        <SafeImage
                          src={item.coverImage}
                          alt={item.title}
                          loading={idx === 0 ? 'eager' : 'lazy'}
                          fallbackLabel={item.caseNumber}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-3 left-3 bg-red-700 text-white font-mono text-xs font-black tracking-wider px-3 py-1">
                          {item.caseNumber}
                        </div>
                        <div className="absolute top-3 right-3 bg-[#0A0A0C]/90 border border-red-600/80 text-[#F2EFE9] font-cinzel font-black text-xl sm:text-2xl leading-none px-3 py-1.5 tabular-nums shadow-lg">
                          #{rankNumber}
                        </div>
                        <div
                          aria-hidden="true"
                          className="rubber-stamp-red absolute bottom-3 right-3 px-2.5 py-0.5 bg-[#D3B180]/90 font-mono font-black text-[10px] tracking-[0.2em] uppercase -rotate-6"
                        >
                          DESTAQUE 0{rankNumber}
                        </div>
                      </div>

                      {/* Dados do processo + Número Grande de Destaque */}
                      <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-2.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
                                <CategoryBadge category={item.category} size="xs" />
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-stone-200">
                                  <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  <span>
                                    {item.countryRegion || 'Internacional'} — {item.location}
                                  </span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <RatingBadge
                                  average={item.ratingAverage}
                                  count={item.ratingCount}
                                  compact
                                />
                              </div>

                              <h3 className="text-2xl sm:text-3xl font-cinzel font-black text-[#F2EFE9] leading-tight">
                                {item.title}
                              </h3>
                            </div>

                            {/* Número grande indicando o nível de destaque (01, 02, 03) */}
                            <div className="shrink-0 text-right border-l border-stone-800 pl-4 sm:pl-5 select-none">
                              <span className="block text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-stone-500">
                                Destaque
                              </span>
                              <span className="block text-5xl sm:text-6xl font-cinzel font-black text-red-600 leading-none tabular-nums">
                                0{rankNumber}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs font-mono text-stone-400">
                            {item.subtitle}
                          </p>

                          <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                            {item.shortSummary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-stone-800">
                          <div className="flex flex-wrap items-center gap-6 font-mono text-xs">
                            <div>
                              <span className="text-stone-500 uppercase text-[10px] block mb-1">
                                Dificuldade
                              </span>
                              <DifficultyPlate difficulty={item.difficulty} size="xs" showLevelBars />
                            </div>
                            <div>
                              <span className="text-stone-500 uppercase text-[10px] block">
                                Duração Média
                              </span>
                              <span className="text-[#F2EFE9] font-bold inline-flex items-center gap-1 tabular-nums">
                                <Clock className="w-3 h-3 text-stone-400" />
                                {item.estimatedDuration}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-500 uppercase text-[10px] block">
                                Jogadores
                              </span>
                              <span className="text-[#F2EFE9] font-bold inline-flex items-center gap-1">
                                <Users className="w-3 h-3 text-amber-400" />
                                {formatCasePlayers(item)}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-500 uppercase text-[10px] block">
                                Valor PDF
                              </span>
                              <CurrencyPrice
                                priceKz={item.priceKz}
                                amountClassName="text-lg font-bold text-[#F2EFE9]"
                                symbolClassName="text-xs text-emerald-400"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {activeFeaturedList.length > 1 && (
                              <div className="flex items-center gap-1.5 sm:hidden">
                                <button
                                  onClick={handlePrevFeatured}
                                  type="button"
                                  aria-label="Destaque anterior"
                                  className="w-10 h-10 border border-stone-700 bg-[#0A0A0C] text-stone-200 flex items-center justify-center cursor-pointer"
                                >
                                  <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={handleNextFeatured}
                                  type="button"
                                  aria-label="Próximo destaque"
                                  className="w-10 h-10 border border-stone-700 bg-[#0A0A0C] text-stone-200 flex items-center justify-center cursor-pointer"
                                >
                                  <ChevronRight className="w-4 h-4" />
                                </button>
                              </div>
                            )}

                            <button
                              onClick={() => {
                                analyticsService.trackClick('home_featured_case');
                                onSelectCase(item.id);
                              }}
                              type="button"
                              className="inline-flex items-center gap-2.5 px-6 py-3 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              <span>Consultar Processo</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4.5 EDIÇÃO PROMOCIONAL · CASOS PROMOCIONAIS (GRÁTIS OU VALOR ESPECIAL) */}
      {freeCases.length > 0 && (
        <section className="border-b border-emerald-900/45 bg-gradient-to-b from-[#09100E] via-[#0B0D11] to-[#08080B]">
          <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-14 lg:py-16 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-emerald-900/50 pb-5">
              <div className="space-y-1">
                <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-emerald-400">
                  Edição Promocional · Oferta Especial
                </div>
                <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                  {freeCases.length === 1 ? 'Caso Promocional' : 'Casos Promocionais'}
                </h2>
                <p className="text-xs sm:text-sm text-stone-400 max-w-2xl">
                  Investigações selecionadas em campanha promocional — gratuitas ou com valor especial. Deslize para explorar e solicite o dossiê completo pelo WhatsApp.
                </p>
              </div>

              {freeCases.length > 1 && (
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono text-emerald-300/85 tabular-nums hidden sm:inline whitespace-nowrap">
                    {freeCases.length} casos promocionais · deslize para ver todos
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleScrollFree('left')}
                      disabled={!freeCanScrollLeft}
                      type="button"
                      aria-label="Ver casos promocionais anteriores"
                      title="Anterior"
                      className="w-10 h-10 border border-emerald-800/70 bg-[#0C1713] hover:border-emerald-500 hover:bg-emerald-950/60 disabled:opacity-35 disabled:cursor-not-allowed text-emerald-100 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleScrollFree('right')}
                      disabled={!freeCanScrollRight}
                      type="button"
                      aria-label="Ver próximos casos promocionais"
                      title="Seguinte"
                      className="w-10 h-10 border border-emerald-800/70 bg-[#0C1713] hover:border-emerald-500 hover:bg-emerald-950/60 disabled:opacity-35 disabled:cursor-not-allowed text-emerald-100 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {freeCases.length === 1 ? (() => {
              const freeItem = freeCases[0];
              const isAngolaFree = (freeItem.countryRegion || '').toLowerCase().includes('angola');
              const isItemFree = isFreeCasePrice(freeItem.priceKz);
              return (
                <article
                  onClick={() => {
                    analyticsService.trackClick('home_free_case');
                    onSelectCase(freeItem.id);
                  }}
                  className="group cursor-pointer grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch p-5 sm:p-7 bg-gradient-to-br from-[#0C1713] via-[#111318] to-[#0B0C10] border border-emerald-700/60 hover:border-emerald-500 transition-all duration-200 shadow-[0_20px_50px_rgba(16,185,129,0.1)]"
                >
                  {/* Fotografia do dossiê gratuito */}
                  <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[280px] bg-[#0A0A0C] border border-emerald-900/70 overflow-hidden">
                    <SafeImage
                      src={freeItem.coverImage}
                      alt={freeItem.title}
                      fallbackLabel={freeItem.caseNumber}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none" />
                    <div className="absolute top-3 left-3 bg-[#090A0D]/90 border border-stone-700 text-[#F2EFE9] font-mono text-xs font-black tracking-wider px-3 py-1">
                      {freeItem.caseNumber}
                    </div>
                    <div className="absolute top-3 right-3">
                      <FreeCaseBadge
                        size="sm"
                        label={isItemFree ? 'GRÁTIS' : 'PROMOCIONAL'}
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="absolute bottom-3 right-3 px-2.5 py-0.5 border-2 border-emerald-700 bg-[#D7E8DF]/95 text-emerald-950 font-mono font-black text-[10px] tracking-[0.2em] uppercase -rotate-6 shadow"
                    >
                      {isItemFree ? 'EDIÇÃO GRÁTIS' : 'PROMOCIONAL'}
                    </div>
                  </div>

                  {/* Detalhes do caso gratuito */}
                  <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
                        <CategoryBadge category={freeItem.category} size="xs" />
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-stone-200">
                          <MapPin
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isAngolaFree ? 'text-emerald-400' : 'text-stone-300'
                            }`}
                          />
                          <span>
                            {freeItem.countryRegion || 'Internacional'} — {freeItem.location}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <RatingBadge
                          average={freeItem.ratingAverage}
                          count={freeItem.ratingCount}
                          compact
                        />
                      </div>

                      <div className="space-y-1.5">
                        <h3 className="text-2xl sm:text-3xl font-cinzel font-black text-[#F2EFE9] group-hover:text-emerald-300 transition-colors leading-tight">
                          {freeItem.title}
                        </h3>
                        {freeItem.subtitle && (
                          <p className="text-xs font-mono text-emerald-300/80">
                            {freeItem.subtitle}
                          </p>
                        )}
                      </div>

                      <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                        {freeItem.shortSummary}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-emerald-900/45">
                      <div className="flex flex-wrap items-center gap-6 font-mono text-xs">
                        <div>
                          <span className="text-stone-500 uppercase text-[10px] block mb-1">
                            Dificuldade
                          </span>
                          <DifficultyPlate difficulty={freeItem.difficulty} size="xs" showLevelBars />
                        </div>
                        <div>
                          <span className="text-stone-500 uppercase text-[10px] block">
                            Duração Média
                          </span>
                          <span className="text-[#F2EFE9] font-bold inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3 text-stone-400" />
                            {freeItem.estimatedDuration}
                          </span>
                        </div>
                        <div>
                          <span className="text-stone-500 uppercase text-[10px] block">
                            Jogadores
                          </span>
                          <span className="text-[#F2EFE9] font-bold inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-amber-400" />
                            {formatCasePlayers(freeItem)}
                          </span>
                        </div>
                        <div>
                          <span className="text-stone-500 uppercase text-[10px] block mb-1">
                            Valor PDF
                          </span>
                          <div className="flex items-center gap-2">
                            {isItemFree ? (
                              <>
                                <FreeCaseBadge size="sm" label="GRÁTIS" />
                                <span className="text-xs font-mono text-emerald-400 font-bold tabular-nums">
                                  0 Kz
                                </span>
                              </>
                            ) : (
                              <>
                                <FreeCaseBadge size="xs" label="PROMOCIONAL" />
                                <CurrencyPrice
                                  priceKz={freeItem.priceKz}
                                  amountClassName="text-base font-cinzel font-bold text-white"
                                  symbolClassName="text-xs font-mono font-bold text-emerald-400"
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          analyticsService.trackClick('home_free_case');
                          onSelectCase(freeItem.id);
                        }}
                        type="button"
                        className="inline-flex items-center gap-2.5 px-6 py-3 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-[0_6px_22px_rgba(5,150,105,0.3)]"
                      >
                        <span>{isItemFree ? 'Investigar Grátis' : 'Ver Promocional'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })() : (
              <div className="space-y-4">
                <div
                  ref={freeTrackRef}
                  onScroll={syncFreeScrollState}
                  onPointerDown={handleFreePointerDown}
                  onPointerMove={handleFreePointerMove}
                  onPointerUp={handleFreePointerEnd}
                  onPointerLeave={handleFreePointerEnd}
                  onPointerCancel={handleFreePointerEnd}
                  onDragStart={(e) => e.preventDefault()}
                  className="flex gap-6 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth pb-2 cursor-grab active:cursor-grabbing select-none"
                >
                  {freeCases.map((fc) => (
                    <div
                      key={fc.id}
                      className={`shrink-0 snap-start ${
                        freeCases.length === 2
                          ? 'w-[88%] sm:w-[70%] md:w-[calc(50%-12px)]'
                          : 'w-[86%] sm:w-[64%] md:w-[46%] lg:w-[31%]'
                      }`}
                    >
                      <CaseFolderCard
                        caseItem={fc}
                        onSelect={(id) => {
                          if (suppressFreeClickRef.current) return;
                          analyticsService.trackClick('home_free_case');
                          onSelectCase(id);
                        }}
                        mark={marks[fc.id] || null}
                        onToggleMark={toggleMark}
                      />
                    </div>
                  ))}
                </div>

                {(freeCanScrollLeft || freeCanScrollRight) && (
                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="flex-1 h-1 bg-stone-900 overflow-hidden" aria-hidden="true">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-150"
                        style={{
                          width: `${freeThumbWidthPct}%`,
                          marginLeft: `${freeScrollRatio * (100 - freeThumbWidthPct)}%`
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-emerald-300/80 whitespace-nowrap sm:hidden">
                      Deslize para o lado
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. PASTAS FÍSICAS EM ARQUIVO (RECORTE DO CATÁLOGO) */}
      {showcaseCases.length > 0 && (
        <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-14 lg:py-16 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-800 pb-5">
            <div>
              <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-stone-400 mb-1">
                Arquivo Confidencial Digitalizado
              </div>
              <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                Mais Processos Disponíveis
              </h2>
            </div>

            <button
              onClick={onExploreCatalog}
              type="button"
              className="text-xs font-mono text-red-400 hover:text-red-300 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Abrir todo o arquivo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {showcaseCases.map((c) => (
              <CaseFolderCard
                key={c.id}
                caseItem={c}
                onSelect={(id) => {
                  analyticsService.trackClick('catalog_case_card');
                  onSelectCase(id);
                }}
                mark={marks[c.id] || null}
                onToggleMark={toggleMark}
              />
            ))}
          </div>
        </section>
      )}

      {/* 6. BANNER FINAL DE CHAMADA À INVESTIGAÇÃO */}
      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 pt-4">
        <div className="bg-[#111116] border border-stone-800 px-6 py-7 sm:px-10 sm:py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-11 h-11 border border-amber-700/60 bg-amber-950/30 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-amber-400" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
                Pronto para aceitar o desafio?
              </h3>
              <p className="text-xs sm:text-sm text-stone-400">
                Escolha um caso nacional ou internacional e receba o dossiê completo via WhatsApp.
              </p>
            </div>
          </div>

          <button
            onClick={onExploreCatalog}
            type="button"
            className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
          >
            <span>Ver Casos</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
