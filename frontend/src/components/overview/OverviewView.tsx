'use client';

import React, { useState } from 'react';
import {
  ShieldAlert,
  FileSearch,
  Scale,
  FileWarning,
  AlertTriangle,
  ShieldBan,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { apiService } from '@/services/api';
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
  const [quickQuestion, setQuickQuestion] = useState(
    'Tháng này tôi có nên mua tai nghe trả góp 4,2 triệu không?'
  );
  const [quickAnswer, setQuickAnswer] = useState<string>(
    'Ngân sách Mua sắm tháng này của bạn còn 1.200.000đ và đến ngày 28 cần thanh toán tiền thuê nhà (4.500.000đ). Nên trì hoãn sang sau ngày nhận lương 05 tháng sau hoặc chọn trả góp 0% kỳ hạn 6 tháng (700.000đ/tháng).'
  );
  const [asking, setAsking] = useState(false);

  const pendingAnomalies = financeData.recent_transactions.filter(
    (t) => t.is_anomaly && t.status !== 'VERIFIED'
  );
  const topAnomaly = pendingAnomalies[0] || null;

  // Dynamic safety score: starts at 85 (matching architecture spec), rises to 94 when anomalies resolved
  const safetyScore = pendingAnomalies.length === 0 ? 94 : 85;

  const handleQuickAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuestion.trim() || asking) return;
    setAsking(true);
    try {
      const numMatch = quickQuestion.match(/(\d+(?:[.,]\d+)?)\s*(tr|triệu)/i);
      const parsedAmount = numMatch
        ? Math.round(parseFloat(numMatch[1].replace(',', '.')) * 1000000)
        : 4200000;
      const res = await apiService.getAdvisorDecision({
        proposed_action: 'SPENDING',
        amount: parsedAmount,
        category: 'Mua sắm / Điện tử',
        notes: quickQuestion,
      });
      setQuickAnswer(
        `${res.headline} ${res.personalized_analysis.current_budget_status}`
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary Architectural Focal Zone: Financial Safety Dossier Strip */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Focal: Safety Gauge & Direct Status */}
          <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col sm:flex-row items-center sm:items-start gap-6 bg-finguard-plumWash/35 border-b lg:border-b-0 lg:border-r border-finguard-border">
            <div className="shrink-0">
              <GaugeMeter
                score={safetyScore}
                level="SAFE"
                size="sm"
                caption="Chỉ số an toàn tài chính"
              />
            </div>

            <div className="flex-1 text-left space-y-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink leading-tight tracking-tight">
                  Tài khoản đang được bảo vệ chủ động
                </h1>
                <p className="text-sm text-finguard-muted mt-1.5 leading-relaxed">
                  {pendingAnomalies.length > 0
                    ? `Có ${pendingAnomalies.length} giao dịch bất thường cần bạn xác nhận trong hôm nay. Bạn đã dùng ${financeData.burn_rate.budget_spent_percent}% ngân sách tháng.`
                    : 'Không có giao dịch bất thường nào cần xử lý. Thông tin cá nhân của bạn đang được bảo vệ an toàn.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('SCAM')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-finguard-plum focus-visible:ring-offset-2"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Quét tin nhắn hoặc đường link lạ</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('ASSISTANT', 'INCIDENT')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-finguard-paper border border-finguard-border hover:bg-finguard-canvas text-xs font-semibold text-finguard-ink transition-colors"
                >
                  <FileWarning className="w-3.5 h-3.5 text-finguard-alert" />
                  <span>Lập hồ sơ sự cố</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Quick Actions Matrix */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="text-xs font-semibold text-finguard-muted">
              Tiện ích nhanh
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('SCAM')}
                className="flex items-center gap-3 p-3 rounded-xl border border-finguard-border bg-finguard-canvas/60 hover:bg-finguard-plumWash/40 hover:border-finguard-plum/30 text-left transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-finguard-plumWash text-finguard-plum flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-finguard-ink">
                    Kiểm tra tin nhắn & link lạ
                  </div>
                  <div className="text-xs text-finguard-muted truncate">
                    Nhận diện sớm chiêu trò lừa đảo từ tin nhắn, ảnh chụp
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('RAG')}
                className="flex items-center gap-3 p-3 rounded-xl border border-finguard-border bg-finguard-canvas/60 hover:bg-finguard-plumWash/40 hover:border-finguard-plum/30 text-left transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-finguard-safeWash text-finguard-safe flex items-center justify-center shrink-0">
                  <FileSearch className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-finguard-ink">
                    Kiểm tra hợp đồng vay / thẻ
                  </div>
                  <div className="text-xs text-finguard-muted truncate">
                    Phát hiện lãi thả nổi, phí phạt ẩn và hỏi đáp trực tiếp
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('ASSISTANT', 'ADVISOR')}
                className="flex items-center gap-3 p-3 rounded-xl border border-finguard-border bg-finguard-canvas/60 hover:bg-finguard-plumWash/40 hover:border-finguard-plum/30 text-left transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-finguard-warnWash text-finguard-warn flex items-center justify-center shrink-0">
                  <Scale className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-finguard-ink">
                    Hỏi cố vấn chi tiêu
                  </div>
                  <div className="text-xs text-finguard-muted truncate">
                    Tư vấn theo thu nhập & hóa đơn định kỳ
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Latest Anomaly Radar Alert */}
      {topAnomaly ? (
        <section className="rounded-2xl bg-finguard-paper border border-finguard-alert/35 p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-finguard-alert" />
              <h2 className="text-base font-bold text-finguard-ink">
                Cảnh báo biến động dòng tiền mới nhất
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('FINANCE')}
              className="text-xs font-semibold text-finguard-plum hover:underline"
            >
              Xem toàn bộ radar ({pendingAnomalies.length})
            </button>
          </div>

          <div className="rounded-xl bg-finguard-alertWash/60 border border-finguard-alert/20 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-finguard-ink flex flex-wrap items-center gap-1.5">
                <span>Phát hiện khoản chi lạ</span>
                <SensitiveValue
                  fieldId={`tx_anomaly_${topAnomaly.id}`}
                  value={formatVnd(topAnomaly.amount)}
                  label={`khoản chi ${topAnomaly.recipient}`}
                  textClassName="text-sm font-bold text-finguard-ink"
                  compact
                />
                <span>tới {topAnomaly.recipient}</span>
              </div>
              <p className="text-xs text-finguard-ink leading-relaxed">
                {topAnomaly.anomaly_reason} (Lúc{' '}
                <span className="tabular-nums">
                  {formatDateTimeVi(topAnomaly.timestamp)}
                </span>
                )
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onVerifySafe(topAnomaly.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-finguard-paper border border-finguard-border hover:bg-finguard-canvas text-xs font-semibold text-finguard-ink"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-finguard-safe" />
                <span>Xác nhận chính chủ</span>
              </button>
              <button
                type="button"
                onClick={() => onReportFraud(topAnomaly)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-finguard-alert hover:bg-finguard-alert/90 text-white text-xs font-semibold"
              >
                <FileWarning className="w-3.5 h-3.5" />
                <span>Báo cáo gian lận</span>
              </button>
              <button
                type="button"
                onClick={() => onFreezeCard(topAnomaly)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-finguard-paper border border-finguard-alert/35 text-xs font-semibold text-finguard-alert hover:bg-white"
              >
                <ShieldBan className="w-3.5 h-3.5" />
                <span>Khóa thẻ khẩn cấp</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-finguard-safeWash border border-finguard-safe/25 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-finguard-safe font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Tất cả các giao dịch lệch chuẩn gần đây đã được bạn xác nhận an toàn.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('FINANCE')}
            className="text-xs font-semibold text-finguard-safe hover:underline shrink-0"
          >
            Xem sổ giao dịch
          </button>
        </section>
      )}

      {/* Asymmetric Lower Grid: Burn-rate (7fr) + Quick Personalized Advisor (5fr) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <BurnRateBar
            burnRate={financeData.burn_rate}
            spentThisMonth={financeData.spent_this_month}
            monthlyBudget={financeData.monthly_budget}
          />
        </div>

        <section className="lg:col-span-5 min-w-0 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-finguard-ink">
                Trợ lý hỏi đáp cá nhân hóa
              </h3>
              <div className="text-xs text-finguard-muted mt-0.5 flex flex-wrap items-center gap-1">
                <span>Dựa trên thu nhập</span>
                <SensitiveValue
                  fieldId="persona_monthly_income"
                  value={formatVnd(persona.monthly_income)}
                  label="thu nhập hàng tháng"
                  textClassName="text-xs font-medium text-finguard-ink"
                  compact
                />
                <span>và hồ sơ {persona.risk_label.toLowerCase()}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ASSISTANT', 'ADVISOR')}
              className="text-xs font-semibold text-finguard-plum hover:underline shrink-0"
            >
              Mở chi tiết
            </button>
          </div>

          <form onSubmit={handleQuickAsk} className="flex items-center gap-2">
            <input
              type="text"
              value={quickQuestion}
              onChange={(e) => setQuickQuestion(e.target.value)}
              placeholder="Hỏi nhanh về một khoản chi sắp tới..."
              className="flex-1 rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-xs text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
            <button
              type="submit"
              disabled={asking}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white disabled:opacity-50 shrink-0"
              aria-label="Gửi câu hỏi tới cố vấn"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3.5 space-y-1.5">
            <div className="text-xs font-semibold text-finguard-plum">
              Khuyến nghị từ FinGuard
            </div>
            <p className="text-xs text-finguard-ink leading-relaxed">
              {asking ? 'Đang đối chiếu ngân sách và lịch hóa đơn...' : quickAnswer}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
