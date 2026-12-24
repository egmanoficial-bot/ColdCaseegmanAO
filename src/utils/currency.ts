export type SupportedCurrency = 'AOA' | 'BRL' | 'EUR';

export interface CurrencyConfig {
  code: SupportedCurrency;
  label: string;
  shortLabel: string;
  symbol: string;
  regionTag: string;
}

export const CURRENCY_OPTIONS: CurrencyConfig[] = [
  {
    code: 'AOA',
    label: 'Kwanza (Kz)',
    shortLabel: 'Kwanza',
    symbol: 'Kz',
    regionTag: 'AO'
  },
  {
    code: 'BRL',
    label: 'Real Brasileiro (R$)',
    shortLabel: 'Real',
    symbol: 'R$',
    regionTag: 'BR'
  },
  {
    code: 'EUR',
    label: 'Euro (EUR)',
    shortLabel: 'Euro',
    symbol: '€',
    regionTag: 'EU'
  }
];

export const CURRENCY_MAP: Record<SupportedCurrency, CurrencyConfig> = {
  AOA: CURRENCY_OPTIONS[0],
  BRL: CURRENCY_OPTIONS[1],
  EUR: CURRENCY_OPTIONS[2]
};

// Taxas base calibradas com margem cambial (+7%) e arredondamento comercial limpo
// Ex.: 4.500 Kz -> ~27,97 BRL base -> +7% = 29,93 BRL -> R$ 30,00
const AOA_TO_BRL_BASE = 27.97 / 4500;
const AOA_TO_EUR_BASE = 1 / 980;
const FOREIGN_CURRENCY_MARGIN = 1.07;

export function isSupportedCurrency(value: unknown): value is SupportedCurrency {
  return value === 'AOA' || value === 'BRL' || value === 'EUR';
}

export function isFreeCasePrice(priceKz: unknown): boolean {
  const num = typeof priceKz === 'number' ? priceKz : Number(priceKz);
  return !Number.isFinite(num) || num <= 0;
}

export function isPromotionalCase(item: {
  isPromotional?: boolean;
  priceKz?: unknown;
}): boolean {
  return Boolean(item.isPromotional) || isFreeCasePrice(item.priceKz);
}

export function getEffectiveGamePriceKz(item: {
  priceKz: number;
  gamePriceKz?: number | null;
}): number {
  if (
    typeof item.gamePriceKz === 'number' &&
    Number.isFinite(item.gamePriceKz) &&
    item.gamePriceKz >= 0
  ) {
    return Math.round(item.gamePriceKz);
  }
  const pdfPrice = Number(item.priceKz);
  return Number.isFinite(pdfPrice) && pdfPrice >= 0 ? Math.round(pdfPrice) : 0;
}

export function convertPriceFromKz(
  priceKz: number,
  currency: SupportedCurrency
): number {
  const safeKz = Number.isFinite(priceKz) && priceKz > 0 ? priceKz : 0;
  if (safeKz === 0) return 0;

  if (currency === 'AOA') {
    return Math.round(safeKz);
  }

  if (currency === 'BRL') {
    const rawWithMargin = safeKz * AOA_TO_BRL_BASE * FOREIGN_CURRENCY_MARGIN;
    return Math.max(1, Math.ceil(rawWithMargin));
  }

  // EUR: arredonda para cima em degraus de 0,50 € para valores limpos e distintos
  const rawWithMargin = safeKz * AOA_TO_EUR_BASE * FOREIGN_CURRENCY_MARGIN;
  return Math.max(1, Math.ceil(rawWithMargin * 2) / 2);
}

export interface FormattedPriceParts {
  currency: SupportedCurrency;
  numericValue: number;
  amountText: string;
  symbolText: string;
  symbolBefore: boolean;
  fullText: string;
}

export function formatPriceParts(
  priceKz: number,
  currency: SupportedCurrency
): FormattedPriceParts {
  const numericValue = convertPriceFromKz(priceKz, currency);

  if (currency === 'BRL') {
    const amountText = numericValue.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return {
      currency,
      numericValue,
      amountText,
      symbolText: 'R$',
      symbolBefore: true,
      fullText: `R$ ${amountText}`
    };
  }

  if (currency === 'EUR') {
    const amountText = numericValue.toLocaleString('pt-PT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return {
      currency,
      numericValue,
      amountText,
      symbolText: '€',
      symbolBefore: false,
      fullText: `${amountText} €`
    };
  }

  const amountText = numericValue.toLocaleString('pt-AO');
  return {
    currency: 'AOA',
    numericValue,
    amountText,
    symbolText: 'Kz',
    symbolBefore: false,
    fullText: `${amountText} Kz`
  };
}
