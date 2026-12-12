import React from 'react';
import {
  Skull,
  Search,
  Landmark,
  ShieldAlert,
  Flame,
  UserX,
  Eye,
  Crosshair,
  AlertOctagon,
  Users,
  HelpCircle,
  FolderSearch
} from 'lucide-react';
import { CASE_CATEGORIES, CaseCategory, ColdCaseItem, VictimProfile } from '../types/case';

export interface CategoryStyleConfig {
  label: CaseCategory;
  color: string;
  contrastText: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CATEGORY_DEFINITIONS: CategoryStyleConfig[] = [
  {
    label: 'Homicídio',
    color: '#DC2626',
    contrastText: '#FFFFFF',
    icon: Skull
  },
  {
    label: 'Assassinato em Série (Serial Killer)',
    color: '#B91C1C',
    contrastText: '#FFFFFF',
    icon: Crosshair
  },
  {
    label: 'Assassinato em Massa / Massacre',
    color: '#7F1D1D',
    contrastText: '#FFFFFF',
    icon: AlertOctagon
  },
  {
    label: 'Homicídios Múltiplos',
    color: '#E11D48',
    contrastText: '#FFFFFF',
    icon: Users
  },
  {
    label: 'Desaparecimento',
    color: '#2563EB',
    contrastText: '#FFFFFF',
    icon: Search
  },
  {
    label: 'Desaparecimento Suspeito',
    color: '#0369A1',
    contrastText: '#FFFFFF',
    icon: HelpCircle
  },
  {
    label: 'Sequestro',
    color: '#EA580C',
    contrastText: '#09090B',
    icon: UserX
  },
  {
    label: 'Crime Passional',
    color: '#DB2777',
    contrastText: '#FFFFFF',
    icon: Flame
  },
  {
    label: 'Fraude & Roubo',
    color: '#D97706',
    contrastText: '#09090B',
    icon: Landmark
  },
  {
    label: 'Conspiração',
    color: '#8B5CF6',
    contrastText: '#09090B',
    icon: ShieldAlert
  },
  {
    label: 'Sobrenatural & Paranormal',
    color: '#0891B2',
    contrastText: '#09090B',
    icon: Eye
  },
  {
    label: 'Outros Crimes & Investigações Especiais',
    color: '#475569',
    contrastText: '#FFFFFF',
    icon: FolderSearch
  }
];

export const CATEGORY_STYLES = CATEGORY_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.label] = item;
    return acc;
  },
  {} as Record<CaseCategory, CategoryStyleConfig>
);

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
  if (lower.includes('serial') || lower.includes('em série') || lower.includes('em serie')) {
    return 'Assassinato em Série (Serial Killer)';
  }
  if (lower.includes('massa') || lower.includes('massacre') || lower.includes('chacina')) {
    return 'Assassinato em Massa / Massacre';
  }
  if (lower.includes('múltiplos') || lower.includes('multiplos')) {
    return 'Homicídios Múltiplos';
  }
  if (lower.includes('homicídio') || lower.includes('homicidio')) {
    return 'Homicídio';
  }
  if (lower.includes('desaparecimento') && lower.includes('suspeito')) {
    return 'Desaparecimento Suspeito';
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
  if (lower.includes('outros') || lower.includes('especial')) {
    return 'Outros Crimes & Investigações Especiais';
  }

  return 'Homicídio';
}

export function getCategoryStyle(category?: unknown): CategoryStyleConfig {
  const normalized = normalizeCaseCategory(category);
  return CATEGORY_STYLES[normalized];
}

export interface DifficultyCardStyle {
  level: 1 | 2 | 3 | 4;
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

  if (lower.includes('extremo') || lower.includes('extreme')) {
    return {
      level: 4,
      label: 'Extremo',
      backgroundColor: '#7E22CE',
      borderColor: '#C084FC',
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

export function parsePlayerRange(
  rawPlayerCount?: unknown,
  rawMinPlayers?: unknown,
  rawMaxPlayers?: unknown
): { minPlayers: number; maxPlayers: number } {
  const minNum = typeof rawMinPlayers === 'number' && Number.isFinite(rawMinPlayers)
    ? Math.round(rawMinPlayers)
    : null;
  const maxNum = typeof rawMaxPlayers === 'number' && Number.isFinite(rawMaxPlayers)
    ? Math.round(rawMaxPlayers)
    : null;

  if (minNum !== null && maxNum !== null && minNum >= 1 && maxNum >= minNum) {
    return {
      minPlayers: Math.min(100, minNum),
      maxPlayers: Math.min(100, maxNum)
    };
  }

  if (typeof rawPlayerCount === 'string' && rawPlayerCount.trim()) {
    const nums = (rawPlayerCount.match(/\d+/g) || [])
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 100);
    if (nums.length >= 2) {
      const min = nums[0];
      const max = Math.max(min, nums[1]);
      return { minPlayers: min, maxPlayers: max };
    }
    if (nums.length === 1) {
      return { minPlayers: nums[0], maxPlayers: nums[0] };
    }
  }

  return { minPlayers: 1, maxPlayers: 4 };
}

export function formatPlayersLabel(
  minPlayers?: number | null,
  maxPlayers?: number | null,
  fallbackPlayerCount?: string
): string {
  const parsed = parsePlayerRange(fallbackPlayerCount, minPlayers, maxPlayers);
  if (parsed.minPlayers === 1 && parsed.maxPlayers === 1) {
    return '1 jogador';
  }
  if (parsed.minPlayers === parsed.maxPlayers) {
    return `${parsed.minPlayers} jogadores`;
  }
  return `${parsed.minPlayers}–${parsed.maxPlayers} jogadores`;
}

export function formatCasePlayers(
  caseItem: Pick<ColdCaseItem, 'minPlayers' | 'maxPlayers' | 'playerCount'>
): string {
  return formatPlayersLabel(caseItem.minPlayers, caseItem.maxPlayers, caseItem.playerCount);
}

const NEUTRAL_VICTIM_NAMES = new Set([
  'sem vítima fatal registada',
  'sem vitima fatal registada',
  'não identificada',
  'nao identificada',
  'nenhuma',
  'n/a'
]);

export function isNeutralPlaceholderVictimName(name?: unknown): boolean {
  if (typeof name !== 'string') return true;
  const trimmed = name.trim().toLowerCase();
  return !trimmed || NEUTRAL_VICTIM_NAMES.has(trimmed);
}

export function getCaseVictims(
  caseItem: Pick<ColdCaseItem, 'victims' | 'victim'>
): VictimProfile[] {
  if (Array.isArray(caseItem.victims)) {
    return caseItem.victims.filter(
      (v): v is VictimProfile => Boolean(v && typeof v === 'object' && typeof v.name === 'string' && v.name.trim())
    );
  }
  if (
    caseItem.victim &&
    typeof caseItem.victim === 'object' &&
    typeof caseItem.victim.name === 'string' &&
    !isNeutralPlaceholderVictimName(caseItem.victim.name)
  ) {
    return [caseItem.victim];
  }
  return [];
}

export function formatVictimAge(age?: number | null): string | null {
  if (typeof age === 'number' && Number.isFinite(age) && age > 0) {
    return `${Math.round(age)} anos`;
  }
  return null;
}
