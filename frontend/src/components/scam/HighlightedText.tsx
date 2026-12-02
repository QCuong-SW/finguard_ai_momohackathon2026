'use client';

import React, { useState } from 'react';
import { Brain, AlertCircle } from 'lucide-react';
import type { ManipulationTactic } from '@/types/finguard';

interface HighlightedTextProps {
  originalText: string;
  tactics: ManipulationTactic[];
}

interface TextSegment {
  text: string;
  tacticIndex: number | null;
}

function segmentTextByEvidence(
  source: string,
  tactics: ManipulationTactic[]
): TextSegment[] {
  if (!source || tactics.length === 0) {
    return [{ text: source, tacticIndex: null }];
  }

  const lowerSource = source.toLowerCase();
  const matches: { start: number; end: number; tacticIndex: number }[] = [];

  tactics.forEach((tactic, idx) => {
    const cleaned = tactic.evidence
      .replace(/^\.{2,}/, '')
      .replace(/\.{2,}$/, '')
      .trim();
    if (!cleaned) return;

    // Try exact substring match first, then first 4-word phrase fallback
    let pos = lowerSource.indexOf(cleaned.toLowerCase());
    let matchLen = cleaned.length;

    if (pos === -1) {
      const words = cleaned.split(/\s+/).filter(Boolean);
      const shortPhrase = words.slice(0, Math.min(4, words.length)).join(' ');
      if (shortPhrase.length >= 6) {
        pos = lowerSource.indexOf(shortPhrase.toLowerCase());
        matchLen = shortPhrase.length;
      }
    }

    if (pos !== -1) {
      matches.push({ start: pos, end: pos + matchLen, tacticIndex: idx });
    }
  });

  if (matches.length === 0) {
    return [{ text: source, tacticIndex: null }];
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start < cursor) continue;
    if (m.start > cursor) {
      segments.push({
        text: source.slice(cursor, m.start),
        tacticIndex: null,
      });
    }
    segments.push({
      text: source.slice(m.start, m.end),
      tacticIndex: m.tacticIndex,
    });
    cursor = m.end;
  }

  if (cursor < source.length) {
    segments.push({ text: source.slice(cursor), tacticIndex: null });
  }

  return segments;
}

export function HighlightedText({
  originalText,
  tactics,
}: HighlightedTextProps) {
  const [selectedTactic, setSelectedTactic] = useState<number | null>(
    tactics.length > 0 ? 0 : null
  );

  const segments = segmentTextByEvidence(originalText, tactics);

  return (
    <div className="space-y-4">
      {/* Annotated Message Transcript */}
      <div className="rounded-xl border border-finguard-border bg-finguard-canvas p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-finguard-muted">
            Bản trích xuất nội dung đã đánh dấu bằng chứng thao túng (XAI)
          </span>
          {tactics.length > 0 && (
            <span className="text-xs font-medium text-finguard-alert">
              {tactics.length} cụm từ rủi ro
            </span>
          )}
        </div>
        <p className="font-serif text-[15px] leading-relaxed text-finguard-ink whitespace-pre-wrap break-words">
          {segments.map((seg, i) => {
            if (seg.tacticIndex === null) {
              return <React.Fragment key={i}>{seg.text}</React.Fragment>;
            }
            const isActive = selectedTactic === seg.tacticIndex;
            return (
              <mark
                key={i}
                onClick={() => setSelectedTactic(seg.tacticIndex)}
                className={`cursor-pointer rounded px-1 py-0.5 transition-colors border-b-2 ${
                  isActive
                    ? 'bg-finguard-alert/15 text-finguard-ink border-finguard-alert font-medium'
                    : 'bg-finguard-warnWash text-finguard-ink border-finguard-warn hover:bg-finguard-alert/10'
                }`}
                title={tactics[seg.tacticIndex]?.tactic}
              >
                {seg.text}
              </mark>
            );
          })}
        </p>
      </div>

      {/* XAI Tactic Cards */}
      {tactics.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-finguard-ink">
            <Brain className="w-4 h-4 text-finguard-plum" />
            <span>Giải mã kịch bản thao túng tâm lý</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tactics.map((item, idx) => {
              const isSelected = selectedTactic === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedTactic(idx)}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    isSelected
                      ? 'border-finguard-alert/40 bg-finguard-alertWash/60'
                      : 'border-finguard-border bg-finguard-paper hover:bg-finguard-canvas'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-finguard-alert leading-snug">
                      {item.tactic}
                    </span>
                    <AlertCircle className="w-3.5 h-3.5 text-finguard-alert shrink-0 mt-0.5" />
                  </div>
                  <p className="font-serif italic text-xs text-finguard-muted mt-1.5 line-clamp-2">
                    “{item.evidence}”
                  </p>
                  <p className="text-xs text-finguard-ink mt-2 leading-relaxed">
                    {item.explanation}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl border border-finguard-safe/25 bg-finguard-safeWash text-xs text-finguard-safe">
          Không phát hiện cụm từ đe dọa, giả danh cơ quan chức năng hoặc thúc ép chuyển tiền khẩn cấp.
        </div>
      )}
    </div>
  );
}
