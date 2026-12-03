import React, { useState } from 'react';
import { Menu, X, Shield } from 'lucide-react';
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
    <header className="sticky top-0 z-40 bg-[#0A0A0C]/95 backdrop-blur-md border-b border-stone-800/90">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3.5">
        {/* Zone 1: COLD CASE Brand Mark & Wordmark */}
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
            className="w-8 h-8 sm:w-9 sm:h-9 object-cover rounded-full border border-red-800/80 shadow-[0_0_12px_rgba(185,28,28,0.28)] shrink-0"
          />
          <span>COLD CASE</span>
        </button>

        {/* Zone 2: Single-line Editorial Navigation Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-400">
          <button
            onClick={() => handleNav('home')}
            type="button"
            className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              currentView === 'home'
                ? 'text-[#F2EFE9] border-red-600 font-semibold'
                : 'border-transparent hover:text-[#F2EFE9]'
            }`}
          >
            Início
          </button>

          <button
            onClick={() => handleNav('catalog')}
            type="button"
            className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              currentView === 'catalog' || currentView === 'case-detail'
                ? 'text-[#F2EFE9] border-red-600 font-semibold'
                : 'border-transparent hover:text-[#F2EFE9]'
            }`}
          >
            Arquivo {caseCount > 0 ? `(${caseCount})` : ''}
          </button>

          <button
            onClick={() => handleNav('how-it-works')}
            type="button"
            className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              currentView === 'how-it-works'
                ? 'text-[#F2EFE9] border-red-600 font-semibold'
                : 'border-transparent hover:text-[#F2EFE9]'
            }`}
          >
            Como Funciona
          </button>

          {adminUser && (
            <button
              onClick={() => handleNav('admin')}
              type="button"
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 inline-flex items-center gap-1.5 ${
                currentView === 'admin'
                  ? 'text-[#F2EFE9] border-red-600 font-semibold'
                  : 'border-transparent text-emerald-400 hover:text-emerald-300'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Painel Admin</span>
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {adminUser ? (
            <button
              onClick={() => handleNav('admin')}
              type="button"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold tracking-wider uppercase text-[#F2EFE9] border border-red-700 bg-red-950/70 hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gerir Casos
            </button>
          ) : (
            <button
              onClick={() => handleNav('catalog')}
              type="button"
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 text-xs font-mono font-bold tracking-wider uppercase text-white bg-red-700 hover:bg-red-600 active:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explorar Casos
            </button>
          )}

          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            type="button"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 border border-stone-800 bg-[#111114] text-stone-200 hover:text-white hover:border-stone-600 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegação móvel"
          className="md:hidden border-t border-stone-800 bg-[#0A0A0C] px-4 py-4 space-y-1"
        >
          <button
            onClick={() => handleNav('home')}
            type="button"
            className={`w-full text-left py-3 px-2 border-b border-stone-800/80 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'home' ? 'text-red-400 font-bold' : 'text-stone-300 hover:text-white'
            }`}
          >
            Início
          </button>

          <button
            onClick={() => handleNav('catalog')}
            type="button"
            className={`w-full text-left py-3 px-2 border-b border-stone-800/80 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'catalog' || currentView === 'case-detail'
                ? 'text-red-400 font-bold'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Arquivo de Casos {caseCount > 0 ? `(${caseCount})` : ''}
          </button>

          <button
            onClick={() => handleNav('how-it-works')}
            type="button"
            className={`w-full text-left py-3 px-2 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'how-it-works' ? 'text-red-400 font-bold' : 'text-stone-300 hover:text-white'
            } ${adminUser ? 'border-b border-stone-800/80' : ''}`}
          >
            Como Funciona
          </button>

          {adminUser && (
            <button
              onClick={() => handleNav('admin')}
              type="button"
              className={`w-full text-left py-3 px-2 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
                currentView === 'admin' ? 'text-red-400 font-bold' : 'text-emerald-400 hover:text-emerald-300'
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
