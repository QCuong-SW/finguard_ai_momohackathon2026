'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  UploadCloud,
  Scale,
  FileSearch,
  ArrowRight,
  ShieldCheck,
  FileUp,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { DocumentViewer } from './DocumentViewer';
import { TrapAlertList } from './TrapAlertList';
import { DocChatBox } from './DocChatBox';
import { DecisionAdvisorCard } from '@/components/assistant/DecisionAdvisorCard';
import { AiThinkingIndicator } from '@/components/common/AiThinkingIndicator';
import type {
  AdvisorDecisionPayload,
  HiddenTrap,
  RagDocumentResult,
  UserPersona,
} from '@/types/finguard';

interface RagStudioViewProps {
  activeDoc: RagDocumentResult | null;
  persona: UserPersona;
  initialStep?: 'CONTRACT' | 'ADVISOR';
  onDocAnalyzed: (doc: RagDocumentResult) => void;
  onAdvisorOptionChosen: (option: string) => void;
}

function extractAmountFromSummary(summary: string): number {
  const match = summary.match(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|vnđ|vnd)/i);
  if (match) {
    const num = Number(match[1].replace(/[.,]/g, ''));
    if (Number.isFinite(num) && num >= 100000) return num;
  }
  const millionMatch = summary.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)\b/i);
  if (millionMatch) {
    const num = Math.round(
      parseFloat(millionMatch[1].replace(',', '.')) * 1000000
    );
    if (Number.isFinite(num) && num >= 100000) return num;
  }
  return 15000000;
}

function inferActionFromDocType(
  docType: RagDocumentResult['doc_type']
): AdvisorDecisionPayload['proposed_action'] {
  if (docType === 'LOAN_CONTRACT' || docType === 'CREDIT_TERMS') {
    return 'BORROWING';
  }
  if (docType === 'INVESTMENT_PROPOSAL') {
    return 'INVESTMENT';
  }
  return 'SPENDING';
}

