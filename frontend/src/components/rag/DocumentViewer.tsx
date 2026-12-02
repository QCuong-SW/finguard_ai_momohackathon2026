'use client';

import React from 'react';
import { FileText, ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { RagDocumentResult } from '@/types/finguard';

interface DocumentViewerProps {
  document: RagDocumentResult;
}

const DOC_TYPE_LABELS: Record<RagDocumentResult['doc_type'], string> = {
  LOAN_CONTRACT: 'Hợp đồng vay tiêu dùng',
  CREDIT_TERMS: 'Điều khoản thẻ tín dụng',
  INVESTMENT_PROPOSAL: 'Hồ sơ đề xuất đầu tư',
  REGULATION_GUIDE: 'Tài liệu quy định & cảnh báo',
};

export function DocumentViewer({ document }: DocumentViewerProps) {
  const ratingMeta = {
    HIGH_RISK: {
      label: 'Rủi ro cao',
      badge: 'bg-finguard-alertWash text-finguard-alert border-finguard-alert/25',
      Icon: ShieldAlert,
    },
    MEDIUM_RISK: {
      label: 'Cần lưu ý điều khoản',
      badge: 'bg-finguard-warnWash text-finguard-warn border-finguard-warn/25',
      Icon: AlertTriangle,
    },
    LOW_RISK: {
      label: 'Tài liệu tham chiếu an toàn',
      badge: 'bg-finguard-safeWash text-finguard-safe border-finguard-safe/20',
      Icon: ShieldCheck,
    },
  }[document.risk_rating];

  const RatingIcon = ratingMeta.Icon;

  return (
    <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-4 sm:p-5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-finguard-plumWash text-finguard-plum flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-finguard-ink break-words">
              {document.document_name}
            </h2>
            <div className="text-xs text-finguard-muted">
              {DOC_TYPE_LABELS[document.doc_type]}
            </div>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${ratingMeta.badge}`}
        >
          <RatingIcon className="w-3.5 h-3.5" />
          <span>{ratingMeta.label}</span>
        </span>
      </div>

      <p className="text-xs sm:text-sm text-finguard-ink leading-relaxed max-w-4xl">
        {document.summary}
      </p>
    </div>
  );
}
