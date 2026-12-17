import React, { useState } from 'react';
import {
  Menu,
  X,
  Shield,
  Home,
  FolderOpen,
  HelpCircle,
  ArrowRight,
  LogIn,
  LogOut,
  User as UserIcon,
  Loader2
} from 'lucide-react';
import { AdminUser, VisitorGoogleUser } from '../types/case';

interface NavbarProps {
  currentView: 'home' | 'catalog' | 'case-detail' | 'how-it-works' | 'admin';
  onNavigate: (view: 'home' | 'catalog' | 'how-it-works' | 'admin') => void;
  adminUser: AdminUser | null;
  visitorUser: VisitorGoogleUser | null;
  onGoogleLogin: () => void;
  onLogout: () => void;
  isLoggingIn?: boolean;
  caseCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  adminUser,
  visitorUser,
  onGoogleLogin,
  onLogout,
  isLoggingIn = false,
  caseCount = 0
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleNav = (view: 'home' | 'catalog' | 'how-it-works' | 'admin') => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  const handleLoginClick = () => {
    setMobileMenuOpen(false);
    onGoogleLogin();
  };

  const handleLogoutClick = () => {
    setMobileMenuOpen(false);
    setAvatarFailed(false);
    onLogout();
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

        {/* Zona 3: Autenticação Google & Acção Principal */}
        <div className="flex items-center gap-2.5 shrink-0">
          {adminUser ? (
            <>
              <button
                onClick={() => handleNav('admin')}
                type="button"
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono font-bold tracking-wider uppercase text-[#F2EFE9] border border-red-700 bg-red-950/70 hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-red-400" />
                <span>Gerir Casos</span>
              </button>

              <button
                onClick={handleLogoutClick}
                type="button"
                title="Terminar sessão"
                aria-label="Terminar sessão"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono text-stone-300 hover:text-red-400 border border-stone-800 hover:border-red-800 bg-[#111216] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sair</span>
              </button>
            </>
          ) : (
            <>
              {visitorUser ? (
                <div className="hidden sm:flex items-center gap-2 rounded-lg border border-stone-800 bg-[#111216] pl-2 pr-2.5 py-1.5">
                  {visitorUser.photoUrl && !avatarFailed ? (
                    <img
                      src={visitorUser.photoUrl}
                      alt={visitorUser.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-6 h-6 rounded-full object-cover border border-stone-700 shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-stone-900 border border-stone-700 flex items-center justify-center text-stone-400 shrink-0">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <span className="text-xs font-mono font-bold text-[#F2EFE9] max-w-[120px] truncate">
                    {visitorUser.name}
                  </span>
                  <button
                    onClick={handleLogoutClick}
                    type="button"
                    title="Terminar sessão Google"
                    aria-label="Terminar sessão Google"
                    className="p-1 text-stone-400 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleLoginClick}
                  disabled={isLoggingIn}
                  type="button"
                  className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono font-bold tracking-wider uppercase text-[#F2EFE9] border border-stone-700 hover:border-stone-500 bg-[#111216] hover:bg-[#191B22] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isLoggingIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-300" />
                  ) : (
                    <LogIn className="w-3.5 h-3.5 text-red-400" />
                  )}
                  <span>{isLoggingIn ? 'A entrar...' : 'Entrar'}</span>
                </button>
              )}

              <button
                onClick={() => handleNav('catalog')}
                type="button"
                className="hidden lg:inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-mono font-bold tracking-wider uppercase text-white bg-red-700 hover:bg-red-600 active:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_4px_14px_rgba(185,28,28,0.28)]"
              >
                <span>Explorar Casos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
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
            className={`w-full text-left py-3 px-2 border-b border-stone-800/80 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
              currentView === 'how-it-works' ? 'text-red-500 font-bold' : 'text-stone-300 hover:text-white'
            }`}
          >
            Como Funciona
          </button>

          {adminUser && (
            <button
              onClick={() => handleNav('admin')}
              type="button"
              className={`w-full text-left py-3 px-2 border-b border-stone-800/80 text-sm font-mono uppercase tracking-wider cursor-pointer transition-colors ${
                currentView === 'admin' ? 'text-red-500 font-bold' : 'text-emerald-400 hover:text-emerald-300'
              }`}
            >
              Painel Admin ({adminUser.name})
            </button>
          )}

          {visitorUser || adminUser ? (
            <div className="pt-2 flex items-center justify-between gap-3 px-2">
              <div className="text-xs font-mono text-stone-300 truncate">
                Sessão: <strong className="text-[#F2EFE9]">{adminUser?.name || visitorUser?.name}</strong>
              </div>
              <button
                onClick={handleLogoutClick}
                type="button"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-800 bg-[#111216] text-xs font-mono text-red-400 hover:border-red-800 cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleLoginClick}
              disabled={isLoggingIn}
              type="button"
              className="w-full mt-2 py-3 px-3 rounded-lg bg-[#111216] border border-stone-700 text-[#F2EFE9] text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoggingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4 text-red-400" />
              )}
              <span>{isLoggingIn ? 'A ligar ao Google...' : 'Entrar com Google'}</span>
            </button>
          )}
        </nav>
      )}
    </header>
  );
};
