import React, { useState, useMemo, useEffect } from 'react';
import { ColdCaseItem, PurchaseRecord } from '../../types/case';
import { purchaseStorage } from '../../services/purchaseStorage';
import {
  Receipt,
  Check,
  Search,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  PlusCircle,
  User,
  Calendar,
  ChevronDown,
  Trash2
} from 'lucide-react';

interface AdminPurchasesSectionProps {
  cases: ColdCaseItem[];
  purchases: PurchaseRecord[];
  permissionError: string | null;
  onNotify: (message: string) => void;
}

export const AdminPurchasesSection: React.FC<AdminPurchasesSectionProps> = ({
  cases,
  purchases,
  permissionError,
  onNotify
}) => {
  const orderedCases = useMemo(() => {
    const rank = (status: string) =>
      status === 'PUBLICADO'
        ? 0
        : status === 'AGENDADO'
        ? 1
        : status === 'EM_REVISAO'
        ? 2
        : status === 'RASCUNHO'
        ? 3
        : 4;
    return [...cases].sort((a, b) => rank(a.status) - rank(b.status));
  }, [cases]);

  const [selectedCaseId, setSelectedCaseId] = useState<string>(() => orderedCases[0]?.id || '');
  const [customerName, setCustomerName] = useState('');
  const [amountPaidKz, setAmountPaidKz] = useState<string>(() =>
    orderedCases[0] ? String(orderedCases[0].priceKz) : '2500'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [latestPurchase, setLatestPurchase] = useState<PurchaseRecord | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilterId, setCaseFilterId] = useState<string>('TODOS');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCaseId && orderedCases.length > 0) {
      setSelectedCaseId(orderedCases[0].id);
      setAmountPaidKz(String(orderedCases[0].priceKz));
    }
  }, [orderedCases, selectedCaseId]);

  const selectedCase = useMemo(
    () => orderedCases.find((c) => c.id === selectedCaseId) || null,
    [orderedCases, selectedCaseId]
  );

  const handleSelectCase = (newId: string) => {
    setSelectedCaseId(newId);
    const found = orderedCases.find((c) => c.id === newId);
    if (found) {
      setAmountPaidKz(String(found.priceKz));
    }
  };

  const handleRegisterPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedCase) {
      setSubmitError('Seleccione o caso adquirido antes de registar a compra.');
      return;
    }

    const parsedAmount = Number(amountPaidKz);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0 || parsedAmount > 10000000) {
      setSubmitError('Indique um valor pago válido em Kwanzas (0 a 10.000.000 Kz).');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await purchaseStorage.createPurchase({
        caseId: selectedCase.id,
        caseNumber: selectedCase.caseNumber,
        caseTitle: selectedCase.title,
        customerName: customerName.trim(),
        amountPaidKz: Math.round(parsedAmount)
      });

      setLatestPurchase(created.purchase);
      setCustomerName('');
      onNotify('Venda registada com sucesso no histórico!');
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.toLowerCase().includes('permission')) {
        setSubmitError(
          'Permissão recusada no Firestore: publique as regras actualizadas (firestore.rules) na Consola do Firebase para activar o registo de compras.'
        );
      } else {
        setSubmitError(raw || 'Erro ao registar a compra.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await purchaseStorage.refreshPurchases();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeletePurchase = async (purchase: PurchaseRecord) => {
    setDeletingId(purchase.id);
    try {
      const res = await purchaseStorage.deletePurchase(purchase);
      if (res.success) {
        if (latestPurchase?.id === purchase.id) {
          setLatestPurchase(null);
        }
        onNotify(
          `Registo de compra (${purchase.amountPaidKz.toLocaleString('pt-AO')} Kz) eliminado com sucesso.`
        );
      } else {
        onNotify(res.error || 'Não foi possível eliminar o registo de compra.');
      }
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const metrics = useMemo(() => {
    const totalRevenue = purchases.reduce((acc, p) => acc + (p.amountPaidKz || 0), 0);
    return {
      totalCount: purchases.length,
      totalRevenue
    };
  }, [purchases]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (caseFilterId !== 'TODOS' && p.caseId !== caseFilterId) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesCustomer = p.customerName.toLowerCase().includes(q);
        const matchesTitle = p.caseTitle.toLowerCase().includes(q);
        const matchesNumber = p.caseNumber.toLowerCase().includes(q);
        if (!matchesCustomer && !matchesTitle && !matchesNumber) {
          return false;
        }
      }
      return true;
    });
  }, [purchases, caseFilterId, searchQuery]);

  const formatDateTime = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('pt-PT', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-7">
      {permissionError && (
        <div className="rounded-xl bg-amber-950/30 border border-amber-700/80 p-4 flex items-start gap-3 text-xs font-mono text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold uppercase text-amber-300">
              Regras do Firestore pendentes de publicação
            </div>
            <p className="text-amber-200/90 leading-relaxed">{permissionError}</p>
          </div>
        </div>
      )}

      {/* Cartão Registar Nova Compra */}
      <section className="rounded-xl bg-[#111216] border border-stone-800/90 p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-800/80 pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-red-500 font-bold uppercase tracking-widest">
              <Receipt className="w-3.5 h-3.5" />
              <span>Controlo de Vendas & Receita</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9] uppercase">
              Registar Nova Compra
            </h2>
            <p className="text-xs font-mono text-stone-400">
              Registe os pagamentos confirmados no WhatsApp para acompanhar o total faturado e o histórico de dossiês entregues.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg text-[11px] font-mono text-emerald-400 bg-emerald-950/30 border border-emerald-800/70 px-3 py-2 shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Acesso Exclusivo Admin</span>
          </div>
        </div>

        <form onSubmit={handleRegisterPurchase} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5 space-y-1.5">
            <label htmlFor="purchase-case" className="block text-xs font-mono text-stone-300 uppercase tracking-wider">
              Caso Adquirido *
            </label>
            <div className="relative">
              <select
                id="purchase-case"
                value={selectedCaseId}
                onChange={(e) => handleSelectCase(e.target.value)}
                disabled={orderedCases.length === 0 || isSubmitting}
                required
                className="appearance-none w-full bg-[#0A0A0E] border border-stone-700 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 transition-colors cursor-pointer"
              >
                {orderedCases.length === 0 ? (
                  <option value="">Nenhum caso disponível</option>
                ) : (
                  orderedCases.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#0A0A0C] text-[#F2EFE9]">
                      {c.caseNumber} — {c.title} ({c.priceKz.toLocaleString('pt-AO')} Kz)
                    </option>
                  ))
                )}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label htmlFor="purchase-customer" className="block text-xs font-mono text-stone-300 uppercase tracking-wider">
              Cliente <span className="text-stone-500">(Opcional)</span>
            </label>
            <input
              id="purchase-customer"
              type="text"
              maxLength={140}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              disabled={isSubmitting}
              placeholder="Nome ou número WhatsApp (opcional)"
              className="w-full bg-[#0A0A0E] border border-stone-700 rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="purchase-amount" className="block text-xs font-mono text-stone-300 uppercase tracking-wider">
              Valor Pago (Kz) *
            </label>
            <input
              id="purchase-amount"
              type="number"
              min={0}
              max={10000000}
              step={50}
              value={amountPaidKz}
              onChange={(e) => setAmountPaidKz(e.target.value)}
              disabled={isSubmitting}
              required
              className="w-full bg-[#0A0A0E] border border-stone-700 rounded-lg px-3.5 py-2.5 text-xs font-mono text-emerald-300 font-bold tabular-nums focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>

          <div className="md:col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <p className="text-[11px] font-mono text-stone-500">
              As avaliações públicas por estrelas agora funcionam directamente com conta Google verificada — não é necessário gerar nem enviar códigos no WhatsApp.
            </p>

            <button
              type="submit"
              disabled={isSubmitting || orderedCases.length === 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 shadow-[0_6px_18px_rgba(185,28,28,0.28)]"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isSubmitting ? 'A Registar...' : 'Registar Compra'}</span>
            </button>
          </div>
        </form>

        {submitError && (
          <div className="rounded-lg p-4 bg-red-950/40 border border-red-800 text-xs font-mono text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {latestPurchase && (
          <div className="rounded-xl bg-[#0A0A0E] border border-emerald-700/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
                <Check className="w-4 h-4" />
                <span>Compra Registada com Sucesso</span>
              </div>
              <div className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                {latestPurchase.caseNumber} — {latestPurchase.caseTitle}
              </div>
              <div className="text-xs font-mono text-stone-400 flex flex-wrap items-center gap-3">
                <span>
                  Cliente:{' '}
                  <strong className="text-stone-200">
                    {latestPurchase.customerName || 'Não identificado'}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Valor:{' '}
                  <strong className="text-emerald-300 tabular-nums">
                    {latestPurchase.amountPaidKz.toLocaleString('pt-AO')} Kz
                  </strong>
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Indicadores de Compras */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
            Compras Registadas
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-1.5 tabular-nums">
            {metrics.totalCount}
          </div>
        </div>

        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
            Total Recebido
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-emerald-300 mt-1.5 tabular-nums">
            {metrics.totalRevenue.toLocaleString('pt-AO')} Kz
          </div>
        </div>
      </div>

      {/* Histórico e Filtros de Compras */}
      <section className="space-y-4">
        <div className="rounded-xl bg-[#101116] border border-stone-800/90 p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por cliente, número ou título do caso..."
              className="w-full bg-[#0A0A0E] border border-stone-800 rounded-lg pl-10 pr-4 py-2.5 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={caseFilterId}
                onChange={(e) => setCaseFilterId(e.target.value)}
                aria-label="Filtrar compras por caso"
                className="appearance-none bg-[#0A0A0E] border border-stone-800 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600 cursor-pointer"
              >
                <option value="TODOS" className="bg-[#0A0A0C]">
                  Todos os Casos ({purchases.length})
                </option>
                {orderedCases.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0A0A0C]">
                    {c.caseNumber} — {c.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#0A0A0E] hover:bg-[#17181E] text-stone-300 border border-stone-800 text-xs font-mono transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-red-400 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs font-mono text-stone-400 px-1">
          <span>
            Registos exibidos: <strong className="text-[#F2EFE9]">{filteredPurchases.length}</strong>
          </span>
        </div>

        {filteredPurchases.length === 0 ? (
          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-10 text-center space-y-2">
            <Receipt className="w-8 h-8 text-stone-600 mx-auto" />
            <p className="text-sm font-mono text-stone-400">
              {purchases.length === 0
                ? 'Ainda não existem compras registadas no painel.'
                : 'Nenhuma compra corresponde aos filtros aplicados.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPurchases.map((purchase) => (
              <div
                key={purchase.id}
                className="rounded-xl bg-[#111216] border border-stone-800/90 hover:border-stone-700 p-5 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="font-bold text-red-500 tracking-wider">
                      {purchase.caseNumber}
                    </span>
                    <span className="text-stone-600">·</span>
                    <span className="text-[#F2EFE9] font-cinzel font-bold text-sm sm:text-base truncate max-w-md">
                      {purchase.caseTitle}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-stone-400">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-stone-500" />
                      <span>
                        {purchase.customerName ? (
                          <strong className="text-stone-200">{purchase.customerName}</strong>
                        ) : (
                          <span className="italic text-stone-500">Cliente não identificado</span>
                        )}
                      </span>
                    </span>

                    <span className="tabular-nums text-emerald-400 font-bold">
                      {purchase.amountPaidKz.toLocaleString('pt-AO')} Kz
                    </span>

                    <span className="inline-flex items-center gap-1.5 text-stone-400">
                      <Calendar className="w-3.5 h-3.5 text-stone-500" />
                      <span>{formatDateTime(purchase.createdAt)}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-stone-800/80">
                  {confirmDeleteId === purchase.id ? (
                    <div className="flex items-center gap-1.5 rounded-lg bg-red-950/75 border border-red-700 px-2.5 py-1.5 text-xs font-mono">
                      <span className="text-red-200">Eliminar registo?</span>
                      <button
                        type="button"
                        disabled={deletingId === purchase.id}
                        onClick={() => handleDeletePurchase(purchase)}
                        className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                      >
                        {deletingId === purchase.id ? '...' : 'Sim'}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === purchase.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(purchase.id)}
                      title="Eliminar registo de compra"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0A0E] hover:bg-red-950/60 text-stone-300 hover:text-red-300 border border-stone-800 hover:border-red-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      <span>Apagar</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
