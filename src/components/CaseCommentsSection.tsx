import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquareText,
  Send,
  LogOut,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  User as UserIcon,
  CornerDownRight,
  Reply,
  X,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { CaseCommentRecord, ColdCaseItem, VisitorGoogleUser } from '../types/case';
import { authService } from '../services/authService';
import { commentStorage } from '../services/commentStorage';

interface CaseCommentsSectionProps {
  caseItem: ColdCaseItem;
}

interface ReplyTarget {
  rootCommentId: string;
  targetCommentId: string;
  targetAuthorName: string;
}

const GoogleIcon: React.FC = () => (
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
);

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

  const [replyTarget, setReplyTarget] = useState<ReplyTarget | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [collapsedThreads, setCollapsedThreads] = useState<Record<string, boolean>>({});
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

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
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setIsLoadingComments(true);
    setReplyTarget(null);
    setReplyDraft('');
    setReplyError(null);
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

  useEffect(() => {
    if (replyTarget && visitorUser && replyTextareaRef.current) {
      replyTextareaRef.current.focus();
    }
  }, [replyTarget, visitorUser]);

  const { rootComments, repliesByRootId, orphanedThreads, commentById, replyCount } = useMemo(() => {
    const byId = new Map<string, CaseCommentRecord>();
    const roots: CaseCommentRecord[] = [];
    const repliesMap = new Map<string, CaseCommentRecord[]>();
    let totalReplies = 0;

    for (const c of comments) {
      byId.set(c.id, c);
      if (c.parentCommentId) {
        totalReplies += 1;
        const existing = repliesMap.get(c.parentCommentId) || [];
        existing.push(c);
        repliesMap.set(c.parentCommentId, existing);
      } else {
        roots.push(c);
      }
    }

    // Sort root comments newest first
    roots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    // Sort replies oldest first so discussions read chronologically
    for (const list of repliesMap.values()) {
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }

    const rootIds = new Set(roots.map((r) => r.id));
    const orphans: { rootId: string; replies: CaseCommentRecord[] }[] = [];
    for (const [parentId, list] of repliesMap.entries()) {
      if (!rootIds.has(parentId)) {
        orphans.push({ rootId: parentId, replies: list });
      }
    }
    orphans.sort((a, b) => {
      const aTime = a.replies[0]?.createdAt || '';
      const bTime = b.replies[0]?.createdAt || '';
      return bTime.localeCompare(aTime);
    });

    return {
      rootComments: roots,
      repliesByRootId: repliesMap,
      orphanedThreads: orphans,
      commentById: byId,
      replyCount: totalReplies
    };
  }, [comments]);

  const handleGoogleSignIn = async () => {
    setFeedbackError(null);
    setReplyError(null);
    setIsSigningIn(true);
    try {
      const res = await authService.loginVisitorWithGoogle();
      if (!res.success && res.error) {
        if (replyTarget) {
          setReplyError(res.error);
        } else {
          setFeedbackError(res.error);
        }
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    setFeedbackError(null);
    setReplyError(null);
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

  const openReplyComposer = (
    rootCommentId: string,
    targetComment: CaseCommentRecord
  ) => {
    setReplyError(null);
    setConfirmDeleteId(null);
    if (replyTarget?.targetCommentId === targetComment.id) {
      setReplyTarget(null);
      setReplyDraft('');
      return;
    }
    setCollapsedThreads((prev) => ({ ...prev, [rootCommentId]: false }));
    setReplyTarget({
      rootCommentId,
      targetCommentId: targetComment.id,
      targetAuthorName: targetComment.authorName || 'Investigador'
    });
    setReplyDraft('');
  };

  const closeReplyComposer = () => {
    setReplyTarget(null);
    setReplyDraft('');
    setReplyError(null);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    setReplyError(null);

    if (!visitorUser) {
      setReplyError('Inicie sessão com a sua conta Google para responder.');
      return;
    }

    const trimmed = replyDraft.trim();
    if (trimmed.length < 2) {
      setReplyError('Escreva pelo menos 2 caracteres na sua resposta.');
      return;
    }

    setIsSubmittingReply(true);
    try {
      const res = await commentStorage.addComment({
        caseId: caseItem.id,
        content: trimmed,
        parentCommentId: replyTarget.rootCommentId,
        replyToCommentId: replyTarget.targetCommentId,
        replyToAuthorName: replyTarget.targetAuthorName
      });
      if (!res.success) {
        setReplyError(res.error || 'Não foi possível publicar a resposta.');
        return;
      }
      setCollapsedThreads((prev) => ({ ...prev, [replyTarget.rootCommentId]: false }));
      closeReplyComposer();
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setFeedbackError(null);
    setReplyError(null);
    setDeletingId(commentId);
    try {
      const res = await commentStorage.deleteComment(commentId);
      if (!res.success) {
        setFeedbackError(res.error || 'Não foi possível eliminar a mensagem.');
      } else if (replyTarget?.targetCommentId === commentId) {
        closeReplyComposer();
      }
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const jumpToComment = (targetId?: string) => {
    if (!targetId) return;
    const el = document.getElementById(`case-comment-${targetId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedId(targetId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId((curr) => (curr === targetId ? null : curr));
    }, 2000);
  };

  const toggleThreadCollapse = (rootId: string) => {
    setCollapsedThreads((prev) => ({ ...prev, [rootId]: !prev[rootId] }));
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

  const renderInlineReplyComposer = (target: ReplyTarget) => {
    return (
      <div className="mt-3 bg-[#09090C] border border-red-900/60 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-1.5 text-stone-300 min-w-0">
            <CornerDownRight className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span className="truncate">
              A responder a{' '}
              <strong className="text-[#F2EFE9]">@{target.targetAuthorName}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={closeReplyComposer}
            className="inline-flex items-center gap-1 text-[11px] text-stone-400 hover:text-stone-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cancelar</span>
          </button>
        </div>

        {!visitorUser ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p className="text-xs font-mono text-stone-400 leading-relaxed">
              Entre com a sua conta Google para responder diretamente a{' '}
              <strong className="text-stone-200">{target.targetAuthorName}</strong>.
            </p>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#F2EFE9] hover:bg-white disabled:opacity-60 text-[#0A0A0C] font-mono text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              <GoogleIcon />
              <span>{isSigningIn ? 'A ligar...' : 'Entrar com Google'}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitReply} className="space-y-2.5">
            <textarea
              ref={replyTextareaRef}
              rows={2}
              maxLength={1000}
              value={replyDraft}
              onChange={(e) => setReplyDraft(e.target.value)}
              disabled={isSubmittingReply}
              placeholder={`Escreva a sua resposta para @${target.targetAuthorName}...`}
              className="w-full bg-[#111116] border border-stone-700 px-3 py-2.5 text-sm text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors resize-y min-h-[70px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-[11px] font-mono text-stone-500 tabular-nums">
                {replyDraft.length}/1000 caracteres · Como {visitorUser.name}
              </span>
              <button
                type="submit"
                disabled={isSubmittingReply || replyDraft.trim().length < 2}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-[11px] font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>{isSubmittingReply ? 'A Enviar...' : 'Publicar Resposta'}</span>
              </button>
            </div>
          </form>
        )}

        {replyError && (
          <div className="p-2.5 bg-red-950/40 border border-red-800 text-[11px] font-mono text-red-200 flex items-start gap-2">
            <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
            <span>{replyError}</span>
          </div>
        )}
      </div>
    );
  };

  const renderMessageItem = (
    comment: CaseCommentRecord,
    rootCommentId: string,
    isReply: boolean
  ) => {
    const canDelete = isAdmin || (visitorUser && visitorUser.uid === comment.authorUid);
    const isConfirming = confirmDeleteId === comment.id;
    const isDeleting = deletingId === comment.id;
    const isReplyingHere = replyTarget?.targetCommentId === comment.id;
    const isHighlighted = highlightedId === comment.id;
    const targetExistsInView = comment.replyToCommentId
      ? commentById.has(comment.replyToCommentId)
      : false;

    return (
      <div
        key={comment.id}
        id={`case-comment-${comment.id}`}
        className={`transition-colors duration-300 ${
          isReply
            ? 'p-3.5 sm:p-4 bg-[#0A0A0E] border border-stone-800/80'
            : ''
        } ${
          isHighlighted
            ? 'ring-1 ring-red-500/80 bg-red-950/20'
            : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {comment.authorPhotoUrl && !failedPhotoIds[comment.id] ? (
              <img
                src={comment.authorPhotoUrl}
                alt={comment.authorName}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedPhotoIds((prev) => ({ ...prev, [comment.id]: true }))
                }
                className={`${isReply ? 'w-7 h-7' : 'w-8 h-8'} object-cover border border-stone-700 shrink-0`}
              />
            ) : (
              <div
                className={`${isReply ? 'w-7 h-7 text-[11px]' : 'w-8 h-8 text-xs'} bg-[#15151B] border border-stone-700 flex items-center justify-center font-mono font-bold text-stone-300 shrink-0`}
              >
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openReplyComposer(rootCommentId, comment)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 border text-[11px] font-mono transition-colors cursor-pointer ${
                isReplyingHere
                  ? 'border-red-600 bg-red-950/50 text-red-200'
                  : 'border-stone-800 hover:border-stone-600 bg-[#111116] text-stone-300 hover:text-[#F2EFE9]'
              }`}
            >
              <Reply className="w-3 h-3" />
              <span>{isReplyingHere ? 'A responder' : 'Responder'}</span>
            </button>

            {canDelete && (
              isConfirming ? (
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
                  title="Eliminar mensagem"
                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-800 hover:border-red-800 bg-[#111116] text-stone-400 hover:text-red-400 text-[11px] font-mono transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Apagar</span>
                </button>
              )
            )}
          </div>
        </div>

        {isReply && comment.replyToAuthorName && (
          <div className="mt-2.5">
            {targetExistsInView ? (
              <button
                type="button"
                onClick={() => jumpToComment(comment.replyToCommentId)}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono text-red-400/90 hover:text-red-300 transition-colors cursor-pointer"
                title={`Ir para a mensagem de ${comment.replyToAuthorName}`}
              >
                <CornerDownRight className="w-3 h-3 shrink-0" />
                <span>
                  Respondeu a <strong>@{comment.replyToAuthorName}</strong>
                </span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-stone-500">
                <CornerDownRight className="w-3 h-3 shrink-0" />
                <span>
                  Respondeu a <strong className="text-stone-400">@{comment.replyToAuthorName}</strong>
                </span>
              </span>
            )}
          </div>
        )}

        <p className="mt-2.5 text-sm text-stone-300 leading-relaxed whitespace-pre-line break-words">
          {comment.content}
        </p>

        {isReplyingHere && replyTarget && renderInlineReplyComposer(replyTarget)}
      </div>
    );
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
            Comentários dos Investigadores ({rootComments.length}
            {replyCount > 0 ? ` · ${replyCount} ${replyCount === 1 ? 'resposta' : 'respostas'}` : ''})
          </h2>
          <p className="text-xs font-mono text-stone-400">
            Partilhe impressões e responda diretamente a outros investigadores. Evite revelar o culpado ou a solução final.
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
                Entre com a sua conta Google para publicar comentários e responder às mensagens deste caso.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#F2EFE9] hover:bg-white disabled:opacity-60 text-[#0A0A0C] font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              <GoogleIcon />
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
      ) : rootComments.length === 0 && orphanedThreads.length === 0 ? (
        <div className="border border-stone-800 bg-[#0B0B0E] p-8 text-center space-y-2">
          <MessageSquareText className="w-7 h-7 text-stone-600 mx-auto" />
          <p className="text-xs sm:text-sm font-mono text-stone-400">
            Ainda não existem comentários neste processo. Seja o primeiro investigador a partilhar a sua impressão.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-stone-800 border border-stone-800 bg-[#0D0D12]">
          {rootComments.map((comment) => {
            const replies = repliesByRootId.get(comment.id) || [];
            const isCollapsed = Boolean(collapsedThreads[comment.id]);

            return (
              <article key={comment.id} className="p-5 space-y-3">
                {renderMessageItem(comment, comment.id, false)}

                {replies.length > 0 && (
                  <div className="pt-2 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => toggleThreadCollapse(comment.id)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono text-stone-400 hover:text-[#F2EFE9] transition-colors cursor-pointer"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-3.5 h-3.5 text-red-500" />
                      ) : (
                        <ChevronUp className="w-3.5 h-3.5 text-red-500" />
                      )}
                      <span>
                        {isCollapsed
                          ? `Mostrar ${replies.length} ${replies.length === 1 ? 'resposta' : 'respostas'}`
                          : `Ocultar ${replies.length} ${replies.length === 1 ? 'resposta' : 'respostas'}`}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="border-l-2 border-stone-800 pl-3.5 sm:pl-5 ml-1.5 sm:ml-3 space-y-2.5">
                        {replies.map((reply) => renderMessageItem(reply, comment.id, true))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}

          {orphanedThreads.map(({ rootId, replies }) => (
            <article key={`orphan-${rootId}`} className="p-5 space-y-3">
              <div className="text-xs font-mono italic text-stone-500">
                Comentário original removido
              </div>
              <div className="border-l-2 border-stone-800 pl-3.5 sm:pl-5 ml-1.5 sm:ml-3 space-y-2.5">
                {replies.map((reply) => renderMessageItem(reply, rootId, true))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
