'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  UploadCloud,
  FileCheck2,
  Scale,
  FileSearch,
  ArrowRight,
  ShieldCheck,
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
  const library = apiService.getKnowledgeLibrary();
  const [step, setStep] = useState<'CONTRACT' | 'ADVISOR'>(initialStep);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [queuedQuestion, setQueuedQuestion] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedDoc = activeDoc || library[0].sample_result;
  const extractedAmount = extractAmountFromSummary(selectedDoc.summary);
  const inferredAction = inferActionFromDocType(selectedDoc.doc_type);

  const handleAnalyzeSample = async (item: (typeof library)[number]) => {
    setUploadError(null);
    setAnalyzing(true);
    try {
      const sampleText = [
        item.sample_result.summary,
        ...item.sample_result.hidden_traps.map(
          (t) => `${t.category} (${t.page_ref || ''}): ${t.clause_snippet}`
        ),
      ].join('\n');
      const result = await apiService.analyzeDocument(
        item.sample_result.document_name,
        sampleText
      );
      onDocAnalyzed({
        ...result,
        document_id: item.sample_result.document_id,
      });
    } catch {
      onDocAnalyzed(item.sample_result);
    } finally {
      setAnalyzing(false);
    }
  };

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
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) void handleUploadRealFile(f);
      }}
    >
      {/* Header + 2-Step Journey Switcher */}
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

      {/* Interactive 2-Step Flow Stepper */}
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
              step === 'CONTRACT'
                ? 'bg-finguard-plum text-white'
                : 'bg-finguard-canvas text-finguard-muted border border-finguard-border'
            }`}
          >
            1
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <FileSearch className="w-3.5 h-3.5" />
              <span>Bước 1: Soi bẫy điều khoản &amp; lãi suất</span>
            </div>
            <div className="text-[11px] text-finguard-muted truncate mt-0.5">
              Đang xem: {selectedDoc.document_name} ({selectedDoc.hidden_traps.length} cảnh báo)
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStep('ADVISOR')}
          className={`text-left rounded-xl border p-3.5 transition-colors flex items-center gap-3 ${
            step === 'ADVISOR'
              ? 'bg-finguard-plumWash/70 border-finguard-plum text-finguard-plum'
              : 'bg-finguard-paper border-finguard-border text-finguard-ink hover:bg-finguard-canvas'
          }`}
        >
          <span
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-bold shrink-0 ${
              step === 'ADVISOR'
                ? 'bg-finguard-plum text-white'
                : 'bg-finguard-canvas text-finguard-muted border border-finguard-border'
            }`}
          >
            2
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5" />
              <span>Bước 2: Cố vấn khả năng chi trả theo ví</span>
            </div>
            <div className="text-[11px] text-finguard-muted truncate mt-0.5">
              Đối chiếu thu nhập, quỹ dự phòng &amp; quyết định Nên ký hay Dừng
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
          {/* 1-Click Sample Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-finguard-muted">Hợp đồng mẫu:</span>
            {library.map((item) => {
              const isSelected =
                selectedDoc.document_id === item.sample_result.document_id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={analyzing}
                  onClick={() => void handleAnalyzeSample(item)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                    isSelected
                      ? 'border-finguard-plum bg-finguard-plumWash text-finguard-plum font-semibold'
                      : 'border-finguard-border bg-finguard-paper text-finguard-ink hover:bg-finguard-canvas'
                  }`}
                >
                  {isSelected && <FileCheck2 className="w-3.5 h-3.5 shrink-0" />}
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Summary + Flow Bridge CTA to Step 2 */}
          <DocumentViewer document={selectedDoc} />

          <div className="rounded-xl bg-finguard-plumWash/55 border border-finguard-plum/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-finguard-ink">
              <strong className="text-finguard-plum">
                Tiếp nối Bước 2:
              </strong>{' '}
              Kiểm tra xem khoản cam kết trong{' '}
              <span className="font-semibold">{selectedDoc.document_name}</span>{' '}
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
                traps={selectedDoc.hidden_traps}
                onAskAboutTrap={handleAskAboutTrap}
              />
            </div>
            <div className="lg:col-span-6">
              <DocChatBox
                document={selectedDoc}
                externalPrompt={queuedQuestion}
                onConsumeExternalPrompt={() => setQueuedQuestion(null)}
              />
            </div>
          </div>
        </div>
      ) : (
        <div key="step-advisor" className="animate-fade-slide-up space-y-4">
          <DecisionAdvisorCard
            persona={persona}
            linkedDocName={selectedDoc.document_name}
            initialAmount={extractedAmount}
            initialAction={inferredAction}
            initialNotes={`Đánh giá khả năng chi trả cho hợp đồng ${selectedDoc.document_name} (${selectedDoc.hidden_traps.length} điều khoản cảnh báo)`}
            onSelectOption={onAdvisorOptionChosen}
          />
        </div>
      )}
    </div>
  );
}
