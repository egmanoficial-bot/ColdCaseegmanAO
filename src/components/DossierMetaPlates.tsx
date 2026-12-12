import React from 'react';
import { MapPin, Gauge } from 'lucide-react';
import { getCategoryStyle, getDifficultyCardStyle } from '../utils/caseStyles';

export function getDifficultyTheme(difficulty: string): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  const style = getDifficultyCardStyle(difficulty);
  if (style.level === 1) {
    return {
      bg: 'bg-[#15803D]',
      text: 'text-white',
      border: 'border-[#22C55E]',
      label: style.label
    };
  }
  if (style.level === 4) {
    return {
      bg: 'bg-[#7E22CE]',
      text: 'text-white',
      border: 'border-[#C084FC]',
      label: style.label
    };
  }
  if (style.level === 3) {
    return {
      bg: 'bg-[#DC2626]',
      text: 'text-white',
      border: 'border-[#F87171]',
      label: style.label
    };
  }
  return {
    bg: 'bg-[#F59E0B]',
    text: 'text-[#09090B]',
    border: 'border-[#FBBF24]',
    label: style.label
  };
}

interface CategoryBadgeProps {
  category: string;
  size?: 'xs' | 'sm' | 'md';
  showIcon?: boolean;
}

export const CategoryBadge: React.FC<CategoryBadgeProps> = ({
  category,
  size = 'sm',
  showIcon = true
}) => {
  const style = getCategoryStyle(category);
  const Icon = style.icon;
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px]'
      : size === 'md'
      ? 'px-3 py-1 text-xs'
      : 'px-2.5 py-0.5 text-[11px]';

  return (
    <span
      style={{
        backgroundColor: style.color,
        color: style.contrastText,
        borderColor: 'rgba(255,255,255,0.2)'
      }}
      className={`inline-flex items-center gap-1.5 rounded border font-mono font-bold tracking-wide shadow-sm shrink-0 ${sizeClass}`}
    >
      {showIcon && <Icon className="w-3 h-3 shrink-0" />}
      <span>{style.label}</span>
    </span>
  );
};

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
  size?: 'xs' | 'sm' | 'md';
  showLevelBars?: boolean;
}

export const DifficultyPlate: React.FC<DifficultyPlateProps> = ({
  difficulty,
  size = 'sm',
  showLevelBars = false
}) => {
  const style = getDifficultyCardStyle(difficulty);
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px]'
      : size === 'md'
      ? 'px-3 py-1.5 text-xs'
      : 'px-2.5 py-1 text-[11px]';

  return (
    <span
      style={{
        backgroundColor: style.backgroundColor,
        color: style.textColor,
        borderColor: style.borderColor
      }}
      className={`inline-flex items-center gap-1.5 rounded-md border font-mono font-bold uppercase tracking-wider shrink-0 shadow-sm ${sizeClass}`}
    >
      {showLevelBars ? (
        <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
          <span
            className="w-1 h-1.5 rounded-[1px]"
            style={{
              backgroundColor: style.level >= 1 ? style.textColor : 'rgba(255,255,255,0.28)'
            }}
          />
          <span
            className="w-1 h-2 rounded-[1px]"
            style={{
              backgroundColor:
                style.level >= 2
                  ? style.textColor
                  : style.textColor === '#09090B'
                  ? 'rgba(9,9,11,0.22)'
                  : 'rgba(255,255,255,0.28)'
            }}
          />
          <span
            className="w-1 h-2.5 rounded-[1px]"
            style={{
              backgroundColor:
                style.level >= 3
                  ? style.textColor
                  : style.textColor === '#09090B'
                  ? 'rgba(9,9,11,0.22)'
                  : 'rgba(255,255,255,0.28)'
            }}
          />
          <span
            className="w-1 h-3 rounded-[1px]"
            style={{
              backgroundColor:
                style.level >= 4
                  ? style.textColor
                  : style.textColor === '#09090B'
                  ? 'rgba(9,9,11,0.22)'
                  : 'rgba(255,255,255,0.28)'
            }}
          />
        </span>
      ) : (
        <Gauge className="w-3 h-3 shrink-0 opacity-90" />
      )}
      <span>{style.label}</span>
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
