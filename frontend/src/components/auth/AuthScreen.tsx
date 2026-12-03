'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  FileSearch,
  Siren,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Sparkles,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { apiService } from '@/services/api';

interface AuthScreenProps {
  onAuthSuccess: (user: { id: string; email: string; full_name: string }) => void;
}

export function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('18000000');
  const [safeLimit, setSafeLimit] = useState('5000000');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'LOGIN'
          ? await apiService.login(email.trim(), password)
          : await apiService.register({
              email: email.trim(),
              password,
              full_name: fullName.trim() || undefined,
              monthly_income: Number(monthlyIncome) || 18000000,
              safe_spending_limit: Number(safeLimit) || 5000000,
            });
      onAuthSuccess(res.user);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(
        Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'Không thể xác thực lúc này. Vui lòng kiểm tra lại thông tin.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await apiService.demoLogin();
      onAuthSuccess(res.user);
    } catch {
      setError(
        'Không kết nối được máy chủ để đăng nhập tài khoản Demo. Vui lòng thử lại.'
      );
    } finally {
      setDemoLoading(false);
    }
  };

  const handleFillDemo = () => {
    setMode('LOGIN');
    setEmail('demo@finguard.vn');
    setPassword('Demo@123456');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-finguard-canvas flex items-center justify-center p-4 sm:p-6">
      <div className="animate-fade-slide-up w-full max-w-5xl rounded-3xl bg-finguard-paper border border-finguard-border shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Value Proposition Panel */}
        <aside className="lg:col-span-5 bg-gradient-to-br from-[#8c0055] via-[#a50064] to-[#68003f] text-white p-7 sm:p-9 flex flex-col justify-between gap-8 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-pink-300/15 blur-3xl" />

          <div className="relative space-y-6">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="font-bold text-lg tracking-tight leading-tight">
                  FinGuard AI
                </div>
                <div className="text-xs text-white/80">
                  Lá chắn tài chính số toàn diện
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold leading-snug tracking-tight">
                Bảo vệ tiền của bạn trước mọi rủi ro tài chính số
              </h1>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                Hệ thống AI đồng hành xuyên suốt trước khi chuyển tiền, trước khi ký hợp đồng và khi cần ứng cứu sự cố khẩn cấp.
              </p>
            </div>

            {/* 3 Protection Pillars */}
            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3 rounded-xl bg-white/10 border border-white/10 p-3">
                <ShieldAlert className="w-4 h-4 text-pink-200 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold">Chuyển tiền an toàn</div>
                  <div className="text-[11px] text-white/75 mt-0.5">
                    Quét link giả, ảnh QR/bill và đối chiếu hạn mức ví trước khi chuyển.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white/10 border border-white/10 p-3">
                <FileSearch className="w-4 h-4 text-emerald-200 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold">Soi hợp đồng &amp; Cố vấn vay</div>
                  <div className="text-[11px] text-white/75 mt-0.5">
                    Bóc tách bẫy lãi suất ẩn, tính tác động lên thu nhập &amp; quỹ dự phòng.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white/10 border border-white/10 p-3">
                <Siren className="w-4 h-4 text-amber-200 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold">Ứng cứu &amp; Trình báo PDF</div>
                  <div className="text-[11px] text-white/75 mt-0.5">
                    Khóa thẻ 1 chạm, gom bằng chứng và xuất Đơn trình báo chính thức.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative flex items-center gap-2 text-[11px] text-white/75 pt-4 border-t border-white/15">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Dữ liệu tài chính &amp; lịch sử quét được mã hóa, tách biệt hoàn toàn theo từng tài khoản.
            </span>
          </div>
        </aside>

        {/* Right Auth Form Panel */}
        <main className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center overflow-hidden">
          <div className="w-full max-w-md mx-auto space-y-6">
            <div
              key={`heading-${mode}`}
              className={
                mode === 'REGISTER'
                  ? 'animate-slide-from-right'
                  : 'animate-slide-from-left'
              }
            >
              <h2 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
                {mode === 'LOGIN'
                  ? 'Chào mừng trở lại'
                  : 'Tạo tài khoản FinGuard AI'}
              </h2>
              <p className="text-xs sm:text-sm text-finguard-muted mt-1">
                {mode === 'LOGIN'
                  ? 'Đăng nhập để đồng bộ lịch sử chi tiêu, hạn mức ví và hồ sơ bảo vệ của bạn.'
                  : 'Thiết lập nhanh tài khoản cá nhân để AI đối chiếu chính xác theo thu nhập của bạn.'}
              </p>
            </div>

            {/* Mode Switcher with Smooth Sliding Pill */}
            <div className="relative grid grid-cols-2 p-1 rounded-xl bg-finguard-canvas border border-finguard-border">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-finguard-paper shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  mode === 'REGISTER' ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setError(null);
                }}
                className={`relative z-10 py-2 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                  mode === 'LOGIN'
                    ? 'text-finguard-plum'
                    : 'text-finguard-muted hover:text-finguard-ink'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('REGISTER');
                  setError(null);
                }}
                className={`relative z-10 py-2 rounded-lg text-xs font-semibold transition-colors duration-200 ${
                  mode === 'REGISTER'
                    ? 'text-finguard-plum'
                    : 'text-finguard-muted hover:text-finguard-ink'
                }`}
              >
                Đăng ký tài khoản
              </button>
            </div>

            <form
              key={`form-${mode}`}
              onSubmit={handleSubmit}
              className={`space-y-4 ${
                mode === 'REGISTER'
                  ? 'animate-slide-from-right'
                  : 'animate-slide-from-left'
              }`}
            >
              {mode === 'REGISTER' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-finguard-ink">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Minh Anh"
                    className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-finguard-ink">
                  Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-finguard-ink">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={
                      mode === 'LOGIN' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 pr-10 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-finguard-muted hover:text-finguard-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'REGISTER' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-finguard-ink">
                      Thu nhập tháng (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={1000000}
                      step={500000}
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(e.target.value)}
                      className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-finguard-ink">
                      Ngưỡng cảnh báo / lần (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={100000}
                      step={100000}
                      value={safeLimit}
                      onChange={(e) => setSafeLimit(e.target.value)}
                      className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="animate-pop-in rounded-xl bg-finguard-alertWash border border-finguard-alert/30 px-3.5 py-2.5 text-xs text-finguard-alert">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || demoLoading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {mode === 'LOGIN' ? (
                  <LogIn className="w-4 h-4" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>
                  {loading
                    ? 'Đang xử lý...'
                    : mode === 'LOGIN'
                    ? 'Đăng nhập'
                    : 'Tạo tài khoản & Bắt đầu'}
                </span>
              </button>
            </form>

            {/* Demo Account Card (Real DB Account) */}
            <div className="pt-2 space-y-3">
              <div className="relative flex items-center justify-center">
                <div className="border-t border-finguard-border w-full" />
                <span className="bg-finguard-paper px-3 text-[11px] text-finguard-muted whitespace-nowrap">
                  Hoặc dùng tài khoản Demo có sẵn
                </span>
                <div className="border-t border-finguard-border w-full" />
              </div>

              <div className="rounded-2xl bg-finguard-canvas border border-finguard-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-finguard-ink flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-finguard-plum" />
                      <span>Tài khoản trải nghiệm đầy đủ dữ liệu</span>
                    </div>
                    <div className="text-[11px] text-finguard-muted font-mono">
                      demo@finguard.vn · Demo@123456
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleFillDemo}
                    className="text-[11px] font-semibold text-finguard-plum hover:underline"
                  >
                    Điền sẵn
                  </button>
                </div>

                <button
                  type="button"
                  disabled={loading || demoLoading}
                  onClick={() => void handleDemoLogin()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-finguard-paper hover:bg-finguard-plumWash border border-finguard-border hover:border-finguard-plum/40 text-finguard-ink hover:text-finguard-plum text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  <span>
                    {demoLoading
                      ? 'Đang mở phiên Demo...'
                      : 'Vào ngay bằng tài khoản Demo'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
