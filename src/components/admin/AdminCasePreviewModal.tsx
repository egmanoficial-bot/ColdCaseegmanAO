import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  FileText,
  Gamepad2,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  UserCheck,
  X
} from 'lucide-react';
import {
  CaseCategory,
  CaseDifficulty,
  InvestigationDocument,
  PublicationStatus,
  PublicEvidenceImage,
  VictimProfile
} from '../../types/case';
import { SafeImage } from '../SafeImage';
import { InteractiveCaseGame } from '../game/InteractiveCaseGame';
import { buildGameConfigFromDraft, GameDraftInput } from '../../utils/caseGameBuilder';
import {
  INSPECTOR_VOICE_AGE_OPTIONS,
  INSPECTOR_VOICE_OPTIONS,
  normalizeVoiceAge
} from '../../services/inspectorVoice';

export interface PreviewDraftData extends GameDraftInput {
  category: CaseCategory;
  countryRegion: string;
  difficulty: CaseDifficulty;
  playerCount: string;
  priceKz: number;
  gamePriceKz?: number | null;
  isPromotional: boolean;
  featured: boolean;
  deliveryMode: 'pdf' | 'game';
  scheduleDate: string;
  scheduleTime: string;
  includedItems: string[];
  victims: VictimProfile[];
  evidenceImages: PublicEvidenceImage[];
  investigationDocs: InvestigationDocument[];
}

interface AdminCasePreviewModalProps {
  draft: PreviewDraftData;
  isCommitting: boolean;
  commitError: string | null;
  onClose: () => void;
  onCommit: (targetStatus: PublicationStatus) => Promise<boolean>;
}

