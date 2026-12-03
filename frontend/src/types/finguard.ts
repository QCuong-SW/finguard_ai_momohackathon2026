export type RiskLevel = 'SAFE' | 'SUSPICIOUS' | 'CRITICAL';

export interface ManipulationTactic {
  tactic: string;
  evidence: string;
  explanation: string;
}

export interface UrlAnalysis {
  url: string;
  is_phishing: boolean;
  domain_age_days: number;
  warning: string;
}

export interface ScamScanResult {
  scan_id: string;
  risk_score: number;
  risk_level: RiskLevel;
  summary: string;
  psychological_manipulation: ManipulationTactic[];
  url_analysis: UrlAnalysis | null;
  actionable_checklist: string[];
  original_content?: string;
  input_type?: 'TEXT' | 'IMAGE' | 'URL';
  scanned_at?: string;
}

export interface BurnRate {
  days_passed_percent: number;
  budget_spent_percent: number;
  status: 'ON_TRACK' | 'FAST_BURN_WARNING' | 'OVER_BUDGET';
  message: string;
}

export interface TransactionItem {
  id: string;
  amount: number;
  category: string;
  recipient: string;
  timestamp: string;
  is_anomaly: boolean;
  anomaly_reason: string | null;
  status?: 'PENDING_REVIEW' | 'VERIFIED' | 'REPORTED';
}

export interface FinancialHealthData {
  period: string;
  anomaly_count: number;
  balance: number;
  monthly_budget: number;
  spent_this_month: number;
  burn_rate: BurnRate;
  recent_transactions: TransactionItem[];
}

export interface UserPersona {
  email?: string;
  full_name: string;
  masked_phone: string;
  unmasked_phone?: string;
  masked_account: string;
  unmasked_account?: string;
  monthly_income: number;
  safe_spending_limit: number;
  risk_appetite: 'LOW' | 'MODERATE' | 'HIGH';
  risk_label: string;
  emergency_fund: number;
  emergency_fund_months?: number;
  spending_habits: { category: string; amount: number; share: number }[];
}

export interface HiddenTrap {
  category: string;
  clause_snippet: string;
  trap_warning: string;
  page_ref?: string;
}

export interface RagDocumentResult {
  document_id: string;
  document_name: string;
  doc_type: 'LOAN_CONTRACT' | 'CREDIT_TERMS' | 'INVESTMENT_PROPOSAL' | 'REGULATION_GUIDE';
  risk_rating: 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK';
  summary: string;
  hidden_traps: HiddenTrap[];
  suggested_questions: string[];
}

export interface RagChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: { source: string; page: string; excerpt: string }[];
  timestamp: string;
}

export interface KnowledgeDocItem {
  id: string;
  title: string;
  category: string;
  source: string;
  updated_at: string;
  summary: string;
  doc_type: RagDocumentResult['doc_type'];
  sample_result: RagDocumentResult;
}

export interface AdvisorDecisionPayload {
  proposed_action: 'SPENDING' | 'INVESTMENT' | 'BORROWING';
  amount: number;
  category: string;
  notes?: string;
  linked_document_id?: string | null;
}

export interface AdvisorDecisionResult {
  advice_id: string;
  recommendation: 'PROCEED' | 'CAUTION_HOLD' | 'STRONGLY_DISCOURAGED';
  headline: string;
  personalized_analysis: {
    current_budget_status: string;
    upcoming_obligations: string;
    emergency_fund_impact: string;
  };
  action_options: {
    option: string;
    description: string;
  }[];
}

export interface IncidentTimelineEvent {
  time: string;
  event: string;
}

export interface IncidentReport {
  incident_code: string;
  status: 'DRAFT' | 'READY_FOR_EXPORT' | 'SUBMITTED';
  generated_at: string;
  victim_info: {
    name: string;
    masked_phone: string;
  };
  executive_summary: string;
  total_financial_loss: number;
  timeline: IncidentTimelineEvent[];
  evidence_files: string[];
  download_pdf_url: string;
}

export interface AuditLogItem {
  id: string;
  action: 'LOGIN' | 'SCAN' | 'EXPORT' | 'DATA_DELETE' | 'PII_MASK';
  detail: string;
  ip_address_masked: string;
  created_at: string;
}

export type ActiveTab =
  | 'OVERVIEW'
  | 'SCAM'
  | 'FINANCE'
  | 'RAG'
  | 'ASSISTANT'
  | 'PRIVACY'
  | 'PROFILE';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  description?: string;
}
