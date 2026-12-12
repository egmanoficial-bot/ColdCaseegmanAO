import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { CaseDetailView } from './components/CaseDetailView';
import { HowItWorksView } from './components/HowItWorksView';
import { Footer } from './components/Footer';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { CaseEditorModal } from './components/admin/CaseEditorModal';
import { LivePreviewModal } from './components/admin/LivePreviewModal';
import { caseStorage } from './services/caseStorage';
import { authService } from './services/authService';
import { ColdCaseItem, AdminUser } from './types/case';
import { Lock, CheckCircle2, ShieldAlert } from 'lucide-react';
import { CurrencyProvider } from './context/CurrencyContext';

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export default function App() {
  const [currentView, setCurrentView] = useState<'home' | 'catalog' | 'case-detail' | 'how-it-works' | 'admin'>('home');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const lastTrackedRouteRef = useRef<string | null>(null);

  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => authService.getCurrentUser());
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isEditorModalOpen, setIsEditorModalOpen] = useState(false);
  const [caseToEdit, setCaseToEdit] = useState<ColdCaseItem | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [caseToPreview, setCaseToPreview] = useState<ColdCaseItem | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [publicCases, setPublicCases] = useState<ColdCaseItem[]>(() => caseStorage.getPublicCases());
  const [adminCases, setAdminCases] = useState<ColdCaseItem[]>(() => caseStorage.getAdminAllCases());
  const [featuredCase, setFeaturedCase] = useState<ColdCaseItem | null>(() => caseStorage.getFeaturedPublicCase());
  const [featuredCases, setFeaturedCases] = useState<ColdCaseItem[]>(() => caseStorage.getFeaturedPublicCases());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  }, []);

  const reloadCases = useCallback(() => {
    setPublicCases(caseStorage.getPublicCases());
    setAdminCases(caseStorage.getAdminAllCases());
    setFeaturedCase(caseStorage.getFeaturedPublicCase());
    setFeaturedCases(caseStorage.getFeaturedPublicCases());
  }, []);

  useEffect(() => {
    reloadCases();
    const unsubCases = caseStorage.subscribe(() => {
      reloadCases();
    });

    const unsubAuth = authService.subscribe((user) => {
      setAdminUser(user);
    });

    const checkRoute = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;
      if (path === '/admin' || hash === '#/admin' || hash === '#admin') {
        setCurrentView('admin');
        return;
      }
      if (hash.startsWith('#case=')) {
        const id = decodeURIComponent(hash.slice('#case='.length)).trim();
        if (id) {
          setSelectedCaseId(id);
          setCurrentView('case-detail');
          return;
        }
      }
      if (hash === '#catalog') {
        setCurrentView('catalog');
        return;
      }
      if (hash === '#how-it-works') {
        setCurrentView('how-it-works');
        return;
      }
      setCurrentView('home');
    };
    checkRoute();
    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    return () => {
      unsubCases();
      unsubAuth();
      window.removeEventListener('popstate', checkRoute);
      window.removeEventListener('hashchange', checkRoute);
    };
  }, [reloadCases]);

  useEffect(() => {
    const routeKey = `${currentView}:${selectedCaseId || ''}`;
    if (lastTrackedRouteRef.current === null) {
      // A primeira visualização já é registada pelo código base no <head> do index.html
      lastTrackedRouteRef.current = routeKey;
      return;
    }
    if (lastTrackedRouteRef.current === routeKey) {
      return;
    }
    lastTrackedRouteRef.current = routeKey;
    if (currentView !== 'admin' && typeof window.fbq === 'function') {
      window.fbq('track', 'PageView');
    }
  }, [currentView, selectedCaseId]);

  const syncUrl = useCallback((url: string, fallbackHash: string) => {
    try {
      window.history.pushState(null, '', url);
    } catch {
      window.location.hash = fallbackHash;
    }
  }, []);

  const handleNavigate = (view: 'home' | 'catalog' | 'how-it-works' | 'admin') => {
    setCurrentView(view);
    if (view === 'admin') {
      syncUrl('/admin', '#/admin');
    } else if (view === 'home') {
      syncUrl('/', '');
    } else {
      syncUrl(`/#${view}`, `#${view}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setCurrentView('case-detail');
    const encoded = encodeURIComponent(caseId);
    syncUrl(`/#case=${encoded}`, `#case=${encoded}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToCatalog = () => {
    setCurrentView('catalog');
    syncUrl('/#catalog', '#catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginSuccess = (user: AdminUser) => {
    setAdminUser(user);
    setIsAdminLoginOpen(false);
    setCurrentView('admin');
    syncUrl('/admin', '#/admin');
    showToast(`Bem-vindo, ${user.name}. Painel administrativo desbloqueado.`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await authService.logout();
    setAdminUser(null);
    setCurrentView('home');
    syncUrl('/', '');
    showToast('Sessão administrativa encerrada.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveCase = async (
    caseData: Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => {
    try {
      if (id) {
        await caseStorage.updateCase(id, caseData);
        showToast(`Caso "${caseData.title}" atualizado com sucesso.`);
      } else {
        await caseStorage.createCase(caseData);
        showToast(`Novo caso "${caseData.title}" registado na plataforma.`);
      }
      reloadCases();
    } catch (e: any) {
      showToast(`Aviso: ${e.message || 'Erro ao guardar alterações'}`);
    }
    setIsEditorModalOpen(false);
    setCaseToEdit(null);
  };

  const handleOpenCreateCase = () => {
    setCaseToEdit(null);
    setIsEditorModalOpen(true);
  };

  const handleOpenEditCase = (caseItem: ColdCaseItem) => {
    const fullCase = caseStorage.getAdminCaseById(caseItem.id) || caseItem;
    setCaseToEdit(fullCase);
    setIsEditorModalOpen(true);
  };

  const handleOpenPreview = (caseItem: ColdCaseItem) => {
    setCaseToPreview(caseItem);
    setIsPreviewModalOpen(true);
  };

  const handlePublishDirectly = async () => {
    if (caseToPreview) {
      await caseStorage.setCaseStatus(caseToPreview.id, 'PUBLICADO');
      reloadCases();
      setIsPreviewModalOpen(false);
      showToast(`Caso "${caseToPreview.title}" publicado no catálogo.`);
    }
  };

  const activeCaseForDetail = selectedCaseId
    ? publicCases.find((c) => c.id === selectedCaseId) ||
      (adminUser ? adminCases.find((c) => c.id === selectedCaseId) : null)
    : null;

  return (
    <CurrencyProvider>
    <div className="min-h-screen bg-[#08080B] text-[#F2EFE9] flex flex-col font-sans selection:bg-red-700 selection:text-white">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-[#111216] border border-red-700 text-[#F2EFE9] px-4 py-3 text-xs font-mono flex items-center gap-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.5)]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        adminUser={adminUser}
        onOpenAdminLogin={() => setIsAdminLoginOpen(true)}
        caseCount={publicCases.length}
      />

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            featuredCase={featuredCase}
            featuredCases={featuredCases}
            latestCases={publicCases.slice(0, 6)}
            onSelectCase={handleSelectCase}
            onExploreCatalog={() => handleNavigate('catalog')}
            onHowItWorks={() => handleNavigate('how-it-works')}
          />
        )}

        {currentView === 'catalog' && (
          <CatalogView
            cases={publicCases}
            onSelectCase={handleSelectCase}
          />
        )}

        {currentView === 'case-detail' && (
          activeCaseForDetail ? (
            <CaseDetailView
              key={activeCaseForDetail.id}
              caseItem={activeCaseForDetail}
              allCases={publicCases}
              onSelectCase={handleSelectCase}
              onBackToCatalog={handleBackToCatalog}
              onGoHome={() => handleNavigate('home')}
            />
          ) : (
            <div className="max-w-4xl mx-auto px-6 py-20 text-center space-y-4">
              <ShieldAlert className="w-10 h-10 text-red-500 mx-auto" />
              <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">Caso não localizado</h2>
              <p className="text-stone-400 text-sm font-mono">
                Este dossiê criminal pode ter sido arquivado ou encontra-se sob segredo de justiça.
              </p>
              <button
                onClick={handleBackToCatalog}
                type="button"
                className="px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase transition-colors cursor-pointer"
              >
                Voltar ao Catálogo
              </button>
            </div>
          )
        )}

        {currentView === 'how-it-works' && (
          <HowItWorksView
            onExploreCatalog={() => handleNavigate('catalog')}
          />
        )}

        {currentView === 'admin' && (
          adminUser ? (
            <AdminDashboard
              adminUser={adminUser}
              onLogout={handleLogout}
              onOpenCreateCase={handleOpenCreateCase}
              onEditCase={handleOpenEditCase}
              onPreviewCase={handleOpenPreview}
              onViewAsClient={() => handleNavigate('catalog')}
              cases={adminCases}
              onCasesUpdated={reloadCases}
              onNotify={showToast}
            />
          ) : (
            <div className="max-w-md mx-auto px-6 py-20 space-y-6">
              <div className="space-y-2 border-b border-stone-800 pb-6">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-red-500 font-bold uppercase tracking-widest">
                  <Lock className="w-3.5 h-3.5" />
                  <span>coldcase.com/admin</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-cinzel font-black text-[#F2EFE9] uppercase">
                  Área Administrativa
                </h2>
                <p className="text-xs font-mono text-stone-400 leading-relaxed">
                  Acesso restrito ao proprietário para gestão de dossiês, localizações, preços em Kwanzas e cofre confidencial.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-[#111216] border border-stone-800/90 space-y-4">
                <div className="text-xs font-mono text-stone-400">
                  Segurança Centralizada: <strong className="text-[#F2EFE9]">Servidor Protegido & Cofre Isolado</strong>
                </div>
                <button
                  onClick={() => setIsAdminLoginOpen(true)}
                  type="button"
                  className="w-full py-3.5 rounded-lg bg-red-700 hover:bg-red-600 active:bg-red-800 text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-[0_6px_18px_rgba(185,28,28,0.28)]"
                >
                  Entrar no Painel Administrativo
                </button>
              </div>
            </div>
          )
        )}
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenAdminLogin={() => setIsAdminLoginOpen(true)}
        adminUser={adminUser}
      />

      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      <CaseEditorModal
        key={isEditorModalOpen ? (caseToEdit?.id || 'new') : 'closed'}
        isOpen={isEditorModalOpen}
        onClose={() => {
          setIsEditorModalOpen(false);
          setCaseToEdit(null);
        }}
        caseItemToEdit={caseToEdit}
        onSave={handleSaveCase}
        onOpenPreview={(tempCase) => {
          setCaseToPreview(tempCase);
          setIsPreviewModalOpen(true);
        }}
      />

      {caseToPreview && (
        <LivePreviewModal
          isOpen={isPreviewModalOpen}
          onClose={() => {
            setIsPreviewModalOpen(false);
            setCaseToPreview(null);
          }}
          caseItem={caseToPreview}
          onPublishDirectly={caseToPreview.status !== 'PUBLICADO' ? handlePublishDirectly : undefined}
        />
      )}
    </div>
    </CurrencyProvider>
  );
}
