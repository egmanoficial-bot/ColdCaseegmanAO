import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { authService } from './authService';
import { caseStorage } from './caseStorage';
import { CaseCommentRecord } from '../types/case';
import { isRawFirestoreCaseLive } from '../utils/schedule';

function toIsoString(val: unknown, fallback = new Date().toISOString()): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallback;
}

function sanitizeCommentText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 1000);
}

function generateCommentId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `cmt_${Date.now()}_${hex}`;
}

function validatedReplyError(isReply: boolean): string {
  if (isReply) {
    return 'Permissão recusada no Firestore ao enviar resposta: verifique se as regras actualizadas (/comments com suporte a respostas) já foram publicadas na Consola do Firebase.';
  }
  return 'Permissão recusada no Firestore: verifique se iniciou sessão com Google e se as regras actualizadas (/comments) já foram publicadas.';
}

class CommentStorageService {
  private adminComments: CaseCommentRecord[] = [];
  private adminSubscribers: (() => void)[] = [];
  private unsubAdminSnapshot: (() => void) | null = null;
  private adminPermissionError: string | null = null;
  private lastSubmittedAt = 0;

  constructor() {
    authService.subscribe((user) => {
      if (user) {
        this.startAdminListener();
      } else {
        this.cleanupAdmin();
      }
    });
  }

  private mapDocToComment(id: string, data: Record<string, unknown>): CaseCommentRecord {
    const rawPhoto = typeof data.authorPhotoUrl === 'string' ? data.authorPhotoUrl.trim() : '';
    const safePhoto = rawPhoto.startsWith('https://') ? rawPhoto.slice(0, 500) : '';
    const parentCommentId =
      typeof data.parentCommentId === 'string' && data.parentCommentId.trim()
        ? data.parentCommentId.trim().slice(0, 128)
        : undefined;
    const replyToCommentId =
      typeof data.replyToCommentId === 'string' && data.replyToCommentId.trim()
        ? data.replyToCommentId.trim().slice(0, 128)
        : undefined;
    const replyToAuthorName =
      typeof data.replyToAuthorName === 'string' && data.replyToAuthorName.trim()
        ? data.replyToAuthorName.trim().slice(0, 80)
        : undefined;

    return {
      id,
      caseId: String(data.caseId || ''),
      caseNumber: String(data.caseNumber || ''),
      caseTitle: String(data.caseTitle || ''),
      authorUid: String(data.authorUid || ''),
      authorName: String(data.authorName || 'Investigador').slice(0, 80),
      authorPhotoUrl: safePhoto,
      content: String(data.content || '').slice(0, 1000),
      ...(parentCommentId && replyToCommentId && replyToAuthorName
        ? { parentCommentId, replyToCommentId, replyToAuthorName }
        : {}),
      createdAt: toIsoString(data.createdAt)
    };
  }

  public subscribeToCaseComments(
    caseId: string,
    onData: (comments: CaseCommentRecord[]) => void,
    onPermissionError?: (message: string | null) => void
  ): () => void {
    const q = query(collection(db, 'comments'), where('caseId', '==', caseId), limit(150));
    return onSnapshot(
      q,
      (snapshot) => {
        onPermissionError?.(null);
        const list = snapshot.docs
          .map((d) =>
            this.mapDocToComment(
              d.id,
              d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>
            )
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onData(list);
      },
      (error) => {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('permission')) {
          onPermissionError?.(
            'Os comentários serão exibidos após a publicação das regras actualizadas (/comments) no Firebase.'
          );
          onData([]);
          return;
        }
        console.warn('Erro ao carregar comentários do caso:', msg);
        onPermissionError?.(
          'Não foi possível carregar os comentários deste caso. Verifique a sua ligação e recarregue a página.'
        );
        onData([]);
      }
    );
  }