export const AdminCasePreviewModal: React.FC<AdminCasePreviewModalProps> = ({
  draft,
  isCommitting,
  commitError,
  onClose,
  onCommit
}) => {
  const [isTestingGame, setIsTestingGame] = useState(false);

  const previewGameConfig = useMemo(
    () => buildGameConfigFromDraft(draft.clientCaseId || 'preview-draft', draft),
    [draft]
  );

  const previewDetectives = previewGameConfig.detectives || [];

  if (isTestingGame) {
    return (
      <InteractiveCaseGame
        game={previewGameConfig}
        isAdminPreview={true}
        onClose={() => setIsTestingGame(false)}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-[#07080B]/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pré-visualização completa antes de publicar"
    >
      {/* Top Validation Banner */}
      <div className="shrink-0 border-b border-amber-700/60 bg-[#12100B] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-950/70 border border-amber-600/60 flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-amber-300">
              Pré-visualização Completa · Ainda Não Publicado
            </div>
            <p className="text-[11px] text-stone-400 truncate">
              Revise tudo o que a IA extraiu e recortou antes de aprovar, agendar ou publicar no site.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-1 rounded border text-[10px] font-mono font-bold uppercase ${
              draft.deliveryMode === 'game'
                ? 'border-amber-600/70 bg-amber-950/50 text-amber-300'
                : 'border-red-700/70 bg-red-950/50 text-red-300'
            }`}
          >
            {draft.deliveryMode === 'game' ? 'Jogo Interativo' : 'Caso Normal (PDF)'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-stone-700 bg-[#17181E] text-stone-300 hover:text-white cursor-pointer"
            aria-label="Fechar pré-visualização"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Preview Body */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-5xl mx-auto space-y-6 pb-8">
          {/* 1. Public Catalog Hero Preview */}
          <div className="rounded-xl border border-stone-800 bg-[#0F1015] overflow-hidden">
            {draft.coverImage ? (
              <div className="relative h-64 sm:h-80 w-full bg-[#08090C]">
                <SafeImage
                  src={draft.coverImage}
                  alt={draft.title || 'Capa do dossiê'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F1015] via-[#0F1015]/45 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
                    <span className="px-2 py-0.5 rounded bg-red-800 text-white font-bold">
                      {draft.caseNumber || 'CASO'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/70 border border-stone-600 text-stone-200">
                      {draft.category}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-black/70 border border-stone-600 text-amber-300">
                      {draft.difficulty}
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9]">
                    {draft.title || 'Título do Caso'}
                  </h2>
                  {draft.subtitle && (
                    <p className="text-xs sm:text-sm text-stone-300">{draft.subtitle}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-6 border-b border-stone-800 space-y-2">
                <div className="inline-flex items-center gap-2 text-[10px] font-mono uppercase text-amber-400">
                  <span>{draft.caseNumber}</span> · <span>{draft.category}</span> ·{' '}
                  <span>Sem imagem de capa definida</span>
                </div>
                <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
                  {draft.title || 'Título do Caso'}
                </h2>
                {draft.subtitle && <p className="text-sm text-stone-300">{draft.subtitle}</p>}
              </div>
            )}

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-mono text-stone-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-red-500" />
                  {draft.location || draft.countryRegion || 'Local por confirmar'}
                </span>
                <span>{draft.crimeDate || 'Data por confirmar'}</span>
                <span>{draft.estimatedDuration || '60 - 120 min'}</span>
                <span>{draft.playerCount || '1–6 jogadores'}</span>
                <span className="text-emerald-300 font-bold">
                  {draft.isPromotional || draft.priceKz === 0
                    ? 'Promocional / Grátis'
                    : draft.deliveryMode === 'game' &&
                        typeof draft.gamePriceKz === 'number' &&
                        draft.gamePriceKz >= 0
                      ? `PDF ${draft.priceKz} Kz · Jogo ${draft.gamePriceKz} Kz`
                      : `${draft.priceKz} Kz`}
                </span>
              </div>

              {draft.shortSummary && (
                <div className="rounded-lg border border-stone-800 bg-[#0A0B0F] p-3.5 text-sm text-stone-200 leading-relaxed">
                  {draft.shortSummary}
                </div>
              )}

              {draft.fullDescription && (
                <div className="space-y-2.5 text-sm text-stone-300 leading-relaxed whitespace-pre-line">
                  {draft.fullDescription}
                </div>
              )}
            </div>
          </div>

          {/* 2. Interactive Game Detective(s) Card & Live Test Launch */}
          {draft.deliveryMode === 'game' && (
            <div className="rounded-xl border border-amber-700/60 bg-[#14110B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-400">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>
                      {previewDetectives.length > 1
                        ? `${previewDetectives.length} Detetives Responsáveis no Jogo`
                        : 'Detetive Responsável no Jogo'}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {previewGameConfig.steps.length} etapas jogáveis ·{' '}
                    {previewGameConfig.questions.length} pergunta(s) equilibrada(s)
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsTestingGame(true)}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-black text-xs font-mono font-bold uppercase cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4" />
                  Testar Jogo Agora
                </button>
              </div>

              <div className={`grid gap-3 ${previewDetectives.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                {previewDetectives.map((det, idx) => {
                  const voiceMeta = INSPECTOR_VOICE_OPTIONS.find((v) => v.id === det.voiceName);
                  const ageMeta = INSPECTOR_VOICE_AGE_OPTIONS.find(
                    (o) => o.id === normalizeVoiceAge(det.voiceAge)
                  );
                  return (
                    <div
                      key={det.id || idx}
                      className="rounded-lg border border-amber-700/40 bg-[#0D0B07] p-3.5 flex items-center gap-3.5 min-w-0"
                    >
                      <SafeImage
                        src={det.photoUrl}
                        alt={det.name}
                        className="w-16 h-20 rounded-lg object-cover object-top border border-amber-600/70 bg-[#0A0A0E] shrink-0"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-cinzel font-bold text-[#F2EFE9] truncate">
                          {det.name}
                        </div>
                        <div className="text-[11px] font-mono text-stone-400 truncate">
                          {det.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded bg-amber-950/70 border border-amber-700/60 text-amber-200 uppercase">
                            {det.gender === 'female' ? 'Mulher' : 'Homem'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#15161B] border border-stone-700 text-stone-300">
                            Voz: {voiceMeta?.label || det.voiceName}
                          </span>
                          {ageMeta && (
                            <span className="px-2 py-0.5 rounded bg-amber-950/40 border border-amber-800/60 text-amber-300">
                              Timbre: {ageMeta.shortLabel} ({ageMeta.ageRange})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Victims Preview */}
          <div className="rounded-xl border border-stone-800 bg-[#0F1015] p-5 space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-sky-400">
              Vítimas ({draft.victims.length})
            </h3>
            {draft.victims.length === 0 ? (
              <p className="text-xs font-mono text-stone-500">Nenhuma vítima extraída.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draft.victims.map((v, i) => (
                  <div
                    key={v.id || i}
                    className="rounded-lg border border-stone-800 bg-[#0A0B0F] p-3.5 flex gap-3.5"
                  >
                    {v.photoUrl ? (
                      <SafeImage
                        src={v.photoUrl}
                        alt={v.name}
                        className="w-20 h-24 rounded-md object-cover object-top border border-sky-700/70 shrink-0 bg-[#14151B]"
                      />
                    ) : (
                      <div className="w-20 h-24 rounded-md border border-dashed border-stone-700 flex items-center justify-center text-[9px] font-mono text-stone-500 text-center px-1 shrink-0">
                        Sem foto
                      </div>
                    )}
                    <div className="min-w-0 space-y-1 text-xs">
                      <div className="font-bold text-[#F2EFE9]">{v.name}</div>
                      <div className="text-[11px] font-mono text-stone-400">
                        {v.age ? `${v.age} anos` : 'Idade n/d'}
                        {v.occupation ? ` · ${v.occupation}` : ''}
                      </div>
                      {v.biography && (
                        <p className="text-[11px] text-stone-300 leading-relaxed line-clamp-3">
                          {v.biography}
                        </p>
                      )}
                      {v.circumstances && (
                        <p className="text-[11px] text-stone-400 leading-relaxed line-clamp-2">
                          {v.circumstances}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Public Evidence Gallery Preview */}
          <div className="rounded-xl border border-stone-800 bg-[#0F1015] p-5 space-y-4">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
              Evidências Públicas Recortadas ({draft.evidenceImages.length})
            </h3>
            {draft.evidenceImages.length === 0 ? (
              <p className="text-xs font-mono text-stone-500">Nenhuma evidência anexada ainda.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {draft.evidenceImages.map((ev, i) => (
                  <div
                    key={ev.id || i}
                    className="rounded-lg border border-stone-800 bg-[#0A0B0F] overflow-hidden"
                  >
                    <SafeImage
                      src={ev.imageUrl}
                      alt={ev.title}
                      className="w-full h-36 object-cover bg-[#14151B]"
                    />
                    <div className="p-2.5 space-y-1">
                      <div className="text-[9px] font-mono uppercase text-amber-400">
                        {ev.tag || 'EVIDÊNCIA'}
                      </div>
                      <div className="text-xs font-bold text-[#F2EFE9] line-clamp-1">
                        {ev.title}
                      </div>
                      {ev.caption && (
                        <p className="text-[10px] text-stone-400 line-clamp-2">{ev.caption}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Investigation Documents Preview */}
          <div className="rounded-xl border border-stone-800 bg-[#0F1015] p-5 space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-stone-300 flex items-center gap-2">
              <FileText className="w-4 h-4 text-red-400" />
              Documentos do Dossiê ({draft.investigationDocs.length})
            </h3>
            {draft.investigationDocs.length === 0 ? (
              <p className="text-xs font-mono text-stone-500">Nenhum documento listado.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {draft.investigationDocs.map((docItem, i) => (
                  <div
                    key={docItem.id || i}
                    className="rounded-lg border border-stone-800 bg-[#0A0B0F] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-amber-300 uppercase">{docItem.category}</span>
                      <span className="text-stone-500 uppercase">{docItem.securityLevel}</span>
                    </div>
                    <div className="text-xs font-bold text-[#F2EFE9]">{docItem.title}</div>
                    {docItem.previewSnippet && (
                      <p className="text-[11px] text-stone-400 leading-relaxed">
                        {docItem.previewSnippet}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6. Admin-Only Private Vault & Balanced Quiz Check */}
          <div className="rounded-xl border border-red-900/70 bg-[#140D0E] p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-red-400">
              <Lock className="w-4 h-4" />
              Área Privada do Administrador (Oculta do Público)
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div>
                  <span className="font-mono text-[10px] uppercase text-stone-500">Culpado</span>
                  <div className="text-[#F2EFE9] font-bold">
                    {draft.vault.culpritName || 'Não preenchido'}
                  </div>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-stone-500">Motivo</span>
                  <div className="text-stone-300">
                    {draft.vault.culpritMotive || 'Não preenchido'}
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase text-stone-500">
                  Como aconteceu
                </span>
                <p className="text-stone-300 leading-relaxed">
                  {draft.vault.howItHappened || 'Não preenchido'}
                </p>
              </div>
            </div>

            {draft.quizQuestions.length > 0 && (
              <div className="pt-3 border-t border-red-900/40 space-y-2.5">
                <div className="text-[11px] font-mono font-bold uppercase text-amber-300">
                  Perguntas Equilibradas ({draft.quizQuestions.length})
                </div>
                <div className="space-y-2">
                  {draft.quizQuestions.map((q, qi) => (
                    <div
                      key={qi}
                      className="rounded-lg border border-stone-800 bg-[#0D0B0C] p-3 text-xs space-y-1.5"
                    >
                      <div className="font-bold text-[#F2EFE9]">
                        {q.number}. {q.question}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt) => (
                          <div
                            key={opt.id}
                            className={`px-2 py-1 rounded border text-[11px] flex items-center justify-between gap-2 ${
                              opt.id === q.correctOptionId
                                ? 'border-emerald-700 bg-emerald-950/35 text-emerald-200'
                                : 'border-stone-800 bg-[#121216] text-stone-300'
                            }`}
                          >
                            <span className="truncate">
                              <strong>{opt.id.toUpperCase()}.</strong> {opt.label}
                            </span>
                            <span className="text-[9px] font-mono text-stone-500 shrink-0 tabular-nums">
                              {opt.label.length}c
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Validation & Approval Bar */}
      <div className="shrink-0 border-t border-stone-800 bg-[#0D0E12] px-4 sm:px-6 py-3.5">
        <div className="max-w-5xl mx-auto space-y-2.5">
          {commitError && (
            <div className="rounded-lg border border-red-800 bg-red-950/60 px-3 py-2 text-xs font-mono text-red-200">
              {commitError}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-stone-700 bg-[#17181E] hover:bg-stone-800 text-xs font-mono uppercase text-stone-200 cursor-pointer"
            >
              Voltar e Ajustar
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isCommitting}
                onClick={async () => {
                  const ok = await onCommit('RASCUNHO');
                  if (ok) onClose();
                }}
                className="px-4 py-2.5 rounded-lg border border-stone-700 bg-[#17181E] hover:bg-stone-800 disabled:opacity-50 text-xs font-mono font-bold uppercase text-stone-200 cursor-pointer"
              >
                Guardar Rascunho
              </button>
              <button
                type="button"
                disabled={isCommitting}
                onClick={async () => {
                  const ok = await onCommit('AGENDADO');
                  if (ok) onClose();
                }}
                className="px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-600 disabled:opacity-50 text-xs font-mono font-bold uppercase text-white cursor-pointer inline-flex items-center gap-1.5"
              >
                <CalendarClock className="w-4 h-4" />
                Agendar ({draft.scheduleDate} {draft.scheduleTime})
              </button>
              <button
                type="button"
                disabled={isCommitting}
                onClick={async () => {
                  const ok = await onCommit('PUBLICADO');
                  if (ok) onClose();
                }}
                className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-xs font-mono font-bold uppercase text-white cursor-pointer inline-flex items-center gap-1.5"
              >
                {isCommitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                Aprovar e Publicar Agora
              </button>
            </div>
          </div>
          <div className="text-[10px] font-mono text-stone-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>
              Nada é publicado automaticamente — só é gravado no catálogo quando você clicar em uma das opções acima.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
