import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleAuthProvider } from '../lib/firebase';
import { AdminUser } from '../types/case';

export class AuthService {
  private currentUser: AdminUser | null = null;
  private firebaseUser: User | null = null;
  private authInitialized = false;
  private listeners: ((user: AdminUser | null) => void)[] = [];

  constructor() {
    onAuthStateChanged(auth, async (fbUser) => {
      this.authInitialized = true;
      if (!fbUser) {
        this.firebaseUser = null;
        this.currentUser = null;
        this.notifyListeners();
        return;
      }

      try {
        const token = await fbUser.getIdToken();
        const verifiedUser = await this.verifyAdminWithServer(token);
        if (verifiedUser) {
          this.firebaseUser = fbUser;
          this.currentUser = verifiedUser;
          await this.ensureAdminRegistryDoc(fbUser, verifiedUser);
        } else {
          await signOut(auth);
          this.firebaseUser = null;
          this.currentUser = null;
        }
      } catch {
        this.firebaseUser = null;
        this.currentUser = null;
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

  private notifyListeners() {
    this.listeners.forEach((cb) => cb(this.currentUser));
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
        this.notifyListeners();
        return {
          success: false,
          error: 'Esta conta Google não está autorizada como proprietária da plataforma.'
        };
      }

      this.firebaseUser = fbUser;
      this.currentUser = verifiedUser;
      await this.ensureAdminRegistryDoc(fbUser, verifiedUser);
      this.notifyListeners();
      return { success: true, user: verifiedUser };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked') {
        return {
          success: false,
          error: 'A janela de login Google foi bloqueada pelo navegador. Permita pop-ups e tente novamente.'
        };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          success: false,
          error: 'Autenticação cancelada antes de concluir o acesso.'
        };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          success: false,
          error: 'Este domínio ainda não está autorizado nas definições de Autenticação do Firebase.'
        };
      }
      return {
        success: false,
        error: 'Não foi possível validar a sua conta Google de administrador.'
      };
    }
  }

  public async logout(): Promise<void> {
    try {
      await signOut(auth);
    } catch {
      // ignore signOut errors
    }
    this.firebaseUser = null;
    this.currentUser = null;
    this.notifyListeners();
  }

  public isAuthenticated(): boolean {
    return this.currentUser !== null && this.firebaseUser !== null;
  }

  public getCurrentUser(): AdminUser | null {
    return this.currentUser;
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
