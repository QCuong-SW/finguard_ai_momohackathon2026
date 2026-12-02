'use client';

import React, { useState } from 'react';
import {
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Trash2,
  ClipboardList,
  Database,
  SlidersHorizontal,
} from 'lucide-react';
import { sanitizePiiPreview } from '@/lib/format';
import {
  SENSITIVE_FIELD_GROUPS,
  useSensitiveFields,
} from './SensitiveFieldContext';
import type { AuditLogItem } from '@/types/finguard';

interface PrivacySecurityViewProps {
  useMock: boolean;
  onToggleMock: () => void;
  auditLogs: AuditLogItem[];
  onWipeAllData: () => void;
}

export function PrivacySecurityView({
  useMock,
  onToggleMock,
  auditLogs,
  onWipeAllData,
}: PrivacySecurityViewProps) {
  const { globalMask, isFieldMasked, toggleField, setAllMasked } =
    useSensitiveFields();

  const [shareAnonScam, setShareAnonScam] = useState(true);
  const [strictRagIsolation, setStrictRagIsolation] = useState(true);
  const [piiTestText, setPiiTestText] = useState(
    'Tôi là Nguyễn Văn A, SĐT 0987654321, CCCD 079201009988, vừa chuyển tiền tới STK 1029384756.'
  );
  const [confirmWipe, setConfirmWipe] = useState(false);

  const sanitizedPreview = sanitizePiiPreview(piiTestText);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-finguard-ink tracking-tight">
          Quyền riêng tư, che dữ liệu PII & bảo mật
        </h1>
        <p className="text-sm text-finguard-muted mt-1 max-w-2xl">
          Kiểm soát từng thông tin nhạy cảm hiển thị trên màn hình, cơ chế tự động che số định danh trước khi gửi AI và quyền xóa sạch dữ liệu của bạn bất cứ lúc nào.
        </p>
      </div>

      {/* Privacy Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <Lock className="w-4 h-4 text-finguard-plum" />
            <span>Thiết lập bảo vệ dữ liệu cá nhân</span>
          </div>

          <div className="divide-y divide-finguard-border">
            {/* Master Toggle: UI Masking */}
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-finguard-ink flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-finguard-muted" />
                  <span>Ẩn toàn bộ thông tin nhạy cảm trên giao diện</span>
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Che nhanh toàn bộ số dư, tài khoản và số tiền (hoặc bật/tắt riêng từng mục ở danh sách bên dưới).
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
                  Chia sẻ mẫu đường link lừa đảo đã ẩn danh
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Chỉ gửi tên miền độc hại đã loại bỏ hoàn toàn tên và số điện thoại để cảnh báo cộng đồng.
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

            {/* Toggle 3: RAG Guardrail */}
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-finguard-ink">
                  Cô lập tài liệu RAG & chặn Prompt Injection
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Hợp đồng bạn tải lên chỉ được truy xuất trong phạm vi phiên làm việc của tài khoản này.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={strictRagIsolation}
                onClick={() => setStrictRagIsolation((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  strictRagIsolation ? 'bg-finguard-safe' : 'bg-finguard-border'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    strictRagIsolation ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 4: Mock vs Live Backend API */}
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-finguard-ink flex items-center gap-2">
                  <Database className="w-4 h-4 text-finguard-muted" />
                  <span>Chế độ dữ liệu Mock (Contract-First Demo)</span>
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  Tắt để kết nối trực tiếp tới Backend API tại{' '}
                  <span className="font-medium text-finguard-ink break-all">
                    {process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1'}
                  </span>
                  .
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={useMock}
                onClick={onToggleMock}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  useMock ? 'bg-finguard-plum' : 'bg-finguard-safe'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    useMock ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Live PII Sanitizer Demo */}
        <section className="lg:col-span-5 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
              <ShieldCheck className="w-4 h-4 text-finguard-safe" />
              <span>Kiểm thử bộ lọc PII Sanitizer</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-finguard-safeWash text-finguard-safe text-[11px] font-semibold tabular-nums">
              Đã che {sanitizedPreview.maskedCount} mục
            </span>
          </div>

          <p className="text-xs text-finguard-muted leading-relaxed">
            Nhập thử đoạn văn chứa SĐT, CCCD hoặc số tài khoản để xem chính xác nội dung sau khi qua bộ lọc bảo vệ trước khi gửi AI.
          </p>

          <textarea
            rows={4}
            value={piiTestText}
            onChange={(e) => setPiiTestText(e.target.value)}
            className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-3 py-2.5 text-xs text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
          />

          <div className="rounded-xl bg-finguard-safeWash/60 border border-finguard-safe/20 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-finguard-safe">
              Dữ liệu sau khi che (gửi tới mô hình AI):
            </div>
            <p className="text-xs text-finguard-ink leading-relaxed break-words">
              {sanitizedPreview.sanitized}
            </p>
          </div>
        </section>
      </div>

      {/* Granular Per-Item Visibility Controls */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
              <SlidersHorizontal className="w-4 h-4 text-finguard-plum" />
              <span>Kiểm soát ẩn / hiện từng loại thông tin</span>
            </div>
            <p className="text-xs text-finguard-muted mt-0.5">
              Bật để che thông tin đó (hiển thị dạng ••••), hoặc bấm trực tiếp biểu tượng mắt cạnh từng số liệu ở các màn hình khác.
            </p>
          </div>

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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
      </section>

      {/* Audit Logs */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border overflow-hidden">
        <div className="px-5 py-4 border-b border-finguard-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <ClipboardList className="w-4 h-4 text-finguard-muted" />
            <span>Nhật ký kiểm toán bảo mật (Audit Logs)</span>
          </div>
          <span className="text-xs text-finguard-muted tabular-nums">
            {auditLogs.length} sự kiện
          </span>
        </div>

        <div className="divide-y divide-finguard-border">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded bg-finguard-canvas border border-finguard-border font-semibold text-finguard-ink shrink-0">
                  {log.action}
                </span>
                <span className="text-finguard-ink truncate">{log.detail}</span>
              </div>
              <div className="text-finguard-muted tabular-nums shrink-0">
                IP {log.ip_address_masked} ({log.created_at})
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
            Thao tác này xóa sạch lịch sử quét tin nhắn, hợp đồng đã tải lên, hồ sơ sự cố tạm và nhật ký phiên làm việc trên thiết bị.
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
