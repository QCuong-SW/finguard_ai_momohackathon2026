'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  Search,
  FileWarning,
  ShieldCheck,
  ShieldAlert,
  ImageUp,
  ClipboardPaste,
  X,
  History,
  Send,
  Wallet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Ban,
  ChevronDown,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { formatVnd, sanitizePiiPreview } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import { GaugeMeter } from './GaugeMeter';
import { HighlightedText } from './HighlightedText';
import { UrlInspector } from './UrlInspector';
import { AiThinkingIndicator } from '@/components/common/AiThinkingIndicator';
import type {
  AdvisorDecisionResult,
  FinancialHealthData,
  ScamScanResult,
  UserPersona,
} from '@/types/finguard';

interface ScamScannerViewProps {
  latestScan: ScamScanResult | null;
  scanHistory: ScamScanResult[];
  financeData: FinancialHealthData;
  persona: UserPersona;
  onScanComplete: (result: ScamScanResult) => void;
  onCreateIncidentFromScan: (scan: ScamScanResult) => void;
  onConfirmTransfer: (payload: {
    amount: number;
    category: string;
    recipient: string;
  }) => Promise<void>;
}

const URL_ONLY_RE = /^https?:\/\/\S+$/i;

export function ScamScannerView({
  latestScan,
  scanHistory,
  financeData,
  persona,
  onScanComplete,
  onCreateIncidentFromScan,
  onConfirmTransfer,
}: ScamScannerViewProps) {
  const [mode, setMode] = useState<'TRANSFER' | 'QUICK_SCAN'>('TRANSFER');

  // Transfer Shield fields
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Chuyển khoản');
  const [inputText, setInputText] = useState('');

  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(
    null
  );
  const [isScanning, setIsScanning] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmingTx, setConfirmingTx] = useState(false);
  const [transferDone, setTransferDone] = useState(false);
  const [advisorVerdict, setAdvisorVerdict] =
    useState<AdvisorDecisionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const manualPinnedRef = useRef(false);
  const lastToggleAtRef = useRef(0);
  const detailsRef = useRef<HTMLDivElement>(null);
  const detailsInnerRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset to compact indicator whenever a brand-new scan finishes
  useEffect(() => {
    if (latestScan?.scan_id) {
      setDetailsExpanded(false);
      manualPinnedRef.current = false;
    }
  }, [latestScan?.scan_id]);

  // Measure content height cleanly so expansion uses smooth height + GPU opacity/transform without grid reflow jank
  useEffect(() => {
    const el = detailsInnerRef.current;
    if (!el) return;
    const updateHeight = () => setMeasuredHeight(el.scrollHeight);
    updateHeight();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [latestScan, advisorVerdict, scanHistory.length]);

  // Jitter-free wheel reveal/collapse with cooldown so scrolling never fights layout height
  useEffect(() => {
    if (!latestScan || isScanning) return;

    const onWheel = (e: WheelEvent) => {
      const now = Date.now();
      if (now - lastToggleAtRef.current < 420) return;

      if (e.deltaY > 12 && !detailsExpanded) {
        lastToggleAtRef.current = now;
        setDetailsExpanded(true);
      } else if (
        e.deltaY < -35 &&
        window.scrollY <= 2 &&
        detailsExpanded &&
        !manualPinnedRef.current
      ) {
        lastToggleAtRef.current = now;
        setDetailsExpanded(false);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [latestScan, isScanning, detailsExpanded]);

  const piiCheck = sanitizePiiPreview(inputText);

  const numericAmount = Number(amount) || 0;
  const remainingBudget = Math.max(
    0,
    financeData.monthly_budget - financeData.spent_this_month
  );
  const exceedsSafeLimit =
    numericAmount > 0 &&
    persona.safe_spending_limit > 0 &&
    numericAmount >= persona.safe_spending_limit;
  const exceedsRemainingBudget =
    numericAmount > 0 && numericAmount > remainingBudget;

  const runCombinedShield = async (params: {
    rawContent: string;
    txAmount?: number;
    txRecipient?: string;
    txCategory?: string;
    forcedType?: 'TEXT' | 'URL' | 'IMAGE';
  }) => {
    const trimmed = params.rawContent.trim();
    const txAmt = params.txAmount || 0;
    const txRec = (params.txRecipient || '').trim();

    if (!trimmed && !txRec && txAmt <= 0) {
      setErrorMsg(
        'Hãy nhập thông tin giao dịch hoặc dán tin nhắn, đường link lạ để kiểm tra.'
      );
      return;
    }

    const textToScan =
      trimmed ||
      `Chuyển khoản ${txAmt.toLocaleString('vi-VN')}đ tới ${txRec} (${
        params.txCategory || 'Chuyển khoản'
      })`;

    const inferredType: 'TEXT' | 'URL' | 'IMAGE' =
      params.forcedType || (URL_ONLY_RE.test(textToScan) ? 'URL' : 'TEXT');

    setErrorMsg(null);
    setTransferDone(false);
    setIsScanning(true);
    try {
      const scanPromise = apiService.scanContent(
        inferredType,
        textToScan,
        txRec ? `Giao dịch tới: ${txRec}, số tiền: ${txAmt}đ` : undefined
      );

      const advisorPromise =
        txAmt > 0
          ? apiService
              .getAdvisorDecision({
                proposed_action: 'SPENDING',
                amount: txAmt,
                category: params.txCategory || 'Chuyển khoản',
                notes: `Dự định chuyển ${txAmt.toLocaleString(
                  'vi-VN'
                )}đ tới ${txRec || 'người nhận'}`,
              })
              .catch(() => null)
          : Promise.resolve(null);

      const [scanRes, advRes] = await Promise.all([
        scanPromise,
        advisorPromise,
      ]);
      onScanComplete(scanRes);
      setAdvisorVerdict(advRes);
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
      // Try reading copied image/file from clipboard first (screenshots, Copy Image)
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const imgType = item.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await item.getType(imgType);
              const ext = imgType.split('/')[1] || 'png';
              const pastedFile = new File(
                [blob],
                `anh_chup_${Date.now().toString().slice(-4)}.${ext}`,
                { type: imgType }
              );
              await handleFileSelected(pastedFile);
              return;
            }
          }
        } catch {
          // Fall through to readText if browser restricts clipboard.read()
        }
      }

      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        setInputText(clip.trim());
        await runCombinedShield({
          rawContent: clip.trim(),
          txAmount: mode === 'TRANSFER' ? numericAmount : 0,
          txRecipient: mode === 'TRANSFER' ? recipient : '',
          txCategory: category,
        });
      } else {
        setErrorMsg(
          'Bộ nhớ tạm đang trống. Bạn hãy sao chép tin nhắn, link hoặc ảnh chụp rồi bấm Ctrl+V.'
        );
      }
    } catch {
      setErrorMsg(
        'Trình duyệt chưa cấp quyền đọc bộ nhớ tạm — bạn chỉ cần bấm Ctrl+V trực tiếp vào ô bên trên để dán chữ hoặc ảnh.'
      );
    }
  };

  const extractFileFromClipboard = (
    clipboardData: DataTransfer | null
  ): File | null => {
    if (!clipboardData) return null;
    if (clipboardData.files && clipboardData.files.length > 0) {
      const f = clipboardData.files[0];
      if (!f.name || f.name === 'image.png') {
        const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        return new File(
          [f],
          `anh_dan_${Date.now().toString().slice(-4)}.${ext}`,
          { type: f.type || 'image/png' }
        );
      }
      return f;
    }
    if (clipboardData.items) {
      for (let i = 0; i < clipboardData.items.length; i++) {
        const item = clipboardData.items[i];
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) {
            const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            return new File(
              [f],
              f.name && f.name !== 'image.png'
                ? f.name
                : `anh_dan_${Date.now().toString().slice(-4)}.${ext}`,
              { type: f.type || 'image/png' }
            );
          }
        }
      }
    }
    return null;
  };

  // Allow Ctrl+V image/document paste anywhere on this screen
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      if (isScanning) return;
      const file = extractFileFromClipboard(e.clipboardData);
      if (file) {
        e.preventDefault();
        void handleFileSelected(file);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isScanning, recipient]);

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
    setTransferDone(false);
    setIsScanning(true);
    try {
      const res = await apiService.scanImage(
        file,
        recipient
          ? `Tệp đính kèm giao dịch tới ${recipient}: ${file.name}`
          : `Tệp người dùng tải lên: ${file.name}`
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

  const handleExecuteTransfer = async () => {
    const txAmt = numericAmount > 0 ? numericAmount : 0;
    const txRec = recipient.trim() || 'Người nhận đã xác minh';
    if (txAmt <= 0) {
      setErrorMsg('Nhập số tiền cần chuyển để ghi nhận giao dịch vào ví.');
      return;
    }
    setConfirmingTx(true);
    try {
      await onConfirmTransfer({
        amount: txAmt,
        category,
        recipient: txRec,
      });
      setTransferDone(true);
    } finally {
      setConfirmingTx(false);
    }
  };

  const isScamBlocked =
    latestScan &&
    (latestScan.risk_level === 'CRITICAL' ||
      latestScan.risk_level === 'SUSPICIOUS');

  return (
    <div className="space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-finguard-plum mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Bảo vệ trước khi chuyển tiền</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
            Chuyển tiền an toàn &amp; Quét rủi ro AI
          </h1>
          <p className="text-xs sm:text-sm text-finguard-muted mt-0.5">
            Kiểm tra đồng thời dấu hiệu lừa đảo (tin nhắn, link, ảnh QR/bill) và tác động lên hạn mức ví trước khi tiền rời tài khoản.
          </p>
        </div>

        <div
          className="inline-flex rounded-lg bg-finguard-paper border border-finguard-border p-1 self-start sm:self-auto shrink-0"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'TRANSFER'}
            onClick={() => setMode('TRANSFER')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              mode === 'TRANSFER'
                ? 'bg-finguard-plum text-white'
                : 'text-finguard-muted hover:text-finguard-ink'
            }`}
          >
            Kiểm tra chuyển khoản
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'QUICK_SCAN'}
            onClick={() => setMode('QUICK_SCAN')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              mode === 'QUICK_SCAN'
                ? 'bg-finguard-plum text-white'
                : 'text-finguard-muted hover:text-finguard-ink'
            }`}
          >
            Quét nhanh tin / link
          </button>
        </div>
      </div>

      {/* Unified Pre-Transfer Shield Form */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFileSelected(f);
        }}
        className={`rounded-2xl bg-finguard-paper border p-4 sm:p-5 space-y-4 transition-colors ${
          isDragOver
            ? 'border-finguard-plum border-dashed bg-finguard-plumWash/25'
            : 'border-finguard-border'
        }`}
      >
        {mode === 'TRANSFER' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-finguard-ink">
                Người nhận / Số tài khoản
              </label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="VD: NGUYEN VAN X - MB BANK"
                className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-finguard-ink">
                Số tiền dự định chuyển (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="VD: 2500000"
                className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-finguard-ink">
                Danh mục chi tiêu
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
              >
                <option value="Chuyển khoản">Chuyển khoản</option>
                <option value="Mua sắm">Mua sắm</option>
                <option value="Ăn uống">Ăn uống</option>
                <option value="Hóa đơn">Hóa đơn</option>
                <option value="Dịch vụ số">Dịch vụ số</option>
              </select>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label className="text-xs font-medium text-finguard-ink">
            {mode === 'TRANSFER'
              ? 'Tin nhắn, đường link yêu cầu chuyển tiền hoặc ảnh bill/QR đi kèm'
              : 'Dán tin nhắn Zalo/SMS, đường link nghi ngờ hoặc kéo thả ảnh chụp'}
          </label>
          <div className="relative">
            <textarea
              id="scam-input-box"
              rows={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void runCombinedShield({
                    rawContent: inputText,
                    txAmount: mode === 'TRANSFER' ? numericAmount : 0,
                    txRecipient: mode === 'TRANSFER' ? recipient : '',
                    txCategory: category,
                  });
                }
              }}
              onPaste={(e) => {
                const pastedFile = extractFileFromClipboard(e.clipboardData);
                if (pastedFile) {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleFileSelected(pastedFile);
                }
              }}
              placeholder="Dán tin nhắn Zalo/SMS, đường link lạ, nhấn Ctrl+V để dán thẳng ảnh chụp / tài liệu hoặc kéo thả tệp vào đây..."
              className="w-full rounded-xl border border-finguard-border bg-finguard-canvas px-4 py-3 pr-10 text-sm text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum focus:ring-2 focus:ring-finguard-plum/15 transition leading-relaxed"
            />
            {inputText && (
              <button
                type="button"
                onClick={() => {
                  setInputText('');
                  setUploadedFileName(null);
                  setUploadedPreviewUrl(null);
                }}
                aria-label="Xóa nội dung"
                className="absolute top-3 right-3 p-1 rounded-md text-finguard-muted hover:text-finguard-ink hover:bg-finguard-border/40"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Uploaded file chip */}
        {uploadedFileName && (
          <div className="flex items-center gap-3 rounded-xl border border-finguard-border bg-finguard-canvas px-3 py-2">
            {uploadedPreviewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploadedPreviewUrl}
                alt="Ảnh xem trước"
                className="w-10 h-10 rounded-lg object-cover border border-finguard-border shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-finguard-ink truncate">
                {uploadedFileName}
              </div>
              <div className="text-[11px] text-finguard-muted">
                Đang bảo vệ dữ liệu — tệp xử lý trực tiếp trên bộ nhớ tạm
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setUploadedFileName(null);
                setUploadedPreviewUrl(null);
              }}
              className="text-xs text-finguard-muted hover:text-finguard-alert"
            >
              Gỡ
            </button>
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.pptx,.ppt,.md,.markdown,.txt,.rtf"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-paper text-xs font-medium text-finguard-ink transition-colors disabled:opacity-50"
            >
              <ImageUp className="w-3.5 h-3.5 text-finguard-plum" />
              <span>Tải ảnh QR / bill / tệp</span>
            </button>

            <button
              type="button"
              onClick={handlePasteAndScan}
              disabled={isScanning}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-finguard-border bg-finguard-canvas hover:bg-finguard-paper text-xs font-medium text-finguard-ink transition-colors disabled:opacity-50"
            >
              <ClipboardPaste className="w-3.5 h-3.5 text-finguard-muted" />
              <span>Dán nhanh &amp; quét</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isScanning}
            onClick={() =>
              void runCombinedShield({
                rawContent: inputText,
                txAmount: mode === 'TRANSFER' ? numericAmount : 0,
                txRecipient: mode === 'TRANSFER' ? recipient : '',
                txCategory: category,
              })
            }
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {mode === 'TRANSFER' ? (
              <Send className="w-4 h-4" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>
              {isScanning
                ? 'Đang thẩm định 2 lớp...'
                : mode === 'TRANSFER'
                ? 'Kiểm tra an toàn trước khi chuyển'
                : 'Kiểm tra ngay'}
            </span>
          </button>
        </div>

        {/* Privacy auto-mask notice */}
        {piiCheck.maskedCount > 0 && (
          <div className="flex items-center gap-2 text-xs text-finguard-safe bg-finguard-safeWash/70 border border-finguard-safe/20 rounded-lg px-3 py-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Đã tự động che {piiCheck.maskedCount} thông tin nhạy cảm (SĐT / CCCD / STK) trước khi gửi phân tích.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-finguard-alert/30 bg-finguard-alertWash px-3.5 py-2 text-xs text-finguard-alert">
            {errorMsg}
          </div>
        )}
      </section>

      {/* AI Waiting Animation */}
      {isScanning && (
        <AiThinkingIndicator
          variant="card"
          title="FinGuard AI đang thẩm định an toàn 2 lớp"
          subtitle="Phân tích dấu hiệu lừa đảo, đường link nghi vấn và đối chiếu hạn mức ví của bạn..."
          steps={[
            'Quét nội dung & đường link',
            'Soi thủ đoạn tâm lý',
            'Đối chiếu hạn mức ví',
          ]}
        />
      )}

      {/* Dual-Layer Verdict Result: Compact Status Bar + Smooth Click/Scroll Reveal */}
      {!isScanning && latestScan && (
        <section className="animate-fade-slide-up">
          {/* Compact Status Trigger Bar (Always visible right below form) */}
          <div
            onClick={() => {
              const next = !detailsExpanded;
              manualPinnedRef.current = next;
              setDetailsExpanded(next);
              if (next) {
                setTimeout(() => {
                  detailsRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'nearest',
                  });
                }, 120);
              }
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const next = !detailsExpanded;
                manualPinnedRef.current = next;
                setDetailsExpanded(next);
              }
            }}
            className={`cursor-pointer select-none rounded-2xl border px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 transition-all duration-200 ${
              isScamBlocked
                ? 'bg-finguard-alertWash border-finguard-alert/40 hover:border-finguard-alert'
                : 'bg-finguard-safeWash border-finguard-safe/35 hover:border-finguard-safe'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {isScamBlocked ? (
                <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-finguard-alert/15 text-finguard-alert shrink-0">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-finguard-alert/30 animate-ping" />
                  <AlertTriangle className="relative w-5 h-5 animate-pulse" />
                </span>
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-finguard-safe/15 text-finguard-safe shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-sm font-bold ${
                      isScamBlocked ? 'text-finguard-alert' : 'text-finguard-safe'
                    }`}
                  >
                    {isScamBlocked
                      ? `Phát hiện dấu hiệu khả nghi (${latestScan.risk_score}/100)`
                      : transferDone
                      ? 'Đã xác nhận chuyển tiền & ghi nhận vào ví'
                      : `An toàn — Không có dấu hiệu lừa đảo (${latestScan.risk_score}/100)`}
                  </span>
                </div>
                <p className="text-xs text-finguard-muted mt-0.5">
                  {detailsExpanded
                    ? 'Bấm để thu gọn hoặc cuộn lên trên'
                    : 'Bấm vào đây hoặc cuộn xuống để xem chi tiết phân tích'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isScamBlocked ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateIncidentFromScan(latestScan);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finguard-alert hover:bg-finguard-alert/90 text-white text-xs font-semibold transition-colors"
                >
                  <FileWarning className="w-3.5 h-3.5" />
                  <span>Chặn &amp; Lập đơn</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                numericAmount > 0 &&
                !transferDone && (
                  <button
                    type="button"
                    disabled={confirmingTx}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleExecuteTransfer();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-finguard-safe hover:bg-finguard-safe/90 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {confirmingTx
                        ? 'Đang ghi nhận...'
                        : `Xác nhận chuyển ${formatVnd(numericAmount)}`}
                    </span>
                  </button>
                )
              )}

              <span
                className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-transform duration-300 ${
                  isScamBlocked
                    ? 'border-finguard-alert/30 text-finguard-alert bg-white/60'
                    : 'border-finguard-safe/30 text-finguard-safe bg-white/60'
                } ${detailsExpanded ? 'rotate-180' : 'rotate-0'}`}
              >
                <ChevronDown className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* Smooth Collapsible / Scroll-Reveal Detailed Breakdown (60fps GPU-friendly) */}
          <div
            ref={detailsRef}
            style={{
              maxHeight: detailsExpanded ? `${measuredHeight + 32}px` : '0px',
            }}
            className="overflow-hidden transition-[max-height] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[max-height]"
          >
            <div
              ref={detailsInnerRef}
              className={`pt-4 space-y-4 transition-[opacity,transform] duration-300 ease-out will-change-[opacity,transform] ${
                detailsExpanded
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 -translate-y-2 pointer-events-none'
              }`}
            >
                {/* Summary Banner */}
                <div
                  className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-3 ${
                    isScamBlocked
                      ? 'bg-finguard-alertWash/60 border-finguard-alert/30'
                      : 'bg-finguard-safeWash/60 border-finguard-safe/25'
                  }`}
                >
                  {isScamBlocked ? (
                    <Ban className="w-5 h-5 text-finguard-alert shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-finguard-safe shrink-0 mt-0.5" />
                  )}
                  <p className="text-xs sm:text-sm text-finguard-ink leading-relaxed">
                    {latestScan.summary}
                  </p>
                </div>

                {/* 2-Column Detailed Breakdown: Scam Shield (Left) + Wallet & Budget Impact (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Layer 1: Scam Intelligence */}
            <div className="lg:col-span-7 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-5">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                <GaugeMeter
                  score={latestScan.risk_score}
                  level={latestScan.risk_level}
                  size="sm"
                  caption="Điểm rủi ro lừa đảo"
                />
                <div className="flex-1 space-y-2.5 text-left">
                  <div className="text-xs font-semibold uppercase tracking-wider text-finguard-muted">
                    Lớp 1 · Thẩm định nội dung &amp; đường link
                  </div>
                  <p className="text-sm text-finguard-ink leading-relaxed">
                    {latestScan.summary}
                  </p>
                </div>
              </div>

              {latestScan.original_content && (
                <HighlightedText
                  originalText={latestScan.original_content}
                  tactics={latestScan.psychological_manipulation}
                />
              )}

              <UrlInspector
                urlAnalysis={latestScan.url_analysis}
                checklist={latestScan.actionable_checklist}
              />
            </div>

            {/* Layer 2: Wallet & Budget Shield */}
            <div className="lg:col-span-5 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-finguard-plum" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-finguard-muted">
                    Lớp 2 · Đối chiếu hạn mức ví
                  </span>
                </div>
                {numericAmount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      exceedsSafeLimit || exceedsRemainingBudget
                        ? 'bg-finguard-warnWash text-finguard-warn'
                        : 'bg-finguard-safeWash text-finguard-safe'
                    }`}
                  >
                    {exceedsSafeLimit
                      ? 'Vượt ngưỡng/lần'
                      : exceedsRemainingBudget
                      ? 'Vượt ngân sách tháng'
                      : 'Trong hạn mức'}
                  </span>
                )}
              </div>

              {numericAmount > 0 ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3">
                      <div className="text-[11px] text-finguard-muted">
                        Khoản sắp chuyển
                      </div>
                      <div className="text-sm font-bold text-finguard-ink tabular-nums mt-0.5">
                        {formatVnd(numericAmount)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3">
                      <div className="text-[11px] text-finguard-muted">
                        Ngưỡng an toàn / lần
                      </div>
                      <div className="mt-0.5">
                        <SensitiveValue
                          fieldId="persona_safe_limit"
                          value={formatVnd(persona.safe_spending_limit)}
                          label="ngưỡng chi tiêu an toàn"
                          textClassName="text-sm font-bold text-finguard-ink"
                          compact
                        />
                      </div>
                    </div>
                  </div>

                  {exceedsSafeLimit && (
                    <div className="rounded-xl bg-finguard-warnWash/70 border border-finguard-warn/25 p-3 flex items-start gap-2 text-xs text-finguard-ink">
                      <AlertTriangle className="w-4 h-4 text-finguard-warn shrink-0 mt-0.5" />
                      <span>
                        Số tiền vượt ngưỡng chi an toàn mỗi giao dịch bạn đã cài đặt. Hãy xác minh kỹ người nhận bằng cuộc gọi trực tiếp.
                      </span>
                    </div>
                  )}

                  {advisorVerdict && (
                    <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3.5 space-y-1.5">
                      <div className="text-xs font-semibold text-finguard-ink">
                        Nhận định Cố vấn chi tiêu
                      </div>
                      <p className="text-xs text-finguard-ink leading-relaxed">
                        {advisorVerdict.headline}
                      </p>
                      <p className="text-[11px] text-finguard-muted leading-relaxed">
                        {advisorVerdict.personalized_analysis.current_budget_status}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-4 text-xs text-finguard-muted leading-relaxed">
                  Nhập thêm <strong>Số tiền dự định chuyển</strong> ở trên để hệ thống tự động đối chiếu với hạn mức an toàn và ngân sách còn lại tháng này của bạn.
                </div>
              )}

              {/* Recent Scan History Compact */}
              {scanHistory.length > 1 && (
                <div className="pt-3 border-t border-finguard-border space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-finguard-muted">
                    <History className="w-3.5 h-3.5" />
                    <span>Lịch sử kiểm tra gần đây</span>
                  </div>
                  <div className="space-y-1.5">
                    {scanHistory.slice(0, 3).map((item) => (
                      <button
                        key={item.scan_id}
                        type="button"
                        onClick={() => onScanComplete(item)}
                        className="w-full text-left px-3 py-2 rounded-lg bg-finguard-canvas hover:bg-finguard-plumWash/50 border border-finguard-border flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="text-xs text-finguard-ink truncate">
                          {item.original_content || item.summary}
                        </span>
                        <span
                          className={`text-[11px] font-bold tabular-nums shrink-0 ${
                            item.risk_level === 'CRITICAL'
                              ? 'text-finguard-alert'
                              : item.risk_level === 'SUSPICIOUS'
                              ? 'text-finguard-warn'
                              : 'text-finguard-safe'
                          }`}
                        >
                          {item.risk_score}/100
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
