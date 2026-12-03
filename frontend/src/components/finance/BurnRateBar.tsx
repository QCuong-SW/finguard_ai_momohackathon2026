'use client';

import React from 'react';
import { Flame, CalendarClock } from 'lucide-react';
import { formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import type { BurnRate } from '@/types/finguard';

interface BurnRateBarProps {
  burnRate: BurnRate;
  spentThisMonth: number;
  monthlyBudget: number;
}

export function BurnRateBar({
  burnRate,
  spentThisMonth,
  monthlyBudget,
}: BurnRateBarProps) {
  const spentPct = Math.min(100, Math.max(0, burnRate.budget_spent_percent));
  const daysPct = Math.min(100, Math.max(0, burnRate.days_passed_percent));
  const paceDiff = Math.round(spentPct - daysPct);
  const remaining = Math.max(0, monthlyBudget - spentThisMonth);
  const currentDay = Math.round((daysPct / 100) * 30);

  const isWarning = burnRate.status !== 'ON_TRACK';

  return (
    <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-finguard-ink">
            Tốc độ chi tiêu tháng này
          </h3>
          <p className="text-xs text-finguard-muted mt-0.5">
            So sánh mức đã chi với tiến độ ngày trong tháng
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums shrink-0 ${
            isWarning
              ? 'bg-finguard-warnWash text-finguard-warn border border-finguard-warn/25'
              : 'bg-finguard-safeWash text-finguard-safe border border-finguard-safe/20'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          {isWarning && paceDiff > 0
            ? `Nhanh hơn chuẩn ${paceDiff}%`
            : 'Trong tốc độ an toàn'}
        </span>
      </div>

      {/* Main Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
        <div className="min-w-0">
          <div className="text-xs text-finguard-muted">Đã chi tháng này</div>
          <div className="mt-0.5">
            <SensitiveValue
              fieldId="burn_spent"
              value={formatVnd(spentThisMonth)}
              label="số tiền đã chi tháng này"
              textClassName="text-sm xl:text-base font-bold text-finguard-ink whitespace-nowrap"
              compact
            />
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs text-finguard-muted">Hạn mức ngân sách</div>
          <div className="mt-0.5">
            <SensitiveValue
              fieldId="burn_budget"
              value={formatVnd(monthlyBudget)}
              label="hạn mức ngân sách tháng"
              textClassName="text-sm xl:text-base font-semibold text-finguard-muted whitespace-nowrap"
              compact
            />
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs text-finguard-muted">Còn lại an toàn</div>
          <div className="mt-0.5">
            <SensitiveValue
              fieldId="burn_remaining"
              value={formatVnd(remaining)}
              label="ngân sách còn lại an toàn"
              textClassName="text-sm xl:text-base font-bold text-finguard-safe whitespace-nowrap"
              compact
            />
          </div>
        </div>
      </div>

      {/* Dual Comparison Bar */}
      <div className="space-y-2 pt-1">
        <div className="relative h-4 rounded-full bg-finguard-canvas border border-finguard-border overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              isWarning ? 'bg-finguard-plum' : 'bg-finguard-safe'
            }`}
            style={{ width: `${spentPct}%` }}
          />
          {/* Day Progress Marker */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-finguard-ink z-10"
            style={{ left: `${daysPct}%` }}
            title={`Tiến độ thời gian: ngày ${currentDay}/30 (${daysPct}%)`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-finguard-muted tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5 text-finguard-ink" />
            <span>
              Mốc thời gian: ngày{' '}
              <strong className="text-finguard-ink">{currentDay}/30</strong> (
              {daysPct}%)
            </span>
          </span>
          <span>
            Đã tiêu <strong className="text-finguard-plum">{spentPct}%</strong>{' '}
            ngân sách
          </span>
        </div>
      </div>

      {/* Contextual Alert */}
      <div
        className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
          isWarning
            ? 'bg-finguard-warnWash/70 border-finguard-warn/25 text-finguard-ink'
            : 'bg-finguard-safeWash border-finguard-safe/20 text-finguard-safe'
        }`}
      >
        {burnRate.message}
      </div>
    </div>
  );
}
