import React from 'react';
import {
  Skull,
  Search,
  Landmark,
  ShieldAlert,
  Flame,
  UserX,
  Eye
} from 'lucide-react';
import { CASE_CATEGORIES, CaseCategory } from '../types/case';

export interface CategoryStyleConfig {
  label: CaseCategory;
  color: string;
  contrastText: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CATEGORY_STYLES: Record<CaseCategory, CategoryStyleConfig> = {
  'Homicídio': {
    label: 'Homicídio',
    color: '#DC2626',
    contrastText: '#FFFFFF',
    icon: Skull
  },
  'Desaparecimento': {
    label: 'Desaparecimento',
    color: '#2563EB',
    contrastText: '#FFFFFF',
    icon: Search
  },
  'Fraude & Roubo': {
    label: 'Fraude & Roubo',
    color: '#D97706',
    contrastText: '#09090B',
    icon: Landmark
  },
  'Conspiração': {
    label: 'Conspiração',
    color: '#8B5CF6',
    contrastText: '#09090B',
    icon: ShieldAlert
  },
  'Crime Passional': {
    label: 'Crime Passional',
    color: '#DB2777',
    contrastText: '#FFFFFF',
    icon: Flame
  },
  'Sequestro': {
    label: 'Sequestro',
    color: '#EA580C',
    contrastText: '#09090B',
    icon: UserX
  },
  'Sobrenatural & Paranormal': {
    label: 'Sobrenatural & Paranormal',
    color: '#0891B2',
    contrastText: '#09090B',
    icon: Eye
  }
};

export function normalizeCaseCategory(raw?: unknown): CaseCategory {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return 'Homicídio';

  if ((CASE_CATEGORIES as readonly string[]).includes(value)) {
    return value as CaseCategory;
  }

  const lower = value.toLowerCase();
  if (
    lower.includes('sobrenatural') ||
    lower.includes('fantasma') ||
    lower.includes('oculto') ||
    lower.includes('paranormal')
  ) {
    return 'Sobrenatural & Paranormal';
  }
  if (lower.includes('homicídio') || lower.includes('homicidio')) {
    return 'Homicídio';
  }
  if (lower.includes('desaparecimento')) {
    return 'Desaparecimento';
  }
  if (lower.includes('fraude') || lower.includes('roubo')) {
    return 'Fraude & Roubo';
  }
  if (lower.includes('conspiração') || lower.includes('conspiracao')) {
    return 'Conspiração';
  }
  if (lower.includes('passional')) {
    return 'Crime Passional';
  }
  if (lower.includes('sequestro') || lower.includes('rapto')) {
    return 'Sequestro';
  }

  return 'Homicídio';
}

export function getCategoryStyle(category?: unknown): CategoryStyleConfig {
  const normalized = normalizeCaseCategory(category);
  return CATEGORY_STYLES[normalized];
}

export interface DifficultyCardStyle {
  level: 1 | 2 | 3;
  label: string;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
}

export function getDifficultyCardStyle(difficulty?: unknown): DifficultyCardStyle {
  const raw = typeof difficulty === 'string' ? difficulty.trim() : '';
  const lower = raw.toLowerCase();

  if (lower.includes('fácil') || lower.includes('facil')) {
    return {
      level: 1,
      label: 'Fácil',
      backgroundColor: '#15803D',
      borderColor: '#22C55E',
      textColor: '#FFFFFF'
    };
  }

  if (lower.includes('difícil') || lower.includes('dificil') || lower.includes('pericial')) {
    return {
      level: 3,
      label: lower.includes('pericial') ? 'Pericial' : 'Difícil',
      backgroundColor: '#DC2626',
      borderColor: '#F87171',
      textColor: '#FFFFFF'
    };
  }

  return {
    level: 2,
    label: 'Intermédio',
    backgroundColor: '#F59E0B',
    borderColor: '#FBBF24',
    textColor: '#09090B'
  };
}
