'use client';

import React from 'react';
import {
  FileSearch,
  Siren,
  ShieldAlert,
  AlertTriangle,
  ShieldBan,
  CheckCircle2,
  ArrowRight,
  Upload,
} from 'lucide-react';
import { formatDateTimeVi, formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import { GaugeMeter } from '@/components/scam/GaugeMeter';
import { BurnRateBar } from '@/components/finance/BurnRateBar';
import type {
  ActiveTab,
  FinancialHealthData,
  TransactionItem,
  UserPersona,
} from '@/types/finguard';

interface OverviewViewProps {
  financeData: FinancialHealthData;
  persona: UserPersona;
  onNavigate: (tab: ActiveTab, subView?: 'ADVISOR' | 'INCIDENT') => void;
  onVerifySafe: (txId: string) => void;
  onReportFraud: (tx: TransactionItem) => void;
  onFreezeCard: (tx?: TransactionItem) => void;
}

export function OverviewView({
  financeData,
  persona,
  onNavigate,
  onVerifySafe,
  onReportFraud,
  onFreezeCard,
}: OverviewViewProps) {
  const pendingAnomalies = financeData.recent_transactions.filter(
    (t) => t.is_anomaly && t.status !== 'VERIFIED'
  );
  const topAnomaly = pendingAnomalies[0] || null;
  const safetyScore = pendingAnomalies.length === 0 ? 94 : 85;

  return (
    <div className="space-y-5">
      {/* Command Center Hero */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6">
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <div className="shrink-0">
              <GaugeMeter
                score={safetyScore}
                level="SAFE"
                size="sm"
                caption="An toàn tài chính"
              />
            </div>

            <div className="space-y-2 text-center sm:text-left">
              <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink leading-tight tracking-tight">
                Trung tâm bảo vệ tài chính của {persona.full_name}
              </h1>
              <p className="text-sm text-finguard-muted max-w-xl">
                {pendingAnomalies.length > 0
                  ? `Đang có ${pendingAnomalies.length} giao dịch lạ cần xác nhận · Đã dùng ${financeData.burn_rate.budget_spent_percent}% ngân sách tháng.`
                  : 'Mọi giao dịch đều an toàn · Chọn nhanh tình huống bên dưới để FinGuard bảo vệ tiền của bạn.'}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-finguard-muted">Số dư khả dụng:</span>
                  <SensitiveValue
                    fieldId="finance_balance"
                    value={formatVnd(financeData.balance)}
                    label="số dư khả dụng"
                    textClassName="font-bold text-finguard-ink"
                    compact
                  />
                </div>
                <span className="text-finguard-border hidden sm:inline">|</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-finguard-muted">Ngưỡng an toàn/lần:</span>
                  <SensitiveValue
                    fieldId="persona_safe_limit"
                    value={formatVnd(persona.safe_spending_limit)}
                    label="ngưỡng chi tiêu an toàn"
                    textClassName="font-bold text-finguard-ink"
                    compact
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('FINANCE')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finguard-canvas border border-finguard-border hover:border-finguard-plum/40 hover:text-finguard-plum text-xs font-semibold text-finguard-ink transition-colors shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-finguard-plum" />
            <span>Nhập sao kê / Chỉnh hạn mức</span>
          </button>
        </div>
      </section>

      {/* 3 Core End-to-End Flow Entry Cards */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-finguard-muted">
            Chọn lá chắn theo tình huống thực tế
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Flow 1 */}
          <button
            type="button"
            onClick={() => onNavigate('SCAM')}
            className="group text-left rounded-2xl bg-finguard-paper border border-finguard-border hover:border-finguard-plum/50 p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-finguard-plumWash text-finguard-plum inline-flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </span>
                <span className="px-2 py-0.5 rounded-full bg-finguard-plumWash text-finguard-plum text-[10px] font-bold uppercase">
                  Trước khi trả tiền
                </span>
              </div>
              <h3 className="text-base font-bold text-finguard-ink group-hover:text-finguard-plum transition-colors">
                Chuyển tiền an toàn
              </h3>
              <p className="text-xs text-finguard-muted leading-relaxed">
                Kiểm tra đồng thời người nhận, tin nhắn, link lạ hoặc ảnh QR và đối chiếu hạn mức ví trước khi tiền rời tài khoản.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-finguard-plum">
              <span>Kiểm tra trước khi chuyển</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Flow 2 */}
          <button
            type="button"
            onClick={() => onNavigate('RAG')}
            className="group text-left rounded-2xl bg-finguard-paper border border-finguard-border hover:border-finguard-safe/50 p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-finguard-safeWash text-finguard-safe inline-flex items-center justify-center">
                  <FileSearch className="w-5 h-5" />
                </span>
                <span className="px-2 py-0.5 rounded-full bg-finguard-safeWash text-finguard-safe text-[10px] font-bold uppercase">
                  Trước khi ký / vay
                </span>
              </div>
              <h3 className="text-base font-bold text-finguard-ink group-hover:text-finguard-safe transition-colors">
                Hợp đồng &amp; Cố vấn vay
              </h3>
              <p className="text-xs text-finguard-muted leading-relaxed">
                Tải hợp đồng vay, trả góp hoặc bảo hiểm để soi bẫy lãi suất ẩn, rồi tính thẳng khả năng chi trả theo thu nhập của bạn.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-finguard-safe">
              <span>Soi hợp đồng &amp; tính dòng tiền</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>

          {/* Flow 3 */}
          <button
            type="button"
            onClick={() => onNavigate('ASSISTANT', 'INCIDENT')}
            className="group text-left rounded-2xl bg-finguard-paper border border-finguard-border hover:border-finguard-alert/50 p-5 flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-finguard-alertWash text-finguard-alert inline-flex items-center justify-center">
                  <Siren className="w-5 h-5" />
                </span>
                <span className="px-2 py-0.5 rounded-full bg-finguard-alertWash text-finguard-alert text-[10px] font-bold uppercase">
                  Ứng cứu khẩn cấp
                </span>
              </div>
              <h3 className="text-base font-bold text-finguard-ink group-hover:text-finguard-alert transition-colors">
                Khóa thẻ &amp; Trình báo sự cố
              </h3>
              <p className="text-xs text-finguard-muted leading-relaxed">
                Khóa thẻ 1 chạm, gom tự động bằng chứng giao dịch lạ &amp; tin nhắn lừa đảo để xuất Đơn trình báo PDF chính thức.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-finguard-alert">
              <span>Mở trung tâm ứng cứu</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </div>
      </section>

      {/* Priority Alert Strip: Latest Anomaly */}
      {topAnomaly && (
        <section className="rounded-2xl bg-finguard-paper border border-finguard-alert/35 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-finguard-alert" />
              <h2 className="text-sm sm:text-base font-bold text-finguard-ink">
                Giao dịch lạ cần xác nhận ngay
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('FINANCE')}
              className="text-xs font-semibold text-finguard-plum hover:underline"
            >
              Xem tất cả ({pendingAnomalies.length})
            </button>
          </div>

          <div className="rounded-xl bg-finguard-alertWash/60 border border-finguard-alert/20 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-finguard-ink flex flex-wrap items-center gap-1.5">
                <SensitiveValue
                  fieldId={`tx_anomaly_${topAnomaly.id}`}
                  value={formatVnd(topAnomaly.amount)}
                  label={`khoản chi ${topAnomaly.recipient}`}
                  textClassName="text-sm font-bold text-finguard-alert"
                  compact
                />
                <span>tới {topAnomaly.recipient}</span>
                <span className="text-xs font-normal text-finguard-muted tabular-nums">
                  · {formatDateTimeVi(topAnomaly.timestamp)}
                </span>
              </div>
              <p className="text-xs text-finguard-ink leading-relaxed">
                {topAnomaly.anomaly_reason}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onVerifySafe(topAnomaly.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-paper border border-finguard-border hover:bg-finguard-canvas text-xs font-semibold text-finguard-ink"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-finguard-safe" />
                <span>Chính chủ</span>
              </button>
              <button
                type="button"
                onClick={() => onReportFraud(topAnomaly)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-alert hover:bg-finguard-alert/90 text-white text-xs font-semibold"
              >
                <Siren className="w-3.5 h-3.5" />
                <span>Báo lừa đảo</span>
              </button>
              <button
                type="button"
                onClick={() => onFreezeCard(topAnomaly)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-paper border border-finguard-alert/35 text-xs font-semibold text-finguard-alert hover:bg-white"
              >
                <ShieldBan className="w-3.5 h-3.5" />
                <span>Khóa thẻ</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Monthly Spending Pace (Full Width — Quick Advisor now lives in Floating Bot) */}
      <BurnRateBar
        burnRate={financeData.burn_rate}
        spentThisMonth={financeData.spent_this_month}
        monthlyBudget={financeData.monthly_budget}
      />
    </div>
  );
}
