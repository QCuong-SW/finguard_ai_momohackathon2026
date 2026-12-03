'use client';

import React, { useEffect, useState } from 'react';
import {
  User,
  Mail,
  ShieldCheck,
  Save,
  LogOut,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { formatVnd } from '@/lib/format';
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
  onLogout: () => void;
  onNavigate: (tab: ActiveTab) => void;
}

const RISK_OPTIONS: {
  value: 'LOW' | 'MODERATE' | 'HIGH';
  title: string;
  budgetPct: string;
  paceWarn: string;
  nightLimit: string;
}[] = [
  {
    value: 'LOW',
    title: 'An toàn tối đa',
    budgetPct: 'Ngân sách 60% thu nhập',
    paceWarn: 'Cảnh báo khi vượt tiến độ ≥ 10%',
    nightLimit: 'Cảnh báo giao dịch đêm ≥ 1 triệu',
  },
  {
    value: 'MODERATE',
    title: 'Thận trọng vừa phải',
    budgetPct: 'Ngân sách 70% thu nhập',
    paceWarn: 'Cảnh báo khi vượt tiến độ ≥ 20%',
    nightLimit: 'Cảnh báo giao dịch đêm ≥ 2 triệu',
  },
  {
    value: 'HIGH',
    title: 'Chủ động tăng trưởng',
    budgetPct: 'Ngân sách 80% thu nhập',
    paceWarn: 'Cảnh báo khi vượt tiến độ ≥ 30%',
    nightLimit: 'Cảnh báo giao dịch đêm ≥ 3,5 triệu',
  },
];

function getInitials(name: string): string {
  const parts = (name || 'FG').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileView({
  persona,
  onUpdateProfile,
  onLogout,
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

  const previewBudgetRatio =
    riskAppetite === 'LOW' ? 0.6 : riskAppetite === 'HIGH' ? 0.8 : 0.7;
  const previewBudget = Math.max(
    1000000,
    Math.round((Number(monthlyIncome) || 0) * previewBudgetRatio)
  );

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
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
            Hồ sơ khách hàng
          </h1>
          <p className="text-xs sm:text-sm text-finguard-muted mt-0.5">
            Chỉ lưu các thông tin cần thiết để cá nhân hóa ngưỡng cảnh báo giao dịch và cố vấn tài chính AI.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-finguard-alert/30 bg-finguard-alertWash/60 hover:bg-finguard-alertWash text-xs font-semibold text-finguard-alert transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>

      {/* Minimal Essential Identity Card */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#a50064] to-[#68003f] text-white font-bold text-lg flex items-center justify-center shrink-0">
            {getInitials(persona.full_name)}
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-finguard-ink truncate">
              {persona.full_name}
            </h2>
            {persona.email && (
              <div className="inline-flex items-center gap-1.5 text-xs text-finguard-muted">
                <Mail className="w-3.5 h-3.5 text-finguard-plum shrink-0" />
                <span className="truncate">{persona.email}</span>
              </div>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-finguard-safeWash text-finguard-safe text-xs font-semibold shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Đang bảo vệ</span>
        </span>
      </section>

      {/* Personalization Controls (Directly Drives Backend Radar & AI Advisor) */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-finguard-border">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-finguard-plum" />
            <h3 className="text-sm sm:text-base font-bold text-finguard-ink">
              Cá nhân hóa lá chắn tài chính
            </h3>
          </div>
          {savedNotice && (
            <span className="animate-pop-in inline-flex items-center gap-1 text-xs font-semibold text-finguard-safe">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã áp dụng vào hệ thống</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-finguard-ink flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-finguard-muted" />
              <span>Họ và tên</span>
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
            <p className="text-[11px] text-finguard-muted">
              Ngân sách tháng tự tính: <strong className="text-finguard-ink tabular-nums">{formatVnd(previewBudget)}</strong>
            </p>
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
            <p className="text-[11px] text-finguard-muted">
              Mọi giao dịch từ mức này trở lên sẽ bị gắn cờ xác nhận.
            </p>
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
              className="w-full sm:w-44 rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
          </div>
        </div>

        {/* Risk Appetite Cards with Explicit System Rules */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-finguard-ink">
            Mức độ bảo vệ &amp; phong cách tài chính (tác động trực tiếp lên Radar và Cố vấn AI)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {RISK_OPTIONS.map((opt) => {
              const active = riskAppetite === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRiskAppetite(opt.value)}
                  className={`text-left rounded-xl border p-3.5 space-y-1.5 transition-all ${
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
                  <ul className="space-y-0.5 text-[11px] text-finguard-muted">
                    <li>• {opt.budgetPct}</li>
                    <li>• {opt.paceWarn}</li>
                    <li>• {opt.nightLimit}</li>
                  </ul>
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
            <span>{saving ? 'Đang lưu...' : 'Lưu & Áp dụng ngay'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
