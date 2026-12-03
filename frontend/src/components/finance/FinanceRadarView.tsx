'use client';

import React, { useRef, useState } from 'react';
import {
  Plus,
  UserCheck,
  Wallet,
  ShieldAlert,
  CheckCircle2,
  Upload,
  Download,
  SlidersHorizontal,
  Info,
} from 'lucide-react';
import { formatDateTimeVi, formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import { BurnRateBar } from './BurnRateBar';
import { TransactionChart } from './TransactionChart';
import { AnomalyCard } from './AnomalyCard';
import type {
  FinancialHealthData,
  TransactionItem,
  UserPersona,
} from '@/types/finguard';

interface FinanceRadarViewProps {
  financeData: FinancialHealthData;
  persona: UserPersona;
  cardFrozen: boolean;
  onAddTransaction: (payload: {
    amount: number;
    category: string;
    recipient: string;
  }) => Promise<void>;
  onImportStatement: (file: File) => Promise<void>;
  onUpdatePersona: (payload: {
    monthly_income: number;
    safe_spending_limit: number;
    risk_appetite: 'LOW' | 'MODERATE' | 'HIGH';
  }) => Promise<void>;
  onVerifySafe: (txId: string) => void;
  onReportFraud: (tx: TransactionItem) => void;
  onFreezeCard: (tx?: TransactionItem) => void;
}

export function FinanceRadarView({
  financeData,
  persona,
  cardFrozen,
  onAddTransaction,
  onImportStatement,
  onUpdatePersona,
  onVerifySafe,
  onReportFraud,
  onFreezeCard,
}: FinanceRadarViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showLimitForm, setShowLimitForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [category, setCategory] = useState('Chuyển khoản');
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [savingLimits, setSavingLimits] = useState(false);

  const [incomeInput, setIncomeInput] = useState(String(persona.monthly_income || 18000000));
  const [safeLimitInput, setSafeLimitInput] = useState(String(persona.safe_spending_limit || 5000000));
  const [riskAppetiteInput, setRiskAppetiteInput] = useState<'LOW' | 'MODERATE' | 'HIGH'>(
    persona.risk_appetite || 'MODERATE'
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const anomalies = financeData.recent_transactions.filter(
    (t) => t.is_anomaly
  );
  const activeAnomalyCount = anomalies.filter(
    (t) => t.status !== 'VERIFIED'
  ).length;

  const handleSubmitTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0 || !recipient.trim()) return;
    setSubmitting(true);
    try {
      await onAddTransaction({
        amount: numeric,
        category,
        recipient: recipient.trim(),
      });
      setAmount('');
      setRecipient('');
      setShowAddForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await onImportStatement(file);
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleDownloadSampleCsv = () => {
    const csvContent =
      '\uFEFFngười nhận,số tiền,danh mục\n' +
      'Cà phê Phúc Long,75000,Ăn uống\n' +
      'Siêu thị WinMart,420000,Mua sắm\n' +
      'Tiền điện EVN tháng 11,860000,Hóa đơn\n' +
      'NGUYEN VAN Z - TECHCOMBANK,6500000,Chuyển khoản\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sao_ke_mau_finguard.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    const inc = Number(incomeInput);
    const lim = Number(safeLimitInput);
    if (!inc || inc <= 0 || !lim || lim <= 0) return;
    setSavingLimits(true);
    try {
      await onUpdatePersona({
        monthly_income: inc,
        safe_spending_limit: lim,
        risk_appetite: riskAppetiteInput,
      });
      setShowLimitForm(false);
    } finally {
      setSavingLimits(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-finguard-ink tracking-tight">
            Theo dõi chi tiêu & giao dịch bất thường
          </h1>
          <p className="text-sm text-finguard-muted mt-1 max-w-2xl">
            Kiểm soát tốc độ chi tiêu hàng tháng, phát hiện sớm giao dịch đáng ngờ và bảo vệ quỹ dự phòng của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finguard-paper border border-finguard-border hover:border-finguard-plum/45 hover:text-finguard-plum text-finguard-ink text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{importing ? 'Đang nhập...' : 'Nhập sao kê (.csv)'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-finguard-canvas border border-finguard-border hover:border-finguard-plum/40 text-finguard-muted hover:text-finguard-ink text-xs font-medium transition-colors"
            title="Tải tệp sao kê CSV mẫu để thử nhập ngay"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải sao kê mẫu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIncomeInput(String(persona.monthly_income || 18000000));
              setSafeLimitInput(String(persona.safe_spending_limit || 5000000));
              setRiskAppetiteInput(persona.risk_appetite || 'MODERATE');
              setShowLimitForm((prev) => !prev);
              setShowAddForm(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-finguard-paper border border-finguard-border hover:border-finguard-plum/45 text-finguard-ink text-xs font-semibold transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Chỉnh hạn mức</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setShowLimitForm(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Ghi nhận giao dịch</span>
          </button>
        </div>
      </div>

      {/* Clear Data Source Hint */}
      <div className="rounded-xl bg-finguard-canvas border border-finguard-border px-4 py-2.5 flex items-start sm:items-center gap-2.5 text-xs text-finguard-muted">
        <Info className="w-4 h-4 text-finguard-plum shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong className="text-finguard-ink">Cách cung cấp dữ liệu giao dịch:</strong>{' '}
          Tải lên tệp sao kê ngân hàng <span className="font-medium text-finguard-ink">(.csv / .tsv)</span> hoặc bấm{' '}
          <span className="font-medium text-finguard-ink">Ghi nhận giao dịch</span>. Hệ thống tự động đối chiếu theo{' '}
          <span className="font-medium text-finguard-ink">Ngưỡng chi tiêu an toàn</span> để cảnh báo giao dịch bất thường.
        </span>
      </div>

      {/* Optional Persona Limits Form */}
      {showLimitForm && (
        <form
          onSubmit={handleSaveLimits}
          className="rounded-2xl bg-finguard-paper border border-finguard-plum/30 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="text-xs font-medium text-finguard-ink">
              Thu nhập hàng tháng (VNĐ)
            </label>
            <input
              type="number"
              min={1000000}
              step={500000}
              required
              value={incomeInput}
              onChange={(e) => setIncomeInput(e.target.value)}
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-finguard-ink">
              Ngưỡng cảnh báo / giao dịch (VNĐ)
            </label>
            <input
              type="number"
              min={100000}
              step={100000}
              required
              value={safeLimitInput}
              onChange={(e) => setSafeLimitInput(e.target.value)}
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-finguard-ink">
              Phong cách tài chính
            </label>
            <select
              value={riskAppetiteInput}
              onChange={(e) =>
                setRiskAppetiteInput(e.target.value as 'LOW' | 'MODERATE' | 'HIGH')
              }
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            >
              <option value="LOW">Rất thận trọng</option>
              <option value="MODERATE">Thận trọng vừa phải</option>
              <option value="HIGH">Linh hoạt</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingLimits}
              className="flex-1 px-4 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {savingLimits ? 'Đang lưu...' : 'Lưu hạn mức'}
            </button>
          </div>
        </form>
      )}

      {/* Card Frozen Banner */}
      {cardFrozen && (
        <div className="rounded-xl border border-finguard-alert/35 bg-finguard-alertWash px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-finguard-alert font-medium">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Thẻ thanh toán quốc tế & chuyển khoản nhanh đang tạm khóa bảo vệ.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onFreezeCard()}
            className="px-3 py-1 rounded-lg bg-finguard-paper border border-finguard-alert/30 text-xs font-semibold text-finguard-alert hover:bg-white"
          >
            Mở khóa lại thẻ
          </button>
        </div>
      )}

      {/* Optional Add Transaction Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitTx}
          className="rounded-2xl bg-finguard-paper border border-finguard-plum/30 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="text-xs font-medium text-finguard-ink">
              Người nhận / Đơn vị
            </label>
            <input
              type="text"
              required
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Ví dụ: Cửa hàng điện máy..."
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-finguard-ink">
              Số tiền (VNĐ)
            </label>
            <input
              type="number"
              min={1000}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Ví dụ: 5500000"
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-finguard-ink">
              Danh mục
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            >
              <option value="Chuyển khoản">Chuyển khoản</option>
              <option value="Ăn uống">Ăn uống</option>
              <option value="Mua sắm">Mua sắm</option>
              <option value="Dịch vụ số">Dịch vụ số</option>
              <option value="Hóa đơn">Hóa đơn</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {submitting ? 'Đang lưu...' : 'Lưu giao dịch'}
            </button>
          </div>
        </form>
      )}

      {/* Top Account & Persona Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 min-w-0">
          <div className="flex items-center justify-between text-xs text-finguard-muted">
            <span>Số dư khả dụng</span>
            <Wallet className="w-4 h-4 text-finguard-plum shrink-0" />
          </div>
          <div className="mt-2">
            <SensitiveValue
              fieldId="finance_balance"
              value={formatVnd(financeData.balance)}
              label="số dư khả dụng"
              textClassName="text-2xl font-bold text-finguard-ink"
            />
          </div>
          <div className="text-xs text-finguard-muted mt-1 flex flex-wrap items-center gap-1">
            <span>Tài khoản liên kết:</span>
            <SensitiveValue
              fieldId="finance_account"
              value={persona.unmasked_account || '1903 8821 4756'}
              maskedValue={persona.masked_account}
              defaultMasked
              label="số tài khoản liên kết"
              textClassName="text-xs font-medium text-finguard-ink"
              compact
            />
          </div>
        </div>

        <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 min-w-0">
          <div className="flex items-center justify-between text-xs text-finguard-muted">
            <span>Phong cách tài chính</span>
            <UserCheck className="w-4 h-4 text-finguard-safe shrink-0" />
          </div>
          <div className="text-xl font-bold text-finguard-ink mt-2">
            {persona.risk_label}
          </div>
          <div className="text-xs text-finguard-muted mt-1 flex flex-wrap items-center gap-1">
            <span>Ngưỡng an toàn:</span>
            <SensitiveValue
              fieldId="persona_safe_limit"
              value={formatVnd(persona.safe_spending_limit)}
              label="ngưỡng chi tiêu an toàn"
              textClassName="text-xs font-medium text-finguard-ink"
              compact
            />
          </div>
        </div>

        <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 min-w-0">
          <div className="flex items-center justify-between text-xs text-finguard-muted">
            <span>Quỹ dự phòng khẩn cấp</span>
            <CheckCircle2 className="w-4 h-4 text-finguard-safe shrink-0" />
          </div>
          <div className="mt-2">
            <SensitiveValue
              fieldId="persona_emergency_fund"
              value={formatVnd(persona.emergency_fund)}
              label="quỹ dự phòng khẩn cấp"
              textClassName="text-2xl font-bold text-finguard-safe"
            />
          </div>
          <p className="text-xs text-finguard-muted mt-1">
            Đủ trang trải khoảng 37 ngày chi phí thiết yếu
          </p>
        </div>
      </div>

      {/* Priority First: Urgent Anomaly Alerts Right Under KPI Strip */}
      {anomalies.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-finguard-ink">
                Giao dịch bất thường cần kiểm tra
              </h2>
              <p className="text-xs text-finguard-muted mt-0.5">
                {activeAnomalyCount > 0
                  ? `${activeAnomalyCount} giao dịch cần bạn xác nhận chính chủ hoặc báo lừa đảo ngay.`
                  : 'Tất cả giao dịch bất thường đã được xác nhận an toàn.'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {anomalies.map((tx) => (
              <AnomalyCard
                key={tx.id}
                transaction={tx}
                onVerifySafe={onVerifySafe}
                onReportFraud={onReportFraud}
                onFreezeCard={(t) => onFreezeCard(t)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Burn Rate + Category Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <BurnRateBar
            burnRate={financeData.burn_rate}
            spentThisMonth={financeData.spent_this_month}
            monthlyBudget={financeData.monthly_budget}
          />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <TransactionChart persona={persona} />
        </div>
      </div>

      {/* Full Ledger Table */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border overflow-hidden">
        <div className="px-5 py-4 border-b border-finguard-border flex items-center justify-between">
          <h3 className="text-sm font-semibold text-finguard-ink">
            Nhật ký giao dịch gần đây
          </h3>
          <span className="text-xs text-finguard-muted tabular-nums">
            {financeData.recent_transactions.length} giao dịch
          </span>
        </div>
        <div className="divide-y divide-finguard-border">
          {financeData.recent_transactions.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-3">
              <div className="text-sm font-semibold text-finguard-ink">
                Chưa có giao dịch nào được ghi nhận
              </div>
              <p className="text-xs text-finguard-muted max-w-md mx-auto leading-relaxed">
                Tải lên tệp sao kê ngân hàng (.csv / .tsv) hoặc ghi nhận giao dịch đầu tiên để hệ thống theo dõi tốc độ chi tiêu và phát hiện giao dịch bất thường.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Nhập sao kê (.csv)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-paper text-xs font-semibold text-finguard-ink transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ghi nhận giao dịch</span>
                </button>
              </div>
            </div>
          ) : (
            financeData.recent_transactions.map((tx) => (
            <div
              key={tx.id}
              className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
            >
              <div className="min-w-0">
                <div className="font-medium text-finguard-ink truncate">
                  {tx.recipient}
                </div>
                <div className="text-xs text-finguard-muted mt-0.5 tabular-nums">
                  {tx.category} — {formatDateTimeVi(tx.timestamp)}
                </div>
              </div>
              <div className="text-right shrink-0 flex flex-col items-end">
                <SensitiveValue
                  fieldId={`tx_ledger_${tx.id}`}
                  value={`-${formatVnd(tx.amount)}`}
                  maskedValue="-•••••••• đ"
                  label={`số tiền giao dịch ${tx.recipient}`}
                  textClassName="text-sm font-semibold text-finguard-ink"
                  compact
                />
                {tx.is_anomaly && tx.status !== 'VERIFIED' ? (
                  <span className="text-[11px] font-medium text-finguard-alert">
                    Cần kiểm tra
                  </span>
                ) : (
                  <span className="text-[11px] text-finguard-safe">
                    Bình thường
                  </span>
                )}
              </div>
            </div>
          ))
          )}
        </div>
      </section>
    </div>
  );
}
