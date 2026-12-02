'use client';

import React from 'react';
import {
  LayoutGrid,
  ShieldAlert,
  Activity,
  FileSearch,
  Scale,
  Lock,
  Eye,
  EyeOff,
  Bell,
  Database,
  ShieldCheck,
} from 'lucide-react';
import { useSensitiveFields } from '@/components/privacy/SensitiveFieldContext';
import type { ActiveTab, UserPersona } from '@/types/finguard';

interface AppShellProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  anomalyCount: number;
  useMock: boolean;
  onToggleMock: () => void;
  persona: UserPersona;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  mobilePrimary?: boolean;
}[] = [
  {
    id: 'OVERVIEW',
    label: 'Tổng quan',
    shortLabel: 'Trang chủ',
    icon: LayoutGrid,
    mobilePrimary: true,
  },
  {
    id: 'SCAM',
    label: 'Quét lừa đảo',
    shortLabel: 'Quét Scam',
    icon: ShieldAlert,
    mobilePrimary: true,
  },
  {
    id: 'FINANCE',
    label: 'Radar dòng tiền',
    shortLabel: 'Dòng tiền',
    icon: Activity,
    mobilePrimary: true,
  },
  {
    id: 'RAG',
    label: 'Hợp đồng & Kiến thức',
    shortLabel: 'Tài liệu',
    icon: FileSearch,
    mobilePrimary: true,
  },
  {
    id: 'ASSISTANT',
    label: 'Cố vấn & Hồ sơ sự cố',
    shortLabel: 'Cố vấn',
    icon: Scale,
    mobilePrimary: true,
  },
  {
    id: 'PRIVACY',
    label: 'Quyền riêng tư & Bảo mật',
    shortLabel: 'Bảo mật',
    icon: Lock,
    mobilePrimary: false,
  },
];

export function AppShell({
  activeTab,
  onTabChange,
  anomalyCount,
  useMock,
  onToggleMock,
  persona,
  children,
}: AppShellProps) {
  const { globalMask, hasCustomOverrides, setAllMasked } = useSensitiveFields();

  const headerMaskLabel = globalMask && !hasCustomOverrides
    ? 'Đang ẩn tất cả'
    : hasCustomOverrides
    ? 'Ẩn tùy chọn'
    : 'Ẩn tất cả';

  const handleHeaderMaskClick = () => {
    if (globalMask && !hasCustomOverrides) {
      setAllMasked(false);
    } else {
      setAllMasked(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-finguard-canvas">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-finguard-paper border-r border-finguard-border z-30">
        <div className="px-6 py-5 border-b border-finguard-border">
          <button
            type="button"
            onClick={() => onTabChange('OVERVIEW')}
            className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-finguard-plum rounded-lg"
          >
            <div className="w-9 h-9 rounded-xl bg-finguard-plum flex items-center justify-center text-white shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-base text-finguard-ink leading-tight tracking-tight">
                FinGuard AI
              </div>
              <div className="text-xs text-finguard-muted mt-0.5">
                Lá chắn tài chính số
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-finguard-plum ${
                  isActive
                    ? 'bg-finguard-plumWash text-finguard-plum font-semibold'
                    : 'text-finguard-muted hover:bg-finguard-canvas hover:text-finguard-ink'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-finguard-plum' : 'text-finguard-muted'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'FINANCE' && anomalyCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-finguard-alert text-white text-xs font-semibold tabular-nums">
                    {anomalyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Persona & Shield Summary Footer */}
        <div className="p-4 border-t border-finguard-border space-y-3">
          <div className="p-3 rounded-xl bg-finguard-canvas border border-finguard-border">
            <div className="flex items-center justify-between">
              <span className="text-xs text-finguard-muted">Hồ sơ tài chính</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-finguard-safe">
                <span className="w-1.5 h-1.5 rounded-full bg-finguard-safe" />
                Bảo vệ bật
              </span>
            </div>
            <div className="text-sm font-semibold text-finguard-ink mt-1">
              {persona.full_name}
            </div>
            <div className="text-xs text-finguard-muted mt-0.5">
              {persona.risk_label}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMock}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-finguard-border text-xs text-finguard-muted hover:text-finguard-ink hover:bg-finguard-canvas transition-colors"
            title="Chuyển đổi giữa dữ liệu Mock sẵn có và Backend API thật"
          >
            <span className="flex items-center gap-2">
              <Database className="w-3.5 h-3.5" />
              <span>Nguồn dữ liệu</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-medium ${
                useMock
                  ? 'bg-finguard-plumWash text-finguard-plum'
                  : 'bg-finguard-safeWash text-finguard-safe'
              }`}
            >
              {useMock ? 'Mock' : 'Live API'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Utility Header */}
        <header className="no-print sticky top-0 z-20 bg-finguard-paper/95 backdrop-blur border-b border-finguard-border px-4 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-8 h-8 rounded-lg bg-finguard-plum flex items-center justify-center text-white">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="font-bold text-base text-finguard-ink tracking-tight">
              FinGuard AI
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-sm text-finguard-muted">
            <span className="font-medium text-finguard-ink">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </span>
            <span className="text-finguard-border">/</span>
            <span className="text-xs">
              Bộ lọc che dữ liệu nhạy cảm (PII Guard) đang hoạt động
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleHeaderMaskClick}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-finguard-plum ${
                globalMask
                  ? 'bg-finguard-ink text-white border-finguard-ink'
                  : hasCustomOverrides
                  ? 'bg-finguard-plumWash text-finguard-plum border-finguard-plum/30'
                  : 'bg-finguard-paper text-finguard-ink border-finguard-border hover:bg-finguard-canvas'
              }`}
              aria-pressed={globalMask}
              title="Ẩn hoặc hiện nhanh toàn bộ thông tin nhạy cảm; có thể bấm biểu tượng mắt cạnh từng số để tùy chỉnh riêng"
            >
              {globalMask ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{headerMaskLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('FINANCE')}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-finguard-border bg-finguard-paper hover:bg-finguard-canvas text-xs font-medium text-finguard-ink transition-colors"
              aria-label="Xem cảnh báo bất thường"
            >
              <Bell className="w-3.5 h-3.5 text-finguard-alert" />
              <span className="hidden sm:inline tabular-nums">
                {anomalyCount} bất thường
              </span>
              {anomalyCount > 0 && (
                <span className="sm:hidden inline-flex items-center justify-center w-4 h-4 rounded-full bg-finguard-alert text-white text-[10px] font-semibold">
                  {anomalyCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange('PRIVACY')}
              className={`lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
                activeTab === 'PRIVACY'
                  ? 'bg-finguard-plumWash border-finguard-plum text-finguard-plum'
                  : 'border-finguard-border text-finguard-muted'
              }`}
              aria-label="Quyền riêng tư và bảo mật"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 w-full max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="no-print lg:hidden fixed bottom-0 inset-x-0 bg-finguard-paper border-t border-finguard-border z-30 px-1 py-1.5"
        aria-label="Điều hướng di động"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.filter((item) => item.mobilePrimary).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-finguard-plum bg-finguard-plumWash'
                    : 'text-finguard-muted'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5" />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
                {item.id === 'FINANCE' && anomalyCount > 0 && (
                  <span className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-finguard-alert" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
