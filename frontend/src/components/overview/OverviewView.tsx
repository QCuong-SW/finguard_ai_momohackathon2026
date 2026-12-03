'use client';

import React, { useState } from 'react';
import {
  FileSearch,
  Scale,
  FileWarning,
  AlertTriangle,
  ShieldBan,
  CheckCircle2,
  Send,
  Search,
  Upload,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { formatDateTimeVi, formatVnd } from '@/lib/format';
import {
  SensitiveValue,
  useSensitiveFields,
} from '@/components/privacy/SensitiveFieldContext';
import { GaugeMeter } from '@/components/scam/GaugeMeter';
import { BurnRateBar } from '@/components/finance/BurnRateBar';
import type {
  ActiveTab,
  FinancialHealthData,
  ScamScanResult,
  TransactionItem,
  UserPersona,
} from '@/types/finguard';

interface OverviewViewProps {
  financeData: FinancialHealthData;
  persona: UserPersona;
  onNavigate: (tab: ActiveTab, subView?: 'ADVISOR' | 'INCIDENT') => void;
  onQuickScanComplete: (result: ScamScanResult) => void;
  onVerifySafe: (txId: string) => void;
  onReportFraud: (tx: TransactionItem) => void;
  onFreezeCard: (tx?: TransactionItem) => void;
}

export function OverviewView({
  financeData,
  persona,
  onNavigate,
  onQuickScanComplete,
  onVerifySafe,
  onReportFraud,
  onFreezeCard,
}: OverviewViewProps) {
  const { globalMask } = useSensitiveFields();
  const [quickScanInput, setQuickScanInput] = useState('');
  const [quickScanning, setQuickScanning] = useState(false);

  const [quickQuestion, setQuickQuestion] = useState(
    'Tháng này tôi có nên mua tai nghe 4,2 triệu không?'
  );
  const [quickAnswer, setQuickAnswer] = useState<string>(
    'Nhập khoản dự định chi hoặc vay ở trên rồi bấm gửi để nhận đánh giá trực tiếp theo hạn mức cá nhân của bạn.'
  );
  const [asking, setAsking] = useState(false);

  const displayedQuickAnswer = globalMask
    ? quickAnswer.replace(/\b\d{1,3}(?:[.,]\d{3})+(?:\s?(?:đ|VNĐ|VND))?/gi, '•••••• đ')
    : quickAnswer;

  const pendingAnomalies = financeData.recent_transactions.filter(
    (t) => t.is_anomaly && t.status !== 'VERIFIED'
  );
  const topAnomaly = pendingAnomalies[0] || null;
  const safetyScore = pendingAnomalies.length === 0 ? 94 : 85;

  const handleQuickScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickScanInput.trim();
    if (!text) {
      onNavigate('SCAM');
      return;
    }
    setQuickScanning(true);
    try {
      const type = /^https?:\/\/\S+$/i.test(text) ? 'URL' : 'TEXT';
      const res = await apiService.scanContent(type, text);
      onQuickScanComplete(res);
      setQuickScanInput('');
      onNavigate('SCAM');
    } finally {
      setQuickScanning(false);
    }
  };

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
    <div className="space-y-5">
      {/* Unified Hero: Safety Status + 1-Step Instant Scan Bar */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="shrink-0">
            <GaugeMeter
              score={safetyScore}
              level="SAFE"
              size="sm"
              caption="An toàn tài chính"
            />
          </div>

          <div className="flex-1 w-full space-y-3 text-left">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink leading-tight tracking-tight">
                Tài khoản đang được bảo vệ
              </h1>
              <p className="text-sm text-finguard-muted mt-1">
                {pendingAnomalies.length > 0
                  ? `Có ${pendingAnomalies.length} giao dịch lạ cần xác nhận · Đã dùng ${financeData.burn_rate.budget_spent_percent}% ngân sách tháng.`
                  : 'Mọi giao dịch đều an toàn · Thông tin cá nhân luôn được che tự động.'}
              </p>
            </div>

            {/* Instant 1-Step Scan directly from Home */}
            <form
              onSubmit={handleQuickScan}
              className="flex flex-col sm:flex-row gap-2 pt-0.5"
            >
              <input
                type="text"
                value={quickScanInput}
                onChange={(e) => setQuickScanInput(e.target.value)}
                placeholder="Dán nhanh tin nhắn hoặc link lạ để kiểm tra ngay..."
                className="flex-1 rounded-lg border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
              <button
                type="submit"
                disabled={quickScanning}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-60"
              >
                <Search className="w-4 h-4" />
                <span>{quickScanning ? 'Đang quét...' : 'Kiểm tra ngay'}</span>
              </button>
            </form>

            {/* Minimal Quick Shortcuts (no duplicates) */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onNavigate('FINANCE')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-canvas border border-finguard-border hover:border-finguard-plum/40 hover:text-finguard-plum text-xs font-medium text-finguard-ink transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-finguard-plum" />
                <span>Nhập sao kê / Giao dịch</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('RAG')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-canvas border border-finguard-border hover:border-finguard-plum/40 hover:text-finguard-plum text-xs font-medium text-finguard-ink transition-colors"
              >
                <FileSearch className="w-3.5 h-3.5 text-finguard-safe" />
                <span>Kiểm tra hợp đồng</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ASSISTANT', 'ADVISOR')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-canvas border border-finguard-border hover:border-finguard-plum/40 hover:text-finguard-plum text-xs font-medium text-finguard-ink transition-colors"
              >
                <Scale className="w-3.5 h-3.5 text-finguard-warn" />
                <span>Cố vấn chi tiêu</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ASSISTANT', 'INCIDENT')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-finguard-canvas border border-finguard-border hover:border-finguard-alert/40 hover:text-finguard-alert text-xs font-medium text-finguard-ink transition-colors"
              >
                <FileWarning className="w-3.5 h-3.5 text-finguard-alert" />
                <span>Lập đơn trình báo</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Priority Alert Strip: Latest Anomaly */}
      {topAnomaly && (
        <section className="rounded-2xl bg-finguard-paper border border-finguard-alert/35 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-finguard-alert" />
              <h2 className="text-sm sm:text-base font-bold text-finguard-ink">
                Giao dịch lạ cần xác nhận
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
                <FileWarning className="w-3.5 h-3.5" />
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

      {/* Lower Grid: Monthly Spending Pace + Quick Spending Advisor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <BurnRateBar
            burnRate={financeData.burn_rate}
            spentThisMonth={financeData.spent_this_month}
            monthlyBudget={financeData.monthly_budget}
          />
        </div>

        <section className="lg:col-span-5 min-w-0 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-finguard-ink">
              Hỏi nhanh cố vấn chi tiêu
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('ASSISTANT', 'ADVISOR')}
              className="text-xs font-semibold text-finguard-plum hover:underline shrink-0"
            >
              Chi tiết
            </button>
          </div>

          <form onSubmit={handleQuickAsk} className="flex items-center gap-2">
            <input
              type="text"
              value={quickQuestion}
              onChange={(e) => setQuickQuestion(e.target.value)}
              placeholder="Ví dụ: Có nên mua điện thoại 8 triệu không?"
              className="flex-1 rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-xs text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
            <button
              type="submit"
              disabled={asking}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white disabled:opacity-50 shrink-0"
              aria-label="Hỏi cố vấn"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3.5">
            <p className="text-xs text-finguard-ink leading-relaxed">
              {asking ? 'Đang tính theo ngân sách của bạn...' : displayedQuickAnswer}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
