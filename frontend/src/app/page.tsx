'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiService } from '@/services/api';
import mockFinance from '@/services/mockData/mockFinance.json';
import { AppShell } from '@/components/layout/AppShell';
import { ToastContainer } from '@/components/layout/ToastContainer';
import { OverviewView } from '@/components/overview/OverviewView';
import { ScamScannerView } from '@/components/scam/ScamScannerView';
import { FinanceRadarView } from '@/components/finance/FinanceRadarView';
import { RagStudioView } from '@/components/rag/RagStudioView';
import { AssistantIncidentView } from '@/components/assistant/AssistantIncidentView';
import { FloatingAdvisorBot } from '@/components/assistant/FloatingAdvisorBot';
import { PrivacySecurityView } from '@/components/privacy/PrivacySecurityView';
import { ProfileView } from '@/components/profile/ProfileView';
import { SensitiveFieldProvider } from '@/components/privacy/SensitiveFieldContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { AuthScreen } from '@/components/auth/AuthScreen';
import type {
  ActiveTab,
  AuditLogItem,
  FinancialHealthData,
  IncidentReport,
  RagDocumentResult,
  ScamScanResult,
  ToastItem,
  TransactionItem,
} from '@/types/finguard';

export default function FinGuardApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('OVERVIEW');
  const [assistantSubView, setAssistantSubView] = useState<
    'ADVISOR' | 'INCIDENT'
  >('ADVISOR');

  const [cardFrozen, setCardFrozen] = useState(false);

  // Auth & Domain States
  const [authStatus, setAuthStatus] = useState<
    'CHECKING' | 'UNAUTHENTICATED' | 'AUTHENTICATED'
  >('CHECKING');
  const [persona, setPersona] = useState(() => apiService.getPersona());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [financeData, setFinanceData] = useState<FinancialHealthData>(
    mockFinance as FinancialHealthData
  );
  const [latestScan, setLatestScan] = useState<ScamScanResult | null>(null);
  const [scanHistory, setScanHistory] = useState<ScamScanResult[]>([]);
  const [activeDoc, setActiveDoc] = useState<RagDocumentResult | null>(null);
  const [incidentReport, setIncidentReport] = useState<IncidentReport | null>(
    null
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(() =>
    apiService.getAuditLogs()
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (tone: ToastItem['tone'], title: string, description?: string) => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, tone, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const appendAudit = useCallback(
    (action: AuditLogItem['action'], detail: string) => {
      const now = new Date();
      const stamp = `${now.toLocaleDateString('vi-VN')} ${now.toLocaleTimeString(
        'vi-VN',
        { hour: '2-digit', minute: '2-digit' }
      )}`;
      setAuditLogs((prev) => [
        {
          id: `aud_${Date.now()}`,
          action,
          detail,
          ip_address_masked: '14.161.***.42',
          created_at: stamp,
        },
        ...prev,
      ]);
    },
    []
  );

  const syncUserWorkspace = useCallback(async () => {
    apiService
      .fetchPersonaFromServer()
      .then((serverPersona) => {
        if (serverPersona) {
          setPersona((prev) => ({
            ...prev,
            ...serverPersona,
          }));
        }
      })
      .catch(() => {});

    apiService
      .getFinancialHealth()
      .then((data) => {
        if (data && data.recent_transactions) {
          setFinanceData(data);
        }
      })
      .catch(() => {});

    apiService
      .fetchAuditLogs()
      .then((logs) => {
        if (Array.isArray(logs)) {
          setAuditLogs(logs);
        }
      })
      .catch(() => {});

    apiService
      .fetchScanHistory()
      .then((history) => {
        if (Array.isArray(history)) {
          setScanHistory(history);
        }
      })
      .catch(() => {});
  }, []);

  // Check existing JWT session on load; show Login screen if unauthenticated
  useEffect(() => {
    let active = true;
    apiService.checkSession().then((user) => {
      if (!active) return;
      if (user) {
        setPersona((prev) => ({ ...prev, full_name: user.full_name }));
        setAuthStatus('AUTHENTICATED');
        void syncUserWorkspace();
      } else {
        setAuthStatus('UNAUTHENTICATED');
      }
    });
    return () => {
      active = false;
    };
  }, [syncUserWorkspace]);

  const handleLogout = useCallback(() => {
    apiService.logout();
    setLatestScan(null);
    setScanHistory([]);
    setActiveDoc(null);
    setIncidentReport(null);
    setActiveTab('OVERVIEW');
    setAuthStatus('UNAUTHENTICATED');
  }, []);

  const handleFieldToggle = useCallback(
    (fieldId: string, masked: boolean, label?: string) => {
      const targetName = label || fieldId;
      appendAudit(
        'PII_MASK',
        masked
          ? `Đã ẩn riêng mục "${targetName}"`
          : `Đã hiển thị riêng mục "${targetName}"`
      );
    },
    [appendAudit]
  );

  const handleMasterToggle = useCallback(
    (masked: boolean) => {
      appendAudit(
        'PII_MASK',
        masked
          ? 'Bật chế độ che toàn bộ thông tin nhạy cảm trên giao diện'
          : 'Mở hiển thị toàn bộ thông tin nhạy cảm trên giao diện'
      );
      pushToast(
        'info',
        masked ? 'Đã ẩn toàn bộ thông tin nhạy cảm' : 'Đã hiện toàn bộ thông tin'
      );
    },
    [appendAudit, pushToast]
  );

  const handleNavigate = (
    tab: ActiveTab,
    subView?: 'ADVISOR' | 'INCIDENT'
  ) => {
    setActiveTab(tab);
    if (subView) {
      setAssistantSubView(subView);
    } else if (tab === 'RAG') {
      setAssistantSubView('INCIDENT');
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleScanComplete = (result: ScamScanResult) => {
    setLatestScan(result);
    setScanHistory((prev) => {
      const withoutDup = prev.filter((item) => item.scan_id !== result.scan_id);
      return [result, ...withoutDup].slice(0, 6);
    });
    appendAudit(
      'SCAN',
      `Phân tích rủi ro ${result.scan_id} (Điểm: ${result.risk_score}/100 - ${result.risk_level})`
    );
    if (result.risk_level === 'CRITICAL') {
      pushToast(
        'danger',
        `Cảnh báo nguy hiểm cao (${result.risk_score}/100)`,
        'Tuyệt đối không truy cập liên kết hoặc cung cấp mã OTP.'
      );
    } else if (result.risk_level === 'SAFE') {
      pushToast(
        'success',
        'Nội dung an toàn',
        'Không phát hiện dấu hiệu thao túng hay liên kết giả mạo.'
      );
    }
  };

  const handleCreateIncidentFromScan = (scan: ScamScanResult) => {
    setLatestScan(scan);
    setActiveTab('ASSISTANT');
    setAssistantSubView('INCIDENT');
    pushToast(
      'warning',
      'Đã đính kèm bằng chứng quét vào Hồ sơ sự cố',
      'Kiểm tra lại thông tin và bấm Tạo bộ hồ sơ trình báo.'
    );
  };

  const handleVerifySafe = (txId: string) => {
    setFinanceData((prev) => ({
      ...prev,
      recent_transactions: prev.recent_transactions.map((t) =>
        t.id === txId ? { ...t, status: 'VERIFIED' } : t
      ),
    }));
    apiService.updateTransactionStatus(txId, 'VERIFIED').catch(() => {});
    pushToast('success', 'Đã xác nhận giao dịch chính chủ');
  };

  const handleReportFraud = (tx: TransactionItem) => {
    setFinanceData((prev) => ({
      ...prev,
      recent_transactions: prev.recent_transactions.map((t) =>
        t.id === tx.id ? { ...t, status: 'REPORTED' } : t
      ),
    }));
    apiService.updateTransactionStatus(tx.id, 'REPORTED').catch(() => {});
    setActiveTab('ASSISTANT');
    setAssistantSubView('INCIDENT');
    pushToast(
      'danger',
      'Đã đưa giao dịch nghi vấn vào Hồ sơ sự cố',
      `Khoản chi ${tx.amount.toLocaleString('vi-VN')} đ tới ${tx.recipient} đã được gắn cờ.`
    );
  };

  const handleFreezeCard = (tx?: TransactionItem) => {
    setCardFrozen((prev) => {
      const next = tx ? true : !prev;
      pushToast(
        next ? 'danger' : 'success',
        next ? 'Đã khóa thẻ tạm thời' : 'Đã mở khóa lại thẻ thanh toán',
        next
          ? 'Mọi giao dịch thẻ trực tuyến và chuyển khoản nhanh đã được tạm dừng.'
          : 'Thẻ thanh toán đã sẵn sàng hoạt động trở lại.'
      );
      return next;
    });
  };

  const handleAddTransaction = async (payload: {
    amount: number;
    category: string;
    recipient: string;
  }) => {
    const newTx = await apiService.addTransaction(payload);
    setFinanceData((prev) => {
      const newSpent = prev.spent_this_month + newTx.amount;
      const newPct = Math.min(
        100,
        Math.round((newSpent / prev.monthly_budget) * 100)
      );
      return {
        ...prev,
        balance: Math.max(0, prev.balance - newTx.amount),
        spent_this_month: newSpent,
        burn_rate: {
          ...prev.burn_rate,
          budget_spent_percent: newPct,
          status:
            newPct > 100
              ? 'OVER_BUDGET'
              : newPct > prev.burn_rate.days_passed_percent + 15
              ? 'FAST_BURN_WARNING'
              : 'ON_TRACK',
          message: `Bạn đã tiêu ${newPct}% ngân sách tháng sau giao dịch mới ghi nhận.`,
        },
        recent_transactions: [newTx, ...prev.recent_transactions],
      };
    });

    if (newTx.is_anomaly) {
      pushToast(
        'warning',
        'Radar phát hiện giao dịch vượt ngưỡng an toàn',
        newTx.anomaly_reason || undefined
      );
    } else {
      pushToast('success', 'Đã ghi nhận giao dịch mới');
    }
  };

  const handleImportStatement = async (file: File) => {
    try {
      const res = await apiService.importStatement(file);
      const refreshed = await apiService.getFinancialHealth();
      setFinanceData(refreshed);
      if (res.anomaly_count > 0) {
        pushToast(
          'warning',
          `Đã nhập ${res.imported_count} giao dịch từ sao kê`,
          `Phát hiện ${res.anomaly_count} giao dịch vượt ngưỡng an toàn cần xác nhận.`
        );
      } else {
        pushToast(
          'success',
          `Đã nhập ${res.imported_count} giao dịch từ sao kê`,
          'Tốc độ chi tiêu và lịch sử giao dịch đã được cập nhật.'
        );
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        'Không thể đọc tệp sao kê. Vui lòng kiểm tra định dạng .csv / .tsv.';
      pushToast('danger', 'Nhập sao kê thất bại', Array.isArray(msg) ? msg[0] : msg);
    }
  };

  const handleUpdatePersona = async (payload: {
    full_name?: string;
    monthly_income: number;
    safe_spending_limit: number;
    risk_appetite: 'LOW' | 'MODERATE' | 'HIGH';
    emergency_fund_months?: number;
  }) => {
    try {
      const updated = await apiService.updatePersona(payload);
      const riskLabelMap: Record<'LOW' | 'MODERATE' | 'HIGH', string> = {
        LOW: 'An toàn tối đa',
        MODERATE: 'Thận trọng vừa phải',
        HIGH: 'Chủ động tăng trưởng',
      };
      setPersona((prev) => ({
        ...prev,
        ...updated,
        full_name: payload.full_name?.trim() || updated.full_name || prev.full_name,
        monthly_income: payload.monthly_income,
        safe_spending_limit: payload.safe_spending_limit,
        risk_appetite: payload.risk_appetite,
        risk_label: riskLabelMap[payload.risk_appetite],
      }));
      const refreshed = await apiService.getFinancialHealth();
      setFinanceData(refreshed);
      pushToast(
        'success',
        'Đã cập nhật hồ sơ khách hàng',
        'Ngưỡng cảnh báo giao dịch và cố vấn chi tiêu sẽ áp dụng mức mới ngay.'
      );
    } catch {
      pushToast('danger', 'Chưa thể lưu hồ sơ', 'Vui lòng thử lại sau giây lát.');
    }
  };

  const handleWipeAllData = () => {
    apiService.wipeMyData().catch(() => {});
    setLatestScan(null);
    setScanHistory([]);
    setActiveDoc(null);
    setIncidentReport(null);
    setAuditLogs([
      {
        id: `aud_wipe_${Date.now()}`,
        action: 'DATA_DELETE',
        detail: 'Người dùng đã thực hiện xóa toàn bộ dữ liệu cá nhân của phiên',
        ip_address_masked: '14.161.***.42',
        created_at: new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ]);
    pushToast(
      'success',
      'Đã xóa sạch dữ liệu cá nhân',
      'Lịch sử quét, tài liệu phân tích và hồ sơ sự cố tạm đã được gỡ bỏ.'
    );
  };

  const pendingAnomalyCount = financeData.recent_transactions.filter(
    (t) => t.is_anomaly && t.status !== 'VERIFIED'
  ).length;

  const flaggedTransactions = financeData.recent_transactions.filter(
    (t) => t.is_anomaly && t.status !== 'VERIFIED'
  );

  if (authStatus === 'CHECKING') {
    return (
      <div className="min-h-screen bg-finguard-canvas flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-11 h-11 rounded-2xl bg-finguard-plum text-white flex items-center justify-center animate-pulse">
            <span className="font-bold text-base">FG</span>
          </div>
          <p className="text-xs text-finguard-muted">
            Đang kiểm tra phiên bảo mật FinGuard AI...
          </p>
        </div>
      </div>
    );
  }

  if (authStatus === 'UNAUTHENTICATED') {
    return (
      <AuthScreen
        onAuthSuccess={(user) => {
          setPersona((prev) => ({ ...prev, full_name: user.full_name }));
          setLatestScan(null);
          setScanHistory([]);
          setActiveDoc(null);
          setIncidentReport(null);
          setAuthStatus('AUTHENTICATED');
          void syncUserWorkspace();
          pushToast(
            'success',
            `Xin chào, ${user.full_name}`,
            'Đã kết nối phiên bảo mật & đồng bộ dữ liệu từ máy chủ.'
          );
        }}
      />
    );
  }

  return (
    <SensitiveFieldProvider
      onFieldToggle={handleFieldToggle}
      onMasterToggle={handleMasterToggle}
    >
      <AppShell
        activeTab={activeTab}
        onTabChange={(tab) => handleNavigate(tab)}
        anomalyCount={pendingAnomalyCount}
        persona={persona}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      >
        <div key={activeTab} className="animate-fade-slide-up">
        {activeTab === 'OVERVIEW' && (
          <OverviewView
            financeData={financeData}
            persona={persona}
            onNavigate={handleNavigate}
            onVerifySafe={handleVerifySafe}
            onReportFraud={handleReportFraud}
            onFreezeCard={handleFreezeCard}
          />
        )}

        {activeTab === 'SCAM' && (
          <ScamScannerView
            latestScan={latestScan}
            scanHistory={scanHistory}
            financeData={financeData}
            persona={persona}
            onScanComplete={handleScanComplete}
            onCreateIncidentFromScan={handleCreateIncidentFromScan}
            onConfirmTransfer={handleAddTransaction}
          />
        )}

        {activeTab === 'FINANCE' && (
          <FinanceRadarView
            financeData={financeData}
            persona={persona}
            cardFrozen={cardFrozen}
            onAddTransaction={handleAddTransaction}
            onImportStatement={handleImportStatement}
            onUpdatePersona={handleUpdatePersona}
            onVerifySafe={handleVerifySafe}
            onReportFraud={handleReportFraud}
            onFreezeCard={handleFreezeCard}
          />
        )}

        {activeTab === 'RAG' && (
          <RagStudioView
            activeDoc={activeDoc}
            persona={persona}
            initialStep={assistantSubView === 'ADVISOR' ? 'ADVISOR' : 'CONTRACT'}
            onDocAnalyzed={(doc) => {
              setActiveDoc(doc);
              pushToast(
                'info',
                `Đã bóc tách ${doc.document_name}`,
                `Phát hiện ${doc.hidden_traps.length} điểm cảnh báo trong văn bản.`
              );
            }}
            onAdvisorOptionChosen={(option) => {
              pushToast('success', 'Đã lưu phương án tài chính', option);
            }}
          />
        )}

        {activeTab === 'ASSISTANT' && (
          <AssistantIncidentView
            persona={persona}
            cardFrozen={cardFrozen}
            incidentReport={incidentReport}
            linkedScan={latestScan}
            flaggedTransactions={flaggedTransactions}
            onToggleFreezeCard={() => handleFreezeCard()}
            onGoToTransferShield={() => setActiveTab('SCAM')}
            onReportGenerated={(report) => {
              setIncidentReport(report);
              appendAudit(
                'EXPORT',
                `Đóng gói hồ sơ sự cố ${report.incident_code}`
              );
              pushToast(
                'success',
                `Đã tạo hồ sơ ${report.incident_code}`,
                'Sẵn sàng in PDF hoặc tải tệp JSON trình báo.'
              );
            }}
            onExportSuccess={(format) => {
              appendAudit('EXPORT', `Xuất hồ sơ sự cố dạng ${format}`);
              pushToast('success', `Đã xuất ${format}`);
            }}
          />
        )}

        {activeTab === 'PRIVACY' && (
          <PrivacySecurityView
            auditLogs={auditLogs}
            onWipeAllData={handleWipeAllData}
          />
        )}

        {activeTab === 'PROFILE' && (
          <ProfileView
            persona={persona}
            financeData={financeData}
            scanCount={scanHistory.length}
            onUpdateProfile={handleUpdatePersona}
            onSwitchAccount={() => setAuthModalOpen(true)}
            onLogout={handleLogout}
            onNavigate={(tab) => handleNavigate(tab)}
          />
        )}
        </div>
      </AppShell>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => {
          setPersona((prev) => ({ ...prev, full_name: user.full_name }));
          setLatestScan(null);
          setActiveDoc(null);
          setIncidentReport(null);
          syncUserWorkspace();
          pushToast('success', `Xin chào, ${user.full_name}`, 'Đã đồng bộ dữ liệu theo tài khoản của bạn.');
        }}
      />

      <FloatingAdvisorBot
        onOpenFullAdvisor={() => handleNavigate('RAG', 'ADVISOR')}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }
      />
    </SensitiveFieldProvider>
  );
}
