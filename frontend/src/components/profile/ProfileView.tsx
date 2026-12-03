'use client';

import React, { useEffect, useState } from 'react';
import {
  User,
  Mail,
  Phone,
  CreditCard,
  ShieldCheck,
  Wallet,
  Save,
  RefreshCw,
  LogOut,
  Lock,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import { formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import type {
  ActiveTab,
  FinancialHealthData,
  UserPersona,
} from '@/types/finguard';

interface ProfileViewProps {
  persona: UserPersona;
  financeData: FinancialHealthData;
  scanCount: number;
  onUpdateProfile: (payload: {
    full_name: string;
    monthly_income: number;
    safe_spending_limit: number;
    risk_appetite: 'LOW' | 'MODERATE' | 'HIGH';
    emergency_fund_months: number;
  }) => Promise<void>;
  onSwitchAccount: () => void;
  onLogout: () => void;
  onNavigate: (tab: ActiveTab) => void;
}

const RISK_OPTIONS: {
  value: 'LOW' | 'MODERATE' | 'HIGH';
  title: string;
  desc: string;
}[] = [
  {
    value: 'LOW',
    title: 'An toàn tối đa',
    desc: 'Cảnh báo sớm với mọi khoản chi lớn và ưu tiên giữ quỹ dự phòng cao.',
  },
  {
    value: 'MODERATE',
    title: 'Thận trọng vừa phải',
    desc: 'Cân bằng giữa chi tiêu linh hoạt và kiểm soát rủi ro tài chính.',
  },
  {
    value: 'HIGH',
    title: 'Chủ động tăng trưởng',
    desc: 'Cho phép biên độ chi tiêu & đầu tư rộng hơn, cảnh báo khi vượt ngưỡng.',
  },
];

function getInitials(name: string): string {
  const parts = (name || 'FG').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileView({
  persona,
  financeData,
  scanCount,
  onUpdateProfile,
  onSwitchAccount,
  onLogout,
  onNavigate,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(persona.full_name || '');
  const [monthlyIncome, setMonthlyIncome] = useState(
    String(persona.monthly_income || 18000000)
  );
  const [safeLimit, setSafeLimit] = useState(
    String(persona.safe_spending_limit || 5000000)
  );
  const [emergencyMonths, setEmergencyMonths] = useState(
    String(persona.emergency_fund_months || 3)
  );
  const [riskAppetite, setRiskAppetite] = useState<'LOW' | 'MODERATE' | 'HIGH'>(
    persona.risk_appetite || 'MODERATE'
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFullName(persona.full_name || '');
    setMonthlyIncome(String(persona.monthly_income || 18000000));
    setSafeLimit(String(persona.safe_spending_limit || 5000000));
    setEmergencyMonths(String(persona.emergency_fund_months || 3));
    setRiskAppetite(persona.risk_appetite || 'MODERATE');
  }, [persona]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const inc = Number(monthlyIncome);
    const lim = Number(safeLimit);
    const months = Math.max(1, Math.min(24, Number(emergencyMonths) || 3));
    if (!fullName.trim() || !inc || inc <= 0 || !lim || lim <= 0) return;

    setSaving(true);
    setSavedNotice(false);
    try {
      await onUpdateProfile({
        full_name: fullName.trim(),
        monthly_income: inc,
        safe_spending_limit: lim,
        risk_appetite: riskAppetite,
        emergency_fund_months: months,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
            Hồ sơ khách hàng
          </h1>
          <p className="text-xs sm:text-sm text-finguard-muted mt-0.5">
            Quản lý thông tin tài khoản, hạn mức bảo vệ và hồ sơ tài chính dùng để AI cá nhân hóa cảnh báo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSwitchAccount}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-finguard-border bg-finguard-paper hover:bg-finguard-canvas text-xs font-semibold text-finguard-ink transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-finguard-plum" />
            <span>Chuyển tài khoản</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-finguard-alert/30 bg-finguard-alertWash/60 hover:bg-finguard-alertWash text-xs font-semibold text-finguard-alert transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>

      {/* Customer Identity Hero Card */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#a50064] to-[#68003f] text-white font-bold text-xl flex items-center justify-center shrink-0 shadow-sm">
            {getInitials(persona.full_name)}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-finguard-ink truncate">
                {persona.full_name}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-finguard-safeWash text-finguard-safe text-[11px] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Đã bật lá chắn AI</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-finguard-muted">
              {persona.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-finguard-plum" />
                  <span>{persona.email}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-finguard-muted" />
                <SensitiveValue
                  fieldId="profile_phone"
                  value={persona.unmasked_phone || persona.masked_phone}
                  maskedValue={persona.masked_phone}
                  defaultMasked
                  label="số điện thoại"
                  textClassName="text-xs text-finguard-ink"
                  compact
                />
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-finguard-muted" />
                <SensitiveValue
                  fieldId="finance_account"
                  value={persona.unmasked_account || '1903 8821 4756'}
                  maskedValue={persona.masked_account}
                  defaultMasked
                  label="tài khoản liên kết"
                  textClassName="text-xs text-finguard-ink"
                  compact
                />
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 shrink-0">
          <div className="rounded-xl bg-finguard-canvas border border-finguard-border px-4 py-2.5 text-center">
            <div className="text-lg font-bold text-finguard-plum tabular-nums">
              {financeData.recent_transactions.length}
            </div>
            <div className="text-[11px] text-finguard-muted">Giao dịch theo dõi</div>
          </div>
          <div className="rounded-xl bg-finguard-canvas border border-finguard-border px-4 py-2.5 text-center">
            <div className="text-lg font-bold text-finguard-safe tabular-nums">
              {scanCount}
            </div>
            <div className="text-[11px] text-finguard-muted">Lần quét rủi ro AI</div>
          </div>
        </div>
      </section>

      {/* Main Grid: Editable Profile Form (Left) + Financial Summary & Shortcuts (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editable Profile Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-finguard-border">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-finguard-plum" />
              <h3 className="text-sm sm:text-base font-bold text-finguard-ink">
                Thông tin cá nhân &amp; Hạn mức bảo vệ
              </h3>
            </div>
            {savedNotice && (
              <span className="animate-pop-in inline-flex items-center gap-1 text-xs font-semibold text-finguard-safe">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã lưu vào hệ thống</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-finguard-ink">
                Họ và tên hiển thị
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-finguard-ink">
                Thu nhập hàng tháng (VNĐ)
              </label>
              <input
                type="number"
                min={1000000}
                step={500000}
                required
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-finguard-ink">
                Ngưỡng cảnh báo / giao dịch (VNĐ)
              </label>
              <input
                type="number"
                min={100000}
                step={100000}
                required
                value={safeLimit}
                onChange={(e) => setSafeLimit(e.target.value)}
                className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-finguard-ink">
                Mục tiêu quỹ dự phòng khẩn cấp (số tháng chi tiêu)
              </label>
              <input
                type="number"
                min={1}
                max={24}
                required
                value={emergencyMonths}
                onChange={(e) => setEmergencyMonths(e.target.value)}
                className="w-full sm:w-48 rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>
          </div>

          {/* Risk Appetite Cards */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-finguard-ink">
              Phong cách quản lý tài chính
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {RISK_OPTIONS.map((opt) => {
                const active = riskAppetite === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRiskAppetite(opt.value)}
                    className={`text-left rounded-xl border p-3.5 transition-all ${
                      active
                        ? 'border-finguard-plum bg-finguard-plumWash/60 shadow-sm'
                        : 'border-finguard-border bg-finguard-canvas hover:bg-finguard-paper'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        active ? 'text-finguard-plum' : 'text-finguard-ink'
                      }`}
                    >
                      {opt.title}
                    </div>
                    <p className="text-[11px] text-finguard-muted mt-1 leading-relaxed">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Đang lưu hồ sơ...' : 'Lưu thay đổi hồ sơ'}</span>
            </button>
          </div>
        </form>

        {/* Right Financial Snapshot & Quick Links */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-finguard-ink">
              <Wallet className="w-4 h-4 text-finguard-plum" />
              <span>Tóm tắt năng lực tài chính</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-finguard-border">
                <span className="text-finguard-muted">Số dư khả dụng</span>
                <SensitiveValue
                  fieldId="finance_balance"
                  value={formatVnd(financeData.balance)}
                  label="số dư khả dụng"
                  textClassName="font-bold text-finguard-ink"
                  compact
                />
              </div>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-finguard-border">
                <span className="text-finguard-muted">Ngân sách tháng</span>
                <SensitiveValue
                  fieldId="burn_budget"
                  value={formatVnd(financeData.monthly_budget)}
                  label="ngân sách tháng"
                  textClassName="font-bold text-finguard-ink"
                  compact
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-finguard-muted">Quỹ dự phòng</span>
                <SensitiveValue
                  fieldId="persona_emergency_fund"
                  value={formatVnd(persona.emergency_fund)}
                  label="quỹ dự phòng"
                  textClassName="font-bold text-finguard-safe"
                  compact
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-finguard-muted">
              Truy cập nhanh
            </div>
            <button
              type="button"
              onClick={() => onNavigate('FINANCE')}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-finguard-canvas hover:bg-finguard-plumWash/50 border border-finguard-border text-xs font-semibold text-finguard-ink hover:text-finguard-plum transition-colors"
            >
              <Activity className="w-4 h-4 text-finguard-plum" />
              <span>Quản lý ví &amp; Nhập sao kê CSV</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('PRIVACY')}
              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-finguard-canvas hover:bg-finguard-plumWash/50 border border-finguard-border text-xs font-semibold text-finguard-ink hover:text-finguard-plum transition-colors"
            >
              <Lock className="w-4 h-4 text-finguard-safe" />
              <span>Quyền riêng tư &amp; Nhật ký bảo mật</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
