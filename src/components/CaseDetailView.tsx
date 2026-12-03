import React, { useState, useMemo, useEffect } from 'react';
import { ColdCaseItem, PublicEvidenceImage, InvestigationDocument } from '../types/case';
import {
  ArrowLeft,
  ArrowRight,
  MessageSquare,
  MapPin,
  Lock,
  ZoomIn,
  X,
  Check,
  CheckCheck,
  Bookmark
} from 'lucide-react';
import { RatingBadge, CaseRatingBox, formatRatingPt } from './StarRating';
import { useVisitorMarks } from '../services/visitorProgress';
import { CaseNumberPlate, DifficultyPlate, LocationPlate } from './DossierMetaPlates';
import { SafeImage } from './SafeImage';

interface CaseDetailViewProps {
  caseItem: ColdCaseItem;
  allCases?: ColdCaseItem[];
  onSelectCase?: (caseId: string) => void;
  onBackToCatalog: () => void;
}

export const CaseDetailView: React.FC<CaseDetailViewProps> = ({
  caseItem,
  allCases = [],
  onSelectCase,
  onBackToCatalog
}) => {
  const [selectedImage, setSelectedImage] = useState<PublicEvidenceImage | null>(null);
  const { marks, toggleMark } = useVisitorMarks();
  const currentMark = marks[caseItem.id] || null;

  const relatedCases = useMemo(() => {
    const others = allCases.filter((c) => c.id !== caseItem.id && c.status === 'PUBLICADO');
    if (others.length === 0) return [];
    return [...others]
      .sort((a, b) => {
        const score = (c: ColdCaseItem) => {
          let s = 0;
          if (c.category === caseItem.category) s += 3;
          if ((c.countryRegion || '') === (caseItem.countryRegion || '')) s += 2;
          if (c.difficulty === caseItem.difficulty) s += 1;
          return s;
        };
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return (b.ratingAverage || 0) - (a.ratingAverage || 0);
      })
      .slice(0, 3);
  }, [allCases, caseItem]);

  // WhatsApp link with Case number, title, location, difficulty, and price in Kz
  const whatsappNumber = '244942957433';
  const whatsappText = encodeURIComponent(
    `Olá! Gostaria de adquirir o Dossiê Criminal do ${caseItem.caseNumber}: ${caseItem.title} (Dificuldade: ${caseItem.difficulty} · Valor: ${caseItem.priceKz.toLocaleString('pt-AO')} Kz). Pretendo efectuar o pagamento e enviar o comprovativo para receber o PDF.`
  );
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${whatsappText}`;

  useEffect(() => {
    if (!selectedImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedImage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedImage]);

  const isAngola = (caseItem.countryRegion || '').toLowerCase().includes('angola');

  const docsToRender: InvestigationDocument[] =
    caseItem.investigationDocs && caseItem.investigationDocs.length > 0
      ? caseItem.investigationDocs
      : [
          {
            id: 'doc-auto-1',
            title: 'Laudo Médico-Legal & Relatório Toxicológico',
            category: 'Laudo Pericial',
            previewSnippet:
              'Análise minuciosa de absorção bioquímica, janela temporal de colapso físico e verificação de marcas sem sinais de luta corporal.',
            securityLevel: 'CONFIDENCIAL'
          },
          {
            id: 'doc-auto-2',
            title: 'Auto de Apreensão & Registo de Vestígios',
            category: 'Vestígios & Balística',
            previewSnippet:
              'Vestígios materiais colhidos na cena do crime, impressões digitais latentes e análise de campo.',
            securityLevel: 'CONFIDENCIAL'
          },
          {
            id: 'doc-auto-3',
            title: 'Transcrição do Interrogatório dos Suspeitos',
            category: 'Interrogatório',
            previewSnippet:
              'Declarações formais com incongruências nos horários de permanência e contradições nos álibis.',
            securityLevel: 'PARCIAL'
          },
          {
            id: 'doc-auto-4',
            title: 'Envelope Selado com Solução Oficial Minuto a Minuto',
            category: 'Envelope Selado',
            previewSnippet:
              'Envelope lacrado que desvenda o autor, o motivo irrefutável e a cronologia exacta para verificação final.',
            securityLevel: 'LACRADO'
          }
        ];

  const visibleEvidence = caseItem.evidenceImages
    .filter((img) => img.isVisible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-14">
      {/* Top Breadcrumb & High-Contrast Case Plates */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800 pb-5">
        <button
          onClick={onBackToCatalog}
          type="button"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-stone-300 hover:text-[#F2EFE9] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar ao Arquivo</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <CaseNumberPlate caseNumber={caseItem.caseNumber} size="md" />
          <DifficultyPlate difficulty={caseItem.difficulty} size="md" />
          <LocationPlate countryRegion={caseItem.countryRegion} location={caseItem.location} compact />
          <RatingBadge average={caseItem.ratingAverage} count={caseItem.ratingCount} compact />
        </div>
      </div>

      {/* Main Asymmetric Split: Left Dossier Narrative (7 cols) + Right Sticky Acquisition Module (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* LEFT COLUMN (7 cols) */}
        <div className="lg:col-span-7 space-y-12">
          {/* Headline & Cover Photograph */}
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono uppercase tracking-wider text-stone-400">
                <span className="text-red-400 font-bold">{caseItem.category}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-stone-200">
                  <MapPin className="w-3.5 h-3.5 text-red-500" />
                  <span>{caseItem.location}</span>
                </span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-cinzel font-black text-[#F2EFE9] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {caseItem.title}
              </h1>

              <p className="text-sm font-mono text-stone-400">
                {caseItem.subtitle}
              </p>
            </div>

            {caseItem.coverImage && (
              <figure>
                <div className="aspect-[16/10] bg-[#111114] border border-stone-800 overflow-hidden">
                  <SafeImage
                    src={caseItem.coverImage}
                    alt={caseItem.title}
                    loading="eager"
                    fallbackLabel={caseItem.caseNumber}
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-500">
                  <span>Capa oficial do processo {caseItem.caseNumber}</span>
                  <span>Local do facto: {caseItem.location} ({caseItem.countryRegion || 'Internacional'})</span>
                </figcaption>
              </figure>
            )}

            {/* Mobile Immediate Acquisition Strip */}
            <div className="lg:hidden border border-stone-800 bg-[#111114] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 block">
                    Valor do Dossiê PDF
                  </span>
                  <div className="text-xl font-mono font-bold text-[#F2EFE9] tabular-nums">
                    {caseItem.priceKz.toLocaleString('pt-AO')}{' '}
                    <span className="text-xs text-emerald-400">Kz</span>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] text-stone-400">
                  <div>Express: <strong className="text-[#F2EFE9] select-all">942874297</strong></div>
                  <div className="text-emerald-400">Envio até 24h</div>
                </div>
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-red-700 hover:bg-red-600 active:bg-red-800 text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <MessageSquare className="w-4 h-4 fill-white" />
                <span>Pedir via WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Crime Context Narrative */}
          <section className="space-y-4 border-t border-stone-800 pt-8">
            <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Contexto da Ocorrência
            </h2>
            <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-2xl">
              {caseItem.fullDescription}
            </p>
          </section>

          {/* Victim Forensic Accession Table */}
          <section className="space-y-6 border-t border-stone-800 pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
                Ficha Forense da Vítima
              </h2>
              <span className="text-xs font-mono text-stone-400">
                {caseItem.crimeDate}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-6 items-start">
              {caseItem.victim.photoUrl && (
                <div className="w-24 h-32 shrink-0 border border-stone-800 bg-[#111114] overflow-hidden">
                  <SafeImage
                    src={caseItem.victim.photoUrl}
                    alt={caseItem.victim.name}
                    fallbackLabel="Vítima"
                    className="w-full h-full object-cover grayscale contrast-125"
                  />
                </div>
              )}

              <dl className="flex-1 w-full divide-y divide-stone-800 border-t border-b border-stone-800 text-xs font-mono">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-stone-500 uppercase">Identificação</dt>
                  <dd className="text-[#F2EFE9] font-bold text-right">
                    {caseItem.victim.name} ({caseItem.victim.age} anos)
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-stone-500 uppercase">Ocupação</dt>
                  <dd className="text-stone-300 text-right">{caseItem.victim.occupation}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-stone-500 uppercase">Localização</dt>
                  <dd className="text-stone-300 text-right">
                    {caseItem.location} · {caseItem.countryRegion || 'Internacional'}
                  </dd>
                </div>
              </dl>
            </div>

            <p className="text-sm text-stone-300 leading-relaxed max-w-2xl">
              {caseItem.victim.biography}
            </p>
          </section>

          {/* Investigation Documents (Ruled Editorial List, no nested cards) */}
          <section className="space-y-6 border-t border-stone-800 pt-8">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase tracking-widest text-red-500">
                Peças Incluídas no Dossiê Completo
              </div>
              <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
                Documentos Periciais do Inquérito
              </h2>
            </div>

            <div className="divide-y divide-stone-800 border-t border-b border-stone-800">
              {docsToRender.map((doc, idx) => (
                <div key={doc.id || idx} className="py-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-stone-400 uppercase">{doc.category}</span>
                    <span className="text-red-400 font-bold">
                      [{doc.securityLevel}]
                    </span>
                  </div>
                  <h3 className="text-base font-cinzel font-bold text-[#F2EFE9]">
                    {doc.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 leading-relaxed max-w-2xl">
                    {doc.previewSnippet}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-red-500 shrink-0" />
                      <span>Conteúdo integral enviado após aquisição</span>
                    </span>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-red-400 hover:text-red-300 underline underline-offset-4"
                    >
                      Solicitar via WhatsApp
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Included Items List */}
          <section className="space-y-4 border-t border-stone-800 pt-8">
            <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Conteúdo do Arquivo Digital (PDF)
            </h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-xs sm:text-sm text-stone-300">
              {caseItem.includedItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): Sticky Acquisition Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 border border-stone-800 bg-[#111114] p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3 border-b border-stone-800 pb-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase tracking-widest text-stone-400">
                Aquisição Directa
              </div>
              <CaseNumberPlate caseNumber={caseItem.caseNumber} size="md" />
            </div>
            <div className="text-right">
              <div className="text-2xl font-mono font-bold text-[#F2EFE9] tabular-nums">
                {caseItem.priceKz.toLocaleString('pt-AO')}{' '}
                <span className="text-sm text-emerald-400">Kz</span>
              </div>
              {isAngola && (
                <span className="text-[10px] font-mono text-emerald-400 uppercase">
                  Tarifa Nacional · Angola
                </span>
              )}
            </div>
          </div>

          <div className="bg-[#0A0A0C] border border-stone-800 p-4 space-y-2.5 text-xs font-mono">
            <div className="text-stone-200 font-bold uppercase tracking-wider text-[11px]">
              Pagamento & Recebimento
            </div>
            <div className="flex items-center justify-between gap-2 text-stone-400">
              <span>Multicaixa Express:</span>
              <span className="text-[#F2EFE9] font-bold select-all tabular-nums">942874297</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-stone-400">
              <span>Outro meio:</span>
              <span className="text-stone-200">Transferência Bancária</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-stone-400">
              <span>Envio após comprovativo:</span>
              <span className="text-emerald-400 font-bold">Até 24H via WhatsApp</span>
            </div>
            <p className="text-[11px] text-stone-400 leading-relaxed pt-1 border-t border-stone-800/80">
              <strong className="text-[#F2EFE9]">Pagamento antecipado:</strong> o pagamento é efectuado primeiro; o dossiê é enviado após validação do comprovativo. PDF compatível com telemóvel, tablet ou impressão A4.
            </p>
          </div>

          <dl className="divide-y divide-stone-800 border-t border-b border-stone-800 text-xs font-mono">
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500">Local do Caso</dt>
              <dd className="text-[#F2EFE9] font-bold text-right">
                {caseItem.countryRegion || 'Internacional'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500 shrink-0">Cenário</dt>
              <dd className="text-stone-300 text-right truncate min-w-0 max-w-[60%]">{caseItem.location}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500">Dificuldade</dt>
              <dd className="text-[#F2EFE9] font-bold">{caseItem.difficulty}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500">Duração</dt>
              <dd className="text-stone-300 tabular-nums">{caseItem.estimatedDuration}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500">Participantes</dt>
              <dd className="text-stone-300">{caseItem.playerCount}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500">Classificação</dt>
              <dd className="text-amber-300 font-bold tabular-nums">
                {caseItem.ratingCount && caseItem.ratingCount > 0
                  ? `${formatRatingPt(caseItem.ratingAverage || 0)} 🌟 (${caseItem.ratingCount})`
                  : 'Sem votos ainda'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-stone-500">WhatsApp Oficial</dt>
              <dd className="text-stone-300 tabular-nums">+244 942 957 433</dd>
            </div>
          </dl>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2.5 py-4 px-6 bg-red-700 hover:bg-red-600 active:bg-red-800 text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <MessageSquare className="w-4 h-4 fill-white" />
            <span>Enviar Comprovativo / Pedir no WhatsApp</span>
          </a>

          <div className="text-[11px] font-mono text-stone-500 text-center">
            Pagamento prévio · Atendimento directo em até 24h
          </div>

          {/* Discreet Browser-Saved Progress Toggle (No login required) */}
          <div className="border-t border-stone-800 pt-4 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-stone-500">
              <span>Diário Pessoal</span>
              <span>Guardado neste navegador</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => toggleMark(caseItem.id, 'played')}
                type="button"
                aria-pressed={currentMark === 'played'}
                className={`py-2 px-3 border text-xs font-mono flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  currentMark === 'played'
                    ? 'border-emerald-700 bg-emerald-950/40 text-emerald-300 font-bold'
                    : 'border-stone-800 bg-[#0A0A0C] text-stone-400 hover:text-[#F2EFE9] hover:border-stone-700'
                }`}
              >
                <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Já Jogado</span>
              </button>
              <button
                onClick={() => toggleMark(caseItem.id, 'wishlist')}
                type="button"
                aria-pressed={currentMark === 'wishlist'}
                className={`py-2 px-3 border text-xs font-mono flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  currentMark === 'wishlist'
                    ? 'border-amber-700 bg-amber-950/40 text-amber-300 font-bold'
                    : 'border-stone-800 bg-[#0A0A0C] text-stone-400 hover:text-[#F2EFE9] hover:border-stone-700'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0" />
                <span>Quero Jogar</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Interactive 1-5 Star Rating Section (Open to all visitors, 1 vote per person) */}
      <CaseRatingBox
        caseId={caseItem.id}
        caseNumber={caseItem.caseNumber}
        ratingAverage={caseItem.ratingAverage}
        ratingCount={caseItem.ratingCount}
        userRating={caseItem.userRating}
      />

      {/* Authorized Evidence Plates */}
      {visibleEvidence.length > 0 && (
        <section className="space-y-6">
          <div className="space-y-1">
            <div className="text-xs font-mono uppercase tracking-widest text-stone-400">
              Amostras Visuais Autorizadas
            </div>
            <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
              Pranchas e Registos da Perícia
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {visibleEvidence.map((img, index) => (
              <figure
                key={img.id}
                onClick={() => setSelectedImage(img)}
                className="group cursor-pointer space-y-3"
              >
                <div className="relative aspect-[4/3] bg-[#111114] border border-stone-800 overflow-hidden">
                  <SafeImage
                    src={img.imageUrl}
                    alt={img.title}
                    fallbackLabel={img.tag}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute bottom-2.5 right-2.5 bg-[#0A0A0C]/85 border border-stone-700 p-1.5 text-stone-300 group-hover:text-[#F2EFE9]">
                    <ZoomIn className="w-3.5 h-3.5" />
                  </div>
                </div>

                <figcaption className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-stone-500">
                    Fig. {String(index + 1).padStart(2, '0')} · {img.tag}
                  </div>
                  <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors">
                    {img.title}
                  </h3>
                  <p className="text-xs text-stone-400 leading-relaxed line-clamp-2">
                    {img.caption}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Outros Casos para Investigar */}
      {relatedCases.length > 0 && onSelectCase && (
        <section className="border-t border-stone-800 pt-12 space-y-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase tracking-widest text-red-500">
                Continuidade da Investigação
              </div>
              <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
                Outros Casos para Investigar
              </h2>
            </div>

            <button
              onClick={onBackToCatalog}
              type="button"
              className="text-xs font-mono text-stone-400 hover:text-[#F2EFE9] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Ver arquivo completo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {relatedCases.map((rel) => {
              return (
                <article
                  key={rel.id}
                  onClick={() => onSelectCase(rel.id)}
                  className="group cursor-pointer flex flex-col justify-between bg-[#111114] border border-stone-800 hover:border-stone-600 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="bg-[#0B0B0E] border-b border-stone-800 px-4 py-2.5 flex items-center justify-between gap-2">
                      <CaseNumberPlate caseNumber={rel.caseNumber} />
                      <DifficultyPlate difficulty={rel.difficulty} />
                    </div>

                    <div className="aspect-[4/3] bg-[#0A0A0C] border-b border-stone-800 overflow-hidden flex items-center justify-center">
                      {rel.coverImage ? (
                        <SafeImage
                          src={rel.coverImage}
                          alt={rel.title}
                          fallbackLabel={rel.caseNumber}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <span className="text-xs font-mono text-stone-500 uppercase">{rel.caseNumber}</span>
                      )}
                    </div>

                    <div className="p-4 space-y-3">
                      <LocationPlate countryRegion={rel.countryRegion} location={rel.location} />

                      <div>
                        <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug">
                          {rel.title}
                        </h3>
                        {(marks[rel.id] === 'played' || marks[rel.id] === 'wishlist') && (
                          <div className="mt-1 text-[11px] font-mono">
                            {marks[rel.id] === 'played' ? (
                              <span className="text-emerald-400 font-bold">Marcado como: Já jogado</span>
                            ) : (
                              <span className="text-amber-300 font-bold">Marcado como: Quero jogar</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#0C0C0F] border-t border-stone-800 px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <RatingBadge average={rel.ratingAverage} count={rel.ratingCount} compact />
                      <div className="font-mono text-base font-bold text-[#F2EFE9] tabular-nums">
                        {rel.priceKz.toLocaleString('pt-AO')}{' '}
                        <span className="text-xs text-emerald-400">Kz</span>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#19191F] group-hover:bg-red-700 border border-stone-700 group-hover:border-red-600 text-xs font-mono font-bold uppercase tracking-wider text-[#F2EFE9] transition-colors">
                      <span>Abrir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Lightbox Modal for authorized images */}
      {selectedImage && (
        <div
          onClick={() => setSelectedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedImage.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl bg-[#111114] border border-stone-700 overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-stone-800 bg-[#0A0A0C]">
              <span className="text-xs font-mono text-stone-300 uppercase truncate">
                {selectedImage.tag} · {selectedImage.title}
              </span>
              <button
                onClick={() => setSelectedImage(null)}
                type="button"
                aria-label="Fechar ampliação"
                className="p-1 text-stone-400 hover:text-[#F2EFE9] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-black/70 flex items-center justify-center">
              <SafeImage
                src={selectedImage.imageUrl}
                alt={selectedImage.title}
                loading="eager"
                fallbackLabel={selectedImage.tag}
                className="max-h-[55vh] w-auto object-contain border border-stone-800"
              />
            </div>

            <div className="p-5 border-t border-stone-800 space-y-1">
              <h4 className="text-base font-cinzel font-bold text-[#F2EFE9]">
                {selectedImage.title}
              </h4>
              <p className="text-xs text-stone-400 font-mono">
                {selectedImage.caption}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
