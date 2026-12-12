import React from 'react';
import { Coins } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import {
  CURRENCY_OPTIONS,
  SupportedCurrency,
  formatPriceParts
} from '../utils/currency';

interface CurrencySelectorProps {
  compact?: boolean;
  label?: string;
  className?: string;
}

export const CurrencySelector: React.FC<CurrencySelectorProps> = ({
  compact = false,
  label = 'Moeda',
  className = ''
}) => {
  const { currency, setCurrency } = useCurrency();

  return (
    <div
      role="group"
      aria-label="Selecionar moeda de pagamento"
      className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}
    >
      {label && (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-stone-400 mr-1">
          <Coins className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{label}:</span>
        </span>
      )}

      <div className="inline-flex items-center rounded-lg bg-[#0B0C11] border border-stone-800 p-1 gap-1">
        {CURRENCY_OPTIONS.map((opt) => {
          const isActive = currency === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => setCurrency(opt.code as SupportedCurrency)}
              aria-pressed={isActive}
              title={opt.label}
              className={`inline-flex items-center gap-1.5 rounded-md font-mono transition-colors cursor-pointer whitespace-nowrap ${
                compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
              } ${
                isActive
                  ? 'bg-emerald-600 text-white font-bold shadow-[0_2px_10px_rgba(5,150,105,0.35)]'
                  : 'text-stone-300 hover:text-white hover:bg-[#151720]'
              }`}
            >
              <span className={isActive ? 'text-emerald-100' : 'text-emerald-400 font-bold'}>
                {opt.symbol}
              </span>
              <span>{opt.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface CurrencyPriceProps {
  priceKz: number;
  amountClassName?: string;
  symbolClassName?: string;
  wrapperClassName?: string;
}

export const CurrencyPrice: React.FC<CurrencyPriceProps> = ({
  priceKz,
  amountClassName = 'text-lg font-cinzel font-bold text-white',
  symbolClassName = 'text-xs font-mono font-bold text-emerald-400',
  wrapperClassName = ''
}) => {
  const { currency } = useCurrency();
  const formatted = formatPriceParts(priceKz, currency);

  return (
    <span className={`tabular-nums whitespace-nowrap ${amountClassName} ${wrapperClassName}`}>
      {formatted.symbolBefore ? (
        <>
          <span className={symbolClassName}>{formatted.symbolText}</span>{' '}
          {formatted.amountText}
        </>
      ) : (
        <>
          {formatted.amountText}{' '}
          <span className={symbolClassName}>{formatted.symbolText}</span>
        </>
      )}
    </span>
  );
};
