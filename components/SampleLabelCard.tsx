'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { formatLabelDate, normalizeSampleTime } from '@/lib/constants';

interface SampleLabelCardProps {
  code: string;
  dateISO: string;
  time: string;
  density?: 'preview' | 'cols-4' | 'cols-6' | 'cols-8';
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

export const SampleLabelCard: React.FC<SampleLabelCardProps> = ({
  code,
  dateISO,
  time,
  density = 'cols-4',
  selectable = false,
  selected = false,
  onToggleSelect,
}) => {
  const displayCode = (code || 'SAMPLE CODE').trim().toUpperCase();
  const displayDate = formatLabelDate(dateISO);
  const displayTime = normalizeSampleTime(time || '12:00hrs');

  const isLongCode = displayCode.length > 14;

  const sizeStyles = (() => {
    switch (density) {
      case 'preview':
        return {
          container: 'px-6 py-7 min-h-[144px]',
          line1: isLongCode ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl',
          line2: 'text-base sm:text-lg mt-2',
          line3: 'text-base sm:text-lg mt-1',
        };
      case 'cols-8':
        return {
          container: 'px-1.5 py-2.5 min-h-[74px]',
          line1: isLongCode ? 'text-[10px] leading-tight' : 'text-xs leading-tight',
          line2: 'text-[10px] leading-tight mt-1',
          line3: 'text-[10px] leading-tight mt-0.5',
        };
      case 'cols-6':
        return {
          container: 'px-2 py-3 min-h-[86px]',
          line1: isLongCode ? 'text-xs leading-tight' : 'text-sm leading-tight',
          line2: 'text-xs leading-tight mt-1.5',
          line3: 'text-xs leading-tight mt-0.5',
        };
      case 'cols-4':
      default:
        return {
          container: 'px-3 py-4 min-h-[108px]',
          line1: isLongCode ? 'text-sm leading-tight' : 'text-lg leading-tight',
          line2: 'text-sm leading-tight mt-2',
          line3: 'text-sm leading-tight mt-0.5',
        };
    }
  })();

  const cardInner = (
    <div
      className={`print-label-card relative w-full bg-white text-black border-2 border-black text-center flex flex-col items-center justify-center select-none transition-transform duration-150 ${sizeStyles.container} ${
        selectable
          ? selected
            ? 'ring-2 ring-blue-600 ring-offset-2'
            : 'hover:bg-slate-50/40'
          : ''
      }`}
      style={{ fontFamily: 'var(--font-jakarta), ui-sans-serif, system-ui, sans-serif' }}
    >
      {selectable && (
        <span
          aria-hidden="true"
          className={`no-print absolute top-1.5 right-1.5 w-4 h-4 flex items-center justify-center border text-[10px] transition-colors ${
            selected
              ? 'bg-blue-700 border-blue-700 text-white'
              : 'bg-white border-slate-400 text-transparent'
          }`}
        >
          <Check className="w-3 h-3 stroke-[2.5]" />
        </span>
      )}
      <div
        className={`font-bold uppercase tracking-tight text-black break-words max-w-full ${sizeStyles.line1}`}
      >
        {displayCode}
      </div>
      <div className={`font-medium text-black tabular-nums ${sizeStyles.line2}`}>
        {displayDate}
      </div>
      <div className={`font-medium text-black tabular-nums ${sizeStyles.line3}`}>
        {displayTime}
      </div>
    </div>
  );

  if (selectable && onToggleSelect) {
    return (
      <button
        type="button"
        onClick={onToggleSelect}
        aria-pressed={selected}
        aria-label={`Select label ${displayCode} ${displayDate} ${displayTime}`}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
      >
        {cardInner}
      </button>
    );
  }

  return cardInner;
};
