import React from 'react';
import { MapPin, Gauge } from 'lucide-react';

export function getDifficultyTheme(difficulty: string): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  const norm = (difficulty || '').toLowerCase();
  if (norm.includes('fácil') || norm.includes('facil')) {
    return {
      bg: 'bg-[#082B22]',
      text: 'text-emerald-200',
      border: 'border-emerald-600/80',
      label: difficulty
    };
  }
  if (norm.includes('difícil') || norm.includes('dificil') || norm.includes('pericial')) {
    return {
      bg: 'bg-[#3D0D14]',
      text: 'text-red-100',
      border: 'border-red-600/80',
      label: difficulty
    };
  }
  return {
    bg: 'bg-[#332107]',
    text: 'text-amber-200',
    border: 'border-amber-600/80',
    label: difficulty
  };
}

interface CaseNumberPlateProps {
  caseNumber: string;
  size?: 'sm' | 'md';
}

export const CaseNumberPlate: React.FC<CaseNumberPlateProps> = ({
  caseNumber,
  size = 'sm'
}) => {
  return (
    <span
      className={`inline-flex items-center bg-[#F2EFE9] text-[#0A0A0C] font-mono font-black tracking-wider tabular-nums shrink-0 border border-[#F2EFE9] ${
        size === 'md' ? 'px-3 py-1 text-xs sm:text-sm' : 'px-2.5 py-1 text-xs'
      }`}
    >
      {caseNumber}
    </span>
  );
};

interface DifficultyPlateProps {
  difficulty: string;
  size?: 'sm' | 'md';
}

export const DifficultyPlate: React.FC<DifficultyPlateProps> = ({
  difficulty,
  size = 'sm'
}) => {
  const theme = getDifficultyTheme(difficulty);
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${theme.bg} ${theme.text} border ${theme.border} font-mono font-bold uppercase tracking-wider shrink-0 ${
        size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <Gauge className="w-3 h-3 shrink-0 opacity-90" />
      <span>{theme.label}</span>
    </span>
  );
};

interface LocationPlateProps {
  countryRegion?: string;
  location: string;
  compact?: boolean;
}

export const LocationPlate: React.FC<LocationPlateProps> = ({
  countryRegion,
  location,
  compact = false
}) => {
  const region = countryRegion || 'Internacional';
  const isAngola = region.toLowerCase().includes('angola');

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 border font-mono text-[11px] font-bold px-2.5 py-0.5 max-w-full ${
          isAngola
            ? 'bg-[#092920] border-emerald-700/80 text-emerald-200'
            : 'bg-[#191920] border-stone-600 text-[#F2EFE9]'
        }`}
      >
        <MapPin className={`w-3 h-3 shrink-0 ${isAngola ? 'text-emerald-400' : 'text-red-400'}`} />
        <span className="truncate">
          {region} · {location}
        </span>
      </span>
    );
  }

  return (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 border font-mono text-xs ${
        isAngola
          ? 'bg-[#08241C] border-emerald-700/80 text-emerald-100'
          : 'bg-[#17171D] border-stone-700 text-[#F2EFE9]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <MapPin
          className={`w-3.5 h-3.5 shrink-0 ${
            isAngola ? 'text-emerald-400' : 'text-red-400'
          }`}
        />
        <span className="font-bold uppercase tracking-wider shrink-0">
          {region}
        </span>
        <span className="text-stone-400 shrink-0" aria-hidden="true">
          /
        </span>
        <span className="truncate text-[#F2EFE9]">{location}</span>
      </div>
    </div>
  );
};
