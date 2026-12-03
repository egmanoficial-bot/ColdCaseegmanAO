import React from 'react';
import { ShieldAlert, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMessage = 'Ocorreu um erro inesperado ao comunicar com o arquivo.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          displayMessage = 'Acesso negado pelas regras de segurança do arquivo confidencial.';
        } else {
          displayMessage = parsed.error;
        }
      }
    } catch {
      if (error?.message) {
        displayMessage = error.message;
      }
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('UI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A0C] text-[#F2EFE9] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111114] border border-red-900/70 p-6 sm:p-8 space-y-4 text-center">
            <ShieldAlert className="w-10 h-10 text-red-500 mx-auto" />
            <h1 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
              Interrupção no Arquivo Criminal
            </h1>
            <p className="text-xs font-mono text-stone-400 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Recarregar Página</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
