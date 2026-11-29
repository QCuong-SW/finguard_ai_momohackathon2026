'use client';

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface SensitiveFieldMeta {
  id: string;
  label: string;
  description: string;
  defaultMasked?: boolean;
}

export const SENSITIVE_FIELD_GROUPS: SensitiveFieldMeta[] = [
  {
    id: 'finance_balance',
    label: 'Số dư khả dụng',
    description: 'Tổng số dư hiện có trong ví và tài khoản liên kết.',
  },
  {
    id: 'finance_account',
    label: 'Số tài khoản liên kết',
    description: 'Số tài khoản ngân hàng hiển thị ở màn hình dòng tiền.',
    defaultMasked: true,
  },
  {
    id: 'persona_safe_limit',
    label: 'Ngưỡng chi tiêu an toàn',
    description: 'Hạn mức khuyến nghị cho mỗi giao dịch đơn lẻ.',
  },
  {
    id: 'persona_emergency_fund',
    label: 'Quỹ dự phòng khẩn cấp',
    description: 'Khoản tiền dự trữ cho tình huống phát sinh.',
  },
  {
    id: 'persona_monthly_income',
    label: 'Thu nhập hàng tháng',
    description: 'Mức thu nhập làm căn cứ cho Cố vấn chi tiêu.',
  },
  {
    id: 'burn_spent',
    label: 'Số tiền đã chi tháng này',
    description: 'Tổng chi tiêu thực tế trên thanh tốc độ tiêu ngân sách.',
  },
  {
    id: 'burn_budget',
    label: 'Hạn mức ngân sách tháng',
    description: 'Mục tiêu chi tiêu tối đa hàng tháng của bạn.',
  },
  {
    id: 'burn_remaining',
    label: 'Ngân sách còn lại an toàn',
    description: 'Phần hạn mức còn lại có thể chi tiêu trong tháng.',
  },
  {
    id: 'incident_victim_phone',
    label: 'Số điện thoại hồ sơ sự cố',
    description: 'Số điện thoại hiển thị trong bản xem trước đơn trình báo.',
    defaultMasked: true,
  },
  {
    id: 'incident_total_loss',
    label: 'Tổng thiệt hại tài chính',
    description: 'Số tiền thiệt hại ước tính trong hồ sơ sự cố.',
  },
];

interface SensitiveFieldContextValue {
  globalMask: boolean;
  overrides: Record<string, boolean>;
  hasCustomOverrides: boolean;
  isFieldMasked: (fieldId: string, defaultMasked?: boolean) => boolean;
  toggleField: (fieldId: string, defaultMasked?: boolean, label?: string) => void;
  setAllMasked: (masked: boolean) => void;
}

const SensitiveFieldContext = createContext<SensitiveFieldContextValue | null>(
  null
);

interface SensitiveFieldProviderProps {
  children: React.ReactNode;
  onFieldToggle?: (fieldId: string, masked: boolean, label?: string) => void;
  onMasterToggle?: (masked: boolean) => void;
}

export function SensitiveFieldProvider({
  children,
  onFieldToggle,
  onMasterToggle,
}: SensitiveFieldProviderProps) {
  const [globalMask, setGlobalMask] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const isFieldMasked = useCallback(
    (fieldId: string, defaultMasked?: boolean): boolean => {
      if (fieldId in overrides) {
        return overrides[fieldId];
      }
      if (globalMask) {
        return true;
      }
      return Boolean(defaultMasked);
    },
    [globalMask, overrides]
  );

  const toggleField = useCallback(
    (fieldId: string, defaultMasked?: boolean, label?: string) => {
      const current =
        fieldId in overrides
          ? overrides[fieldId]
          : globalMask
          ? true
          : Boolean(defaultMasked);
      const next = !current;
      setOverrides((prev) => ({ ...prev, [fieldId]: next }));
      onFieldToggle?.(fieldId, next, label);
    },
    [globalMask, overrides, onFieldToggle]
  );

  const setAllMasked = useCallback(
    (masked: boolean) => {
      setGlobalMask(masked);
      if (masked) {
        setOverrides({});
      } else {
        const revealedDefaults: Record<string, boolean> = {};
        for (const field of SENSITIVE_FIELD_GROUPS) {
          if (field.defaultMasked) {
            revealedDefaults[field.id] = false;
          }
        }
        setOverrides(revealedDefaults);
      }
      onMasterToggle?.(masked);
    },
    [onMasterToggle]
  );

  const hasCustomOverrides = useMemo(() => {
    const keys = Object.keys(overrides);
    if (keys.length === 0) return false;
    return keys.some((k) => {
      const meta = SENSITIVE_FIELD_GROUPS.find((g) => g.id === k);
      const expectedWithoutOverride = globalMask || Boolean(meta?.defaultMasked);
      return overrides[k] !== expectedWithoutOverride;
    });
  }, [globalMask, overrides]);

  const value = useMemo<SensitiveFieldContextValue>(
    () => ({
      globalMask,
      overrides,
      hasCustomOverrides,
      isFieldMasked,
      toggleField,
      setAllMasked,
    }),
    [
      globalMask,
      overrides,
      hasCustomOverrides,
      isFieldMasked,
      toggleField,
      setAllMasked,
    ]
  );

  return (
    <SensitiveFieldContext.Provider value={value}>
      {children}
    </SensitiveFieldContext.Provider>
  );
}

export function useSensitiveFields(): SensitiveFieldContextValue {
  const ctx = useContext(SensitiveFieldContext);
  if (!ctx) {
    throw new Error(
      'useSensitiveFields must be used inside SensitiveFieldProvider'
    );
  }
  return ctx;
}

interface SensitiveValueProps {
  fieldId: string;
  value: string;
  maskedValue?: string;
  defaultMasked?: boolean;
  label?: string;
  className?: string;
  textClassName?: string;
  compact?: boolean;
}

export function SensitiveValue({
  fieldId,
  value,
  maskedValue = '•••••••• đ',
  defaultMasked = false,
  label,
  className = '',
  textClassName = '',
  compact = false,
}: SensitiveValueProps) {
  const { isFieldMasked, toggleField } = useSensitiveFields();
  const masked = isFieldMasked(fieldId, defaultMasked);

  return (
    <span
      className={`inline-flex items-center gap-1 min-w-0 max-w-full align-baseline ${className}`}
    >
      <span className={`tabular-nums whitespace-nowrap ${textClassName}`}>
        {masked ? maskedValue : value}
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleField(fieldId, defaultMasked, label);
        }}
        aria-pressed={masked}
        aria-label={
          masked
            ? `Hiện ${label || 'thông tin nhạy cảm'}`
            : `Ẩn ${label || 'thông tin nhạy cảm'}`
        }
        title={masked ? 'Hiện thông tin này' : 'Ẩn thông tin này'}
        className={`no-print inline-flex items-center justify-center rounded-md text-finguard-muted hover:text-finguard-plum hover:bg-finguard-canvas transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-finguard-plum ${
          compact ? 'w-5 h-5' : 'w-6 h-6'
        }`}
      >
        {masked ? (
          <Eye className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        ) : (
          <EyeOff className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        )}
      </button>
    </span>
  );
}
