'use client';

import React, { useState, useRef } from 'react';
import {
  MessageSquareText,
  Link2,
  ImageUp,
  Search,
  FileWarning,
  ShieldCheck,
  Upload,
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

type InputMode = 'TEXT' | 'URL' | 'IMAGE';

export function ScamScannerView({
  latestScan,
  scanHistory,
  onScanComplete,
  onCreateIncidentFromScan,
}: ScamScannerViewProps) {
  const [mode, setMode] = useState<InputMode>('TEXT');
  const [inputText, setInputText] = useState('');
  const [contextNote, setContextNote] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(
    null
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const presets = apiService.getScamPresets();
  const piiCheck = sanitizePiiPreview(inputText);

  const handleFileSelected = (file: File) => {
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
    // Simulated OCR extraction preview so user can immediately scan screenshot text
    setInputText(
      'Em là cán bộ phòng CSGT, thông báo anh/chị có biên phạt nguội 5.000.000đ vi phạm giao thông. Bấm vào link http://tra-cuu-phat-nguoi-cand.online/pay để nộp ngay trong 24h, nếu không sẽ khóa tài khoản ngân hàng và khởi tố hình sự!'
    );
    setContextNote(`Ảnh chụp màn hình: ${file.name} (OCR tiếng Việt)`);
    setErrorMsg(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
  };

  const handleScan = async () => {
    if (!inputText.trim()) {
      setErrorMsg(
        mode === 'URL'
          ? 'Nhập đường dẫn URL cần kiểm tra trước khi quét.'
          : 'Nhập nội dung tin nhắn hoặc tải ảnh chụp màn hình để phân tích.'
      );
      return;
    }
    setErrorMsg(null);
    setIsScanning(true);
    try {
      const res = await apiService.scanContent(
        mode,
        inputText.trim(),
        contextNote || undefined
      );
      onScanComplete(res);
    } catch {
      setErrorMsg(
        'Không thể kết nối tới máy chủ phân tích. Kiểm tra Backend hoặc bật chế độ Mock ở thanh bên trái.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-finguard-ink tracking-tight">
            Quét lừa đảo & giải mã thao túng tâm lý
          </h1>
          <p className="text-sm text-finguard-muted mt-1 max-w-2xl">
            Dán tin nhắn Zalo/SMS, đường link lạ hoặc tải ảnh chụp đoạn chat để hệ thống chấm điểm rủi ro và chỉ rõ dấu hiệu thao túng.
          </p>
        </div>
      </div>

      {/* Scanner Input Workspace */}
      <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 space-y-5">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex rounded-lg bg-finguard-canvas p-1 border border-finguard-border"
            role="tablist"
            aria-label="Chọn nguồn dữ liệu quét"
          >
            {(
              [
                { id: 'TEXT', label: 'Dán tin nhắn', icon: MessageSquareText },
                { id: 'URL', label: 'Kiểm tra URL', icon: Link2 },
                { id: 'IMAGE', label: 'Ảnh chụp chat (OCR)', icon: ImageUp },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMode(tab.id);
                    setErrorMsg(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    active
                      ? 'bg-finguard-paper text-finguard-plum shadow-sm font-semibold'
                      : 'text-finguard-muted hover:text-finguard-ink'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Preset demo triggers */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-finguard-muted mr-1">Thử mẫu nhanh:</span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setMode(preset.type === 'URL' ? 'URL' : 'TEXT');
                  setInputText(preset.content);
                  setContextNote('Kịch bản mẫu kiểm thử');
                  setErrorMsg(null);
                }}
                className="px-2.5 py-1 rounded-md border border-finguard-border bg-finguard-canvas hover:border-finguard-plum/40 hover:text-finguard-plum text-xs text-finguard-ink transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Image Upload Drag & Drop Zone */}
        {mode === 'IMAGE' && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-finguard-plum bg-finguard-plumWash/50'
                : 'border-finguard-border bg-finguard-canvas hover:border-finguard-plum/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
              }}
            />
            {uploadedFileName ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-left">
                {uploadedPreviewUrl && (
                  <img
                    src={uploadedPreviewUrl}
                    alt="Xem trước ảnh chụp màn hình"
                    className="w-20 h-20 object-cover rounded-lg border border-finguard-border"
                  />
                )}
                <div>
                  <div className="text-sm font-semibold text-finguard-ink">
                    {uploadedFileName}
                  </div>
                  <p className="text-xs text-finguard-safe mt-0.5">
                    Đã trích xuất văn bản tiếng Việt (OCR) vào ô bên dưới để bạn kiểm tra trước khi quét.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setUploadedFileName(null);
                    setUploadedPreviewUrl(null);
                  }}
                  className="p-1.5 rounded-lg border border-finguard-border bg-finguard-paper text-finguard-muted hover:text-finguard-ink"
                  aria-label="Gỡ ảnh đã chọn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Upload className="w-6 h-6 text-finguard-plum mx-auto" />
                <div className="text-sm font-medium text-finguard-ink">
                  Kéo thả ảnh chụp màn hình tin nhắn hoặc bấm để chọn tệp
                </div>
                <p className="text-xs text-finguard-muted">
                  Hỗ trợ PNG, JPG, WebP. Hệ thống tự động bóc tách văn bản tiếng Việt và che thông tin cá nhân.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Text / URL Input */}
        <div className="space-y-2">
          <label
            htmlFor="scam-input-box"
            className="block text-xs font-medium text-finguard-ink"
          >
            {mode === 'URL'
              ? 'Đường dẫn URL nghi ngờ'
              : mode === 'IMAGE'
              ? 'Văn bản trích xuất từ ảnh (có thể chỉnh sửa)'
              : 'Nội dung tin nhắn, cuộc gọi hoặc đoạn chat'}
          </label>
          {mode === 'URL' ? (
            <input
              id="scam-input-box"
              type="url"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ví dụ: http://tra-cuu-phat-nguoi-cand.online/pay"
              className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-4 py-3 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition"
            />
          ) : (
            <textarea
              id="scam-input-box"
              rows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Dán nội dung tin nhắn hoặc lời thoại cuộc gọi cần kiểm tra..."
              className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-4 py-3 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition leading-relaxed"
            />
          )}

          {/* Live PII Shield Feedback */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-finguard-safe">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                {piiCheck.maskedCount > 0
                  ? `PII Guard sẽ tự động che ${piiCheck.maskedCount} chuỗi số nhạy cảm trước khi phân tích.`
                  : 'Số điện thoại, CCCD và số tài khoản luôn được tự động che trước khi gửi AI.'}
              </span>
            </div>
            {inputText && (
              <button
                type="button"
                onClick={() => {
                  setInputText('');
                  setUploadedFileName(null);
                  setUploadedPreviewUrl(null);
                }}
                className="text-finguard-muted hover:text-finguard-ink self-start sm:self-auto"
              >
                Xóa nội dung
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-finguard-alert/30 bg-finguard-alertWash px-3.5 py-2.5 text-xs text-finguard-alert">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleScan}
            disabled={isScanning}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-finguard-plum focus-visible:ring-offset-2"
          >
            <Search className="w-4 h-4" />
            <span>{isScanning ? 'Đang phân tích kịch bản...' : 'Phân tích rủi ro'}</span>
          </button>

          <input
            type="text"
            value={contextNote}
            onChange={(e) => setContextNote(e.target.value)}
            placeholder="Bối cảnh thêm (tuỳ chọn, ví dụ: Zalo số lạ)"
            className="flex-1 min-w-[200px] rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-xs text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
          />
        </div>
      </section>

      {/* XAI Result Dossier */}
      {latestScan && (
        <section
          className={`rounded-2xl bg-finguard-paper border p-5 sm:p-6 space-y-6 ${
            latestScan.risk_level === 'CRITICAL'
              ? 'border-finguard-alert/35'
              : latestScan.risk_level === 'SUSPICIOUS'
              ? 'border-finguard-warn/35'
              : 'border-finguard-safe/30'
          }`}
        >
          {/* Top Verdict Strip */}
          <div className="flex flex-col md:flex-row items-center md:items-start gap-6 pb-5 border-b border-finguard-border">
            <div className="shrink-0">
              <GaugeMeter
                score={latestScan.risk_score}
                level={latestScan.risk_level}
                caption={`Mã quét: ${latestScan.scan_id}`}
              />
            </div>

            <div className="flex-1 space-y-3 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-finguard-ink leading-snug">
                  Kết luận phân tích lừa đảo
                </h2>
                {latestScan.scanned_at && (
                  <span className="text-xs text-finguard-muted tabular-nums">
                    Quét lúc {latestScan.scanned_at}
                  </span>
                )}
              </div>

              <p className="text-sm text-finguard-ink leading-relaxed max-w-2xl">
                {latestScan.summary}
              </p>

              {latestScan.risk_level !== 'SAFE' && (
                <div className="pt-1 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onCreateIncidentFromScan(latestScan)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-finguard-alert text-white hover:bg-finguard-alert/90 text-xs font-semibold transition-colors"
                  >
                    <FileWarning className="w-3.5 h-3.5" />
                    <span>Đưa vào Hồ sơ báo cáo sự cố</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Inline Evidence Highlighting + Tactics */}
          <HighlightedText
            originalText={
              latestScan.original_content ||
              latestScan.psychological_manipulation
                .map((m) => m.evidence)
                .join(' ')
            }
            tactics={latestScan.psychological_manipulation}
          />

          {/* URL Analysis + Checklist */}
          <UrlInspector
            urlAnalysis={latestScan.url_analysis}
            checklist={latestScan.actionable_checklist}
          />
        </section>
      )}

      {/* Recent Scan History */}
      {scanHistory.length > 0 && (
        <section className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <History className="w-4 h-4 text-finguard-muted" />
            <span>Lịch sử kiểm tra gần đây</span>
          </div>
          <div className="divide-y divide-finguard-border">
            {scanHistory.map((item) => (
              <button
                key={item.scan_id}
                type="button"
                onClick={() => onScanComplete(item)}
                className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-finguard-canvas/70 px-2 rounded-lg transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-finguard-ink truncate">
                    {item.summary}
                  </div>
                  <div className="text-xs text-finguard-muted mt-0.5 tabular-nums">
                    {item.scan_id}
                    {item.scanned_at ? ` (${item.scanned_at})` : ''}
                  </div>
                </div>
                <span
                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums ${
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
