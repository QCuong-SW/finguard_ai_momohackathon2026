'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, X, Sparkles, ArrowUpRight, GripVertical } from 'lucide-react';
import { apiService } from '@/services/api';
import { useSensitiveFields } from '@/components/privacy/SensitiveFieldContext';
import { AiThinkingIndicator } from '@/components/common/AiThinkingIndicator';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
}

interface FloatingAdvisorBotProps {
  onOpenFullAdvisor: () => void;
}

const QUICK_PROMPTS = [
  'Tháng này tôi có nên mua tai nghe 4,2 triệu không?',
  'Vay tiêu dùng 15 triệu có ảnh hưởng quỹ dự phòng không?',
  'Mua điện thoại 8 triệu trả góp có an toàn không?',
];

const FAB_SIZE = 56;
const MARGIN = 16;

export function FloatingAdvisorBot({
  onOpenFullAdvisor,
}: FloatingAdvisorBotProps) {
  const { globalMask } = useSensitiveFields();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [snappedSide, setSnappedSide] = useState<'left' | 'right'>('right');
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'bot_welcome',
      role: 'assistant',
      content:
        'Chào bạn! Nhập khoản dự định chi hoặc vay, mình sẽ chấm nhanh theo hạn mức ví và quỹ dự phòng của bạn.',
      time: 'Sẵn sàng',
    },
  ]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Initialize default bottom-right position & keep snapped to edge on resize
  useEffect(() => {
    const initOrClamp = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setPos((prev) => {
        if (!prev) {
          return {
            x: Math.max(MARGIN, vw - FAB_SIZE - MARGIN),
            y: Math.max(MARGIN, vh - FAB_SIZE - 28),
          };
        }
        const edgeX =
          snappedSide === 'left'
            ? MARGIN
            : Math.max(MARGIN, vw - FAB_SIZE - MARGIN);
        return {
          x: edgeX,
          y: Math.min(Math.max(MARGIN, prev.y), vh - FAB_SIZE - MARGIN),
        };
      });
    };
    initOrClamp();
    window.addEventListener('resize', initOrClamp);
    return () => window.removeEventListener('resize', initOrClamp);
  }, [snappedSide]);

  useEffect(() => {
    if (open) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, asking, open]);

  const maskMoney = (text: string) =>
    globalMask
      ? text.replace(
          /\b\d{1,3}(?:[.,]\d{3})+(?:\s?(?:đ|VNĐ|VND))?/gi,
          '•••••• đ'
        )
      : text;

  const sendQuestion = async (raw: string) => {
    const question = raw.trim();
    if (!question || asking) return;

    const nowTime = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', content: question, time: nowTime },
    ]);
    setInput('');
    setAsking(true);

    try {
      const lower = question.toLowerCase();
      const numMatch = question.match(/(\d+(?:[.,]\d+)?)\s*(tr|triệu)/i);
      const parsedAmount = numMatch
        ? Math.round(parseFloat(numMatch[1].replace(',', '.')) * 1000000)
        : 4200000;
      const proposedAction =
        lower.includes('vay') || lower.includes('nợ')
          ? 'BORROWING'
          : lower.includes('đầu tư')
          ? 'INVESTMENT'
          : 'SPENDING';

      const res = await apiService.getAdvisorDecision({
        proposed_action: proposedAction,
        amount: parsedAmount,
        category:
          proposedAction === 'BORROWING'
            ? 'Vay tiêu dùng'
            : 'Mua sắm / Cá nhân',
        notes: question,
      });

      const reply = `${res.headline}\n${res.personalized_analysis.current_budget_status}`;
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: reply,
          time: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: 'Tạm thời chưa kết nối được Cố vấn AI. Bạn thử lại sau vài giây nhé.',
          time: nowTime,
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) >= 5) {
      drag.moved = true;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const nextX = Math.min(
      Math.max(MARGIN, drag.originX + dx),
      vw - FAB_SIZE - MARGIN
    );
    const nextY = Math.min(
      Math.max(MARGIN, drag.originY + dy),
      vh - FAB_SIZE - MARGIN
    );
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setDragging(false);
    if (!drag) return;

    if (!drag.moved) {
      setOpen((prev) => !prev);
      return;
    }

    // Magnetic snap to the nearest horizontal screen edge (left or right)
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setPos((prev) => {
      if (!prev) return prev;
      const centerX = prev.x + FAB_SIZE / 2;
      const snapLeft = centerX < vw / 2;
      setSnappedSide(snapLeft ? 'left' : 'right');
      return {
        x: snapLeft ? MARGIN : Math.max(MARGIN, vw - FAB_SIZE - MARGIN),
        y: Math.min(Math.max(MARGIN, prev.y), vh - FAB_SIZE - MARGIN),
      };
    });
  };

  if (!pos) return null;

  // Smart popover anchoring so it never clips off-screen
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const openLeft = pos.x > vw / 2;
  const openAbove = pos.y > vh / 2;

  return (
    <div
      className={`no-print fixed z-50 ${
        dragging
          ? ''
          : 'transition-[left,top] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
      }`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
    >
      {/* Floating Popover Chat */}
      {open && (
        <div
          className={`animate-pop-in absolute w-[330px] sm:w-[360px] rounded-2xl bg-finguard-paper border border-finguard-border shadow-2xl flex flex-col overflow-hidden ${
            openLeft ? 'right-0' : 'left-0'
          } ${openAbove ? 'bottom-[68px]' : 'top-[68px]'}`}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-finguard-plum text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-white/15 inline-flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold leading-tight truncate">
                  Cố vấn chi tiêu AI
                </div>
                <div className="text-[10px] text-white/80">
                  Hỏi nhanh theo hạn mức ví của bạn
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenFullAdvisor();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/15 hover:bg-white/25 text-[10px] font-semibold transition-colors"
                title="Mở Cố vấn đầy đủ"
              >
                <span>Chi tiết</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng trợ lý AI"
                className="p-1 rounded-md hover:bg-white/20 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="p-3.5 space-y-3 max-h-[280px] overflow-y-auto bg-finguard-canvas/60">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`animate-pop-in flex flex-col ${
                  m.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-finguard-plum text-white rounded-br-sm'
                      : 'bg-finguard-paper border border-finguard-border text-finguard-ink rounded-bl-sm'
                  }`}
                >
                  {m.role === 'assistant' ? maskMoney(m.content) : m.content}
                </div>
                <span className="text-[10px] text-finguard-muted mt-0.5 px-1 tabular-nums">
                  {m.time}
                </span>
              </div>
            ))}

            {asking && (
              <AiThinkingIndicator
                variant="bubble"
                title="Cố vấn AI đang tính dòng tiền"
              />
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Suggestion Chips */}
          <div className="px-3 py-2 border-t border-finguard-border bg-finguard-paper flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={asking}
                onClick={() => void sendQuestion(q)}
                className="text-left px-2 py-1 rounded-lg bg-finguard-canvas hover:bg-finguard-plumWash hover:text-finguard-plum border border-finguard-border text-[10px] text-finguard-ink transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="p-2.5 border-t border-finguard-border bg-finguard-paper flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ví dụ: Có nên mua điện thoại 8 triệu?"
              className="flex-1 rounded-lg border border-finguard-border bg-finguard-canvas px-3 py-2 text-xs text-finguard-ink placeholder:text-finguard-muted/70 focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
            <button
              type="submit"
              disabled={asking || !input.trim()}
              aria-label="Gửi câu hỏi"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white disabled:opacity-50 transition-colors shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Draggable Floating Bot Icon */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-label="Mở hoặc kéo thả Cố vấn AI"
        title="Bấm để hỏi Cố vấn AI · Giữ và kéo để di chuyển khắp màn hình"
        className={`group relative w-14 h-14 rounded-full bg-finguard-plum hover:bg-finguard-plumHover text-white shadow-lg hover:shadow-xl flex items-center justify-center touch-none select-none transition-shadow ${
          dragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
        } transition-transform duration-150`}
      >
        <Bot className="w-6 h-6" />
        {/* Live green online dot */}
        <span className="absolute top-1 right-1 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white" />
        {/* Subtle drag hint badge on hover */}
        <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-finguard-ink text-white text-[10px] font-medium px-2 py-0.5 shadow flex items-center gap-1">
          <GripVertical className="w-2.5 h-2.5 opacity-75" />
          <span>Cố vấn AI</span>
        </span>
      </button>
    </div>
  );
}
