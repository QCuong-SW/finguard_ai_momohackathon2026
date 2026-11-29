'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldBan,
  FileWarning,
  Clock,
} from 'lucide-react';
import { formatDateTimeVi, formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import type { TransactionItem } from '@/types/finguard';

interface AnomalyCardProps {
  transaction: TransactionItem;
  onVerifySafe: (txId: string) => void;
  onReportFraud: (tx: TransactionItem) => void;
  onFreezeCard: (tx: TransactionItem) => void;
}

export function AnomalyCard({
  transaction,
  onVerifySafe,
  onReportFraud,
  onFreezeCard,
}: AnomalyCardProps) {
  const isVerified = transaction.status === 'VERIFIED';
  const isReported = transaction.status === 'REPORTED';

  return (
    <div
      className={`rounded-xl border p-4 space-y-3 transition-colors ${
        isVerified
          ? 'border-finguard-safe/30 bg-finguard-safeWash/40'
          : isReported
          ? 'border-finguard-alert/40 bg-finguard-alertWash/60'
          : 'border-finguard-alert/30 bg-finguard-paper'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          {isVerified ? (
            <CheckCircle2 className="w-4 h-4 text-finguard-safe shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-finguard-alert shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="font-semibold text-sm text-finguard-ink break-words">
              {transaction.recipient}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-finguard-muted mt-0.5 tabular-nums">
              <span>{transaction.category}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDateTimeVi(transaction.timestamp)}
              </span>
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <div>
            <SensitiveValue
              fieldId={`tx_anomaly_${transaction.id}`}
              value={`-${formatVnd(transaction.amount)}`}
              maskedValue="-•••••••• đ"
              label={`số tiền giao dịch ${transaction.recipient}`}
              textClassName="text-base font-bold text-finguard-ink"
            />
          </div>
          <span
            className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              isVerified
                ? 'bg-finguard-safeWash text-finguard-safe'
                : isReported
                ? 'bg-finguard-alert text-white'
                : 'bg-finguard-alertWash text-finguard-alert'
            }`}
          >
            {isVerified
              ? 'Đã xác nhận chính chủ'
              : isReported
              ? 'Đã đưa vào hồ sơ sự cố'
              : 'Lệch chuẩn bất thường'}
          </span>
        </div>
      </div>

      {transaction.anomaly_reason && !isVerified && (
        <div className="rounded-lg bg-finguard-alertWash/70 border border-finguard-alert/15 px-3 py-2 text-xs text-finguard-ink leading-relaxed">
          <span className="font-semibold text-finguard-alert">Lý do cảnh báo: </span>
          {transaction.anomaly_reason}
        </div>
      )}

      {!isVerified && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onVerifySafe(transaction.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-finguard-border bg-finguard-paper hover:bg-finguard-canvas text-xs font-medium text-finguard-ink transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-finguard-safe" />
            <span>Xác nhận chính chủ</span>
          </button>

          <button
            type="button"
            onClick={() => onReportFraud(transaction)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-alert hover:bg-finguard-alert/90 text-white text-xs font-semibold transition-colors"
          >
            <FileWarning className="w-3.5 h-3.5" />
            <span>Báo cáo gian lận</span>
          </button>

          <button
            type="button"
            onClick={() => onFreezeCard(transaction)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-finguard-alert/35 bg-finguard-paper hover:bg-finguard-alertWash text-xs font-medium text-finguard-alert transition-colors"
          >
            <ShieldBan className="w-3.5 h-3.5" />
            <span>Khóa thẻ tạm thời</span>
          </button>
        </div>
      )}
    </div>
  );
}
