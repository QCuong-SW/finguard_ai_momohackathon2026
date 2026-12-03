'use client';

import React, { useRef, useState } from 'react';
import { Send, BookOpenCheck, MessageSquare } from 'lucide-react';
import { apiService } from '@/services/api';
import { AiThinkingIndicator } from '@/components/common/AiThinkingIndicator';
import type { RagChatMessage, RagDocumentResult } from '@/types/finguard';

interface DocChatBoxProps {
  document: RagDocumentResult;
  externalPrompt?: string | null;
  onConsumeExternalPrompt?: () => void;
}

export function DocChatBox({
  document,
  externalPrompt,
  onConsumeExternalPrompt,
}: DocChatBoxProps) {
  const [messages, setMessages] = useState<RagChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Mình đã đọc xong tài liệu "${document.document_name}". Bạn có thể hỏi bất kỳ điều gì về lãi suất thực tế, phí phạt hay quyền lợi — mỗi câu trả lời đều kèm căn cứ rõ ràng.`,
      timestamp: 'Vừa xong',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const nowLabel = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: RagChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowLabel,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await apiService.askDocumentQuestion(document, trimmed);
      const aiMsg: RagChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: response.answer,
        citations: response.citations,
        timestamp: new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (externalPrompt) {
      sendQuestion(externalPrompt);
      onConsumeExternalPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  // Reset welcome message when document changes
  React.useEffect(() => {
    setMessages([
      {
        id: `welcome_${document.document_id}`,
        role: 'assistant',
        content: `Đã mở hồ sơ "${document.document_name}". Hãy chọn câu hỏi gợi ý bên dưới hoặc nhập thắc mắc của bạn về các điều khoản trong tài liệu này.`,
        timestamp: 'Vừa xong',
      },
    ]);
  }, [document.document_id, document.document_name]);

  return (
    <div className="rounded-2xl bg-finguard-paper border border-finguard-border flex flex-col overflow-hidden">
      <div className="px-5 py-3.5 border-b border-finguard-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-finguard-plum" />
          <h3 className="text-sm font-semibold text-finguard-ink">
            Hỏi đáp về hợp đồng
          </h3>
        </div>
        <span className="text-[11px] text-finguard-safe font-medium">
          Kèm trích dẫn điều khoản
        </span>
      </div>

      {/* Chat Log */}
      <div className="p-4 space-y-3.5 max-h-[380px] overflow-y-auto bg-finguard-canvas/60">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`animate-pop-in flex flex-col ${
              msg.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-finguard-plum text-white rounded-br-sm'
                  : 'bg-finguard-paper border border-finguard-border text-finguard-ink rounded-bl-sm'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>

              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-finguard-border space-y-1.5">
                  {msg.citations.map((cit, i) => (
                    <div
                      key={i}
                      className="rounded-lg bg-finguard-canvas px-2.5 py-2 text-[11px] text-finguard-muted"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-finguard-plum">
                        <BookOpenCheck className="w-3 h-3 shrink-0" />
                        <span>
                          Căn cứ: {cit.source} ({cit.page})
                        </span>
                      </div>
                      <p className="font-serif italic text-finguard-ink mt-1">
                        “{cit.excerpt}”
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <span className="text-[10px] text-finguard-muted mt-1 px-1 tabular-nums">
              {msg.timestamp}
            </span>
          </div>
        ))}

        {loading && (
          <div className="pt-1">
            <AiThinkingIndicator
              variant="bubble"
              title="AI đang tra cứu điều khoản"
              subtitle="Đối chiếu nội dung hợp đồng & quy định pháp lý..."
            />
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Suggested Questions */}
      {document.suggested_questions?.length > 0 && (
        <div className="px-4 py-2.5 border-t border-finguard-border bg-finguard-paper flex flex-wrap gap-1.5">
          {document.suggested_questions.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => sendQuestion(q)}
              disabled={loading}
              className="text-left px-2.5 py-1 rounded-lg bg-finguard-canvas hover:bg-finguard-plumWash hover:text-finguard-plum border border-finguard-border text-[11px] text-finguard-ink transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="p-3 border-t border-finguard-border bg-finguard-paper flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Đặt câu hỏi về lãi suất, phí phạt hoặc quyền lợi của bạn..."
          className="flex-1 rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-xs text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white disabled:opacity-50 transition-colors shrink-0"
          aria-label="Gửi câu hỏi"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
