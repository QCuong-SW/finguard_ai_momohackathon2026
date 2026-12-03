'use client';

import React, { useState } from 'react';
import { ShieldCheck, X, LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';
import { apiService } from '@/services/api';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess: (user: { id: string; email: string; full_name: string }) => void;
}

export function AuthModal({ open, onClose, onAuthSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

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
            });
      onAuthSuccess(res.user);
      onClose();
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="animate-pop-in w-full max-w-md rounded-2xl bg-finguard-paper border border-finguard-border shadow-xl p-6 space-y-5 overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-finguard-plum text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-finguard-ink">
                {mode === 'LOGIN' ? 'Chuyển tài khoản' : 'Tạo tài khoản mới'}
              </h2>
              <p className="text-xs text-finguard-muted">
                Dữ liệu tài chính &amp; lịch sử quét được tách riêng theo tài khoản
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-finguard-muted hover:text-finguard-ink hover:bg-finguard-canvas"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sliding Pill Tab Switcher */}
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
            className={`relative z-10 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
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
            className={`relative z-10 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'REGISTER'
                ? 'text-finguard-plum'
                : 'text-finguard-muted hover:text-finguard-ink'
            }`}
          >
            Đăng ký
          </button>
        </div>

        <form
          key={`modal-form-${mode}`}
          onSubmit={handleSubmit}
          className={`space-y-3 ${
            mode === 'REGISTER'
              ? 'animate-slide-from-right'
              : 'animate-slide-from-left'
          }`}
        >
          {mode === 'REGISTER' && (
            <div>
              <label className="block text-xs font-medium text-finguard-ink mb-1">
                Họ và tên
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Nguyễn Minh Anh"
                className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-finguard-ink mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@example.com"
              className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-finguard-ink mb-1">
              Mật khẩu
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2 pr-10 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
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

          {error && (
            <div className="animate-pop-in rounded-lg bg-finguard-alertWash border border-finguard-alert/30 px-3 py-2 text-xs text-finguard-alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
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
                : 'Tạo tài khoản'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