  public async addComment(params: {
    caseId: string;
    content: string;
    parentCommentId?: string;
    replyToCommentId?: string;
    replyToAuthorName?: string;
  }): Promise<{ success: boolean; error?: string }> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) {
      return {
        success: false,
        error: 'Inicie sessão com uma conta Google verificada para publicar um comentário.'
      };
    }

    const now = Date.now();
    if (now - this.lastSubmittedAt < 4000) {
      return {
        success: false,
        error: 'Aguarde alguns segundos antes de publicar outro comentário ou resposta.'
      };
    }

    const cleanContent = sanitizeCommentText(params.content);
    if (cleanContent.length < 2) {
      return {
        success: false,
        error: 'Escreva pelo menos 2 caracteres para publicar.'
      };
    }

    const hasAnyReplyField = Boolean(
      params.parentCommentId || params.replyToCommentId || params.replyToAuthorName
    );
    const idRegex = /^[a-zA-Z0-9_-]{1,128}$/;

    if (
      hasAnyReplyField &&
      (!params.parentCommentId ||
        !params.replyToCommentId ||
        !params.replyToAuthorName ||
        !idRegex.test(params.parentCommentId) ||
        !idRegex.test(params.replyToCommentId))
    ) {
      return {
        success: false,
        error: 'Referência de resposta inválida. Atualize a página e tente novamente.'
      };
    }

    try {
      const caseSnap = await getDoc(doc(db, 'cases', params.caseId));
      if (
        !caseSnap.exists() ||
        !isRawFirestoreCaseLive(
          caseSnap.data() as Record<string, unknown>,
          caseStorage.getApproxServerNowMs()
        )
      ) {
        return {
          success: false,
          error: 'Este caso ainda não se encontra publicado no Firestore para comentários.'
        };
      }

      const caseData = caseSnap.data() as Record<string, unknown>;
      const caseNumber = String(caseData.caseNumber || '').slice(0, 40);
      const caseTitle = String(caseData.title || '').slice(0, 180);

      let validatedReplyFields: {
        parentCommentId: string;
        replyToCommentId: string;
        replyToAuthorName: string;
      } | null = null;

      if (hasAnyReplyField && params.parentCommentId && params.replyToCommentId) {
        const parentSnap = await getDoc(doc(db, 'comments', params.parentCommentId));
        if (!parentSnap.exists()) {
          return {
            success: false,
            error: 'O comentário original já não existe ou foi removido.'
          };
        }
        const parentData = parentSnap.data() as Record<string, unknown>;
        if (String(parentData.caseId || '') !== params.caseId) {
          return {
            success: false,
            error: 'Não é possível responder a um comentário de outro processo.'
          };
        }

        // Normalize root thread ID defensively in case a reply was passed as parent
        const rootId =
          typeof parentData.parentCommentId === 'string' && parentData.parentCommentId.trim()
            ? parentData.parentCommentId.trim()
            : params.parentCommentId;

        const targetSnap =
          params.replyToCommentId === params.parentCommentId
            ? parentSnap
            : await getDoc(doc(db, 'comments', params.replyToCommentId));

        if (!targetSnap.exists()) {
          return {
            success: false,
            error: 'A mensagem à qual está a responder já não existe ou foi removida.'
          };
        }
        const targetData = targetSnap.data() as Record<string, unknown>;
        if (String(targetData.caseId || '') !== params.caseId) {
          return {
            success: false,
            error: 'Referência de resposta incompatível com este processo.'
          };
        }
        const targetAuthorName = String(targetData.authorName || 'Investigador')
          .trim()
          .slice(0, 80);

        validatedReplyFields = {
          parentCommentId: rootId,
          replyToCommentId: params.replyToCommentId,
          replyToAuthorName: targetAuthorName || 'Investigador'
        };
      }

      const commentId = generateCommentId();
      const rawName = (fbUser.displayName || 'Investigador').trim().slice(0, 80);
      const authorName = rawName || 'Investigador';
      const rawPhoto = (fbUser.photoURL || '').trim();
      const authorPhotoUrl = rawPhoto.startsWith('https://') ? rawPhoto.slice(0, 500) : '';

      const payload: Record<string, unknown> = {
        id: commentId,
        caseId: params.caseId,
        caseNumber,
        caseTitle,
        authorUid: fbUser.uid,
        authorName,
        authorPhotoUrl,
        content: cleanContent,
        createdAt: serverTimestamp()
      };

      if (validatedReplyFields) {
        payload.parentCommentId = validatedReplyFields.parentCommentId;
        payload.replyToCommentId = validatedReplyFields.replyToCommentId;
        payload.replyToAuthorName = validatedReplyFields.replyToAuthorName;
      }

      await setDoc(doc(db, 'comments', commentId), payload);

      this.lastSubmittedAt = Date.now();
      return { success: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        return {
          success: false,
          error: validatedReplyError(hasAnyReplyField)
        };
      }
      console.error('Erro ao publicar comentário:', error);
      return {
        success: false,
        error: 'Não foi possível guardar o comentário. Tente novamente.'
      };
    }
  }

  public async deleteComment(commentId: string): Promise<{ success: boolean; error?: string }> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) {
      return {
        success: false,
        error: 'Sessão Google necessária para eliminar este comentário.'
      };
    }

    try {
      await deleteDoc(doc(db, 'comments', commentId));
      this.adminComments = this.adminComments.filter((c) => c.id !== commentId);
      this.notifyAdminSubscribers();
      return { success: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        return {
          success: false,
          error: 'Sem permissão para eliminar este comentário.'
        };
      }
      console.error('Erro ao eliminar comentário:', error);
      return {
        success: false,
        error: 'Não foi possível eliminar o comentário.'
      };
    }
  }

  private startAdminListener(): void {
    if (!authService.isAuthenticated()) return;
    if (this.unsubAdminSnapshot) {
      this.unsubAdminSnapshot();
    }

    const q = query(collection(db, 'comments'), orderBy('createdAt', 'desc'), limit(300));
    this.unsubAdminSnapshot = onSnapshot(
      q,
      (snapshot) => {
        this.adminPermissionError = null;
        this.adminComments = snapshot.docs.map((d) =>
          this.mapDocToComment(
            d.id,
            d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>
          )
        );
        this.notifyAdminSubscribers();
      },
      (error) => {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.toLowerCase().includes('permission')) {
          this.adminPermissionError =
            'As regras actualizadas do Firestore (/comments) precisam de ser publicadas na Consola do Firebase.';
          this.notifyAdminSubscribers();
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'comments');
      }
    );
  }

  public cleanupAdmin(): void {
    if (this.unsubAdminSnapshot) {
      this.unsubAdminSnapshot();
      this.unsubAdminSnapshot = null;
    }
    this.adminComments = [];
    this.adminPermissionError = null;
    this.notifyAdminSubscribers();
  }

  public subscribeAdmin(callback: () => void): () => void {
    this.adminSubscribers.push(callback);
    return () => {
      this.adminSubscribers = this.adminSubscribers.filter((cb) => cb !== callback);
    };
  }

  private notifyAdminSubscribers(): void {
    this.adminSubscribers.forEach((cb) => {
      try {
        cb();
      } catch (e) {
        console.error(e);
      }
    });
  }

  public getAdminComments(): CaseCommentRecord[] {
    if (!authService.isAuthenticated()) return [];
    return [...this.adminComments];
  }

  public getPermissionError(): string | null {
    return this.adminPermissionError;
  }

  public async refreshAdminComments(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    try {
      const q = query(collection(db, 'comments'), orderBy('createdAt', 'desc'), limit(300));
      const snap = await getDocs(q);
      this.adminPermissionError = null;
      this.adminComments = snap.docs.map((d) =>
        this.mapDocToComment(
          d.id,
          d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>
        )
      );
      this.notifyAdminSubscribers();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        this.adminPermissionError =
          'As regras actualizadas do Firestore (/comments) precisam de ser publicadas na Consola do Firebase.';
        this.notifyAdminSubscribers();
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'comments');
    }
  }
}

export const commentStorage = new CommentStorageService();
