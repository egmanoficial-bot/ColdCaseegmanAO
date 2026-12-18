import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleAuthProvider } from '../lib/firebase';
import { AdminUser, VisitorGoogleUser } from '../types/case';

function mapFirebaseUserToVisitor(fbUser: User | null): VisitorGoogleUser | null {
  if (!fbUser || !fbUser.emailVerified) return null;
  const rawPhoto = (fbUser.photoURL || '').trim();
  const safePhoto = rawPhoto.startsWith('https://') ? rawPhoto.slice(0, 500) : '';
  const safeName = (fbUser.displayName || 'Investigador').trim().slice(0, 80) || 'Investigador';
  return {
    uid: fbUser.uid,
    name: safeName,
    photoUrl: safePhoto
  };
}

export class AuthService {
  private currentUser: AdminUser | null = null;
  private firebaseUser: User | null = null;
  private visitorUser: VisitorGoogleUser | null = null;
  private authInitialized = false;
  private listeners: ((user: AdminUser | null) => void)[] = [];
  private visitorListeners: ((user: VisitorGoogleUser | null) => void)[] = [];
  private authReadyPromise: Promise<void>;
  private resolveAuthReady: (() => void) | null = null;

  constructor() {
    this.authReadyPromise = new Promise<void>((resolve) => {
      this.resolveAuthReady = resolve;
    });

    onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        this.firebaseUser = null;
        this.currentUser = null;
        this.visitorUser = null;
        this.authInitialized = true;
        if (this.resolveAuthReady) {
          this.resolveAuthReady();
          this.resolveAuthReady = null;
        }
        this.notifyListeners();
        return;
      }

      // Any verified Google login stays active as a visitor account for comments
      this.visitorUser = mapFirebaseUserToVisitor(fbUser);

