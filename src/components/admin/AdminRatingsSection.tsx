import React, { useMemo, useState } from 'react';
import { AdminRatingRecord, ColdCaseItem } from '../../types/case';
import { ratingStorage } from '../../services/ratingStorage';
import { VisualStars, formatRatingPt } from '../StarRating';
import {
  Star,
  Search,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Lock,
  ChevronDown,
  Trash2,
  User as UserIcon
} from 'lucide-react';

interface AdminRatingsSectionProps {
  cases: ColdCaseItem[];
  ratings: AdminRatingRecord[];
  permissionError: string | null;
  onNotify?: (message: string) => void;
}

export const AdminRatingsSection: React.FC<AdminRatingsSectionProps> = ({
  cases,
  ratings,
  permissionError,
  onNotify
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilterId, setCaseFilterId] = useState<string>('TODOS');
  const [starsFilter, setStarsFilter] = useState<string>('TODAS');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const total = ratings.length;
    const sum = ratings.reduce((acc, r) => acc + (r.rating || 0), 0);
    const average = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;
    const ratedCaseIds = new Set(ratings.map((r) => r.caseId));
    return {
      total,
      average,
      ratedCasesCount: ratedCaseIds.size
    };
  }, [ratings]);

  const filteredRatings = useMemo(() => {
    return ratings.filter((r) => {
      if (caseFilterId !== 'TODOS' && r.caseId !== caseFilterId) {
        return false;
      }
      if (starsFilter !== 'TODAS' && r.rating !== Number(starsFilter)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesTitle = r.caseTitle.toLowerCase().includes(q);
        const matchesNumber = r.caseNumber.toLowerCase().includes(q);
        const matchesAuthor = (r.authorName || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesNumber && !matchesAuthor) {
          return false;
        }
      }
      return true;
    });
  }, [ratings, caseFilterId, starsFilter, searchQuery]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await ratingStorage.refreshRatings();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeleteRating = async (ratingId: string) => {
    setDeletingId(ratingId);
    try {
      const res = await ratingStorage.deleteRating(ratingId);
      if (res.success) {
        onNotify?.('Avaliação eliminada! Média e total de avaliações actualizados de imediato.');
      } else {
        onNotify?.(res.error || 'Erro ao eliminar avaliação.');
      }
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('pt-PT', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-7">
      {permissionError && (
        <div className="rounded-xl bg-amber-950/30 border border-amber-700/80 p-4 flex items-start gap-3 text-xs font-mono text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold uppercase text-amber-300">
              Regras do Firestore pendentes de publicação
            </div>
            <p className="text-amber-200/90 leading-relaxed">{permissionError}</p>
          </div>
        </div>
      )}

      {/* Aviso de Privacidade e Imutabilidade */}
      <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-950/50 border border-red-800/60 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-xs text-stone-300 leading-relaxed space-y-1">
            <div className="font-mono font-bold text-[#F2EFE9] uppercase tracking-wider">
              Gestão de Avaliações Google
            </div>
            <p>
              Cada avaliação apresentada foi submetida por uma conta Google verificada (1 avaliação editável por utilizador em cada caso). Ao eliminar uma avaliação, o registo é removido e a média de estrelas e o total do caso são actualizados de imediato.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg text-[11px] font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-800/70 px-3 py-2 shrink-0">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Controlo Admin</span>
        </div>
      </div>

      {/* Indicadores de Avaliações */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
            Avaliações Recebidas
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-1.5 tabular-nums">
            {metrics.total}
          </div>
        </div>

        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-red-400 uppercase tracking-wider">
            Média Geral dos Casos
          </div>
          <div className="flex items-center gap-3 mt-1.5">
            <span className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] tabular-nums">
              {metrics.total > 0 ? formatRatingPt(metrics.average) : '—'}
            </span>
            {metrics.total > 0 && <VisualStars rating={metrics.average} size="sm" />}
          </div>
        </div>

        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
            Processos Avaliados
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-emerald-300 mt-1.5 tabular-nums">
            {metrics.ratedCasesCount}{' '}
            <span className="text-sm font-mono text-stone-500">/ {cases.length}</span>
          </div>
        </div>
      </div>

      {/* Filtros & Lista */}
      <section className="space-y-4">
        <div className="rounded-xl bg-[#101116] border border-stone-800/90 p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por investigador, número ou título do caso..."
              className="w-full bg-[#0A0A0E] border border-stone-800 rounded-lg pl-10 pr-4 py-2.5 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={caseFilterId}
                onChange={(e) => setCaseFilterId(e.target.value)}
                aria-label="Filtrar avaliações por caso"
                className="appearance-none bg-[#0A0A0E] border border-stone-800 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600 cursor-pointer"
              >
                <option value="TODOS" className="bg-[#0A0A0C]">
                  Todos os Casos ({ratings.length})
                </option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0A0A0C]">
                    {c.caseNumber} — {c.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={starsFilter}
                onChange={(e) => setStarsFilter(e.target.value)}
                aria-label="Filtrar por estrelas"
                className="appearance-none bg-[#0A0A0E] border border-stone-800 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600 cursor-pointer"
              >
                <option value="TODAS" className="bg-[#0A0A0C]">
                  Todas as Estrelas
                </option>
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={String(s)} className="bg-[#0A0A0C]">
                    {s} {s === 1 ? 'Estrela' : 'Estrelas'}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#0A0A0E] hover:bg-[#17181E] text-stone-300 border border-stone-800 text-xs font-mono transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-red-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs font-mono text-stone-400 px-1">
          <span>
            Registos exibidos: <strong className="text-[#F2EFE9]">{filteredRatings.length}</strong>
          </span>
          <span>
            Campos visíveis:{' '}
            <strong className="text-stone-300">Caso · Investigador · Classificação · Data</strong>
          </span>
        </div>

        {filteredRatings.length === 0 ? (
          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-10 text-center space-y-2">
            <Star className="w-8 h-8 text-stone-600 mx-auto" />
            <p className="text-sm font-mono text-stone-400">
              {ratings.length === 0
                ? 'Ainda não existem avaliações submetidas pelos clientes.'
                : 'Nenhuma avaliação corresponde aos filtros seleccionados.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRatings.map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-[#111216] border border-stone-800/90 hover:border-stone-700 p-4 sm:p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="font-bold text-red-500 tracking-wider">
                      {item.caseNumber}
                    </span>
                    <span className="text-stone-600">·</span>
                    <span className="text-[#F2EFE9] font-cinzel font-bold text-sm sm:text-base truncate max-w-lg">
                      {item.caseTitle}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-stone-400">
                    <UserIcon className="w-3.5 h-3.5 text-stone-500" />
                    <span className="text-stone-200 font-bold">
                      {item.authorName || 'Investigador Google'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0 font-mono text-xs">
                  <div className="inline-flex items-center gap-2 rounded-lg bg-[#0A0A0E] border border-stone-800 px-3 py-1.5">
                    <VisualStars rating={item.rating} size="sm" />
                    <span className="text-amber-300 font-bold tabular-nums">
                      {item.rating}/5
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-stone-400 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-stone-500" />
                    <span>{formatDateTime(item.updatedAt || item.createdAt)}</span>
                  </div>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5 rounded-lg bg-red-950/75 border border-red-700 px-2.5 py-1.5 text-xs font-mono">
                      <span className="text-red-200">Eliminar?</span>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDeleteRating(item.id)}
                        className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                      >
                        {deletingId === item.id ? '...' : 'Sim'}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      title="Eliminar avaliação e recalcular média"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A0A0E] hover:bg-red-950/60 text-stone-300 hover:text-red-300 border border-stone-800 hover:border-red-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      <span>Apagar</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
