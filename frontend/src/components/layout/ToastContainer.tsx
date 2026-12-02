'use client';

import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldAlert, Info, X } from 'lucide-react';
import type { ToastItem } from '@/types/finguard';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneStyles = {
          success: 'border-finguard-safe/30 bg-finguard-paper text-finguard-ink',
          warning: 'border-finguard-warn/30 bg-finguard-paper text-finguard-ink',
          danger: 'border-finguard-alert/35 bg-finguard-paper text-finguard-ink',
          info: 'border-finguard-border bg-finguard-paper text-finguard-ink',
        }[toast.tone];

        const Icon = {
          success: CheckCircle2,
          warning: AlertTriangle,
          danger: ShieldAlert,
          info: Info,
        }[toast.tone];

        const iconColor = {
          success: 'text-finguard-safe',
          warning: 'text-finguard-warn',
          danger: 'text-finguard-alert',
          info: 'text-finguard-plum',
        }[toast.tone];

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-3 p-3.5 rounded-xl border shadow-sm ${toneStyles}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold leading-snug">
                {toast.title}
              </div>
              {toast.description && (
                <p className="text-xs text-finguard-muted mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-finguard-muted hover:text-finguard-ink p-0.5 rounded"
              aria-label="Đóng thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
