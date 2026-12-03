'use client';

import React from 'react';
import {
  Siren,
  ShieldBan,
  CheckCircle2,
  PhoneCall,
  Paperclip,
  FileWarning,
  ArrowRight,
} from 'lucide-react';
import { IncidentReportModal } from './IncidentReportModal';
import type {
  IncidentReport,
  ScamScanResult,
  TransactionItem,
  UserPersona,
} from '@/types/finguard';

interface AssistantIncidentViewProps {
  persona: UserPersona;
  cardFrozen: boolean;
  incidentReport: IncidentReport | null;
  linkedScan: ScamScanResult | null;
  flaggedTransactions: TransactionItem[];
  onToggleFreezeCard: () => void;
  onGoToTransferShield: () => void;
  onReportGenerated: (report: IncidentReport) => void;
  onExportSuccess: (format: string) => void;
}

const EMERGENCY_HOTLINES = [
  {
    name: 'Tổng đài phản ánh lừa đảo (Cục ATTT)',
    number: '156',
    note: 'Miễn phí · Báo cáo SĐT / tin nhắn giả mạo',
  },
  {
    name: 'Cục An ninh mạng & PCTP CNC (A05)',
    number: '069.219.4053',
    note: 'Tiếp nhận trình báo lừa đảo trực tuyến',
  },
  {
    name: 'Hỗ trợ khẩn cấp Ví MoMo',
    number: '1900 5454 41',
    note: 'Khóa ví & tra soát giao dịch 24/7',
  },
];

export function AssistantIncidentView({
  persona,
  cardFrozen,
  incidentReport,
  linkedScan,
  flaggedTransactions,
  onToggleFreezeCard,
  onGoToTransferShield,
  onReportGenerated,
  onExportSuccess,
}: AssistantIncidentViewProps) {
  const evidenceCount =
    flaggedTransactions.length + (linkedScan ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-finguard-alert mb-1">
          <Siren className="w-3.5 h-3.5" />
          <span>Luồng 3 · Ứng cứu khẩn cấp khi phát hiện giao dịch lạ / lừa đảo</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
          Ứng cứu khẩn cấp &amp; Hồ sơ trình báo sự cố
        </h1>
        <p className="text-xs sm:text-sm text-finguard-muted mt-0.5 max-w-2xl">
          Thực hiện lần lượt 3 bước: Cô lập tài khoản, kiểm tra bằng chứng đã gom tự động và xuất Đơn trình báo PDF chính thức.
        </p>
      </div>

      {/* Step 1 & Step 2 Action Cards */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Step 1: Isolate Account & Hotlines */}
        <section className="lg:col-span-7 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-finguard-alert text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <h2 className="text-sm font-bold text-finguard-ink">
                  Bước 1: Khóa thẻ khẩn cấp &amp; Liên hệ đường dây nóng
                </h2>
                <p className="text-xs text-finguard-muted">
                  Ngăn kẻ gian tiếp tục rút tiền hoặc phát sinh giao dịch thẻ quốc tế.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleFreezeCard}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                cardFrozen
                  ? 'bg-finguard-safeWash text-finguard-safe border border-finguard-safe/30 hover:bg-finguard-safe/15'
                  : 'bg-finguard-alert text-white hover:bg-finguard-alert/90'
              }`}
            >
              {cardFrozen ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Đã khóa thẻ (Mở lại)</span>
                </>
              ) : (
                <>
                  <ShieldBan className="w-3.5 h-3.5" />
                  <span>Khóa thẻ ngay</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {EMERGENCY_HOTLINES.map((h) => (
              <div
                key={h.number}
                className="rounded-xl bg-finguard-canvas border border-finguard-border p-3 space-y-1"
              >
                <div className="text-[11px] font-medium text-finguard-muted leading-snug">
                  {h.name}
                </div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-finguard-plum tabular-nums">
                  <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                  <span>{h.number}</span>
                </div>
                <div className="text-[10px] text-finguard-muted">{h.note}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Step 2: Synced Evidence Summary */}
        <section className="lg:col-span-5 rounded-2xl bg-finguard-paper border border-finguard-border p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-6 h-6 rounded-full bg-finguard-plum text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <h2 className="text-sm font-bold text-finguard-ink">
                  Bước 2: Bằng chứng đã gom ({evidenceCount})
                </h2>
                <p className="text-xs text-finguard-muted">
                  Tự động đồng bộ từ Luồng 1 và Radar giao dịch.
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-finguard-canvas border border-finguard-border px-3 py-2">
                <span className="flex items-center gap-2 text-finguard-ink">
                  <Paperclip className="w-3.5 h-3.5 text-finguard-plum" />
                  <span>Giao dịch bất thường gắn cờ</span>
                </span>
                <span className="font-bold text-finguard-alert tabular-nums">
                  {flaggedTransactions.length} giao dịch
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-finguard-canvas border border-finguard-border px-3 py-2">
                <span className="flex items-center gap-2 text-finguard-ink">
                  <FileWarning className="w-3.5 h-3.5 text-finguard-warn" />
                  <span>Tin nhắn / Link lừa đảo đã quét</span>
                </span>
                <span className="font-bold text-finguard-ink tabular-nums">
                  {linkedScan ? `${linkedScan.risk_score}/100` : 'Chưa đính kèm'}
                </span>
              </div>
            </div>
          </div>

          {!linkedScan && (
            <button
              type="button"
              onClick={onGoToTransferShield}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-finguard-border bg-finguard-canvas hover:border-finguard-plum/40 hover:text-finguard-plum text-xs font-semibold text-finguard-ink transition-colors"
            >
              <span>Đính kèm thêm tin nhắn / link lừa đảo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </section>
      </div>

      {/* Step 3: Official Incident Report Generator & PDF Export */}
      <div className="space-y-3">
        <div className="no-print flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-finguard-ink text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
            3
          </span>
          <h2 className="text-sm sm:text-base font-bold text-finguard-ink">
            Bước 3: Đóng gói &amp; Xuất Hồ sơ trình báo Công an (PDF)
          </h2>
        </div>

        <IncidentReportModal
          report={incidentReport}
          linkedScan={linkedScan}
          flaggedTransactions={flaggedTransactions}
          unmaskedPhone={persona.unmasked_phone}
          onReportGenerated={onReportGenerated}
          onExportSuccess={onExportSuccess}
        />
      </div>
    </div>
  );
}
