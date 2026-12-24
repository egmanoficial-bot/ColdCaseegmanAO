import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Gamepad2,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  MessageCircle,
  ShieldCheck,
  Unlock,
  X
} from 'lucide-react';
import { VisitorGoogleUser } from '../../types/case';
import { authService } from '../../services/authService';
import { caseGameStorage } from '../../services/caseGameStorage';

interface GameUnlockModalProps {
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  gamePriceText: string;
  pdfPriceText: string;
  whatsappGameUrl: string;
  whatsappPdfUrl: string;
  onClose: () => void;
  onUnlocked: () => void;
}

export const GameUnlockModal: React.FC<GameUnlockModalProps> = ({
  caseId,
  caseNumber,
  caseTitle,
  gamePriceText,
  pdfPriceText,
  whatsappGameUrl,
  whatsappPdfUrl,
  onClose,
  onUnlocked
}) => {
  const [visitor, setVisitor] = useState<VisitorGoogleUser | null>(() =>
    authService.getVisitorUser()
  );
  const [codeInput, setCodeInput] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = authService.subscribeVisitor((u) => {
      setVisitor(u);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!visitor) return;
    let cancelled = false;
    void caseGameStorage.hasUserGameAccess(caseId, visitor.uid).then((has) => {
      if (!cancelled && has) {
        setStatusMsg('Este jogo já está desbloqueado para sempre na sua conta Google!');
        window.setTimeout(() => {
          if (!cancelled) onUnlocked();
        }, 650);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [caseId, visitor, onUnlocked]);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsLoggingIn(true);
    try {
      const res = await authService.loginVisitorWithGoogle();
      if (!res.success) {
        setErrorMsg(res.error || 'Não foi possível iniciar sessão com a conta Google.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!visitor) {
      setErrorMsg(
        'Entre primeiro com a sua conta Google para vincular o jogo para sempre ao seu perfil.'
      );
      return;
    }

    if (!codeInput.trim()) {
      setErrorMsg('Introduza o código único que recebeu no WhatsApp.');
      return;
    }

    setIsRedeeming(true);
    try {
      const result = await caseGameStorage.redeemGameUnlockCode(caseId, codeInput);
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setStatusMsg('Código validado! Jogo completo desbloqueado para sempre na sua conta.');
      window.setTimeout(() => {
        onUnlocked();
      }, 650);
    } finally {
      setIsRedeeming(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Desbloquear Jogo — ${caseTitle}`}
      className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-stone-700/90 bg-[#0D0E12] text-[#F2EFE9] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-stone-800 bg-[#121318] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-amber-400 font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>Acesso Completo · {caseNumber}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] leading-tight">
              {caseTitle}
            </h2>
            <p className="text-xs font-mono text-stone-400">
              O acesso ao jogo completo fica ligado para sempre à sua conta Google em qualquer dispositivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de desbloqueio"
            className="p-2 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Option 1: Already bought — Google sign-in + Single-use code */}
          <div className="rounded-xl border border-amber-800/70 bg-amber-950/15 p-5 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-amber-300">
              <KeyRound className="w-4 h-4" />
              <span>Já comprei · Desbloquear Jogo</span>
            </div>

            {/* Step 1: Google Sign-in */}
            <div className="rounded-lg border border-stone-800 bg-[#0A0A0E] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                  Passo 1 · Vincular à sua Conta Google
                </div>
                {visitor ? (
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300 font-bold truncate">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{visitor.name}</span>
                  </div>
                ) : (
                  <div className="text-xs font-mono text-stone-300">
                    Necessário para guardar o seu acesso para sempre.
                  </div>
                )}
              </div>

              {!visitor ? (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isLoggingIn}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#F2EFE9] hover:bg-white text-black font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                >
                  {isLoggingIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogIn className="w-3.5 h-3.5" />
                  )}
                  <span>Entrar com Google</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isLoggingIn}
                  className="text-[11px] font-mono text-stone-400 hover:text-stone-200 underline cursor-pointer shrink-0"
                >
                  Trocar conta
                </button>
              )}
            </div>

            {/* Step 2: Single-use code input */}
            <form onSubmit={handleRedeem} className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="unlock-code-input"
                  className="block text-[10px] font-mono uppercase tracking-wider text-stone-400"
                >
                  Passo 2 · Introduza o código único recebido no WhatsApp
                </label>
                <input
                  id="unlock-code-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Ex.: CC-001-XXXX-XXXX-XXXX"
                  disabled={isRedeeming}
                  className="w-full rounded-lg bg-[#050507] border border-stone-700 px-4 py-3 text-sm font-mono font-bold tracking-widest text-amber-200 placeholder:text-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isRedeeming || !visitor}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {isRedeeming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Unlock className="w-4 h-4" />
                )}
                <span>
                  {isRedeeming ? 'A Validar Código...' : 'Desbloquear Jogo Completo'}
                </span>
              </button>
            </form>

            {errorMsg && (
              <div className="rounded-lg bg-red-950/50 border border-red-800 px-3.5 py-2.5 flex items-start gap-2 text-xs font-mono text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {statusMsg && (
              <div className="rounded-lg bg-emerald-950/50 border border-emerald-700 px-3.5 py-2.5 flex items-start gap-2 text-xs font-mono text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{statusMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-[10px] font-mono text-stone-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Cada código é de uso único e protege todas as pistas, suspeitos e a solução oficial.
              </span>
            </div>
          </div>

          {/* Option 2: Buy via WhatsApp (separate Game vs PDF prices) */}
          <div className="space-y-3">
            <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
              Ainda não tem código? Escolha como quer investigar:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={whatsappGameUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-amber-700/70 bg-[#14110B] hover:border-amber-500 p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 uppercase">
                    <Gamepad2 className="w-4 h-4" />
                    <span>Jogo Interativo</span>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Jogue no site com o detetive, pistas por etapas e envelope final.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-amber-900/50">
                  <span className="font-mono text-sm font-bold text-[#F2EFE9] tabular-nums">
                    {gamePriceText}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-emerald-400">
                    <MessageCircle className="w-3 h-3" />
                    Pedir
                  </span>
                </div>
              </a>

              <a
                href={whatsappPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-stone-700 bg-[#111216] hover:border-stone-500 p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-stone-200 uppercase">
                    <FileText className="w-4 h-4" />
                    <span>Apenas PDF</span>
                  </div>
                  <p className="text-[11px] text-stone-400 leading-relaxed">
                    Receba o dossiê completo diagramado em PDF para ler ou imprimir.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-800">
                  <span className="font-mono text-sm font-bold text-[#F2EFE9] tabular-nums">
                    {pdfPriceText}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-emerald-400">
                    <MessageCircle className="w-3 h-3" />
                    Pedir
                  </span>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