export function RagStudioView({
  activeDoc,
  persona,
  initialStep = 'CONTRACT',
  onDocAnalyzed,
  onAdvisorOptionChosen,
}: RagStudioViewProps) {
  const step1Done = Boolean(activeDoc);
  const [step, setStep] = useState<'CONTRACT' | 'ADVISOR'>(
    initialStep === 'ADVISOR' && step1Done ? 'ADVISOR' : 'CONTRACT'
  );
  const [analyzing, setAnalyzing] = useState(false);

  // Always return to Step 1 if document is cleared
  useEffect(() => {
    if (!activeDoc && step === 'ADVISOR') {
      setStep('CONTRACT');
    }
  }, [activeDoc, step]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [queuedQuestion, setQueuedQuestion] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const extractedAmount = activeDoc
    ? extractAmountFromSummary(activeDoc.summary)
    : undefined;
  const inferredAction = activeDoc
    ? inferActionFromDocType(activeDoc.doc_type)
    : 'BORROWING';

  const handleUploadRealFile = async (file: File) => {
    setUploadError(null);
    setAnalyzing(true);
    setStep('CONTRACT');
    try {
      const result = await apiService.uploadDocument(file);
      onDocAnalyzed(result);
    } catch {
      setUploadError(
        'Chưa thể đọc tệp này. Hỗ trợ Word (.docx), Excel (.xlsx/.csv), PDF, PowerPoint (.pptx), Markdown (.md), Văn bản (.txt) và Ảnh (tối đa 15MB).'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  // Allow Ctrl+V to paste a contract screenshot or copied document directly
  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      if (analyzing || !e.clipboardData) return;
      const files = e.clipboardData.files;
      if (files && files.length > 0) {
        const raw = files[0];
        const file =
          !raw.name || raw.name === 'image.png'
            ? new File(
                [raw],
                `tai_lieu_dan_${Date.now().toString().slice(-4)}.${(
                  raw.type.split('/')[1] || 'png'
                ).replace('jpeg', 'jpg')}`,
                { type: raw.type || 'image/png' }
              )
            : raw;
        e.preventDefault();
        void handleUploadRealFile(file);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analyzing]);

  const handleAskAboutTrap = (trap: HiddenTrap) => {
    setQueuedQuestion(
      `Điều khoản "${trap.category}" có rủi ro gì và tôi nên yêu cầu sửa ra sao trước khi ký?`
    );
  };

  return (
    <div
      className="space-y-5"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleUploadRealFile(f);
      }}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-finguard-plum mb-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Bảo vệ trước khi ký hợp đồng / vay / mua lớn</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
            Kiểm tra hợp đồng &amp; Cố vấn khả năng chi trả
          </h1>
          <p className="text-xs sm:text-sm text-finguard-muted mt-0.5">
            Bước 1 soi bẫy chữ nhỏ &amp; lãi suất ẩn trong tài liệu, Bước 2 tính thẳng tác động khoản cam kết lên thu nhập &amp; quỹ dự phòng của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.pptx,.ppt,.md,.markdown,.txt,.rtf,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadRealFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <UploadCloud className="w-4 h-4" />
            <span>
              {analyzing ? 'AI đang đọc tài liệu...' : 'Tải hợp đồng lên'}
            </span>
          </button>
        </div>
      </div>

      {/* Interactive 2-Step Flow Stepper (Step 2 unlocks after Step 1 is done) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setStep('CONTRACT')}
          className={`text-left rounded-xl border p-3.5 transition-colors flex items-center gap-3 ${
            step === 'CONTRACT'
              ? 'bg-finguard-plumWash/70 border-finguard-plum text-finguard-plum'
              : 'bg-finguard-paper border-finguard-border text-finguard-ink hover:bg-finguard-canvas'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0 ${
              step1Done
                ? 'bg-finguard-safe text-white'
                : step === 'CONTRACT'
                ? 'bg-finguard-plum text-white'
                : 'bg-finguard-canvas text-finguard-muted border border-finguard-border'
            }`}
          >
            {step1Done ? <CheckCircle2 className="w-4 h-4" /> : '1'}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <FileSearch className="w-3.5 h-3.5" />
              <span>Bước 1: Soi bẫy điều khoản &amp; lãi suất</span>
            </div>
            <div className="text-[11px] text-finguard-muted truncate mt-0.5">
              {activeDoc
                ? `Hoàn tất: ${activeDoc.document_name} (${activeDoc.hidden_traps.length} cảnh báo)`
                : 'Tải lên, kéo thả hoặc bấm Ctrl+V dán ảnh/tệp hợp đồng'}
            </div>
          </div>
        </button>

        <button
          type="button"
          disabled={!step1Done}
          onClick={() => {
            if (step1Done) setStep('ADVISOR');
          }}
          title={
            step1Done
              ? 'Chuyển sang Bước 2: Cố vấn khả năng chi trả theo ví'
              : 'Vui lòng hoàn thành Bước 1 trước khi sang Bước 2'
          }
          className={`text-left rounded-xl border p-3.5 transition-colors flex items-center gap-3 ${
            !step1Done
              ? 'bg-finguard-canvas/80 border-finguard-border text-finguard-muted opacity-65 cursor-not-allowed'
              : step === 'ADVISOR'
              ? 'bg-finguard-plumWash/70 border-finguard-plum text-finguard-plum'
              : 'bg-finguard-paper border-finguard-border text-finguard-ink hover:bg-finguard-canvas'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0 ${
              !step1Done
                ? 'bg-finguard-canvas text-finguard-muted border border-finguard-border'
                : step === 'ADVISOR'
                ? 'bg-finguard-plum text-white'
                : 'bg-finguard-plumWash text-finguard-plum border border-finguard-plum/30'
            }`}
          >
            {!step1Done ? <Lock className="w-3.5 h-3.5" /> : '2'}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              <span>Bước 2: Cố vấn khả năng chi trả theo ví</span>
            </div>
            <div className="text-[11px] text-finguard-muted truncate mt-0.5">
              {step1Done
                ? 'Đã mở khóa · Đối chiếu thu nhập & quyết định Nên ký hay Dừng'
                : 'Hoàn thành Bước 1 để mở khóa đối chiếu theo ví của bạn'}
            </div>
          </div>
        </button>
      </div>

      {uploadError && (
        <div className="rounded-lg border border-finguard-alert/30 bg-finguard-alertWash px-3.5 py-2 text-xs text-finguard-alert">
          {uploadError}
        </div>
      )}

      {analyzing && (
        <AiThinkingIndicator
          variant="card"
          title="FinGuard AI đang đọc &amp; bóc tách tài liệu"
          subtitle="Đang rà soát lãi suất thả nổi, phí phạt trả trước và các điều khoản bất lợi..."
          steps={[
            'Đọc cấu trúc văn bản',
            'Soi bẫy chữ nhỏ',
            'Đối chiếu quy định pháp lý',
          ]}
        />
      )}

      {step === 'CONTRACT' ? (
        <div key="step-contract" className="animate-fade-slide-up space-y-5">
          {!activeDoc && !analyzing ? (
            /* Clean Production Empty Upload / Paste Dropzone */
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`w-full rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center flex flex-col items-center justify-center gap-3 transition-colors ${
                isDragOver
                  ? 'border-finguard-plum bg-finguard-plumWash/30'
                  : 'border-finguard-border bg-finguard-paper hover:border-finguard-plum/50 hover:bg-finguard-canvas/60'
              }`}
            >
              <span className="w-12 h-12 rounded-2xl bg-finguard-plumWash text-finguard-plum inline-flex items-center justify-center">
                <FileUp className="w-6 h-6" />
              </span>
              <div className="space-y-1 max-w-md">
                <div className="text-sm sm:text-base font-bold text-finguard-ink">
                  Tải hợp đồng lên, kéo thả tệp hoặc bấm Ctrl+V dán ảnh chụp
                </div>
                <p className="text-xs text-finguard-muted leading-relaxed">
                  Hỗ trợ Word (.docx), Excel (.xlsx/.csv), PDF, PowerPoint (.pptx), Văn bản (.txt/.md) và Ảnh chụp (tối đa 15MB). Tệp xử lý trực tiếp trên bộ nhớ tạm.
                </p>
              </div>
              <span className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-finguard-plum text-white text-xs font-semibold">
                <UploadCloud className="w-4 h-4" />
                <span>Chọn tệp từ thiết bị</span>
              </span>
            </button>
          ) : (
            activeDoc &&
            !analyzing && (
              <>
                <DocumentViewer document={activeDoc} />

                <div className="rounded-xl bg-finguard-plumWash/55 border border-finguard-plum/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-finguard-ink">
                    <strong className="text-finguard-plum">
                      Tiếp nối Bước 2:
                    </strong>{' '}
                    Kiểm tra xem khoản cam kết trong{' '}
                    <span className="font-semibold">
                      {activeDoc.document_name}
                    </span>{' '}
                    có vượt ngưỡng an toàn và làm ảnh hưởng quỹ dự phòng của bạn không.
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('ADVISOR')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold whitespace-nowrap transition-colors self-start sm:self-auto"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>Tính tác động lên ví của tôi</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Main Workspace: Hidden Traps (Left) + Instant Q&A (Right) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-6">
                    <TrapAlertList
                      traps={activeDoc.hidden_traps}
                      onAskAboutTrap={handleAskAboutTrap}
                    />
                  </div>
                  <div className="lg:col-span-6">
                    <DocChatBox
                      document={activeDoc}
                      externalPrompt={queuedQuestion}
                      onConsumeExternalPrompt={() => setQueuedQuestion(null)}
                    />
                  </div>
                </div>
              </>
            )
          )}
        </div>
      ) : (
        <div key="step-advisor" className="animate-fade-slide-up space-y-4">
          <DecisionAdvisorCard
            persona={persona}
            linkedDocName={activeDoc?.document_name || null}
            initialAmount={extractedAmount}
            initialAction={inferredAction}
            initialNotes={
              activeDoc
                ? `Đánh giá khả năng chi trả cho hợp đồng ${activeDoc.document_name} (${activeDoc.hidden_traps.length} điều khoản cảnh báo)`
                : undefined
            }
            onSelectOption={onAdvisorOptionChosen}
          />
        </div>
      )}
    </div>
  );
}
