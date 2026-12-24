import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Gamepad2,
  ImagePlus,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Users
} from 'lucide-react';
import { ColdCaseItem } from '../../types/case';
import {
  CaseGameConfig,
  GameImageAsset,
  GameQuizQuestion,
  GameStep,
  GameStepKind,
  GameSuspectEntry
} from '../../types/game';
import {
  DEFAULT_MASCOT_IMAGE_URL,
  isPaginaViradaCase
} from '../../data/paginaViradaGame';
import { caseGameStorage } from '../../services/caseGameStorage';
import { SafeImage } from '../SafeImage';
import { InteractiveCaseGame } from '../game/InteractiveCaseGame';

interface AdminGameEditorProps {
  cases: ColdCaseItem[];
  onNotify?: (message: string) => void;
}

type EditorSubTab = 'geral' | 'etapas' | 'suspeitos' | 'solucao';

export const AdminGameEditor: React.FC<AdminGameEditorProps> = ({ cases, onNotify }) => {
  const targetCase = useMemo(
    () => cases.find((c) => isPaginaViradaCase(c)) || null,
    [cases]
  );

  const effectiveCaseId = targetCase?.id || 'case-000b-pagina-virada';

  const [config, setConfig] = useState<CaseGameConfig | null>(null);
  const [sourceLabel, setSourceLabel] = useState<'firestore' | 'local' | 'default'>('default');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<EditorSubTab>('geral');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    caseGameStorage.loadGameConfig(effectiveCaseId).then(({ config: loaded, source }) => {
      if (!mounted) return;
      setConfig(loaded);
      setSourceLabel(source);
      setSelectedStepId(loaded.steps[0]?.id || '');
      setIsLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [effectiveCaseId]);

  const activeStep = useMemo(() => {
    if (!config) return null;
    return config.steps.find((s) => s.id === selectedStepId) || config.steps[0] || null;
  }, [config, selectedStepId]);

  const handleSave = async () => {
    if (!config) return;
    setIsSaving(true);
    setSaveWarning(null);
    setSaveSuccess(null);

    const normalized: CaseGameConfig = {
      ...config,
      steps: config.steps.map((st, idx) => ({ ...st, order: idx }))
    };

    const result = await caseGameStorage.saveGameConfig(normalized);
    setIsSaving(false);

    if (!result.success) {
      setSaveWarning(result.error || 'Erro ao guardar alterações.');
      return;
    }

    if (result.savedTo === 'firestore') {
      setSourceLabel('firestore');
      setSaveSuccess('Alterações guardadas na nuvem e sincronizadas com o site!');
      onNotify?.('Jogo interativo de "A Página Virada" guardado com sucesso.');
    } else {
      setSourceLabel('local');
      setSaveWarning(result.warning || 'Alterações guardadas localmente neste navegador.');
      onNotify?.('Alterações guardadas neste navegador.');
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    setSaveWarning(null);
    setSaveSuccess(null);
    const { config: fresh, warning } = await caseGameStorage.resetGameToDefault(effectiveCaseId);
    setConfig(fresh);
    setSelectedStepId(fresh.steps[0]?.id || '');
    setSourceLabel('default');
    setIsSaving(false);
    if (warning) {
      setSaveWarning(warning);
    } else {
      setSaveSuccess('Jogo restaurado para a versão original do PDF "A Página Virada".');
    }
    onNotify?.('Versão original do PDF restaurada.');
  };

  const updateStep = (stepId: string, updater: (prev: GameStep) => GameStep) => {
    setConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        steps: prev.steps.map((s) => (s.id === stepId ? updater(s) : s))
      };
    });
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      if (!prev) return prev;
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.steps.length) return prev;
      const copy = [...prev.steps];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, item);
      return {
        ...prev,
        steps: copy.map((s, idx) => ({ ...s, order: idx }))
      };
    });
  };

  const addCustomStep = () => {
    if (!config) return;
    const id = `step_custom_${Date.now()}`;
    const newStep: GameStep = {
      id,
      order: config.steps.length,
      kind: 'custom' as GameStepKind,
      docCode: `ANEXO ${config.steps.length + 1}`,
      title: 'Nova Etapa / Evidência',
      subtitle: 'Documento adicional',
      paperStyle: 'cream',
      mascotSpeech: 'Surgiu um novo documento na minha mesa. Analise com calma antes de avançar.',
      bodyParagraphs: ['Descreva aqui os detalhes desta nova pista ou depoimento.'],
      images: []
    };
    setConfig({
      ...config,
      steps: [...config.steps, newStep]
    });
    setSelectedStepId(id);
    setSubTab('etapas');
  };

  const deleteStep = (stepId: string) => {
    if (!config || config.steps.length <= 1) return;
    const remaining = config.steps
      .filter((s) => s.id !== stepId)
      .map((s, idx) => ({ ...s, order: idx }));
    setConfig({ ...config, steps: remaining });
    if (selectedStepId === stepId) {
      setSelectedStepId(remaining[0]?.id || '');
    }
  };

  const addImageToStep = (stepId: string) => {
    const newImg: GameImageAsset = {
      id: `img_${Date.now()}`,
      url: '',
      label: 'Nova Fotografia',
      caption: ''
    };
    updateStep(stepId, (st) => ({
      ...st,
      images: [...st.images, newImg]
    }));
  };

  const updateStepImage = (stepId: string, imgId: string, patch: Partial<GameImageAsset>) => {
    updateStep(stepId, (st) => ({
      ...st,
      images: st.images.map((img) => (img.id === imgId ? { ...img, ...patch } : img))
    }));
  };

  const removeStepImage = (stepId: string, imgId: string) => {
    updateStep(stepId, (st) => ({
      ...st,
      images: st.images.filter((img) => img.id !== imgId)
    }));
  };

  const updateSuspect = (suspectId: string, patch: Partial<GameSuspectEntry>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        suspects: prev.suspects.map((s) => (s.id === suspectId ? { ...s, ...patch } : s))
      };
    });
  };

  const updateQuestion = (qId: string, patch: Partial<GameQuizQuestion>) => {
    setConfig((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        questions: prev.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q))
      };
    });
  };

  if (isLoading || !config) {
    return (
      <div className="rounded-xl border border-stone-800 bg-[#101116] p-8 text-center text-xs font-mono text-stone-400">
        A carregar editor do jogo interativo...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl border border-stone-800 bg-[#101116] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-red-950/60 border border-red-800 text-red-300 font-bold uppercase tracking-wider">
              <Gamepad2 className="w-3.5 h-3.5" />
              Modo Exclusivo · 1 Caso
            </span>
            <span className="text-stone-400">
              Origem:{' '}
              <strong className="text-[#F2EFE9]">
                {sourceLabel === 'firestore'
                  ? 'Nuvem (Firestore)'
                  : sourceLabel === 'local'
                  ? 'Rascunho Local'
                  : 'Original do PDF'}
              </strong>
            </span>
          </div>
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-[#F2EFE9]">
            Jogo Interativo — {config.caseNumber}: {config.caseTitle}
          </h2>
          <p className="text-xs text-stone-400 max-w-2xl leading-relaxed">
            Gira todas as falas do detetive, a imagem da mascote, as fotografias de cada etapa, os suspeitos e a solução oficial. Nenhum outro caso do catálogo é afetado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-stone-700 bg-[#15171E] hover:bg-[#1E212B] text-[#F2EFE9] text-xs font-mono font-bold uppercase cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
            <span>Jogar / Pré-visualizar</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-stone-700 bg-[#0C0D11] hover:border-stone-500 text-stone-300 text-xs font-mono uppercase cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar PDF</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'A guardar...' : 'Guardar Alterações'}</span>
          </button>
        </div>
      </div>

      {!targetCase && (
        <div className="rounded-lg border border-amber-700/70 bg-amber-950/30 p-4 flex items-start gap-3 text-xs font-mono text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            Ainda não foi encontrado um caso publicado com "000B" ou "A Página Virada" no catálogo. As alterações estão a ser editadas para o identificador <strong>{effectiveCaseId}</strong>.
          </span>
        </div>
      )}

      {saveWarning && (
        <div className="rounded-lg border border-amber-700/75 bg-amber-950/35 p-4 flex items-start gap-3 text-xs font-mono text-amber-100">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <p className="leading-relaxed">{saveWarning}</p>
        </div>
      )}

      {saveSuccess && (
        <div className="rounded-lg border border-emerald-700/75 bg-emerald-950/35 p-4 flex items-start gap-3 text-xs font-mono text-emerald-100">
          <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          <p>{saveSuccess}</p>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-stone-800 pb-3">
        {(
          [
            { id: 'geral', label: 'Geral & Mascote' },
            { id: 'etapas', label: `Etapas & Imagens (${config.steps.length})` },
            { id: 'suspeitos', label: `Suspeitos (${config.suspects.length})` },
            { id: 'solucao', label: `Perguntas & Solução (${config.questions.length})` }
          ] as { id: EditorSubTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              subTab === tab.id
                ? 'bg-red-700 text-white font-bold'
                : 'bg-[#111216] border border-stone-800 text-stone-400 hover:text-[#F2EFE9]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: GERAL & MASCOTE */}
      {subTab === 'geral' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-stone-800 bg-[#101116] p-5 sm:p-6 space-y-5">
            <label className="flex items-center justify-between gap-4 p-4 rounded-lg border border-stone-700 bg-[#0A0A0E] cursor-pointer">
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-[#F2EFE9]">
                  Ativar botão "Jogar no Site" em A Página Virada
                </div>
                <div className="text-xs font-mono text-stone-400">
                  Os visitantes poderão escolher entre jogar diretamente no site ou pedir o PDF no WhatsApp.
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                className="w-5 h-5 accent-red-600 cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs font-mono">
                <span className="text-stone-400 uppercase">Nome da Mascote / Inspetor</span>
                <input
                  type="text"
                  value={config.mascotName}
                  onChange={(e) => setConfig({ ...config, mascotName: e.target.value })}
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </label>

              <label className="space-y-1.5 text-xs font-mono">
                <span className="text-stone-400 uppercase">Cargo / Divisão</span>
                <input
                  type="text"
                  value={config.mascotTitle}
                  onChange={(e) => setConfig({ ...config, mascotTitle: e.target.value })}
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs font-mono">
              <span className="text-stone-400 uppercase">
                URL da Fotografia da Mascote (Senhor de Sobretudo)
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={config.mascotImageUrl}
                  onChange={(e) => setConfig({ ...config, mascotImageUrl: e.target.value })}
                  className="flex-1 rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    setConfig({
                      ...config,
                      mascotImageUrl: DEFAULT_MASCOT_IMAGE_URL,
                      mascotObjectPosition: '50% 15%'
                    })
                  }
                  className="px-3 py-2 rounded-lg border border-stone-700 bg-[#14151B] text-stone-300 hover:text-white cursor-pointer shrink-0"
                >
                  Padrão
                </button>
              </div>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs font-mono">
                <span className="text-stone-400 uppercase">Enquadramento (CSS object-position)</span>
                <input
                  type="text"
                  value={config.mascotObjectPosition}
                  onChange={(e) => setConfig({ ...config, mascotObjectPosition: e.target.value })}
                  placeholder="50% 15%"
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </label>

              <label className="space-y-1.5 text-xs font-mono">
                <span className="text-stone-400 uppercase">Duração Estimada</span>
                <input
                  type="text"
                  value={config.estimatedDurationLabel}
                  onChange={(e) =>
                    setConfig({ ...config, estimatedDurationLabel: e.target.value })
                  }
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs font-mono">
              <span className="text-stone-400 uppercase">
                URL do Quadro de Identificação dos Suspeitos (A–E)
              </span>
              <input
                type="text"
                value={config.lineupImageUrl}
                onChange={(e) => setConfig({ ...config, lineupImageUrl: e.target.value })}
                className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
              />
            </label>
          </div>

          {/* Live Mascot Preview */}
          <div className="rounded-xl border border-stone-800 bg-[#101116] p-4 space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
              Pré-visualização da Mascote
            </div>
            <div className="relative h-72 rounded-lg overflow-hidden border border-stone-700 bg-black">
              <SafeImage
                src={config.mascotImageUrl}
                alt={config.mascotName}
                fallbackLabel="Mascote"
                style={{ objectPosition: config.mascotObjectPosition || '50% 15%' }}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 right-3">
                <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400">
                  {config.mascotTitle}
                </div>
                <div className="font-cinzel text-lg font-bold text-[#F2EFE9]">
                  {config.mascotName}
                </div>
              </div>
            </div>
            <p className="text-[11px] font-mono text-stone-500 leading-relaxed">
              Dica: para o retrato padrão do detetive responsável pelo caso, mantenha <strong>50% 15%</strong>. Ajuste se substituir por outra fotografia.
            </p>
          </div>
        </div>
      )}

      {/* TAB: ETAPAS & IMAGENS */}
      {subTab === 'etapas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Step List */}
          <div className="lg:col-span-4 space-y-2.5">
            <button
              type="button"
              onClick={addCustomStep}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-stone-600 bg-[#0F1015] hover:border-red-500 text-xs font-mono font-bold uppercase text-stone-200 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-red-400" />
              <span>Adicionar Nova Etapa</span>
            </button>

            <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
              {config.steps.map((st, idx) => {
                const isSelected = activeStep?.id === st.id;
                return (
                  <div
                    key={st.id}
                    onClick={() => setSelectedStepId(st.id)}
                    className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1C1414] border-red-600'
                        : 'bg-[#101116] border-stone-800 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
                          {idx + 1}. {st.docCode} · {st.images.length} img
                        </div>
                        <div className="text-xs font-bold text-[#F2EFE9] truncate mt-0.5">
                          {st.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveStep(idx, -1);
                          }}
                          disabled={idx === 0}
                          className="p-1 text-stone-500 hover:text-white disabled:opacity-25 cursor-pointer"
                          title="Mover para cima"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveStep(idx, 1);
                          }}
                          disabled={idx === config.steps.length - 1}
                          className="p-1 text-stone-500 hover:text-white disabled:opacity-25 cursor-pointer"
                          title="Mover para baixo"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step Editor */}
          {activeStep && (
            <div className="lg:col-span-8 rounded-xl border border-stone-800 bg-[#101116] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
                <div className="font-cinzel text-lg font-bold text-[#F2EFE9]">
                  Editar Etapa: {activeStep.docCode}
                </div>
                {config.steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteStep(activeStep.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-900 bg-red-950/40 hover:bg-red-900/60 text-red-300 text-xs font-mono cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover Etapa
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="space-y-1 text-xs font-mono">
                  <span className="text-stone-400 uppercase">Código do Doc.</span>
                  <input
                    type="text"
                    value={activeStep.docCode}
                    onChange={(e) =>
                      updateStep(activeStep.id, (s) => ({ ...s, docCode: e.target.value }))
                    }
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </label>

                <label className="sm:col-span-2 space-y-1 text-xs font-mono">
                  <span className="text-stone-400 uppercase">Título</span>
                  <input
                    type="text"
                    value={activeStep.title}
                    onChange={(e) =>
                      updateStep(activeStep.id, (s) => ({ ...s, title: e.target.value }))
                    }
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="sm:col-span-2 space-y-1 text-xs font-mono">
                  <span className="text-stone-400 uppercase">Subtítulo</span>
                  <input
                    type="text"
                    value={activeStep.subtitle || ''}
                    onChange={(e) =>
                      updateStep(activeStep.id, (s) => ({ ...s, subtitle: e.target.value }))
                    }
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </label>

                <label className="space-y-1 text-xs font-mono">
                  <span className="text-stone-400 uppercase">Estilo do Papel</span>
                  <select
                    value={activeStep.paperStyle || 'cream'}
                    onChange={(e) =>
                      updateStep(activeStep.id, (s) => ({
                        ...s,
                        paperStyle: e.target.value as GameStep['paperStyle']
                      }))
                    }
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  >
                    <option value="cream">Papel de Arquivo (Creme)</option>
                    <option value="dark">Mesa Escura (Perícia)</option>
                    <option value="cctv">Monitor CCTV</option>
                    <option value="sealed">Envelope Selado</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs font-mono">
                <span className="text-amber-400 uppercase font-bold">
                  Fala Automática do Detetive (Mascote)
                </span>
                <textarea
                  rows={3}
                  value={activeStep.mascotSpeech}
                  onChange={(e) =>
                    updateStep(activeStep.id, (s) => ({ ...s, mascotSpeech: e.target.value }))
                  }
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 p-3 text-sm font-sans text-[#F2EFE9] focus:outline-none focus:border-red-600 leading-relaxed"
                />
              </label>

              <label className="block space-y-1 text-xs font-mono">
                <span className="text-stone-400 uppercase">Nota / Dica do Inspetor (Opcional)</span>
                <input
                  type="text"
                  value={activeStep.mascotNote || ''}
                  onChange={(e) =>
                    updateStep(activeStep.id, (s) => ({ ...s, mascotNote: e.target.value }))
                  }
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </label>

              <label className="block space-y-1 text-xs font-mono">
                <span className="text-stone-400 uppercase">
                  Parágrafos do Documento (1 por linha em branco)
                </span>
                <textarea
                  rows={4}
                  value={activeStep.bodyParagraphs.join('\n\n')}
                  onChange={(e) =>
                    updateStep(activeStep.id, (s) => ({
                      ...s,
                      bodyParagraphs: e.target.value
                        .split(/\n{2,}/)
                        .map((p) => p.trim())
                        .filter(Boolean)
                    }))
                  }
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 p-3 text-sm font-sans text-[#F2EFE9] focus:outline-none focus:border-red-600 leading-relaxed"
                />
              </label>

              <label className="block space-y-1 text-xs font-mono">
                <span className="text-stone-400 uppercase">Nota Técnica de Rodapé (Opcional)</span>
                <textarea
                  rows={2}
                  value={activeStep.footerNote || ''}
                  onChange={(e) =>
                    updateStep(activeStep.id, (s) => ({ ...s, footerNote: e.target.value }))
                  }
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 p-2.5 text-xs text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </label>

              {/* Step Images Manager */}
              <div className="space-y-3 border-t border-stone-800 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-mono uppercase tracking-wider font-bold text-[#F2EFE9]">
                    Imagens desta Etapa ({activeStep.images.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => addImageToStep(activeStep.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-700 bg-[#14151B] hover:border-red-500 text-xs font-mono text-stone-200 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
                    Adicionar Imagem
                  </button>
                </div>

                {activeStep.images.length === 0 ? (
                  <p className="text-xs font-mono text-stone-500">
                    Nenhuma imagem anexada a esta etapa. Clique em "Adicionar Imagem" para colar o URL de uma fotografia real (evidência, laudo, recorte ou CCTV).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeStep.images.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-lg border border-stone-700 bg-[#0B0B0E] p-3.5 flex flex-col sm:flex-row gap-4"
                      >
                        <div className="w-full sm:w-28 h-24 rounded overflow-hidden bg-black border border-stone-800 shrink-0">
                          <SafeImage
                            src={img.url}
                            alt={img.label}
                            fallbackLabel="Sem img"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 space-y-2 text-xs font-mono">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={img.url}
                              onChange={(e) =>
                                updateStepImage(activeStep.id, img.id, { url: e.target.value })
                              }
                              placeholder="https://... ou /assets/cases/pagina-virada/..."
                              className="flex-1 rounded bg-[#121318] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                            />
                            <button
                              type="button"
                              onClick={() => removeStepImage(activeStep.id, img.id)}
                              title="Remover imagem"
                              className="p-1.5 rounded border border-red-900 text-red-400 hover:bg-red-950 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={img.label}
                            onChange={(e) =>
                              updateStepImage(activeStep.id, img.id, { label: e.target.value })
                            }
                            placeholder="Título / Etiqueta (ex.: Foto Pericial 07)"
                            className="w-full rounded bg-[#121318] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                          />
                          <input
                            type="text"
                            value={img.caption}
                            onChange={(e) =>
                              updateStepImage(activeStep.id, img.id, { caption: e.target.value })
                            }
                            placeholder="Legenda da evidência"
                            className="w-full rounded bg-[#121318] border border-stone-700 px-2.5 py-1.5 text-stone-300 focus:outline-none focus:border-red-600"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: SUSPEITOS */}
      {subTab === 'suspeitos' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-mono text-stone-400">
            <Users className="w-4 h-4 text-red-400" />
            <span>
              Pode anexar uma fotografia individual para cada suspeito abaixo. Se ficar em branco, será exibido o cartão com o código A–E e o quadro geral de identificação.
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.suspects.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-stone-800 bg-[#101116] p-5 space-y-3 text-xs font-mono"
              >
                <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
                  <span className="font-cinzel text-base font-bold text-[#F2EFE9]">
                    {s.code} — {s.name}
                  </span>
                  <span className="text-stone-400">{s.role}</span>
                </div>

                <label className="block space-y-1">
                  <span className="text-stone-400 uppercase">URL da Foto Individual (Opcional)</span>
                  <div className="flex items-center gap-2.5">
                    {s.photoUrl && (
                      <div className="w-10 h-12 rounded overflow-hidden border border-stone-700 shrink-0 bg-black">
                        <SafeImage
                          src={s.photoUrl}
                          alt={s.name}
                          fallbackLabel={s.code}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <input
                      type="text"
                      value={s.photoUrl || ''}
                      onChange={(e) => updateSuspect(s.id, { photoUrl: e.target.value })}
                      placeholder="https://... (deixe vazio para usar o quadro geral)"
                      className="flex-1 rounded bg-[#0A0A0E] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-stone-400 uppercase">Nome</span>
                    <input
                      type="text"
                      value={s.name}
                      onChange={(e) => updateSuspect(s.id, { name: e.target.value })}
                      className="w-full rounded bg-[#0A0A0E] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-400 uppercase">Idade</span>
                    <input
                      type="text"
                      value={s.ageLabel}
                      onChange={(e) => updateSuspect(s.id, { ageLabel: e.target.value })}
                      className="w-full rounded bg-[#0A0A0E] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-stone-400 uppercase">Descrição</span>
                  <textarea
                    rows={2}
                    value={s.description}
                    onChange={(e) => updateSuspect(s.id, { description: e.target.value })}
                    className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2 text-[#F2EFE9] font-sans"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-stone-400 uppercase">Motivo Aparente</span>
                  <textarea
                    rows={2}
                    value={s.apparentMotive}
                    onChange={(e) => updateSuspect(s.id, { apparentMotive: e.target.value })}
                    className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2 text-[#F2EFE9] font-sans"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-stone-400 uppercase">O que os documentos provam</span>
                  <input
                    type="text"
                    value={s.documentFact}
                    onChange={(e) => updateSuspect(s.id, { documentFact: e.target.value })}
                    className="w-full rounded bg-[#0A0A0E] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9]"
                  />
                </label>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: PERGUNTAS & SOLUÇÃO */}
      {subTab === 'solucao' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-stone-800 bg-[#101116] p-5 sm:p-6 space-y-4 text-xs font-mono">
            <h3 className="font-cinzel text-lg font-bold text-[#F2EFE9]">
              Envelope A10 — Solução Oficial
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <span className="text-stone-400 uppercase">Nome da Culpada / Culpado</span>
                <input
                  type="text"
                  value={config.solution.culpritName}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      solution: { ...config.solution, culpritName: e.target.value }
                    })
                  }
                  className="w-full rounded bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-stone-400 uppercase">Papel / Identificação</span>
                <input
                  type="text"
                  value={config.solution.culpritRole}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      solution: { ...config.solution, culpritRole: e.target.value }
                    })
                  }
                  className="w-full rounded bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-[#F2EFE9]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-stone-400 uppercase">Resumo Oficial</span>
              <textarea
                rows={3}
                value={config.solution.summary}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    solution: { ...config.solution, summary: e.target.value }
                  })
                }
                className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2.5 text-sm font-sans text-[#F2EFE9]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-stone-400 uppercase">Como Aconteceu</span>
              <textarea
                rows={3}
                value={config.solution.howItHappened}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    solution: { ...config.solution, howItHappened: e.target.value }
                  })
                }
                className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2.5 text-sm font-sans text-[#F2EFE9]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-stone-400 uppercase">Verdadeiro Motivo</span>
              <textarea
                rows={2}
                value={config.solution.motive}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    solution: { ...config.solution, motive: e.target.value }
                  })
                }
                className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2.5 text-sm font-sans text-[#F2EFE9]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-stone-400 uppercase">Mentiras de Quem Não Matou</span>
              <textarea
                rows={2}
                value={config.solution.nonCulpritLies}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    solution: { ...config.solution, nonCulpritLies: e.target.value }
                  })
                }
                className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2.5 text-sm font-sans text-[#F2EFE9]"
              />
            </label>
          </div>

          {/* Quiz Questions */}
          <div className="space-y-3">
            <div className="space-y-1">
              <h3 className="font-cinzel text-lg font-bold text-[#F2EFE9]">
                Perguntas do Envelope A9 ({config.questions.length})
              </h3>
              <p className="text-[11px] font-mono text-stone-400">
                Dica: mantenha todas as opções com tamanho e nível de detalhe parecidos para que a resposta certa não fique óbvia.
              </p>
            </div>
            {config.questions.map((q) => (
              <div
                key={q.id}
                className="rounded-xl border border-stone-800 bg-[#101116] p-4 space-y-2.5 text-xs font-mono"
              >
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-red-900 text-white font-bold">
                    #{q.number}
                  </span>
                  <input
                    type="text"
                    value={q.question}
                    onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                    className="flex-1 rounded bg-[#0A0A0E] border border-stone-700 px-2.5 py-1.5 text-[#F2EFE9]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-stone-400 uppercase">Opção Correta</span>
                    <select
                      value={q.correctOptionId}
                      onChange={(e) => updateQuestion(q.id, { correctOptionId: e.target.value })}
                      className="w-full rounded bg-[#0A0A0E] border border-stone-700 px-2.5 py-1.5 text-emerald-300"
                    >
                      {q.options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-stone-400 uppercase">Explicação na Conferência</span>
                  <textarea
                    rows={2}
                    value={q.explanation}
                    onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                    className="w-full rounded bg-[#0A0A0E] border border-stone-700 p-2 text-stone-300 font-sans"
                  />
                </label>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewOpen && (
        <InteractiveCaseGame
          game={config}
          isAdminPreview
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
};
