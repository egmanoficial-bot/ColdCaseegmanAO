import React, { useState } from 'react';
import { authService } from '../services/authService';
import { AdminUser } from '../types/case';
import { Lock, X, ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: AdminUser) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess
}) => {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await authService.loginWithGoogle();
      if (res.success && res.user) {
        onLoginSuccess(res.user);
        onClose();
      } else {
        setError(res.error || 'Acesso negado. Conta Google não autorizada.');
      }
    } catch (e: any) {
      setError(e.message || 'Falha ao autenticar via Conta Google.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-[#111114] border border-stone-800 p-6 sm:p-8 space-y-6">
        <button
          onClick={onClose}
          type="button"
          aria-label="Fechar janela de autenticação"
          className="absolute top-4 right-4 p-1.5 text-stone-400 hover:text-[#F2EFE9] hover:bg-stone-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-red-500">
            <Lock className="w-3.5 h-3.5" />
            <span>Acesso Restrito</span>
          </div>
          <h3 className="text-xl font-bold font-cinzel text-[#F2EFE9]">
            Área Administrativa COLD CASE
          </h3>
          <p className="text-xs font-mono text-stone-400 leading-relaxed">
            Acesso exclusivo para o proprietário autorizado através da sua Conta Google verificada.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-950/50 border border-red-800 text-xs font-mono text-red-200 leading-relaxed">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isLoading}
          className="w-full py-3.5 px-4 bg-red-700 hover:bg-red-600 active:bg-red-800 disabled:opacity-60 text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2.5"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>A verificar conta Google...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>Entrar com Conta Google</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <div className="p-3 bg-[#0A0A0C] border border-stone-800 text-[11px] font-mono text-stone-400 space-y-1">
          <div className="text-stone-300 font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Acesso Exclusivo do Proprietário</span>
          </div>
          <p className="text-stone-500 text-[10px] leading-relaxed">
            Visitantes não precisam de login para navegar no catálogo nem para classificar os casos por estrelas.
          </p>
        </div>
      </div>
    </div>
  );
};
