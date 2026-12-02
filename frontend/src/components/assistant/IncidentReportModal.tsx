'use client';

import React, { useState } from 'react';
import {
  Printer,
  Copy,
  FileCheck2,
  Paperclip,
  AlertTriangle,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { formatDateTimeVi, formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import type {
  IncidentReport,
  ScamScanResult,
  TransactionItem,
} from '@/types/finguard';

interface IncidentReportModalProps {
  report: IncidentReport | null;
  linkedScan: ScamScanResult | null;
  flaggedTransactions: TransactionItem[];
  unmaskedPhone?: string;
  onReportGenerated: (report: IncidentReport) => void;
  onExportSuccess: (format: string) => void;
}

export function IncidentReportModal({
  report,
  linkedScan,
  flaggedTransactions,
  unmaskedPhone,
  onReportGenerated,
  onExportSuccess,
}: IncidentReportModalProps) {
  const [generating, setGenerating] = useState(false);
  const [customSummary, setCustomSummary] = useState('');

  const suggestedLoss = flaggedTransactions.reduce(
    (sum, t) => sum + t.amount,
    0
  );

  const hasDualSignal = Boolean(linkedScan && flaggedTransactions.length > 0);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const created = await apiService.createIncidentReport({
        summary: customSummary || undefined,
        total_loss: suggestedLoss > 0 ? suggestedLoss : 8500000,
        attached_scam_id: linkedScan?.scan_id || null,
        attached_tx_ids: flaggedTransactions.map((t) => t.id),
      });
      onReportGenerated(created);
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
    onExportSuccess('PDF / Bản in chuẩn');
  };

  const handleCopySummary = async () => {
    if (!report) return;
    const timelineText = report.timeline
      .map((s) => `- ${s.time}: ${s.event}`)
      .join('\n');
    const summaryText = [
      `HỒ SƠ TRÌNH BÁO SỰ CỐ (${report.incident_code})`,
      `Người trình báo: ${report.victim_info.name} (${report.victim_info.masked_phone})`,
      `Thiệt hại ghi nhận: ${formatVnd(report.total_financial_loss)}`,
      `Tóm tắt: ${report.executive_summary}`,
      `Diễn biến:\n${timelineText}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
    onExportSuccess('Bản tóm tắt trình báo (đã sao chép)');
  };

  return (
    <div className="space-y-5">
      {/* Contextual Dual-Signal Builder Bar */}
      <div className="no-print rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-finguard-ink flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-finguard-plum" />
              <span>Đóng gói hồ sơ trình báo sự cố tự động</span>
            </h2>
            <p className="text-xs text-finguard-muted mt-1 max-w-2xl">
              Tổng hợp lịch sử tin nhắn lừa đảo, URL giả mạo và các giao dịch bị trừ tiền trái phép thành một bộ hồ sơ mạch lạc gửi ngân hàng hoặc cơ quan công an.
            </p>
          </div>
          {hasDualSignal && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-finguard-alertWash text-finguard-alert border border-finguard-alert/25 text-xs font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" />
              Cảnh báo liên hoàn: Tin nhắn lừa đảo & giao dịch lạ
            </span>
          )}
        </div>

        {/* Attached Signals Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3">
            <div className="font-semibold text-finguard-ink">
              Bằng chứng quét lừa đảo đính kèm
            </div>
            <p className="text-finguard-muted mt-1">
              {linkedScan
                ? `${linkedScan.scan_id}: ${linkedScan.summary}`
                : 'Sẽ sử dụng bằng chứng tin nhắn SMS Brandname giả mạo gần nhất.'}
            </p>
          </div>
          <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3">
            <div className="font-semibold text-finguard-ink">
              Giao dịch bất thường liên quan
            </div>
            <div className="text-finguard-muted mt-1 flex flex-wrap items-center gap-1 tabular-nums">
              {flaggedTransactions.length > 0 ? (
                <>
                  <span>{flaggedTransactions.length} giao dịch nghi vấn (</span>
                  <SensitiveValue
                    fieldId="incident_flagged_loss"
                    value={formatVnd(suggestedLoss)}
                    label="tổng tiền giao dịch nghi vấn"
                    compact
                  />
                  <span>)</span>
                </>
              ) : (
                <span>2 giao dịch chuyển khoản trái phép (8.500.000 đ)</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={customSummary}
            onChange={(e) => setCustomSummary(e.target.value)}
            placeholder="Bổ sung tóm tắt diễn biến nếu cần (để trống để AI tự động soạn)..."
            className="flex-1 rounded-lg border border-finguard-border bg-finguard-canvas px-3.5 py-2 text-xs text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
          />
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="px-4 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold transition-colors disabled:opacity-60 shrink-0"
          >
            {generating ? 'Đang tổng hợp dòng thời gian...' : 'Tạo bộ hồ sơ trình báo'}
          </button>
        </div>
      </div>

      {/* Printable Official Incident Dossier */}
      {report && (
        <article className="print-dossier rounded-2xl bg-finguard-paper border border-finguard-border p-6 sm:p-8 space-y-6">
          {/* Formal Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-finguard-border">
            <div>
              <div className="text-xs font-medium text-finguard-plum">
                Hồ sơ trình báo sự cố tài chính (FinGuard AI)
              </div>
              <h3 className="text-xl font-bold text-finguard-ink mt-1 tabular-nums">
                Mã hồ sơ: {report.incident_code}
              </h3>
              <p className="text-xs text-finguard-muted mt-1 tabular-nums">
                Khởi tạo lúc: {formatDateTimeVi(report.generated_at)}
              </p>
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finguard-ink hover:bg-finguard-ink/90 text-white text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Xuất PDF / In đơn</span>
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-finguard-border bg-finguard-paper hover:bg-finguard-canvas text-xs font-medium text-finguard-ink transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép tóm tắt</span>
              </button>
            </div>
          </div>

          {/* Victim & Loss Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-finguard-canvas border border-finguard-border p-4">
            <div>
              <div className="text-xs text-finguard-muted">Người trình báo</div>
              <div className="text-sm font-semibold text-finguard-ink mt-0.5">
                {report.victim_info.name}
              </div>
            </div>
            <div>
              <div className="text-xs text-finguard-muted">Số điện thoại trình báo</div>
              <div className="mt-0.5">
                <SensitiveValue
                  fieldId="incident_victim_phone"
                  value={unmaskedPhone || '0987 654 123'}
                  maskedValue={report.victim_info.masked_phone}
                  defaultMasked
                  label="số điện thoại hồ sơ sự cố"
                  textClassName="text-sm font-semibold text-finguard-ink"
                  compact
                />
              </div>
            </div>
            <div>
              <div className="text-xs text-finguard-muted">Tổng thiệt hại ghi nhận</div>
              <div className="mt-0.5">
                <SensitiveValue
                  fieldId="incident_total_loss"
                  value={formatVnd(report.total_financial_loss)}
                  label="tổng thiệt hại tài chính"
                  textClassName="text-base font-bold text-finguard-alert"
                />
              </div>
            </div>
          </div>

          {/* Executive Summary */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-finguard-muted">
              Tóm tắt diễn biến sự việc (dùng gửi ngân hàng / cơ quan chức năng)
            </h4>
            <p className="font-serif text-[15px] leading-relaxed text-finguard-ink bg-finguard-canvas/60 border-l-2 border-finguard-plum pl-4 py-2.5">
              {report.executive_summary}
            </p>
          </div>

          {/* Timeline */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-finguard-muted flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-finguard-plum" />
              <span>Dòng thời gian chi tiết sự việc</span>
            </h4>
            <ol className="relative border-l border-finguard-border ml-2 space-y-4 pl-5">
              {report.timeline.map((step, idx) => (
                <li key={idx} className="relative">
                  <span className="absolute -left-[25px] top-1 w-2.5 h-2.5 rounded-full bg-finguard-plum ring-4 ring-finguard-paper" />
                  <div className="text-xs font-semibold text-finguard-plum tabular-nums">
                    {step.time}
                  </div>
                  <p className="text-sm text-finguard-ink mt-0.5 leading-relaxed">
                    {step.event}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Evidence Files */}
          <div className="space-y-2 pt-2 border-t border-finguard-border">
            <h4 className="text-xs font-semibold text-finguard-muted flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5" />
              <span>Danh mục tệp bằng chứng đi kèm</span>
            </h4>
            <div className="flex flex-wrap gap-2">
              {report.evidence_files.map((file, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-canvas border border-finguard-border text-xs font-medium text-finguard-ink"
                >
                  <AlertTriangle className="w-3 h-3 text-finguard-warn" />
                  <span>{file}</span>
                </span>
              ))}
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
