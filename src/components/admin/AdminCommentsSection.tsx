import React, { useMemo, useState } from 'react';
import { CaseCommentRecord, ColdCaseItem } from '../../types/case';
import { commentStorage } from '../../services/commentStorage';
import {
  MessageSquareText,
  Search,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Trash2,
  User as UserIcon,
  ChevronDown
} from 'lucide-react';

interface AdminCommentsSectionProps {
  cases: ColdCaseItem[];
  comments: CaseCommentRecord[];
  permissionError: string | null;
  onNotify: (message: string) => void;
}

export const AdminCommentsSection: React.FC<AdminCommentsSectionProps> = ({
  cases,
  comments,
  permissionError,
  onNotify
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilterId, setCaseFilterId] = useState<string>('TODOS');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [failedPhotoIds, setFailedPhotoIds] = useState<Record<string, boolean>>({});

  const metrics = useMemo(() => {
    const commentedCaseIds = new Set(comments.map((c) => c.caseId));
    return {
      total: comments.length,
      commentedCasesCount: commentedCaseIds.size
    };
  }, [comments]);

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      if (caseFilterId !== 'TODOS' && c.caseId !== caseFilterId) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesAuthor = c.authorName.toLowerCase().includes(q);
        const matchesContent = c.content.toLowerCase().includes(q);
        const matchesTitle = c.caseTitle.toLowerCase().includes(q);
        const matchesNumber = c.caseNumber.toLowerCase().includes(q);
        if (!matchesAuthor && !matchesContent && !matchesTitle && !matchesNumber) {
          return false;
        }
      }
      return true;
    });
  }, [comments, caseFilterId, searchQuery]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await commentStorage.refreshAdminComments();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setDeletingId(commentId);
    try {
      const res = await commentStorage.deleteComment(commentId);
      if (res.success) {
        onNotify('Comentário eliminado com sucesso.');
      } else {
        onNotify(res.error || 'Erro ao eliminar comentário.');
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

      {/* Cabeçalho Moderação */}
      <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-red-950/50 border border-red-800/60 flex items-center justify-center shrink-0">
            <MessageSquareText className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-xs text-stone-300 leading-relaxed space-y-1">
            <div className="font-mono font-bold text-[#F2EFE9] uppercase tracking-wider">
              Moderação de Comentários Públicos (Login Google)
            </div>
            <p>
              Todos os comentários publicados nos dossiês por utilizadores autenticados com Google aparecem aqui. Pode eliminar imediatamente qualquer comentário com spoilers ou conteúdo impróprio.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg text-[11px] font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-800/70 px-3 py-2 shrink-0">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Controlo Admin</span>
        </div>
      </div>

      {/* Indicadores de Comentários */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
            Total de Comentários
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-1.5 tabular-nums">
            {metrics.total}
          </div>
        </div>

        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
            Casos com Discussão
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-emerald-300 mt-1.5 tabular-nums">
            {metrics.commentedCasesCount}{' '}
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
              placeholder="Pesquisar por autor, texto ou caso..."
              className="w-full bg-[#0A0A0E] border border-stone-800 rounded-lg pl-10 pr-4 py-2.5 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={caseFilterId}
                onChange={(e) => setCaseFilterId(e.target.value)}
                aria-label="Filtrar comentários por caso"
                className="appearance-none bg-[#0A0A0E] border border-stone-800 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600 cursor-pointer"
              >
                <option value="TODOS" className="bg-[#0A0A0C]">
                  Todos os Casos ({comments.length})
                </option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0A0A0C]">
                    {c.caseNumber} — {c.title}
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
            Comentários exibidos: <strong className="text-[#F2EFE9]">{filteredComments.length}</strong>
          </span>
        </div>

        {filteredComments.length === 0 ? (
          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-10 text-center space-y-2">
            <MessageSquareText className="w-8 h-8 text-stone-600 mx-auto" />
            <p className="text-sm font-mono text-stone-400">
              {comments.length === 0
                ? 'Ainda não existem comentários publicados pelos utilizadores.'
                : 'Nenhum comentário corresponde aos filtros seleccionados.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredComments.map((item) => {
              const isConfirming = confirmDeleteId === item.id;
              const isDeleting = deletingId === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#111216] border border-stone-800/90 hover:border-stone-700 p-5 transition-colors flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-2.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="font-bold text-red-500 tracking-wider">
                        {item.caseNumber}
                      </span>
                      <span className="text-stone-600">·</span>
                      <span className="text-[#F2EFE9] font-cinzel font-bold text-sm sm:text-base truncate max-w-md">
                        {item.caseTitle}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
                      <span className="inline-flex items-center gap-2">
                        {item.authorPhotoUrl && !failedPhotoIds[item.id] ? (
                          <img
                            src={item.authorPhotoUrl}
                            alt={item.authorName}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedPhotoIds((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-5 h-5 rounded-full object-cover border border-stone-700"
                          />
                        ) : (
                          <UserIcon className="w-3.5 h-3.5 text-stone-500" />
                        )}
                        <strong className="text-stone-200">{item.authorName}</strong>
                      </span>

                      <span className="text-stone-600">·</span>

                      <span className="inline-flex items-center gap-1.5 text-stone-400 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-stone-500" />
                        <span>{formatDateTime(item.createdAt)}</span>
                      </span>
                    </div>

                    <p className="text-sm text-stone-300 leading-relaxed whitespace-pre-line break-words rounded-lg bg-[#0A0A0E] border border-stone-800/80 p-3.5">
                      {item.content}
                    </p>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 pt-1">
                    {isConfirming ? (
                      <div className="flex items-center gap-1.5 rounded-lg bg-red-950/70 border border-red-700 px-2.5 py-1.5 text-xs font-mono">
                        <span className="text-red-200">Eliminar?</span>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDelete(item.id)}
                          className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                        >
                          {isDeleting ? '...' : 'Sim'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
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
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A0A0E] hover:bg-red-950/60 text-stone-300 hover:text-red-300 border border-stone-800 hover:border-red-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        <span>Apagar Comentário</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
