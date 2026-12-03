'use client';

import React, { useEffect, useState } from 'react';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  XOctagon,
  Wallet,
  Calendar,
  Shield,
} from 'lucide-react';
import { apiService } from '@/services/api';
import { formatVnd } from '@/lib/format';
import { SensitiveValue } from '@/components/privacy/SensitiveFieldContext';
import { AiThinkingIndicator } from '@/components/common/AiThinkingIndicator';
import type {
  AdvisorDecisionPayload,
  AdvisorDecisionResult,
  UserPersona,
} from '@/types/finguard';

interface DecisionAdvisorCardProps {
  persona: UserPersona;
  linkedDocName?: string | null;
  initialAmount?: number;
  initialAction?: AdvisorDecisionPayload['proposed_action'];
  initialNotes?: string;
  onSelectOption?: (optionTitle: string) => void;
}

export function DecisionAdvisorCard({
  persona,
  linkedDocName,
  initialAmount,
  initialAction,
  initialNotes,
  onSelectOption,
}: DecisionAdvisorCardProps) {
  const [proposedAction, setProposedAction] =
    useState<AdvisorDecisionPayload['proposed_action']>(
      initialAction || 'SPENDING'
    );
  const [amount, setAmount] = useState(
    initialAmount ? String(initialAmount) : '4200000'
  );
  const [category, setCategory] = useState('Mua sắm / Điện tử');
  const [notes, setNotes] = useState(
    initialNotes ||
      'Dự định mua tai nghe Bluetooth mới bằng hình thức trả góp 3 tháng'
  );
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AdvisorDecisionResult | null>(null);
  const [chosenOption, setChosenOption] = useState<string | null>(null);

  useEffect(() => {
    if (initialAmount && initialAmount > 0) {
      setAmount(String(initialAmount));
    }
    if (initialAction) {
      setProposedAction(initialAction);
      if (initialAction === 'BORROWING') {
        setCategory('Vay tiêu dùng / Trả góp');
      } else if (initialAction === 'INVESTMENT') {
        setCategory('Đầu tư tài chính');
      }
    }
    if (initialNotes) {
      setNotes(initialNotes);
    }
  }, [initialAmount, initialAction, initialNotes, linkedDocName]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) return;

    setLoading(true);
    setChosenOption(null);
    try {
      const res = await apiService.getAdvisorDecision({
        proposed_action: proposedAction,
        amount: numeric,
        category,
        notes,
        linked_document_id: linkedDocName || null,
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const badgeStyles = {
    PROCEED: {
      label: 'Nên tiến hành',
      cls: 'bg-finguard-safeWash text-finguard-safe border-finguard-safe/25',
      Icon: CheckCircle2,
    },
    CAUTION_HOLD: {
      label: 'Cân nhắc trì hoãn',
      cls: 'bg-finguard-warnWash text-finguard-warn border-finguard-warn/25',
      Icon: AlertTriangle,
    },
    STRONGLY_DISCOURAGED: {
      label: 'Không khuyến nghị',
      cls: 'bg-finguard-alertWash text-finguard-alert border-finguard-alert/25',
      Icon: XOctagon,
    },
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleAnalyze}
        className="rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-finguard-ink flex items-center gap-2">
              <Scale className="w-5 h-5 text-finguard-plum" />
              <span>Trợ lý cố vấn quyết định tài chính</span>
            </h2>
            <div className="text-xs text-finguard-muted mt-1 flex flex-wrap items-center gap-1">
              <span>Đối chiếu dự định chi tiêu hoặc vay vốn với thu nhập</span>
              <SensitiveValue
                fieldId="persona_monthly_income"
                value={formatVnd(persona.monthly_income)}
                label="thu nhập hàng tháng"
                textClassName="text-xs font-medium text-finguard-ink"
                compact
              />
              <span>và chu kỳ hóa đơn cố định của bạn.</span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-finguard-canvas border border-finguard-border text-xs font-medium text-finguard-ink">
            Hồ sơ: {persona.risk_label}
          </span>
        </div>

        {/* Action Type */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'SPENDING', label: 'Mua sắm / Chi tiêu' },
              { id: 'INVESTMENT', label: 'Gói đầu tư' },
              { id: 'BORROWING', label: 'Vay / Trả góp' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setProposedAction(opt.id)}
              className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                proposedAction === opt.id
                  ? 'bg-finguard-plumWash border-finguard-plum text-finguard-plum'
                  : 'bg-finguard-canvas border-finguard-border text-finguard-muted hover:text-finguard-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-finguard-ink">
              Số tiền dự kiến (VNĐ)
            </label>
            <input
              type="number"
              min={10000}
              step={10000}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm font-semibold text-finguard-ink tabular-nums focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {[800000, 4200000, 12000000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(String(val))}
                  className="px-2 py-0.5 rounded bg-finguard-canvas border border-finguard-border text-[11px] text-finguard-muted hover:text-finguard-plum hover:border-finguard-plum/40 tabular-nums"
                >
                  {(val / 1000000).toFixed(1).replace('.0', '')} triệu
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-finguard-ink">
              Danh mục liên quan
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
            >
              <option value="Mua sắm / Điện tử">Mua sắm / Điện tử</option>
              <option value="Di chuyển / Xe cộ">Di chuyển / Xe cộ</option>
              <option value="Đầu tư chứng chỉ quỹ">Đầu tư chứng chỉ quỹ</option>
              <option value="Vay tiêu dùng">Vay tiêu dùng</option>
              <option value="Giáo dục / Khóa học">Giáo dục / Khóa học</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-finguard-ink">
            Mô tả ngắn về dự định của bạn
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ví dụ: Mua xe máy trả góp 3 triệu/tháng trong 12 tháng..."
            className="w-full rounded-lg border border-finguard-border bg-finguard-canvas px-3.5 py-2.5 text-sm text-finguard-ink focus:outline-none focus:bg-finguard-paper focus:border-finguard-plum"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-lg bg-finguard-plum hover:bg-finguard-plumHover text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {loading ? 'Đang đối chiếu hồ sơ cá nhân...' : 'Nhận khuyến nghị cá nhân hóa'}
          </button>

          {linkedDocName && (
            <span className="text-xs text-finguard-muted">
              Đang đối chiếu kèm: <strong className="text-finguard-ink">{linkedDocName}</strong>
            </span>
          )}
        </div>
      </form>

      {loading && (
        <AiThinkingIndicator
          variant="card"
          title="Cố vấn AI đang tính tác động lên ví của bạn"
          subtitle="Đối chiếu thu nhập hàng tháng, nghĩa vụ cố định và quỹ dự phòng khẩn cấp..."
          steps={[
            'Kiểm tra ngân sách tháng',
            'Tính tỷ lệ nghĩa vụ trả nợ',
            'Đánh giá quỹ dự phòng',
          ]}
        />
      )}

      {/* Advisor Recommendation Result */}
      {!loading && result && (
        <section className="animate-fade-slide-up rounded-2xl bg-finguard-paper border border-finguard-border p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-finguard-border">
            {(() => {
              const meta = badgeStyles[result.recommendation];
              const Icon = meta.Icon;
              return (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${meta.cls}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{meta.label}</span>
                </span>
              );
            })()}
            <span className="text-xs text-finguard-muted tabular-nums">
              Mã tư vấn: {result.advice_id}
            </span>
          </div>

          <h3 className="text-lg font-bold text-finguard-ink leading-snug">
            {result.headline}
          </h3>

          {/* 3-Dimension Persona Impact */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-finguard-ink">
                <Wallet className="w-3.5 h-3.5 text-finguard-plum" />
                <span>Ngân sách hiện tại</span>
              </div>
              <p className="text-xs text-finguard-muted leading-relaxed">
                {result.personalized_analysis.current_budget_status}
              </p>
            </div>

            <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-finguard-ink">
                <Calendar className="w-3.5 h-3.5 text-finguard-warn" />
                <span>Nghĩa vụ cố định sắp tới</span>
              </div>
              <p className="text-xs text-finguard-muted leading-relaxed">
                {result.personalized_analysis.upcoming_obligations}
              </p>
            </div>

            <div className="rounded-xl bg-finguard-canvas border border-finguard-border p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-finguard-ink">
                <Shield className="w-3.5 h-3.5 text-finguard-safe" />
                <span>Tác động quỹ dự phòng</span>
              </div>
              <p className="text-xs text-finguard-muted leading-relaxed">
                {result.personalized_analysis.emergency_fund_impact}
              </p>
            </div>
          </div>

          {/* Alternative Options */}
          {result.action_options?.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-finguard-ink">
                Phương án hành động đề xuất
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.action_options.map((opt, idx) => {
                  const isChosen = chosenOption === opt.option;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setChosenOption(opt.option);
                        onSelectOption?.(opt.option);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-colors ${
                        isChosen
                          ? 'border-finguard-safe bg-finguard-safeWash/50'
                          : 'border-finguard-border bg-finguard-paper hover:border-finguard-plum/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-finguard-ink">
                          {opt.option}
                        </span>
                        {isChosen && (
                          <CheckCircle2 className="w-4 h-4 text-finguard-safe shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-finguard-muted mt-1 leading-relaxed">
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
