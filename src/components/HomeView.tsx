import React from 'react';
import { ColdCaseItem } from '../types/case';
import {
  ArrowRight,
  ShieldCheck,
  Brain,
  FileCheck2,
  Award,
  MapPin,
  Clock
} from 'lucide-react';
import { RatingBadge } from './StarRating';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseFolderCard } from './CaseFolderCard';
import { SafeImage } from './SafeImage';
import simpleImmersiveDeskImg from '../assets/images/simple_immersive_desk_1796628524328.jpg';

const HERO_DETECTIVE_IMG = '/assets/aistudio/hero_detective_board.jpg';

interface HomeViewProps {
  featuredCase: ColdCaseItem | null;
  latestCases: ColdCaseItem[];
  onSelectCase: (caseId: string) => void;
  onExploreCatalog: () => void;
  onHowItWorks: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  featuredCase,
  latestCases,
  onSelectCase,
  onExploreCatalog,
  onHowItWorks
}) => {
  const { marks, toggleMark } = useVisitorMarks();

  // Casos exibidos na grelha de pastas físicas da página inicial
  const showcaseCases = (
    featuredCase
      ? latestCases.filter((c) => c.id !== featuredCase.id)
      : latestCases
  ).slice(0, 3);

  return (
    <div className="pb-20">
      {/* 1. HERO NOIR CINEMATOGRÁFICO */}
      <section className="relative overflow-hidden border-b border-stone-800/90 bg-[#0A0A0C]">
        {/* Imagem de fundo noir ancorada à direita */}
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={HERO_DETECTIVE_IMG}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-55 sm:opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/90 lg:via-[#0A0A0C]/75 to-[#0A0A0C]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-transparent to-[#0A0A0C]/70" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl space-y-6">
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
                onClick={onExploreCatalog}
                type="button"
                className="inline-flex items-center gap-3 px-6 py-3.5 bg-red-700 hover:bg-red-600 active:bg-red-800 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_24px_rgba(185,28,28,0.35)]"
              >
                <span>Explorar Casos</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onHowItWorks}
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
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

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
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
                <span className="text-red-500 font-bold block">03. ENVELOPE #03</span>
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

      {/* 4. PROCESSO PRINCIPAL EM DESTAQUE */}
      {featuredCase && (
        <section className="border-b border-stone-800/90 bg-[#0D0D11]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-800 pb-5">
              <div>
                <div className="text-xs font-mono font-bold uppercase tracking-[0.22em] text-red-500 mb-1">
                  Processo Prioritário em Arquivo
                </div>
                <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                  Investigação em Destaque
                </h2>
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch bg-[#121216] border border-stone-800 p-5 sm:p-7">
              {/* Fotografia do processo */}
              <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[300px] bg-[#0A0A0C] border border-stone-800 overflow-hidden">
                <SafeImage
                  src={featuredCase.coverImage}
                  alt={featuredCase.title}
                  loading="eager"
                  fallbackLabel={featuredCase.caseNumber}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-red-700 text-white font-mono text-xs font-black tracking-wider px-3 py-1">
                  {featuredCase.caseNumber}
                </div>
                <div
                  aria-hidden="true"
                  className="rubber-stamp-red absolute bottom-3 right-3 px-2.5 py-0.5 bg-[#D3B180]/90 font-mono font-black text-[10px] tracking-[0.2em] uppercase -rotate-6"
                >
                  EM DESTAQUE
                </div>
              </div>

              {/* Dados do processo */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
                    <span className="text-red-400 font-bold uppercase">{featuredCase.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-stone-200">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>
                        {featuredCase.countryRegion || 'Internacional'} — {featuredCase.location}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <RatingBadge
                      average={featuredCase.ratingAverage}
                      count={featuredCase.ratingCount}
                      compact
                    />
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-cinzel font-black text-[#F2EFE9] leading-tight">
                    {featuredCase.title}
                  </h3>

                  <p className="text-xs font-mono text-stone-400">
                    {featuredCase.subtitle}
                  </p>

                  <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                    {featuredCase.shortSummary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-stone-800">
                  <div className="flex flex-wrap items-center gap-6 font-mono text-xs">
                    <div>
                      <span className="text-stone-500 uppercase text-[10px] block">
                        Dificuldade
                      </span>
                      <span className="text-[#F2EFE9] font-bold">{featuredCase.difficulty}</span>
                    </div>
                    <div>
                      <span className="text-stone-500 uppercase text-[10px] block">
                        Duração Média
                      </span>
                      <span className="text-[#F2EFE9] font-bold inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 text-stone-400" />
                        {featuredCase.estimatedDuration}
                      </span>
                    </div>
                    <div>
                      <span className="text-stone-500 uppercase text-[10px] block">
                        Valor PDF
                      </span>
                      <span className="text-lg font-bold text-[#F2EFE9] tabular-nums">
                        {featuredCase.priceKz.toLocaleString('pt-AO')}{' '}
                        <span className="text-xs text-emerald-400">Kz</span>
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => onSelectCase(featuredCase.id)}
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
        </section>
      )}

      {/* 5. PASTAS FÍSICAS EM ARQUIVO (RECORTE DO CATÁLOGO) */}
      {showcaseCases.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16 space-y-8">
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
                onSelect={onSelectCase}
                mark={marks[c.id] || null}
                onToggleMark={toggleMark}
              />
            ))}
          </div>
        </section>
      )}

      {/* 6. BANNER FINAL DE CHAMADA À INVESTIGAÇÃO */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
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
