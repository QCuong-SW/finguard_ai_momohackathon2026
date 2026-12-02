'use client';

import React, { useState, useRef } from 'react';
import { UploadCloud, BookMarked, FileCheck2 } from 'lucide-react';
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
  const [isDragging, setIsDragging] = useState(false);
  const [queuedQuestion, setQueuedQuestion] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedDoc = activeDoc || library[0].sample_result;

  const handleAnalyzeFile = async (fileName: string, text?: string) => {
    setAnalyzing(true);
    try {
      const result = await apiService.analyzeDocument(fileName, text);
      onDocAnalyzed(result);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileInput = (file: File) => {
    handleAnalyzeFile(file.name);
  };

  const handleAskAboutTrap = (trap: HiddenTrap) => {
    setQueuedQuestion(
      `Giải thích rõ rủi ro của mục "${trap.category}" và tôi nên thương lượng hoặc yêu cầu sửa điều khoản này thế nào?`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-finguard-ink tracking-tight">
          Bóc tách hợp đồng & kho kiến thức tài chính (RAG)
        </h1>
        <p className="text-sm text-finguard-muted mt-1 max-w-2xl">
          Tải lên hợp đồng vay, điều khoản mở thẻ tín dụng hoặc mở thư viện quy định mẫu để AI chỉ rõ bẫy chữ nhỏ và trả lời kèm trích dẫn điều khoản.
        </p>
      </div>

      {/* Upload + Knowledge Library Shelf */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Upload Dropzone */}
        <div className="lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileInput(file);
            }}
            onClick={() => fileRef.current?.click()}
            className={`h-full cursor-pointer rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition-colors ${
              isDragging
                ? 'border-finguard-plum bg-finguard-plumWash/50'
                : 'border-finguard-border bg-finguard-paper hover:border-finguard-plum/50'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileInput(f);
              }}
            />
            <div className="w-11 h-11 rounded-xl bg-finguard-plumWash text-finguard-plum flex items-center justify-center mb-3">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div className="text-sm font-semibold text-finguard-ink">
              {analyzing
                ? 'Đang phân tách đoạn và rà soát bẫy chữ nhỏ...'
                : 'Tải lên hợp đồng PDF, Word hoặc ảnh chụp'}
            </div>
            <p className="text-xs text-finguard-muted mt-1.5 max-w-xs leading-relaxed">
              Tài liệu cá nhân được cô lập theo tài khoản của bạn, không chia sẻ sang kho dữ liệu người dùng khác.
            </p>
          </div>
        </div>

        {/* Built-in Knowledge Library */}
        <div className="lg:col-span-7 rounded-2xl bg-finguard-paper border border-finguard-border p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
              <BookMarked className="w-4 h-4 text-finguard-plum" />
              <span>Thư viện tài liệu mẫu & quy định an toàn</span>
            </div>
            <span className="text-xs text-finguard-muted">
              Chọn để mở phân tích ngay
            </span>
          </div>

          <div className="space-y-2">
            {library.map((item) => {
              const isSelected =
                selectedDoc.document_id === item.sample_result.document_id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAnalyzeFile(item.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'border-finguard-plum bg-finguard-plumWash/40'
                      : 'border-finguard-border bg-finguard-canvas/60 hover:bg-finguard-canvas'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-finguard-ink truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-finguard-muted mt-0.5 line-clamp-1">
                      {item.summary}
                    </p>
                    <div className="text-[11px] text-finguard-muted mt-1">
                      {item.category} ({item.source})
                    </div>
                  </div>
                  {isSelected && (
                    <FileCheck2 className="w-4 h-4 text-finguard-plum shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Analyzed Document Workspace */}
      <DocumentViewer document={selectedDoc} />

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
