'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { formatVnd } from '@/lib/format';
import {
  SensitiveValue,
  useSensitiveFields,
} from '@/components/privacy/SensitiveFieldContext';
import type { UserPersona } from '@/types/finguard';

interface TransactionChartProps {
  persona: UserPersona;
}

const SLICE_COLORS = ['#A50064', '#0F766E', '#3B5BDB', '#B45309'];

export function TransactionChart({ persona }: TransactionChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const { isFieldMasked, toggleField } = useSensitiveFields();
  const totalMasked = isFieldMasked('chart_total');

  const totalSpent = persona.spending_habits.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  // Build SVG donut segments
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativeShare = 0;

  const segments = persona.spending_habits.map((item, idx) => {
    const fraction = totalSpent > 0 ? item.amount / totalSpent : 0;
    const strokeLength = fraction * circumference;
    const offset = -cumulativeShare * circumference;
    cumulativeShare += fraction;
    return {
      ...item,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
      strokeDasharray: `${Math.max(0, strokeLength - 3)} ${circumference}`,
      strokeDashoffset: offset,
    };
  });

  const activeItem =
    hoveredIdx !== null ? persona.spending_habits[hoveredIdx] : null;

  return (
    <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4 overflow-hidden">
      <div>
        <h3 className="text-base font-semibold text-finguard-ink">
          Phân bổ chi tiêu theo nhóm
        </h3>
        <p className="text-xs text-finguard-muted mt-0.5">
          Dữ liệu tổng hợp chu kỳ 30 ngày gần nhất gắn với hồ sơ Persona
        </p>
      </div>

      <div className="flex flex-col items-center gap-5">
        {/* Donut SVG */}
        <div className="relative w-36 h-36 shrink-0">
          <svg
            viewBox="0 0 150 150"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Biểu đồ phân bổ chi tiêu theo danh mục"
          >
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth="18"
            />
            {segments.map((seg, idx) => (
              <circle
                key={seg.category}
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={hoveredIdx === idx ? '22' : '18'}
                strokeDasharray={seg.strokeDasharray}
                strokeDashoffset={seg.strokeDashoffset}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            ))}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="text-[11px] text-finguard-muted leading-tight line-clamp-1">
              {activeItem ? activeItem.category : 'Tổng chi chu kỳ'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-sm font-bold text-finguard-ink tabular-nums">
                {activeItem
                  ? `${activeItem.share}%`
                  : totalMasked
                  ? '••••••'
                  : `${(totalSpent / 1000000).toFixed(1)} tr`}
              </span>
              {!activeItem && (
                <button
                  type="button"
                  onClick={() =>
                    toggleField('chart_total', false, 'tổng chi chu kỳ')
                  }
                  aria-pressed={totalMasked}
                  aria-label={
                    totalMasked
                      ? 'Hiện tổng chi chu kỳ'
                      : 'Ẩn tổng chi chu kỳ'
                  }
                  title={totalMasked ? 'Hiện tổng chi' : 'Ẩn tổng chi'}
                  className="no-print inline-flex items-center justify-center w-5 h-5 rounded text-finguard-muted hover:text-finguard-plum hover:bg-finguard-canvas"
                >
                  {totalMasked ? (
                    <Eye className="w-3 h-3" />
                  ) : (
                    <EyeOff className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Full-width Breakdown List (prevents text truncation or overflow) */}
        <div className="w-full space-y-1.5">
          {segments.map((seg, idx) => (
            <div
              key={seg.category}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-2.5 py-2 rounded-lg transition-colors cursor-default ${
                hoveredIdx === idx ? 'bg-finguard-canvas' : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-xs font-medium text-finguard-ink leading-snug break-words">
                  {seg.category}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <SensitiveValue
                  fieldId={`chart_cat_${idx}`}
                  value={formatVnd(seg.amount)}
                  label={seg.category}
                  textClassName="text-xs font-semibold text-finguard-ink"
                  compact
                />
                <span className="text-xs text-finguard-muted w-8 text-right">
                  {seg.share}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
