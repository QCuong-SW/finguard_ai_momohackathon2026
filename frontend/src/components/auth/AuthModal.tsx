'use client';

import React, { useState } from 'react';
import { ShieldCheck, X, LogIn, UserPlus, Sparkles } from 'lucide-react';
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
          ? await apiService.login(email, password)
          : await apiService.register({ email, password, full_name: fullName || undefined });
      onAuthSuccess(res.user);
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(
        Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'Không thể xác thực lúc này. Vui lòng kiểm tra lại thông tin.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiService.demoLogin();
      onAuthSuccess(res.user);
      onClose();
    } catch {
      setError('Không kết nối được máy chủ để tạo phiên trải nghiệm.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-finguard-paper border border-finguard-border shadow-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-finguard-plum text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-finguard-ink">
                {mode === 'LOGIN' ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mới'}
              </h2>
              <p className="text-xs text-finguard-muted">
                Dữ liệu tài chính & lịch sử quét được tách riêng theo tài khoản của bạn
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

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-finguard-canvas border border-finguard-border">
          <button
            type="button"
            onClick={() => {
              setMode('LOGIN');
              setError(null);
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'LOGIN'
                ? 'bg-finguard-paper text-finguard-plum shadow-sm'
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
            className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'REGISTER'
                ? 'bg-finguard-paper text-finguard-plum shadow-sm'
                : 'text-finguard-muted hover:text-finguard-ink'
            }`}
          >
            Đăng ký
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'REGISTER' && (
            <div>
              <label className="block text-xs font-medium text-finguard-ink mb-1">Họ và tên</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="VD: Nguyễn Văn An"
                className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2 text-sm text-finguard-ink focus:outline-none focus:border-finguard-plum"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-finguard-ink mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@email.com"
              className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2 text-sm text-finguard-ink focus:outline-none focus:border-finguard-plum"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-finguard-ink mb-1">Mật khẩu</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3.5 py-2 text-sm text-finguard-ink focus:outline-none focus:border-finguard-plum"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-finguard-alertWash border border-finguard-alert/30 px-3 py-2 text-xs text-finguard-alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {mode === 'LOGIN' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>
              {loading
                ? 'Đang xử lý...'
                : mode === 'LOGIN'
                ? 'Đăng nhập ngay'
                : 'Tạo tài khoản'}
            </span>
          </button>
        </form>

        <div className="pt-2 border-t border-finguard-border">
          <button
            type="button"
            onClick={handleDemo}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-xl border border-finguard-border bg-finguard-canvas hover:bg-finguard-paper text-xs font-semibold text-finguard-ink transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-finguard-plum" />
            <span>Dùng thử nhanh bằng tài khoản trải nghiệm</span>
          </button>
        </div>
      </div>
    </div>
  );
}
