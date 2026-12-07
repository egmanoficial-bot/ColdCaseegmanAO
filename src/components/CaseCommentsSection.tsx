import React, { useEffect, useState } from 'react';
import {
  MessageSquareText,
  Send,
  LogOut,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  User as UserIcon
} from 'lucide-react';
import { CaseCommentRecord, ColdCaseItem, VisitorGoogleUser } from '../types/case';
import { authService } from '../services/authService';
import { commentStorage } from '../services/commentStorage';

interface CaseCommentsSectionProps {
  caseItem: ColdCaseItem;
}

export const CaseCommentsSection: React.FC<CaseCommentsSectionProps> = ({ caseItem }) => {
  const [comments, setComments] = useState<CaseCommentRecord[]>([]);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [visitorUser, setVisitorUser] = useState<VisitorGoogleUser | null>(() =>
    authService.getVisitorUser()
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(() => authService.isAuthenticated());

  const [draftText, setDraftText] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingComments, setIsLoadingComments] = useState(true);
  const [failedPhotoIds, setFailedPhotoIds] = useState<Record<string, boolean>>({});
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const unsubVisitor = authService.subscribeVisitor((u) => {
      setVisitorUser(u);
    });
    const unsubAdmin = authService.subscribe((admin) => {
      setIsAdmin(Boolean(admin));
    });
    return () => {
      unsubVisitor();
      unsubAdmin();
    };
  }, []);

  useEffect(() => {
    setIsLoadingComments(true);
    const unsubComments = commentStorage.subscribeToCaseComments(
      caseItem.id,
      (list) => {
        setComments(list);
        setIsLoadingComments(false);
      },
      (msg) => {
        setPermissionNotice(msg);
        if (msg) setIsLoadingComments(false);
      }
    );
    return () => {
      unsubComments();
    };
  }, [caseItem.id]);

  const handleGoogleSignIn = async () => {
    setFeedbackError(null);
    setIsSigningIn(true);
    try {
      const res = await authService.loginVisitorWithGoogle();
      if (!res.success && res.error) {
        setFeedbackError(res.error);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    setFeedbackError(null);
    await authService.logout();
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);

    if (!visitorUser) {
      setFeedbackError('Inicie sessão com a sua conta Google para comentar.');
      return;
    }

    const trimmed = draftText.trim();
    if (trimmed.length < 2) {
      setFeedbackError('Escreva pelo menos 2 caracteres no seu comentário.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await commentStorage.addComment({
        caseId: caseItem.id,
        content: trimmed
      });
      if (!res.success) {
        setFeedbackError(res.error || 'Não foi possível publicar o comentário.');
        return;
      }
      setDraftText('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setFeedbackError(null);
    setDeletingId(commentId);
    try {
      const res = await commentStorage.deleteComment(commentId);
      if (!res.success) {
        setFeedbackError(res.error || 'Não foi possível eliminar o comentário.');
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
    <section
      aria-label="Comentários do processo"
      className="border border-stone-800/90 bg-[#101015] p-6 sm:p-8 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-800 pb-5">
        <div className="space-y-1">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-red-500 font-bold flex items-center gap-2">
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Discussão do Processo · {caseItem.caseNumber}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
            Comentários dos Investigadores ({comments.length})
          </h2>
          <p className="text-xs font-mono text-stone-400">
            Partilhe impressões sobre o dossiê. Evite revelar o culpado ou a solução final nos comentários públicos.
          </p>
        </div>
      </div>

      {permissionNotice && (
        <div className="bg-amber-950/30 border border-amber-700/80 p-3.5 flex items-start gap-2.5 text-xs font-mono text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{permissionNotice}</span>
        </div>
      )}

      {/* Composer / Google Sign-In Gate */}
      <div className="bg-[#0B0B0E] border border-stone-800 p-5 space-y-4">
        {!visitorUser ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono font-bold text-[#F2EFE9] uppercase tracking-wider">
                Autenticação Necessária para Comentar
              </div>
              <p className="text-xs font-mono text-stone-400 leading-relaxed">
                Entre com a sua conta Google para publicar comentários e participar na discussão deste caso.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#F2EFE9] hover:bg-white disabled:opacity-60 text-[#0A0A0C] font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{isSigningIn ? 'A ligar ao Google...' : 'Entrar com Google para Comentar'}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitComment} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-3">
              <div className="flex items-center gap-2.5">
                {visitorUser.photoUrl && !failedPhotoIds['visitor-self'] ? (
                  <img
                    src={visitorUser.photoUrl}
                    alt={visitorUser.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedPhotoIds((prev) => ({ ...prev, 'visitor-self': true }))
                    }
                    className="w-7 h-7 object-cover border border-stone-700"
                  />
                ) : (
                  <div className="w-7 h-7 bg-stone-900 border border-stone-700 flex items-center justify-center text-stone-400">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
                <div className="text-xs font-mono">
                  <span className="text-[#F2EFE9] font-bold">{visitorUser.name}</span>
                  <span className="text-emerald-400 ml-2 text-[10px] uppercase">
                    · Google Verificado
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono text-stone-400 hover:text-red-400 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Terminar sessão</span>
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="case-comment-input" className="sr-only">
                Escreva o seu comentário sobre o caso
              </label>
              <textarea
                id="case-comment-input"
                rows={3}
                maxLength={1000}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                disabled={isSubmitting}
                placeholder="Escreva o seu comentário sobre este processo (ex.: dificuldade, atmosfera, imersão)..."
                className="w-full bg-[#111116] border border-stone-700 px-3.5 py-3 text-sm text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors resize-y min-h-[88px]"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-stone-500 tabular-nums">
                  {draftText.length}/1000 caracteres · Sem spoilers do culpado
                </span>

                <button
                  type="submit"
                  disabled={isSubmitting || draftText.trim().length < 2}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'A Publicar...' : 'Publicar Comentário'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {feedbackError && (
          <div className="p-3 bg-red-950/40 border border-red-800 text-xs font-mono text-red-200 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{feedbackError}</span>
          </div>
        )}
      </div>

      {/* Comments List */}
      {isLoadingComments ? (
        <div className="border border-stone-800 bg-[#0B0B0E] p-8 text-center space-y-2">
          <MessageSquareText className="w-7 h-7 text-stone-600 mx-auto animate-pulse" />
          <p className="text-xs sm:text-sm font-mono text-stone-400">
            A carregar comentários do processo...
          </p>
        </div>
      ) : comments.length === 0 ? (
        <div className="border border-stone-800 bg-[#0B0B0E] p-8 text-center space-y-2">
          <MessageSquareText className="w-7 h-7 text-stone-600 mx-auto" />
          <p className="text-xs sm:text-sm font-mono text-stone-400">
            Ainda não existem comentários neste processo. Seja o primeiro investigador a partilhar a sua impressão.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-stone-800 border border-stone-800 bg-[#0D0D12]">
          {comments.map((comment) => {
            const canDelete = isAdmin || (visitorUser && visitorUser.uid === comment.authorUid);
            const isConfirming = confirmDeleteId === comment.id;
            const isDeleting = deletingId === comment.id;

            return (
              <article key={comment.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {comment.authorPhotoUrl && !failedPhotoIds[comment.id] ? (
                      <img
                        src={comment.authorPhotoUrl}
                        alt={comment.authorName}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedPhotoIds((prev) => ({ ...prev, [comment.id]: true }))
                        }
                        className="w-8 h-8 object-cover border border-stone-700 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 bg-[#15151B] border border-stone-700 flex items-center justify-center text-xs font-mono font-bold text-stone-300 shrink-0">
                        {(comment.authorName || 'I').charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="text-xs font-mono font-bold text-[#F2EFE9] truncate">
                        {comment.authorName}
                      </div>
                      <div className="text-[11px] font-mono text-stone-500 tabular-nums">
                        {formatDateTime(comment.createdAt)}
                      </div>
                    </div>
                  </div>

                  {canDelete && (
                    <div className="flex items-center gap-2 shrink-0">
                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 bg-red-950/60 border border-red-800 px-2 py-1 text-[11px] font-mono">
                          <span className="text-red-200">Apagar?</span>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteComment(comment.id)}
                            className="px-2 py-0.5 bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                          >
                            {isDeleting ? '...' : 'Sim'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(comment.id)}
                          title="Eliminar comentário"
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-800 hover:border-red-800 bg-[#111116] text-stone-400 hover:text-red-400 text-[11px] font-mono transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Apagar</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-sm text-stone-300 leading-relaxed whitespace-pre-line break-words">
                  {comment.content}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
