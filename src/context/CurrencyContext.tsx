import React, { createContext, useContext, useState, useCallback } from 'react';
import { SupportedCurrency, isSupportedCurrency } from '../utils/currency';

const CURRENCY_STORAGE_KEY = 'coldcase_currency_v1';

interface CurrencyContextValue {
  currency: SupportedCurrency;
  setCurrency: (next: SupportedCurrency) => void;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'AOA',
  setCurrency: () => {}
});

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => {
    try {
      const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (isSupportedCurrency(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'AOA';
  });

  const setCurrency = useCallback((next: SupportedCurrency) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export function useCurrency(): CurrencyContextValue {
  return useContext(CurrencyContext);
}
