'use client';

import React, { useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Trash2,
  ClipboardList,
  SlidersHorizontal,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  SENSITIVE_FIELD_GROUPS,
  useSensitiveFields,
} from './SensitiveFieldContext';
import type { AuditLogItem } from '@/types/finguard';

interface PrivacySecurityViewProps {
  auditLogs: AuditLogItem[];
  onWipeAllData: () => void;
}

const ACTION_LABELS: Record<AuditLogItem['action'], string> = {
  PII_MASK: 'Che thông tin',
  SCAN: 'Quét rủi ro',
  EXPORT: 'Xuất hồ sơ',
  LOGIN: 'Đăng nhập',
  DATA_DELETE: 'Xóa dữ liệu',
};

export function PrivacySecurityView({
  auditLogs,
  onWipeAllData,
}: PrivacySecurityViewProps) {
  const { globalMask, isFieldMasked, toggleField, setAllMasked } =
    useSensitiveFields();

  const [shareAnonScam, setShareAnonScam] = useState(true);
  const [privateDocMode, setPrivateDocMode] = useState(true);
  const [showGranular, setShowGranular] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-finguard-ink tracking-tight">
          Quyền riêng tư & bảo mật tài khoản
        </h1>
        <p className="text-sm text-finguard-muted mt-1 max-w-2xl">
          Chủ động ẩn hoặc hiện từng thông tin tài chính trên màn hình và quản lý dữ liệu cá nhân của bạn bất cứ lúc nào.
        </p>
      </div>

      {/* Privacy Controls + Assurance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <Lock className="w-4 h-4 text-finguard-plum" />
            <span>Thiết lập bảo vệ thông tin cá nhân</span>
          </div>

          <div className="divide-y divide-finguard-border">
            {/* Master Toggle: UI Masking */}
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-finguard-ink flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-finguard-muted" />
                  <span>Ẩn toàn bộ thông tin nhạy cảm trên màn hình</span>
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Che nhanh số dư, số tài khoản và số tiền khi sử dụng nơi công cộng, hoặc bật/tắt riêng từng mục bên dưới.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={globalMask}
                onClick={() => setAllMasked(!globalMask)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  globalMask ? 'bg-finguard-plum' : 'bg-finguard-border'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    globalMask ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 2: Community threat sharing */}
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-finguard-ink">
                  Cảnh báo cộng đồng ẩn danh
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Chỉ chia sẻ tên miền độc hại đã loại bỏ hoàn toàn tên, số điện thoại và nội dung riêng tư để giúp người khác phòng tránh.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={shareAnonScam}
                onClick={() => setShareAnonScam((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  shareAnonScam ? 'bg-finguard-plum' : 'bg-finguard-border'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    shareAnonScam ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 3: Private Document Processing */}
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-finguard-ink">
                  Xử lý riêng tư hợp đồng tải lên
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Tài liệu bạn gửi chỉ được đọc trong phiên làm việc này, không lưu chung và không dùng để huấn luyện cho người khác.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={privateDocMode}
                onClick={() => setPrivateDocMode((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  privateDocMode ? 'bg-finguard-safe' : 'bg-finguard-border'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    privateDocMode ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Consumer-friendly Privacy Assurance Card */}
        <section className="lg:col-span-5 rounded-2xl bg-finguard-paper border border-finguard-border p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
                <ShieldCheck className="w-4 h-4 text-finguard-safe" />
                <span>Lớp bảo vệ dữ liệu tự động</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-finguard-safeWash text-finguard-safe text-[11px] font-semibold">
                Đang bật
              </span>
            </div>

            <p className="text-xs text-finguard-muted leading-relaxed">
              Mọi tin nhắn hoặc hợp đồng bạn gửi kiểm tra đều tự động được ẩn các thông tin định danh cá nhân trước khi phân tích.
            </p>

            <ul className="space-y-2.5 pt-1 text-xs text-finguard-ink">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-finguard-safe shrink-0 mt-0.5" />
                <span>Tự động che số điện thoại, số CCCD, mã OTP và số tài khoản ngân hàng.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-finguard-safe shrink-0 mt-0.5" />
                <span>Không lưu mật khẩu hay mã xác thực giao dịch của bạn.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-finguard-safe shrink-0 mt-0.5" />
                <span>Bạn toàn quyền xóa toàn bộ lịch sử kiểm tra và tài liệu chỉ bằng một chạm.</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl bg-finguard-safeWash/60 border border-finguard-safe/20 px-3.5 py-2.5 text-xs text-finguard-safe font-medium">
            Tuân thủ nguyên tắc bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP.
          </div>
        </section>
      </div>

      {/* Collapsible Granular Per-Item Visibility Controls */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowGranular((v) => !v)}
            className="flex items-center gap-2 text-left text-sm font-semibold text-finguard-ink hover:text-finguard-plum transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4 text-finguard-plum" />
            <span>Tùy chỉnh ẩn / hiện từng mục ({SENSITIVE_FIELD_GROUPS.length})</span>
            {showGranular ? (
              <ChevronUp className="w-4 h-4 text-finguard-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-finguard-muted" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAllMasked(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-plumWash hover:text-finguard-plum text-xs font-medium text-finguard-ink transition-colors"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Ẩn tất cả</span>
            </button>
            <button
              type="button"
              onClick={() => setAllMasked(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-safeWash hover:text-finguard-safe text-xs font-medium text-finguard-ink transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Hiện tất cả</span>
            </button>
          </div>
        </div>

        {showGranular && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {SENSITIVE_FIELD_GROUPS.map((field) => {
              const masked = isFieldMasked(field.id, field.defaultMasked);
              return (
                <div
                  key={field.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-finguard-border bg-finguard-canvas/60"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-finguard-ink">
                      {field.label}
                    </div>
                    <p className="text-xs text-finguard-muted mt-0.5 leading-snug">
                      {field.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-semibold ${
                        masked ? 'text-finguard-plum' : 'text-finguard-safe'
                      }`}
                    >
                      {masked ? 'Đang ẩn' : 'Đang hiện'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={masked}
                      aria-label={`Ẩn hoặc hiện ${field.label}`}
                      onClick={() =>
                        toggleField(field.id, field.defaultMasked, field.label)
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        masked ? 'bg-finguard-plum' : 'bg-finguard-border'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          masked ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Security Activity */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border overflow-hidden">
        <div className="px-5 py-4 border-b border-finguard-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <ClipboardList className="w-4 h-4 text-finguard-muted" />
            <span>Hoạt động bảo mật gần đây</span>
          </div>
          <span className="text-xs text-finguard-muted tabular-nums">
            {auditLogs.length} hoạt động
          </span>
        </div>

        <div className="divide-y divide-finguard-border">
          {auditLogs.slice(0, 8).map((log) => (
            <div
              key={log.id}
              className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded bg-finguard-canvas border border-finguard-border font-medium text-finguard-ink shrink-0">
                  {ACTION_LABELS[log.action] || log.action}
                </span>
                <span className="text-finguard-ink truncate">{log.detail}</span>
              </div>
              <div className="text-finguard-muted tabular-nums shrink-0">
                {log.created_at}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Danger Zone: Wipe My Data */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-alert/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-finguard-alert">
            Xóa toàn bộ dữ liệu cá nhân của tôi
          </h2>
          <p className="text-xs text-finguard-muted mt-1 max-w-xl leading-relaxed">
            Xóa sạch lịch sử kiểm tra tin nhắn, hợp đồng đã tải lên và các hồ sơ sự cố đã tạo khỏi phiên làm việc của bạn.
          </p>
        </div>

        {!confirmWipe ? (
          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-finguard-alert text-finguard-alert hover:bg-finguard-alertWash text-xs font-semibold transition-colors shrink-0 self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa toàn bộ dữ liệu</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onWipeAllData();
                setConfirmWipe(false);
              }}
              className="px-3.5 py-2 rounded-lg bg-finguard-alert text-white hover:bg-finguard-alert/90 text-xs font-semibold"
            >
              Xác nhận xóa ngay
            </button>
            <button
              type="button"
              onClick={() => setConfirmWipe(false)}
              className="px-3 py-2 rounded-lg border border-finguard-border text-xs text-finguard-ink hover:bg-finguard-canvas"
            >
              Hủy
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
