'use client';

import React from 'react';
import type { RiskLevel } from '@/types/finguard';

interface GaugeMeterProps {
  score: number;
  level: RiskLevel;
  size?: 'sm' | 'md';
  caption?: string;
}

export function GaugeMeter({
  score,
  level,
  size = 'md',
  caption,
}: GaugeMeterProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 80;
  const halfCircumference = Math.PI * radius; // ~251.33
  const dashOffset = halfCircumference * (1 - clamped / 100);

  const palette = {
    SAFE: {
      stroke: '#0F766E',
      badgeBg: 'bg-finguard-safeWash text-finguard-safe border-finguard-safe/20',
      label: 'An toàn',
    },
    SUSPICIOUS: {
      stroke: '#B45309',
      badgeBg: 'bg-finguard-warnWash text-finguard-warn border-finguard-warn/25',
      label: 'Đáng ngờ',
    },
    CRITICAL: {
      stroke: '#C81E3A',
      badgeBg: 'bg-finguard-alertWash text-finguard-alert border-finguard-alert/25',
      label: 'Nguy hiểm cao',
    },
  }[level];

  const widthClass = size === 'sm' ? 'w-40' : 'w-52';

  return (
    <div className="flex flex-col items-center">
      <div className={`relative ${widthClass}`}>
        <svg
          viewBox="0 0 200 118"
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label={`Điểm rủi ro ${clamped} trên 100, mức ${palette.label}`}
        >
          {/* Background track */}
          <path
            d="M 20 102 A 80 80 0 0 1 180 102"
            fill="none"
            stroke="#E4E8EF"
            strokeWidth="14"
            strokeLinecap="round"
          />
          {/* Subtle threshold ticks */}
          <line x1="56" y1="30" x2="61" y2="39" stroke="#CBD5E1" strokeWidth="1.5" />
          <line x1="144" y1="30" x2="139" y2="39" stroke="#CBD5E1" strokeWidth="1.5" />

          {/* Active progress arc */}
          <path
            d="M 20 102 A 80 80 0 0 1 180 102"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={halfCircumference}
            strokeDashoffset={dashOffset}
            className="animate-gauge transition-all duration-700"
          />
        </svg>

        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <div className="flex items-baseline gap-0.5 tabular-nums">
            <span className="text-3xl font-bold text-finguard-ink leading-none">
              {clamped}
            </span>
            <span className="text-xs font-medium text-finguard-muted">/100</span>
          </div>
          <span
            className={`mt-1.5 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${palette.badgeBg}`}
          >
            {palette.label}
          </span>
        </div>
      </div>

      {caption && (
        <p className="text-xs text-finguard-muted text-center mt-2 max-w-[200px]">
          {caption}
        </p>
      )}
    </div>
  );
}
