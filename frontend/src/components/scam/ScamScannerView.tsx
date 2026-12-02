'use client';

import React, { useState, useRef } from 'react';
import {
  Search,
  FileWarning,
  ShieldCheck,
  ImageUp,
  ClipboardPaste,
  X,
  History,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { sanitizePiiPreview } from '@/lib/format';
import { GaugeMeter } from './GaugeMeter';
import { HighlightedText } from './HighlightedText';
import { UrlInspector } from './UrlInspector';
import type { ScamScanResult } from '@/types/finguard';

interface ScamScannerViewProps {
  latestScan: ScamScanResult | null;
  scanHistory: ScamScanResult[];
  onScanComplete: (result: ScamScanResult) => void;
  onCreateIncidentFromScan: (scan: ScamScanResult) => void;
}

const URL_ONLY_RE = /^https?:\/\/\S+$/i;

export function ScamScannerView({
  latestScan,
  scanHistory,
  onScanComplete,
  onCreateIncidentFromScan,
}: ScamScannerViewProps) {
  const [inputText, setInputText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(
    null
  );
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const presets = apiService.getScamPresets();
  const piiCheck = sanitizePiiPreview(inputText);

  const runScan = async (
    rawContent: string,
    forcedType?: 'TEXT' | 'URL' | 'IMAGE',
    context?: string
  ) => {
    const trimmed = rawContent.trim();
    if (!trimmed) {
      setErrorMsg('Hãy dán tin nhắn, đường link lạ hoặc chọn ảnh chụp để kiểm tra.');
      return;
    }
    const inferredType: 'TEXT' | 'URL' | 'IMAGE' =
      forcedType || (URL_ONLY_RE.test(trimmed) ? 'URL' : 'TEXT');

    setErrorMsg(null);
    setIsScanning(true);
    try {
      const res = await apiService.scanContent(inferredType, trimmed, context);
      onScanComplete(res);
    } catch {
      setErrorMsg(
        'Tạm thời chưa thể kết nối hệ thống kiểm tra. Vui lòng thử lại sau ít phút.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handlePasteAndScan = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        setInputText(clip.trim());
        await runScan(clip.trim());
      } else {
        setErrorMsg('Bộ nhớ tạm đang trống. Bạn hãy sao chép tin nhắn rồi bấm lại.');
      }
    } catch {
      setErrorMsg('Trình duyệt chưa cấp quyền dán nhanh — bạn có thể bấm Ctrl+V vào ô bên trên.');
    }
  };

  const handleFileSelected = async (file: File) => {
    setUploadedFileName(file.name);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadedPreviewUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setUploadedPreviewUrl(null);
    }

    setErrorMsg(null);
    setIsScanning(true);
    try {
      const res = await apiService.scanImage(
        file,
        `Tệp người dùng tải lên: ${file.name}`
      );
      if (res.original_content) {
        setInputText(res.original_content);
      }
      onScanComplete(res);
    } catch {
      setErrorMsg(
        'Chưa thể đọc tệp này lúc này. Hỗ trợ Ảnh, PDF, Word, Excel, PowerPoint, Markdown, Văn bản (tối đa 15MB).'
      );
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
          Kiểm tra tin nhắn & đường link lừa đảo
        </h1>
        <p className="text-xs sm:text-sm text-finguard-muted mt-0.5">
          Dán trực tiếp tin nhắn, đường link hoặc tải ảnh chụp — hệ thống tự nhận diện và cảnh báo ngay.
        </p>
      </div>

      {/* Single Unified Smart Input Box (hỗ trợ kéo thả mọi tệp) */}
      <section
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFileSelected(f);
        }}
        className="rounded-2xl bg-finguard-paper border border-finguard-border p-4 sm:p-5 space-y-3.5"
      >
        <div className="relative">
          <textarea
            id="scam-input-box"
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void runScan(inputText);
              }
            }}
            placeholder="Dán tin nhắn Zalo/SMS hoặc đường link nghi ngờ vào đây..."
            className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-4 py-3 pr-10 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition leading-relaxed"
          />
          {inputText && (
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setUploadedFileName(null);
                setUploadedPreviewUrl(null);
                setErrorMsg(null);
              }}
              className="absolute top-2.5 right-2.5 p-1 rounded-md text-finguard-muted hover:text-finguard-ink hover:bg-finguard-paper"
              aria-label="Xóa nội dung"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Optional Uploaded Screenshot Pill */}
        {uploadedFileName && (
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-finguard-canvas border border-finguard-border text-xs">
            {uploadedPreviewUrl && (
              <img
                src={uploadedPreviewUrl}
                alt="Ảnh đã tải"
                className="w-9 h-9 object-cover rounded-md border border-finguard-border shrink-0"
              />
            )}
            <span className="font-medium text-finguard-ink truncate">
              Đã đọc ảnh: {uploadedFileName}
            </span>
          </div>
        )}

        {/* Primary Action Row (1-click paste, 1-click upload, 1-click scan) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void runScan(inputText)}
              disabled={isScanning}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              <span>{isScanning ? 'Đang kiểm tra...' : 'Kiểm tra ngay'}</span>
            </button>

            <button
              type="button"
              onClick={handlePasteAndScan}
              disabled={isScanning}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-plumWash hover:text-finguard-plum text-xs font-medium text-finguard-ink transition-colors"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Dán & quét</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.pptx,.ppt,.md,.markdown,.txt,.rtf,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileSelected(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-plumWash hover:text-finguard-plum text-xs font-medium text-finguard-ink transition-colors"
            >
              <ImageUp className="w-3.5 h-3.5" />
              <span>Quét ảnh / tệp</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-finguard-safe">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              {piiCheck.maskedCount > 0
                ? `Tự động che ${piiCheck.maskedCount} số nhạy cảm`
                : 'Tự động che SĐT, CCCD & STK'}
            </span>
          </div>
        </div>

        {/* 1-Click Quick Samples (Auto-scan immediately!) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-finguard-border">
          <span className="text-[11px] text-finguard-muted mr-1">Thử 1 chạm:</span>
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isScanning}
              onClick={() => {
                setInputText(preset.content);
                setUploadedFileName(null);
                setUploadedPreviewUrl(null);
                void runScan(
                  preset.content,
                  preset.type === 'URL' ? 'URL' : 'TEXT',
                  preset.label
                );
              }}
              className="px-2.5 py-1 rounded-full border border-finguard-border bg-finguard-canvas hover:border-finguard-plum/40 hover:text-finguard-plum text-xs text-finguard-ink transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-finguard-alert/30 bg-finguard-alertWash px-3.5 py-2 text-xs text-finguard-alert">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Clean Verdict Card */}
      {latestScan && (
        <section
          className={`rounded-2xl bg-finguard-paper border p-5 space-y-5 ${
            latestScan.risk_level === 'CRITICAL'
              ? 'border-finguard-alert/35'
              : latestScan.risk_level === 'SUSPICIOUS'
              ? 'border-finguard-warn/35'
              : 'border-finguard-safe/30'
          }`}
        >
          <div className="flex flex-col md:flex-row items-center md:items-start gap-5 pb-4 border-b border-finguard-border">
            <div className="shrink-0">
              <GaugeMeter
                score={latestScan.risk_score}
                level={latestScan.risk_level}
                size="sm"
              />
            </div>

            <div className="flex-1 space-y-2.5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-finguard-ink">
                  {latestScan.risk_level === 'CRITICAL'
                    ? 'Cảnh báo lừa đảo nguy hiểm'
                    : latestScan.risk_level === 'SUSPICIOUS'
                    ? 'Có dấu hiệu đáng ngờ — cần xác minh'
                    : 'Nội dung có vẻ an toàn'}
                </h2>
                {latestScan.scanned_at && (
                  <span className="text-xs text-finguard-muted tabular-nums">
                    Lúc {latestScan.scanned_at}
                  </span>
                )}
              </div>

              <p className="text-sm text-finguard-ink leading-relaxed max-w-2xl">
                {latestScan.summary}
              </p>

              {latestScan.risk_level !== 'SAFE' && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => onCreateIncidentFromScan(latestScan)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-finguard-alert text-white hover:bg-finguard-alert/90 text-xs font-semibold transition-colors"
                  >
                    <FileWarning className="w-3.5 h-3.5" />
                    <span>Lập đơn trình báo ngay</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <HighlightedText
            originalText={
              latestScan.original_content ||
              latestScan.psychological_manipulation
                .map((m) => m.evidence)
                .join(' ')
            }
            tactics={latestScan.psychological_manipulation}
          />

          <UrlInspector
            urlAnalysis={latestScan.url_analysis}
            checklist={latestScan.actionable_checklist}
          />
        </section>
      )}

      {/* Compact Recent History */}
      {scanHistory.length > 1 && (
        <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-finguard-muted">
            <History className="w-3.5 h-3.5" />
            <span>Đã kiểm tra gần đây</span>
          </div>
          <div className="divide-y divide-finguard-border">
            {scanHistory.map((item) => (
              <button
                key={item.scan_id}
                type="button"
                onClick={() => onScanComplete(item)}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-finguard-canvas/70 px-2 rounded-lg transition-colors"
              >
                <span className="text-xs font-medium text-finguard-ink truncate">
                  {item.summary}
                </span>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    item.risk_level === 'CRITICAL'
                      ? 'bg-finguard-alertWash text-finguard-alert'
                      : item.risk_level === 'SUSPICIOUS'
                      ? 'bg-finguard-warnWash text-finguard-warn'
                      : 'bg-finguard-safeWash text-finguard-safe'
                  }`}
                >
                  {item.risk_score}/100
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