      try {
        const token = await fbUser.getIdToken();
        const verifiedUser = await this.verifyAdminWithServer(token);
        if (verifiedUser) {
          this.firebaseUser = fbUser;
          this.currentUser = verifiedUser;
          await this.ensureAdminRegistryDoc(fbUser, verifiedUser);
        } else {
          // Non-admin Google users stay signed in for commenting, but never receive admin access
          this.firebaseUser = null;
          this.currentUser = null;
        }
      } catch {
        this.firebaseUser = null;
        this.currentUser = null;
      }
      this.authInitialized = true;
      if (this.resolveAuthReady) {
        this.resolveAuthReady();
        this.resolveAuthReady = null;
      }
      this.notifyListeners();
    });
  }

  private async verifyAdminWithServer(idToken: string): Promise<AdminUser | null> {
    const res = await fetch('/api/auth/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${idToken}`
      }
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data.user as AdminUser) || null;
  }

  private async ensureAdminRegistryDoc(fbUser: User, adminUser: AdminUser): Promise<void> {
    try {
      const adminRef = doc(db, 'admins', fbUser.uid);
      const snap = await getDoc(adminRef);
      if (!snap.exists()) {
        await setDoc(adminRef, {
          uid: fbUser.uid,
          email: adminUser.email,
          name: adminUser.name,
          role: adminUser.role,
          createdAt: serverTimestamp()
        });
      }
    } catch {
      // Admin email claim in firestore.rules already grants access if registry write is skipped
    }
  }

  public subscribe(callback: (user: AdminUser | null) => void): () => void {
    this.listeners.push(callback);
    if (this.authInitialized) {
      callback(this.currentUser);
    }
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  public subscribeVisitor(callback: (user: VisitorGoogleUser | null) => void): () => void {
    this.visitorListeners.push(callback);
    if (this.authInitialized) {
      callback(this.visitorUser);
    }
    return () => {
      this.visitorListeners = this.visitorListeners.filter((cb) => cb !== callback);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((cb) => cb(this.currentUser));
    this.visitorListeners.forEach((cb) => cb(this.visitorUser));
  }

  public async loginWithGoogle(): Promise<{ success: boolean; error?: string; user?: AdminUser }> {
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const fbUser = credential.user;
      const token = await fbUser.getIdToken(true);
      const verifiedUser = await this.verifyAdminWithServer(token);

      if (!verifiedUser) {
        await signOut(auth);
        this.firebaseUser = null;
        this.currentUser = null;
        this.visitorUser = null;
        this.notifyListeners();
        return {
          success: false,
          error: 'Esta conta Google não está autorizada como proprietária da plataforma.'
        };
      }

      this.firebaseUser = fbUser;
      this.currentUser = verifiedUser;
      this.visitorUser = mapFirebaseUserToVisitor(fbUser);
      await this.ensureAdminRegistryDoc(fbUser, verifiedUser);
      this.notifyListeners();
      return { success: true, user: verifiedUser };
    } catch (err: unknown) {
      return {
        success: false,
        error: this.mapGooglePopupError(err, 'Não foi possível validar a sua conta Google de administrador.')
      };
    }
  }

  public async loginVisitorWithGoogle(): Promise<{
    success: boolean;
    error?: string;
    visitor?: VisitorGoogleUser;
    adminUser?: AdminUser | null;
  }> {
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const fbUser = credential.user;
      const visitor = mapFirebaseUserToVisitor(fbUser);
      if (!visitor) {
        await signOut(auth);
        this.firebaseUser = null;
        this.currentUser = null;
        this.visitorUser = null;
        this.notifyListeners();
        return {
          success: false,
          error: 'É necessária uma conta Google com e-mail verificado para iniciar sessão.'
        };
      }

      this.visitorUser = visitor;
      let verifiedAdmin: AdminUser | null = null;

      // Also check strictly on the backend if the signed-in account is the authorized admin
      try {
        const token = await fbUser.getIdToken();
        verifiedAdmin = await this.verifyAdminWithServer(token);
        if (verifiedAdmin) {
          this.firebaseUser = fbUser;
          this.currentUser = verifiedAdmin;
          await this.ensureAdminRegistryDoc(fbUser, verifiedAdmin);
        } else {
          this.firebaseUser = null;
          this.currentUser = null;
        }
      } catch {
        this.firebaseUser = null;
        this.currentUser = null;
      }

      this.notifyListeners();
      return { success: true, visitor, adminUser: verifiedAdmin };
    } catch (err: unknown) {
      return {
        success: false,
        error: this.mapGooglePopupError(err, 'Não foi possível iniciar sessão com a sua conta Google.')
      };
    }
  }

  private mapGooglePopupError(err: unknown, fallback: string): string {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked') {
      return 'A janela de login Google foi bloqueada pelo navegador. Permita pop-ups e tente novamente.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Autenticação cancelada antes de concluir o acesso.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Este domínio ainda não está autorizado nas definições de Autenticação do Firebase.';
    }
    return fallback;
  }

  public async logout(): Promise<void> {
    try {
      await signOut(auth);
    } catch {
      // ignore signOut errors
    }
    this.firebaseUser = null;
    this.currentUser = null;
    this.visitorUser = null;
    this.notifyListeners();
  }

  public isAuthenticated(): boolean {
    return this.currentUser !== null && this.firebaseUser !== null;
  }

  public isAuthInitialized(): boolean {
    return this.authInitialized;
  }

  public waitForAuthInitialized(): Promise<void> {
    if (this.authInitialized) return Promise.resolve();
    return this.authReadyPromise;
  }

  public isAdminAccountActive(): boolean {
    if (this.currentUser !== null && this.firebaseUser !== null) {
      return true;
    }
    const active = auth.currentUser || this.firebaseUser;
    return Boolean(
      active?.emailVerified && active.email?.toLowerCase() === 'egmanoficial@gmail.com'
    );
  }

  public getCurrentUser(): AdminUser | null {
    return this.currentUser;
  }

  public getVisitorUser(): VisitorGoogleUser | null {
    return this.visitorUser;
  }

  public async getAuthToken(): Promise<string | null> {
    const active = auth.currentUser || this.firebaseUser;
    if (!active) return null;
    try {
      return await active.getIdToken();
    } catch {
      return null;
    }
  }
}

export const authService = new AuthService();
