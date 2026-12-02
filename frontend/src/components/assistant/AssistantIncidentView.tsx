'use client';

import React from 'react';
import { DecisionAdvisorCard } from './DecisionAdvisorCard';
import { IncidentReportModal } from './IncidentReportModal';
import type {
  IncidentReport,
  ScamScanResult,
  TransactionItem,
  UserPersona,
} from '@/types/finguard';

interface AssistantIncidentViewProps {
  subView: 'ADVISOR' | 'INCIDENT';
  onSubViewChange: (view: 'ADVISOR' | 'INCIDENT') => void;
  persona: UserPersona;
  linkedDocName: string | null;
  incidentReport: IncidentReport | null;
  linkedScan: ScamScanResult | null;
  flaggedTransactions: TransactionItem[];
  onReportGenerated: (report: IncidentReport) => void;
  onAdvisorOptionChosen: (option: string) => void;
  onExportSuccess: (format: string) => void;
}

export function AssistantIncidentView({
  subView,
  onSubViewChange,
  persona,
  linkedDocName,
  incidentReport,
  linkedScan,
  flaggedTransactions,
  onReportGenerated,
  onAdvisorOptionChosen,
  onExportSuccess,
}: AssistantIncidentViewProps) {
  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-finguard-ink tracking-tight">
            Trợ lý quyết định & báo cáo sự cố
          </h1>
          <p className="text-sm text-finguard-muted mt-1 max-w-2xl">
            Xin lời khuyên trước khi xuống tiền hoặc tự động đóng gói bằng chứng khi nghi ngờ bị lừa đảo.
          </p>
        </div>

        <div
          className="inline-flex rounded-lg bg-finguard-paper border border-finguard-border p-1 self-start sm:self-auto"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'ADVISOR'}
            onClick={() => onSubViewChange('ADVISOR')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'ADVISOR'
                ? 'bg-finguard-plum text-white'
                : 'text-finguard-muted hover:text-finguard-ink'
            }`}
          >
            Cố vấn chi tiêu
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'INCIDENT'}
            onClick={() => onSubViewChange('INCIDENT')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'INCIDENT'
                ? 'bg-finguard-plum text-white'
                : 'text-finguard-muted hover:text-finguard-ink'
            }`}
          >
            Hồ sơ báo cáo sự cố
          </button>
        </div>
      </div>

      {subView === 'ADVISOR' ? (
        <DecisionAdvisorCard
          persona={persona}
          linkedDocName={linkedDocName}
          onSelectOption={onAdvisorOptionChosen}
        />
      ) : (
        <IncidentReportModal
          report={incidentReport}
          linkedScan={linkedScan}
          flaggedTransactions={flaggedTransactions}
          unmaskedPhone={persona.unmasked_phone}
          onReportGenerated={onReportGenerated}
          onExportSuccess={onExportSuccess}
        />
      )}
    </div>
  );
}
