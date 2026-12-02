'use client';

import React, { useState, useRef } from 'react';
import { UploadCloud, FileCheck2 } from 'lucide-react';
import { apiService } from '@/services/api';
import { DocumentViewer } from './DocumentViewer';
import { TrapAlertList } from './TrapAlertList';
import { DocChatBox } from './DocChatBox';
import type { HiddenTrap, RagDocumentResult } from '@/types/finguard';

interface RagStudioViewProps {
  activeDoc: RagDocumentResult | null;
  onDocAnalyzed: (doc: RagDocumentResult) => void;
}

export function RagStudioView({
  activeDoc,
  onDocAnalyzed,
}: RagStudioViewProps) {
  const library = apiService.getKnowledgeLibrary();
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [queuedQuestion, setQueuedQuestion] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedDoc = activeDoc || library[0].sample_result;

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
    try {
      const result = await apiService.uploadDocument(file);
      onDocAnalyzed(result);
    } catch {
      setUploadError(
        'Chưa thể đọc tệp này. Vui lòng chọn tệp PDF, DOCX, TXT hoặc ảnh hợp đồng dưới 10MB.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAskAboutTrap = (trap: HiddenTrap) => {
    setQueuedQuestion(
      `Điều khoản "${trap.category}" có rủi ro gì và tôi nên yêu cầu sửa ra sao trước khi ký?`
    );
  };

  return (
    <div className="space-y-5">
      {/* Compact Header + 1-Click Upload */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-finguard-ink tracking-tight">
            Kiểm tra hợp đồng & bẫy chữ nhỏ
          </h1>
          <p className="text-xs sm:text-sm text-finguard-muted mt-0.5">
            Chọn tài liệu mẫu hoặc tải hợp đồng của bạn lên để rà soát điều khoản bất lợi và hỏi đáp ngay.
          </p>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.docx,.txt,image/*"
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
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-xs font-semibold transition-colors disabled:opacity-60 self-start sm:self-auto shrink-0"
        >
          <UploadCloud className="w-4 h-4" />
          <span>{analyzing ? 'AI đang đọc tài liệu...' : 'Tải hợp đồng lên (PDF/Ảnh/DOCX)'}</span>
        </button>
      </div>

      {uploadError && (
        <div className="rounded-lg border border-finguard-alert/30 bg-finguard-alertWash px-3.5 py-2 text-xs text-finguard-alert">
          {uploadError}
        </div>
      )}

      {/* 1-Click Document Switcher Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {library.map((item) => {
          const isSelected =
            selectedDoc.document_id === item.sample_result.document_id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={analyzing}
              onClick={() => void handleAnalyzeSample(item)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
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

      {/* Compact Summary Strip */}
      <DocumentViewer document={selectedDoc} />

      {/* Main Eye-Level Workspace: Hidden Traps (Left) + Instant Q&A (Right) */}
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
  );
}
