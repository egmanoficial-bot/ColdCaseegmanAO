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
  Lock
} from 'lucide-react';

interface AdminRatingsSectionProps {
  cases: ColdCaseItem[];
  ratings: AdminRatingRecord[];
  permissionError: string | null;
}

export const AdminRatingsSection: React.FC<AdminRatingsSectionProps> = ({
  cases,
  ratings,
  permissionError
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilterId, setCaseFilterId] = useState<string>('TODOS');
  const [starsFilter, setStarsFilter] = useState<string>('TODAS');
  const [isRefreshing, setIsRefreshing] = useState(false);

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
        if (!matchesTitle && !matchesNumber) {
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
    <div className="space-y-8">
      {permissionError && (
        <div className="bg-amber-950/30 border border-amber-700/80 p-4 flex items-start gap-3 text-xs font-mono text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold uppercase text-amber-300">
              Regras do Firestore pendentes de publicação
            </div>
            <p className="text-amber-200/90 leading-relaxed">{permissionError}</p>
          </div>
        </div>
      )}

      {/* Privacy & Immutability Masthead */}
      <div className="bg-[#111114] border border-stone-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Lock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-stone-300 leading-relaxed space-y-1">
            <div className="font-mono font-bold text-[#F2EFE9] uppercase">
              Registo Imutável de Avaliações Verificadas
            </div>
            <p>
              Cada avaliação apresentada foi submetida com um código único de compra validado no servidor. Códigos originais, hashes SHA-256 e dados pessoais nunca são exibidos ou alteráveis.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 text-[11px] font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-800/70 px-3 py-2 shrink-0">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Somente Leitura</span>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-stone-800 bg-[#111114] divide-y sm:divide-y-0 sm:divide-x divide-stone-800">
        <div className="p-4">
          <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
            Avaliações Recebidas
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-1.5 tabular-nums">
            {metrics.total}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono text-amber-400 uppercase tracking-wider">
            Média Geral dos Casos
          </div>
          <div className="flex items-center gap-3 mt-1.5">
            <span className="text-2xl sm:text-3xl font-cinzel font-bold text-amber-300 tabular-nums">
              {metrics.total > 0 ? formatRatingPt(metrics.average) : '—'}
            </span>
            {metrics.total > 0 && <VisualStars rating={metrics.average} size="sm" />}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
            Processos Avaliados
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-emerald-300 mt-1.5 tabular-nums">
            {metrics.ratedCasesCount}{' '}
            <span className="text-sm font-mono text-stone-500">/ {cases.length}</span>
          </div>
        </div>
      </div>

      {/* Filters & List */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por número ou título do caso..."
              className="w-full bg-[#111114] border border-stone-800 pl-10 pr-4 py-2.5 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={caseFilterId}
              onChange={(e) => setCaseFilterId(e.target.value)}
              aria-label="Filtrar avaliações por caso"
              className="bg-[#111114] border border-stone-800 px-3 py-2.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600"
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

            <select
              value={starsFilter}
              onChange={(e) => setStarsFilter(e.target.value)}
              aria-label="Filtrar por estrelas"
              className="bg-[#111114] border border-stone-800 px-3 py-2.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600"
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

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-[#111114] hover:bg-stone-800 text-stone-300 border border-stone-800 text-xs font-mono transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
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
            <strong className="text-stone-300">Caso · Classificação · Data</strong>
          </span>
        </div>

        {filteredRatings.length === 0 ? (
          <div className="bg-[#111114] border border-stone-800 p-10 text-center space-y-2">
            <Star className="w-8 h-8 text-stone-600 mx-auto" />
            <p className="text-sm font-mono text-stone-400">
              {ratings.length === 0
                ? 'Ainda não existem avaliações submetidas pelos clientes.'
                : 'Nenhuma avaliação corresponde aos filtros seleccionados.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-800 border border-stone-800 bg-[#111114]">
            {filteredRatings.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 hover:bg-[#141418] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="font-bold text-red-400 tracking-wider">
                      {item.caseNumber}
                    </span>
                    <span className="text-stone-600">·</span>
                    <span className="text-[#F2EFE9] font-bold truncate max-w-lg">
                      {item.caseTitle}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 shrink-0 font-mono text-xs">
                  <div className="inline-flex items-center gap-2 bg-[#0A0A0C] border border-stone-800 px-3 py-1.5">
                    <VisualStars rating={item.rating} size="sm" />
                    <span className="text-amber-300 font-bold tabular-nums">
                      {item.rating}/5
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-stone-400 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-stone-500" />
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
