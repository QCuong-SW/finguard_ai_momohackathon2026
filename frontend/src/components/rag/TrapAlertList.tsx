'use client';

import React from 'react';
import { AlertOctagon, Bookmark } from 'lucide-react';
import type { HiddenTrap } from '@/types/finguard';

interface TrapAlertListProps {
  traps: HiddenTrap[];
  onAskAboutTrap?: (trap: HiddenTrap) => void;
}

export function TrapAlertList({ traps, onAskAboutTrap }: TrapAlertListProps) {
  return (
    <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertOctagon className="w-4 h-4 text-finguard-alert" />
          <h3 className="text-base font-semibold text-finguard-ink">
            Bẫy chữ nhỏ phát hiện trong văn bản
          </h3>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-finguard-alertWash text-finguard-alert text-xs font-semibold tabular-nums">
          {traps.length} điểm cảnh báo
        </span>
      </div>

      {traps.length === 0 ? (
        <p className="text-sm text-finguard-muted">
          Không phát hiện điều khoản bất lợi ẩn nào trong tài liệu này.
        </p>
      ) : (
        <div className="space-y-3">
          {traps.map((trap, idx) => (
            <article
              key={idx}
              className="rounded-xl border border-finguard-alert/25 bg-finguard-canvas p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-finguard-alert">
                  {trap.category}
                </span>
                {trap.page_ref && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-finguard-paper border border-finguard-border text-[11px] font-medium text-finguard-muted">
                    <Bookmark className="w-3 h-3 text-finguard-plum" />
                    {trap.page_ref}
                  </span>
                )}
              </div>

              <blockquote className="font-serif italic text-sm text-finguard-ink pl-3 border-l-2 border-finguard-plum leading-relaxed">
                “{trap.clause_snippet}”
              </blockquote>

              <p className="text-xs text-finguard-ink bg-finguard-alertWash/70 border border-finguard-alert/15 rounded-lg px-3 py-2 leading-relaxed">
                {trap.trap_warning}
              </p>

              {onAskAboutTrap && (
                <button
                  type="button"
                  onClick={() => onAskAboutTrap(trap)}
                  className="text-xs font-semibold text-finguard-plum hover:underline"
                >
                  Hỏi chi tiết cách xử lý điều khoản này
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
