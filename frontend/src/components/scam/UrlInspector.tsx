'use client';

import React from 'react';
import { Globe, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import type { UrlAnalysis } from '@/types/finguard';

interface UrlInspectorProps {
  urlAnalysis: UrlAnalysis | null;
  checklist: string[];
}

export function UrlInspector({ urlAnalysis, checklist }: UrlInspectorProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* URL Threat Intelligence Box */}
      <div className="rounded-xl border border-finguard-border bg-finguard-paper p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <Globe className="w-4 h-4 text-finguard-plum" />
            <span>Kiểm định đường dẫn (URL Inspector)</span>
          </div>
          {urlAnalysis && (
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                urlAnalysis.is_phishing
                  ? 'bg-finguard-alertWash text-finguard-alert'
                  : 'bg-finguard-safeWash text-finguard-safe'
              }`}
            >
              {urlAnalysis.is_phishing ? 'Giả mạo (Phishing)' : 'Tên miền sạch'}
            </span>
          )}
        </div>

        {urlAnalysis ? (
          <div className="space-y-2.5">
            <div className="px-3 py-2 rounded-lg bg-finguard-canvas border border-finguard-border text-xs text-finguard-ink break-all font-medium">
              {urlAnalysis.url}
            </div>
            <div className="flex items-center gap-2 text-xs text-finguard-muted tabular-nums">
              <Clock className="w-3.5 h-3.5 text-finguard-warn shrink-0" />
              <span>
                Tuổi tên miền:{' '}
                <strong className="text-finguard-ink">
                  {urlAnalysis.domain_age_days} ngày
                </strong>{' '}
                (tên miền mới lập rất dễ là bẫy lừa đảo)
              </span>
            </div>
            <div className="flex items-start gap-2 p-3 rounded-lg bg-finguard-alertWash/70 border border-finguard-alert/20 text-xs text-finguard-ink leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-finguard-alert shrink-0 mt-0.5" />
              <span>{urlAnalysis.warning}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-finguard-muted leading-relaxed">
            Không tìm thấy đường dẫn web bên ngoài trong nội dung này. Nếu người gửi nhắn thêm liên kết ở tin tiếp theo, hãy dán trực tiếp vào mục Kiểm tra URL.
          </p>
        )}
      </div>

      {/* Actionable Checklist */}
      <div className="rounded-xl border border-finguard-safe/25 bg-finguard-safeWash/50 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-finguard-safe">
          <CheckCircle2 className="w-4 h-4" />
          <span>Các bước bảo vệ ngay lúc này</span>
        </div>
        <ul className="space-y-2">
          {checklist.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-xs text-finguard-ink leading-relaxed"
            >
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-finguard-safe/15 text-finguard-safe font-semibold text-[11px] shrink-0 mt-0.5 tabular-nums">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
