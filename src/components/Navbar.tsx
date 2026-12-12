import React, { useState } from 'react';
import { Menu, X, Shield, Home, FolderOpen, HelpCircle, ArrowRight } from 'lucide-react';
import { AdminUser } from '../types/case';

interface NavbarProps {
  currentView: 'home' | 'catalog' | 'case-detail' | 'how-it-works' | 'admin';
  onNavigate: (view: 'home' | 'catalog' | 'how-it-works' | 'admin') => void;
  adminUser: AdminUser | null;
  onOpenAdminLogin: () => void;
  caseCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  adminUser,
  caseCount = 0
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: 'home' | 'catalog' | 'how-it-works' | 'admin') => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#070709]/95 backdrop-blur-md border-b border-stone-800/80">
      <div className="w-full flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-10 xl:px-14 py-3.5">
        {/* Zona 1: Logótipo COLD CASE */}
        <button
          onClick={() => handleNav('home')}
          type="button"
          className="flex items-center gap-3 text-base sm:text-xl font-cinzel font-black tracking-[0.2em] text-[#F2EFE9] hover:text-red-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/aistudio/emblem_nav.webp"
            alt="COLD CASE"
            width={34}
            height={34}
            decoding="async"
            className="w-8 h-8 sm:w-9 sm:h-9 object-cover rounded-full border border-red-700/80 shadow-[0_0_12px_rgba(185,28,28,0.28)] shrink-0"
          />
          <span>COLD CASE</span>
        </button>

        {/* Zona 2: Navegação com separadores discretos */}
        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-stone-400">
          <button
            onClick={() => handleNav('home')}
            type="button"
            className={`px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-2 ${
              currentView === 'home'
                ? 'text-[#F2EFE9] border-red-600 font-semibold'
                : 'border-transparent hover:text-[#F2EFE9]'
            }`}
          >
            <Home className={`w-3.5 h-3.5 ${currentView === 'home' ? 'text-red-500' : 'text-stone-500'}`} />
            <span>Início</span>
          </button>

          <span className="h-4 w-px bg-stone-800/80 mx-1" aria-hidden="true" />

          <button
            onClick={() => handleNav('catalog')}
            type="button"
            className={`px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-2 ${
              currentView === 'catalog' || currentView === 'case-detail'
                ? 'text-[#F2EFE9] border-red-600 font-semibold'
                : 'border-transparent hover:text-[#F2EFE9]'
            }`}
          >
            <FolderOpen
              className={`w-3.5 h-3.5 ${
                currentView === 'catalog' || currentView === 'case-detail'
                  ? 'text-red-500'
                  : 'text-stone-500'
              }`}
            />
            <span>Arquivo {caseCount > 0 ? `(${caseCount})` : ''}</span>
          </button>

          <span className="h-4 w-px bg-stone-800/80 mx-1" aria-hidden="true" />

          <button
            onClick={() => handleNav('how-it-works')}
            type="button"
            className={`px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-2 ${
              currentView === 'how-it-works'
                ? 'text-[#F2EFE9] border-red-600 font-semibold'
                : 'border-transparent hover:text-[#F2EFE9]'
            }`}
          >
            <HelpCircle
              className={`w-3.5 h-3.5 ${currentView === 'how-it-works' ? 'text-red-500' : 'text-stone-500'}`}
            />
            <span>Como Funciona</span>
          </button>

          {adminUser && (
            <>
              <span className="h-4 w-px bg-stone-800/80 mx-1" aria-hidden="true" />
              <button
                onClick={() => handleNav('admin')}
                type="button"
                className={`px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-2 ${
                  currentView === 'admin'
                    ? 'text-[#F2EFE9] border-red-600 font-semibold'
                    : 'border-transparent text-emerald-400 hover:text-emerald-300'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Painel Admin</span>
              </button>
            </>
          )}
        </nav>

        {/* Zona 3: Acção Principal (Explorar Casos para visitantes; Gerir Casos para admin autenticado) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {adminUser ? (
            <button
              onClick={() => handleNav('admin')}
              type="button"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono font-bold tracking-wider uppercase text-[#F2EFE9] border border-red-700 bg-red-950/70 hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-red-400" />
              <span>Gerir Casos</span>
            </button>
          ) : (
            <button
              onClick={() => handleNav('catalog')}
              type="button"
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-mono font-bold tracking-wider uppercase text-white bg-red-700 hover:bg-red-600 active:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_rgba(185,28,28,0.28)]"
            >
              <span>Explorar Casos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            type="button"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 rounded-lg border border-stone-800 bg-[#111216] text-stone-200 hover:text-white hover:border-stone-600 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menu Móvel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegação móvel"
          className="md:hidden border-t border-stone-800 bg-[#08080B] px-4 py-4 space-y-1"
        >
          <button
            onClick={() => handleNav('home')}
            type="button"
            className={`w-full text-left py-3 px-2 border-b border-stone-800/80 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'home' ? 'text-red-500 font-bold' : 'text-stone-300 hover:text-white'
            }`}
          >
            Início
          </button>

          <button
            onClick={() => handleNav('catalog')}
            type="button"
            className={`w-full text-left py-3 px-2 border-b border-stone-800/80 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'catalog' || currentView === 'case-detail'
                ? 'text-red-500 font-bold'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Arquivo de Casos {caseCount > 0 ? `(${caseCount})` : ''}
          </button>

          <button
            onClick={() => handleNav('how-it-works')}
            type="button"
            className={`w-full text-left py-3 px-2 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'how-it-works' ? 'text-red-500 font-bold' : 'text-stone-300 hover:text-white'
            } ${adminUser ? 'border-b border-stone-800/80' : ''}`}
          >
            Como Funciona
          </button>

          {adminUser && (
            <button
              onClick={() => handleNav('admin')}
              type="button"
              className={`w-full text-left py-3 px-2 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
                currentView === 'admin' ? 'text-red-500 font-bold' : 'text-emerald-400 hover:text-emerald-300'
              }`}
            >
              Painel Admin ({adminUser.name})
            </button>
          )}
        </nav>
      )}
    </header>
  );
};
