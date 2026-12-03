import React from 'react';
import { ColdCaseItem } from '../types/case';
import { ArrowRight, MapPin } from 'lucide-react';
import { RatingBadge } from './StarRating';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseNumberPlate, DifficultyPlate, LocationPlate } from './DossierMetaPlates';
import { SafeImage } from './SafeImage';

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
  const { marks } = useVisitorMarks();
  const secondaryLead = latestCases.find((c) => c.id !== featuredCase?.id) || latestCases[0] || null;
  const archiveRows = latestCases.filter((c) => c.id !== secondaryLead?.id).slice(0, 4);

  return (
    <div className="pb-24">
      {/* 1. EDITORIAL MASTHEAD & ASYMMETRIC OPENING SPREAD */}
      <section className="border-b border-stone-800">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
          {/* Quiet editorial dateline */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-10 border-b border-stone-800/80 text-xs font-mono text-stone-400">
            <span>Arquivo Criminal COLD CASE · Edição Angola & Internacional</span>
            <span>Atendimento WhatsApp: +244 942 957 433</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Column: Editorial Lead (7 cols) */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <h1
                  className="text-4xl sm:text-5xl lg:text-6xl font-cinzel font-black text-[#F2EFE9] tracking-tight leading-[1.06]"
                  style={{ textWrap: 'balance' }}
                >
                  Investigue autos reais de ficção. Descubra quem mente.
                </h1>

                <p className="text-base sm:text-lg text-stone-300 leading-relaxed max-w-xl">
                  Dossiês policiais completos em PDF para jogar a dois ou a solo. Analise autópsias, registo de câmaras, depoimentos contraditórios e abra o envelope selado apenas quando tiver o veredicto.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <button
                  onClick={onExploreCatalog}
                  type="button"
                  className="inline-flex items-center gap-3 px-6 py-3.5 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Consultar Arquivo de Casos</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={onHowItWorks}
                  type="button"
                  className="text-xs font-mono uppercase tracking-wider text-stone-300 hover:text-[#F2EFE9] border-b border-stone-700 hover:border-red-600 pb-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ler o Método de Investigação
                </button>
              </div>
            </div>

            {/* Right Column: Official COLD CASE Emblem Plate (5 cols) */}
            <div className="lg:col-span-5 flex flex-col justify-center">
              <figure className="flex flex-col items-center">
                <div className="w-full max-w-[380px] aspect-square bg-[#0E0E11] border border-stone-800 p-4 flex items-center justify-center">
                  <SafeImage
                    src="/assets/aistudio/emblem_hero.webp"
                    alt="COLD CASE — Investigue. Descubra. Resolva."
                    loading="eager"
                    fallbackLabel="COLD CASE"
                    className="w-full h-full object-contain"
                  />
                </div>
                <figcaption className="w-full max-w-[380px] mt-2.5 flex items-center justify-between text-[11px] font-mono text-stone-500">
                  <span>Selo Oficial COLD CASE</span>
                  <span>Envio manual via WhatsApp</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* 2. OPERATIONAL UTILITY STRIP (Full-width ruled ribbon) */}
      <section className="border-b border-stone-800 bg-[#0E0E11]">
        <div className="max-w-7xl mx-auto px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8 text-xs font-mono">
          <div className="flex items-center justify-between md:justify-start md:gap-3">
            <span className="text-stone-500 uppercase">Edições Nacionais</span>
            <span className="text-[#F2EFE9]">Casos em Angola com tarifa acessível</span>
          </div>
          <div className="flex items-center justify-between md:justify-start md:gap-3 md:border-l md:border-stone-800 md:pl-8">
            <span className="text-stone-500 uppercase">Entrega</span>
            <span className="text-[#F2EFE9]">Manual via WhatsApp após confirmação</span>
          </div>
          <div className="flex items-center justify-between md:justify-start md:gap-3 md:border-l md:border-stone-800 md:pl-8">
            <span className="text-stone-500 uppercase">Comunidade</span>
            <span className="text-[#F2EFE9]">Avaliação aberta de 1 a 5 estrelas 🌟</span>
          </div>
        </div>
      </section>

      {/* 3. LEAD DOSSIER SPOTLIGHT (Asymmetric 5/7 split) */}
      {featuredCase && (
        <section className="border-b border-stone-800">
          <div className="max-w-7xl mx-auto px-6 py-14 lg:py-20">
            <div className="flex items-baseline justify-between gap-4 pb-6 mb-8 border-b border-stone-800">
              <div>
                <div className="text-xs font-mono uppercase tracking-widest text-red-500 mb-1">
                  Processo em Destaque
                </div>
                <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                  {featuredCase.title}
                </h2>
              </div>

              <button
                onClick={onExploreCatalog}
                type="button"
                className="text-xs font-mono text-stone-400 hover:text-[#F2EFE9] transition-colors cursor-pointer hidden sm:inline-flex items-center gap-1.5"
              >
                <span>Ver todo o arquivo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              {/* Cover Frame */}
              <div className="lg:col-span-5 relative aspect-[4/3] lg:aspect-auto max-h-[420px] lg:max-h-none lg:min-h-[320px] bg-[#111114] border border-stone-800 overflow-hidden flex items-center justify-center">
                {featuredCase.coverImage ? (
                  <>
                    <SafeImage
                      src={featuredCase.coverImage}
                      alt={featuredCase.title}
                      loading="eager"
                      fallbackLabel={featuredCase.caseNumber}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C]/80 via-transparent to-transparent pointer-events-none" />
                  </>
                ) : (
                  <div className="text-center px-6 space-y-2">
                    <div className="text-xs font-mono text-red-500 font-bold">{featuredCase.caseNumber}</div>
                    <div className="text-xs font-mono text-stone-500 uppercase">Arquivo Confidencial</div>
                  </div>
                )}
              </div>

              {/* Structured Accession & Editorial Summary */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CaseNumberPlate caseNumber={featuredCase.caseNumber} size="md" />
                    <DifficultyPlate difficulty={featuredCase.difficulty} size="md" />
                    <LocationPlate
                      countryRegion={featuredCase.countryRegion}
                      location={featuredCase.location}
                      compact
                    />
                    <RatingBadge average={featuredCase.ratingAverage} count={featuredCase.ratingCount} compact />
                    {marks[featuredCase.id] === 'played' && (
                      <span className="text-xs font-mono text-emerald-400 font-bold">· Já jogado</span>
                    )}
                    {marks[featuredCase.id] === 'wishlist' && (
                      <span className="text-xs font-mono text-amber-300 font-bold">· Quero jogar</span>
                    )}
                  </div>

                  <p className="text-sm font-mono text-stone-300">
                    {featuredCase.subtitle}
                  </p>

                  <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-2xl">
                    {featuredCase.shortSummary}
                  </p>

                  {/* Hairline Accession Metadata Grid */}
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-stone-800 text-xs font-mono">
                    <div>
                      <dt className="text-stone-500 uppercase text-[10px]">Localização</dt>
                      <dd className="text-[#F2EFE9] font-bold mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                        <span className="truncate">{featuredCase.countryRegion || 'Internacional'}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-stone-500 uppercase text-[10px]">Dificuldade</dt>
                      <dd className="text-[#F2EFE9] font-bold mt-1">{featuredCase.difficulty}</dd>
                    </div>
                    <div>
                      <dt className="text-stone-500 uppercase text-[10px]">Duração</dt>
                      <dd className="text-[#F2EFE9] font-bold mt-1 tabular-nums">{featuredCase.estimatedDuration}</dd>
                    </div>
                    <div>
                      <dt className="text-stone-500 uppercase text-[10px]">Vítima</dt>
                      <dd className="text-[#F2EFE9] font-bold mt-1 truncate">{featuredCase.victim.name}</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div>
                    <span className="text-[10px] font-mono text-stone-500 uppercase block">
                      Valor do Dossiê
                    </span>
                    <div className="text-2xl font-mono font-bold text-[#F2EFE9] tabular-nums">
                      {featuredCase.priceKz.toLocaleString('pt-AO')}{' '}
                      <span className="text-sm text-emerald-400">Kz</span>
                    </div>
                  </div>

                  <button
                    onClick={() => onSelectCase(featuredCase.id)}
                    type="button"
                    className="inline-flex items-center gap-2.5 px-6 py-3 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <span>Examinar Processo</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. ASYMMETRIC ARCHIVE SPREAD: Secondary Lead + Ruled Index List */}
      {latestCases.length > 0 && (
        <section className="border-b border-stone-800">
          <div className="max-w-7xl mx-auto px-6 py-14 lg:py-20">
            <div className="flex items-baseline justify-between gap-4 pb-6 mb-10 border-b border-stone-800">
              <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                Índice de Inquéritos Publicados
              </h2>
              <button
                onClick={onExploreCatalog}
                type="button"
                className="text-xs font-mono text-red-400 hover:text-red-300 transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>Ver todos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
              {/* Left (6 cols): Framed Secondary Dossier Card */}
              {secondaryLead && (
                <article
                  onClick={() => onSelectCase(secondaryLead.id)}
                  className="lg:col-span-6 group cursor-pointer flex flex-col justify-between bg-[#111114] border border-stone-800 hover:border-stone-600 transition-colors"
                >
                  <div>
                    <div className="bg-[#0B0B0E] border-b border-stone-800 px-5 py-3 flex items-center justify-between gap-2">
                      <CaseNumberPlate caseNumber={secondaryLead.caseNumber} />
                      <DifficultyPlate difficulty={secondaryLead.difficulty} />
                    </div>

                    <div className="aspect-[16/10] bg-[#0A0A0C] border-b border-stone-800 overflow-hidden flex items-center justify-center">
                      {secondaryLead.coverImage ? (
                        <SafeImage
                          src={secondaryLead.coverImage}
                          alt={secondaryLead.title}
                          fallbackLabel={secondaryLead.caseNumber}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <span className="text-xs font-mono text-stone-500 uppercase">{secondaryLead.caseNumber}</span>
                      )}
                    </div>

                    <div className="p-6 space-y-4">
                      <LocationPlate
                        countryRegion={secondaryLead.countryRegion}
                        location={secondaryLead.location}
                      />

                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-400">
                        <span>{secondaryLead.category}</span>
                        <span aria-hidden="true">·</span>
                        <RatingBadge average={secondaryLead.ratingAverage} count={secondaryLead.ratingCount} compact />
                        {marks[secondaryLead.id] === 'played' && (
                          <span className="text-emerald-400 font-bold">· Já jogado</span>
                        )}
                        {marks[secondaryLead.id] === 'wishlist' && (
                          <span className="text-amber-300 font-bold">· Quero jogar</span>
                        )}
                      </div>

                      <h3 className="text-2xl font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors">
                        {secondaryLead.title}
                      </h3>

                      <p className="text-sm text-stone-300 leading-relaxed line-clamp-3">
                        {secondaryLead.shortSummary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-[#0C0C0F] border-t border-stone-800 flex items-center justify-between font-mono text-xs">
                    <span className="text-stone-300">{secondaryLead.estimatedDuration}</span>
                    <span className="text-lg font-bold text-[#F2EFE9] tabular-nums">
                      {secondaryLead.priceKz.toLocaleString('pt-AO')}{' '}
                      <span className="text-emerald-400 text-xs">Kz</span>
                    </span>
                  </div>
                </article>
              )}

              {/* Right (6 cols): Editorial Ruled List of Remaining Cases */}
              <div className="lg:col-span-6 lg:border-l lg:border-stone-800 lg:pl-10 flex flex-col justify-between">
                <div className="divide-y divide-stone-800 border-t border-b border-stone-800">
                  {archiveRows.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => onSelectCase(c.id)}
                      className="py-5 group cursor-pointer flex items-start justify-between gap-4 hover:bg-[#111114] px-3 -mx-3 transition-colors"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <CaseNumberPlate caseNumber={c.caseNumber} />
                          <DifficultyPlate difficulty={c.difficulty} />
                          <LocationPlate
                            countryRegion={c.countryRegion}
                            location={c.location}
                            compact
                          />
                        </div>
                        <h4 className="text-base font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors truncate">
                          {c.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-400">
                          <span>{c.category}</span>
                          {marks[c.id] === 'played' && (
                            <span className="text-emerald-400 font-bold">· Já jogado</span>
                          )}
                          {marks[c.id] === 'wishlist' && (
                            <span className="text-amber-300 font-bold">· Quero jogar</span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-1.5 font-mono">
                        <div className="text-sm font-bold text-[#F2EFE9] tabular-nums">
                          {c.priceKz.toLocaleString('pt-AO')} <span className="text-emerald-400 text-xs">Kz</span>
                        </div>
                        <div>
                          <RatingBadge average={c.ratingAverage} count={c.ratingCount} compact />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-6 flex items-center justify-between text-xs font-mono text-stone-400">
                  <span>Todos os casos incluem folha de dedução e envelope selado.</span>
                  <button
                    onClick={onExploreCatalog}
                    type="button"
                    className="text-[#F2EFE9] hover:text-red-400 underline underline-offset-4 cursor-pointer shrink-0 ml-4"
                  >
                    Abrir Catálogo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. THREE-PHASE INVESTIGATION METHOD (Clean numbered columns without boxed cards) */}
      <section className="max-w-7xl mx-auto px-6 pt-14 lg:pt-20">
        <div className="max-w-xl mb-10 space-y-2">
          <div className="text-xs font-mono uppercase tracking-widest text-stone-400">
            Estrutura do Dossiê
          </div>
          <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
            Como se desenrola cada investigação
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-0 border-t border-stone-800 pt-8">
          <div className="md:pr-8 space-y-2.5">
            <div className="text-xs font-mono text-red-500 font-bold">01. Os Autos Iniciais</div>
            <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Laudos e Cena do Crime
            </h3>
            <p className="text-sm text-stone-400 leading-relaxed">
              Recebe o relatório médico-legal do IML, fotografias periciais, moldes de vestígios e os recortes da imprensa local.
            </p>
          </div>

          <div className="md:px-8 md:border-l md:border-stone-800 space-y-2.5">
            <div className="text-xs font-mono text-red-500 font-bold">02. O Confronto</div>
            <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Interrogatórios e Álibis
            </h3>
            <p className="text-sm text-stone-400 leading-relaxed">
              Cruze os depoimentos dos suspeitos com os registos horários e laudos toxicológicos até encontrar a contradição decisiva.
            </p>
          </div>

          <div className="md:pl-8 md:border-l md:border-stone-800 space-y-2.5">
            <div className="text-xs font-mono text-red-500 font-bold">03. O Lacre Final</div>
            <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Veredicto e Envelope Selado
            </h3>
            <p className="text-sm text-stone-400 leading-relaxed">
              Registe a sua acusação na folha de dedução e só então abra a última secção do dossiê para conferir a reconstituição oficial.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
