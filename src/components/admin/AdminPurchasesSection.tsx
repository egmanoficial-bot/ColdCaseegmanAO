import React, { useState, useMemo, useEffect } from 'react';
import { ColdCaseItem, CreatedPurchaseResult, PurchaseRecord } from '../../types/case';
import { purchaseStorage } from '../../services/purchaseStorage';
import {
  Receipt,
  KeyRound,
  Copy,
  Check,
  Search,
  RefreshCw,
  ShieldCheck,
  Lock,
  AlertTriangle,
  PlusCircle,
  User,
  Calendar,
  Hash,
  ChevronDown,
  Trash2
} from 'lucide-react';

interface AdminPurchasesSectionProps {
  cases: ColdCaseItem[];
  purchases: PurchaseRecord[];
  usedCodeHashes?: Set<string>;
  permissionError: string | null;
  onNotify: (message: string) => void;
}

export const AdminPurchasesSection: React.FC<AdminPurchasesSectionProps> = ({
  cases,
  purchases,
  usedCodeHashes,
  permissionError,
  onNotify
}) => {
  const orderedCases = useMemo(() => {
    const rank = (status: string) =>
      status === 'PUBLICADO' ? 0 : status === 'EM_REVISAO' ? 1 : status === 'RASCUNHO' ? 2 : 3;
    return [...cases].sort((a, b) => rank(a.status) - rank(b.status));
  }, [cases]);

  const [selectedCaseId, setSelectedCaseId] = useState<string>(() => orderedCases[0]?.id || '');
  const [customerName, setCustomerName] = useState('');
  const [amountPaidKz, setAmountPaidKz] = useState<string>(() =>
    orderedCases[0] ? String(orderedCases[0].priceKz) : '2500'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [latestCreated, setLatestCreated] = useState<CreatedPurchaseResult | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilterId, setCaseFilterId] = useState<string>('TODOS');
  const [copiedId, setCopiedId] = useState<string | null>(null);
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

  const handleCopyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      onNotify(label);
      setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 2500);
    } catch {
      onNotify('Não foi possível copiar automaticamente. Seleccione e copie manualmente.');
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

      setLatestCreated(created);
      setCustomerName('');
      onNotify(`Compra registada! Código ${created.evaluationCode} pronto para copiar.`);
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
        if (latestCreated?.purchase.id === purchase.id) {
          setLatestCreated(null);
        }
        onNotify(
          res.ratingRemoved
            ? `Código, ${purchase.amountPaidKz.toLocaleString('pt-AO')} Kz e avaliação associada eliminados! Média recalculada.`
            : `Código e valor (${purchase.amountPaidKz.toLocaleString('pt-AO')} Kz) eliminados com sucesso.`
        );
      } else {
        onNotify(res.error || 'Não foi possível eliminar o código e o registo de compra.');
      }
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const metrics = useMemo(() => {
    const totalRevenue = purchases.reduce((acc, p) => acc + (p.amountPaidKz || 0), 0);
    const activeCodes = purchases.filter(
      (p) => !p.codeUsed && !usedCodeHashes?.has(p.codeHash)
    ).length;
    return {
      totalCount: purchases.length,
      totalRevenue,
      activeCodes
    };
  }, [purchases, usedCodeHashes]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (caseFilterId !== 'TODOS' && p.caseId !== caseFilterId) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const sessionCode = (purchaseStorage.getSessionCode(p.id) || '').toLowerCase();
        const matchesHash = p.codeHash.toLowerCase().includes(q);
        const matchesSessionCode = sessionCode.includes(q);
        const matchesCustomer = p.customerName.toLowerCase().includes(q);
        const matchesTitle = p.caseTitle.toLowerCase().includes(q);
        const matchesNumber = p.caseNumber.toLowerCase().includes(q);
        if (
          !matchesHash &&
          !matchesSessionCode &&
          !matchesCustomer &&
          !matchesTitle &&
          !matchesNumber
        ) {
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

  const formatHashShort = (hash: string) => {
    if (!hash || hash.length < 20) return hash;
    return `${hash.slice(0, 12)}…${hash.slice(-10)}`;
  };

  const buildWhatsappDeliverySnippet = (purchase: PurchaseRecord, evaluationCode: string) => {
    const greeting = purchase.customerName
      ? `Olá, ${purchase.customerName}!`
      : 'Olá!';
    return `${greeting} Confirmamos o pagamento do dossiê ${purchase.caseNumber} (${purchase.caseTitle}). Segue o PDF em anexo e o seu código único de avaliação para este caso:\n\nCódigo de Avaliação: ${evaluationCode}`;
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
              <span>Confirmação Manual via WhatsApp</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9] uppercase">
              Registar Nova Compra & Gerar Código
            </h2>
            <p className="text-xs font-mono text-stone-400">
              Após validar o pagamento no WhatsApp, registe a venda para gerar automaticamente um código único associado exclusivamente ao caso adquirido.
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
            <p className="text-[11px] font-mono text-stone-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <span>
                Apenas o hash SHA-256 fica guardado no Firestore; o código original aparece aqui no momento da geração para cópia segura.
              </span>
            </p>

            <button
              type="submit"
              disabled={isSubmitting || orderedCases.length === 0}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 shadow-[0_6px_18px_rgba(185,28,28,0.28)]"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isSubmitting ? 'A Gerar e Guardar...' : 'Registar Compra & Gerar Código'}</span>
            </button>
          </div>
        </form>

        {submitError && (
          <div className="rounded-lg p-4 bg-red-950/40 border border-red-800 text-xs font-mono text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Destaque do Último Código Gerado */}
        {latestCreated && (
          <div className="rounded-xl bg-[#0A0A0E] border border-emerald-700/80 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-400 font-bold">
                  Compra Registada com Sucesso · Copie o Código Agora
                </div>
                <div className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                  {latestCreated.purchase.caseNumber} — {latestCreated.purchase.caseTitle}
                </div>
                <div className="text-xs font-mono text-stone-400 flex flex-wrap items-center gap-3">
                  <span>
                    Cliente:{' '}
                    <strong className="text-stone-200">
                      {latestCreated.purchase.customerName || 'Não identificado'}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Valor:{' '}
                    <strong className="text-emerald-300 tabular-nums">
                      {latestCreated.purchase.amountPaidKz.toLocaleString('pt-AO')} Kz
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      latestCreated.evaluationCode,
                      `spot-${latestCreated.purchase.id}`,
                      'Código de avaliação copiado!'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {copiedId === `spot-${latestCreated.purchase.id}` ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>
                    {copiedId === `spot-${latestCreated.purchase.id}` ? 'Código Copiado!' : 'Copiar Código'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      buildWhatsappDeliverySnippet(latestCreated.purchase, latestCreated.evaluationCode),
                      `msg-${latestCreated.purchase.id}`,
                      'Mensagem pronta com código copiada para colar no WhatsApp!'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111216] hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {copiedId === `msg-${latestCreated.purchase.id}` ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4 text-stone-400" />
                  )}
                  <span>
                    {copiedId === `msg-${latestCreated.purchase.id}`
                      ? 'Mensagem Copiada!'
                      : 'Copiar Mensagem + Código'}
                  </span>
                </button>
              </div>
            </div>

            <div className="rounded-lg p-3.5 bg-[#111216] border border-stone-800 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-red-400 shrink-0" />
                  <span className="font-mono text-base sm:text-lg font-bold tracking-widest text-red-300 select-all">
                    {latestCreated.evaluationCode}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-stone-300">
                  Envie manualmente ao cliente com o PDF (não fica em texto simples na base de dados).
                </span>
              </div>

              <div className="text-[11px] font-mono text-stone-500 flex items-center gap-1.5 border-t border-stone-800/80 pt-2">
                <Hash className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  Identificador SHA-256 guardado no Firestore: {latestCreated.purchase.codeHash}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Indicadores de Compras */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

        <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5">
          <div className="text-[11px] font-mono text-red-400 uppercase tracking-wider">
            Códigos Activos (SHA-256)
          </div>
          <div className="text-2xl sm:text-3xl font-cinzel font-bold text-red-300 mt-1.5 tabular-nums">
            {metrics.activeCodes}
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
              placeholder="Pesquisar por hash SHA-256, cliente ou caso..."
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
          <span>
            Armazenamento:{' '}
            <strong className="text-emerald-400">Firestore (Apenas Hash SHA-256)</strong>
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
            {filteredPurchases.map((purchase) => {
              const sessionCode = purchaseStorage.getSessionCode(purchase.id);
              const isCodeCopied = copiedId === `row-code-${purchase.id}`;
              const isMsgCopied = copiedId === `row-msg-${purchase.id}`;
              const isHashCopied = copiedId === `row-hash-${purchase.id}`;

              return (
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
                      <span className="px-2 py-0.5 rounded-md bg-[#0A0A0E] border border-stone-800 text-[10px] text-stone-400 uppercase">
                        Exclusivo deste caso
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

                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] uppercase ${
                          purchase.codeUsed || usedCodeHashes?.has(purchase.codeHash)
                            ? 'border-stone-700 bg-stone-900 text-stone-400'
                            : 'border-emerald-800/70 bg-emerald-950/30 text-emerald-300'
                        }`}
                      >
                        {purchase.codeUsed || usedCodeHashes?.has(purchase.codeHash)
                          ? 'Código utilizado'
                          : 'Código activo'}
                      </span>
                    </div>
                  </div>

                  {/* Direita: Código da Sessão ou Hash SHA-256 */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-stone-800/80">
                    {sessionCode ? (
                      <>
                        <div className="inline-flex items-center gap-2 rounded-lg bg-[#0A0A0E] border border-red-800/70 px-3 py-2">
                          <KeyRound className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span className="font-mono text-xs sm:text-sm font-bold tracking-wider text-red-300 select-all">
                            {sessionCode}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              sessionCode,
                              `row-code-${purchase.id}`,
                              `Código ${sessionCode} copiado!`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900 text-emerald-200 border border-emerald-700 text-xs font-mono font-bold transition-colors cursor-pointer"
                        >
                          {isCodeCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-emerald-400" />
                          )}
                          <span>{isCodeCopied ? 'Copiado!' : 'Copiar Código'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              buildWhatsappDeliverySnippet(purchase, sessionCode),
                              `row-msg-${purchase.id}`,
                              'Mensagem com código copiada!'
                            )
                          }
                          title="Copiar mensagem pronta com o código para enviar no WhatsApp"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0A0E] hover:bg-stone-800 text-stone-300 border border-stone-700 text-xs font-mono transition-colors cursor-pointer"
                        >
                          {isMsgCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-stone-400" />
                          )}
                          <span>{isMsgCopied ? 'Copiado!' : 'Msg + Código'}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <div
                          className="inline-flex items-center gap-2 rounded-lg bg-[#0A0A0E] border border-stone-800 px-3 py-2"
                          title={`SHA-256: ${purchase.codeHash}`}
                        >
                          <Hash className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                          <span className="font-mono text-xs text-stone-300">
                            {formatHashShort(purchase.codeHash)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              purchase.codeHash,
                              `row-hash-${purchase.id}`,
                              'Identificador SHA-256 copiado!'
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0A0E] hover:bg-stone-800 text-stone-300 border border-stone-700 text-xs font-mono transition-colors cursor-pointer"
                        >
                          {isHashCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-stone-400" />
                          )}
                          <span>{isHashCopied ? 'Hash Copiado!' : 'Copiar SHA-256'}</span>
                        </button>
                      </>
                    )}

                    {confirmDeleteId === purchase.id ? (
                      <div className="flex items-center gap-1.5 rounded-lg bg-red-950/75 border border-red-700 px-2.5 py-1.5 text-xs font-mono">
                        <span className="text-red-200">
                          {purchase.codeUsed || usedCodeHashes?.has(purchase.codeHash)
                            ? 'Apagar código + Kz + avaliação?'
                            : 'Apagar código + Kz?'}
                        </span>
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
                        title="Eliminar código, valor em Kz e avaliação associada (se existir)"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0A0E] hover:bg-red-950/60 text-stone-300 hover:text-red-300 border border-stone-800 hover:border-red-800 text-xs font-mono font-bold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        <span>Apagar</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
