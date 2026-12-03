'use client';

import React from 'react';
import { Sparkles, ShieldCheck } from 'lucide-react';

interface AiThinkingIndicatorProps {
  variant?: 'bubble' | 'card';
  title?: string;
  subtitle?: string;
  steps?: string[];
}

export function AiThinkingIndicator({
  variant = 'bubble',
  title = 'FinGuard AI đang phân tích...',
  subtitle,
  steps,
}: AiThinkingIndicatorProps) {
  if (variant === 'bubble') {
    return (
      <div
        className="animate-pop-in inline-flex items-center gap-2.5 rounded-2xl rounded-bl-sm bg-finguard-paper border border-finguard-plum/20 px-3.5 py-2.5 shadow-sm"
        role="status"
        aria-live="polite"
      >
        <span className="w-6 h-6 rounded-full bg-finguard-plumWash text-finguard-plum inline-flex items-center justify-center shrink-0">
          <Sparkles className="w-3.5 h-3.5 animate-pulse" />
        </span>
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-finguard-ink">
              {title}
            </span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ai-dot-1" />
              <span className="w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ai-dot-2" />
              <span className="w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ai-dot-3" />
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] text-finguard-muted">{subtitle}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="animate-pop-in rounded-2xl bg-finguard-paper border border-finguard-plum/25 p-5 space-y-4 overflow-hidden"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3">
        <div className="relative w-10 h-10 rounded-xl bg-finguard-plumWash text-finguard-plum flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 animate-pulse" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-finguard-ink">
              {title}
            </span>
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ai-dot-1" />
              <span className="w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ai-dot-2" />
              <span className="w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ai-dot-3" />
            </span>
          </div>
          {subtitle && (
            <p className="text-xs text-finguard-muted mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Smooth animated progress sweep */}
      <div className="h-1.5 w-full rounded-full bg-finguard-canvas overflow-hidden">
        <div className="h-full w-1/3 rounded-full bg-finguard-plum animate-radar-bar" />
      </div>

      {/* Subtle skeleton lines or step pills */}
      {steps && steps.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {steps.map((step, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-finguard-canvas border border-finguard-border text-[11px] text-finguard-muted"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full bg-finguard-plum ai-dot ${
                  i === 0 ? 'ai-dot-1' : i === 1 ? 'ai-dot-2' : 'ai-dot-3'
                }`}
              />
              <span>{step}</span>
            </span>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="h-3 w-3/4 rounded-md animate-shimmer" />
          <div className="h-3 w-1/2 rounded-md animate-shimmer" />
        </div>
      )}
    </div>
  );
}
