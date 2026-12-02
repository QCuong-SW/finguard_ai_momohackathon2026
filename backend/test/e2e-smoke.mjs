/**
 * Automated End-to-End Smoke Test cho FinGuard NestJS Backend.
 * Tự khởi động bản build `dist/main.js` trên cổng 4099 (STORAGE_MODE=memory),
 * kiểm thử toàn bộ 5 phân hệ (Scam, Finance/Advisor, RAG + Chat, Incidents + PDF Export, Auth & Privacy/PII),
 * sau đó tự tắt server gọn gàng.
 *
 * Cách chạy:
 *   cd backend && npm run build && node test/e2e-smoke.mjs
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const PORT = 4099;
const BASE = `http://127.0.0.1:${PORT}/api/v1`;

async function waitForServer(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      // server chưa sẵn sàng
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Backend server did not start within timeout');
}

async function req(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, body };
}

async function run() {
  const server = spawn(process.execPath, ['dist/main.js'], {
    env: { ...process.env, BACKEND_PORT: String(PORT), STORAGE_MODE: 'memory' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForServer();

    // 1. Health check
    const health = await req('/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');
    console.log('✓ [1/10] GET /health');

    // 2. Auth register & login
    const reg = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'demo@finguard.vn',
        password: 'Password@2026',
        full_name: 'Nguyễn Demo',
        phone: '0987654123',
      }),
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    console.log('✓ [2/10] POST /auth/register');

    const login = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'demo@finguard.vn', password: 'Password@2026' }),
    });
    assert.equal(login.status, 201);
    assert.ok(login.body.token);
    console.log('✓ [3/10] POST /auth/login');

    // 3. Scam Scan + PII Masking check
    const scam = await req('/scam/scan', {
      method: 'POST',
      body: JSON.stringify({
        type: 'TEXT',
        content:
          'Em là cán bộ CSGT, SĐT 0987654123, báo phạt nguội 5 triệu qua http://tra-cuu-phat-nguoi-cand.online/pay trong 24h!',
        context: 'Zalo lạ',
      }),
    });
    assert.equal(scam.status, 201);
    assert.equal(scam.body.risk_level, 'CRITICAL');
    assert.ok(scam.body.scan_id);
    assert.ok(!scam.body.original_content.includes('0987654123'), 'PII phone must be masked');
    console.log('✓ [4/10] POST /scam/scan (XAI + PII Middleware)');

    // 4. Finance Anomalies + Add Transaction + Update Status
    const anomalies = await req('/finance/anomalies');
    assert.equal(anomalies.status, 200);
    assert.equal(anomalies.body.balance, 18500000);
    assert.ok(Array.isArray(anomalies.body.recent_transactions));
    assert.equal(anomalies.body.burn_rate.status, 'FAST_BURN_WARNING');
    console.log('✓ [5/10] GET /finance/anomalies');

    const newTx = await req('/finance/transactions', {
      method: 'POST',
      body: JSON.stringify({
        amount: 6000000,
        category: 'Mua sắm',
        recipient: 'CUA HANG DIEN TU ABC',
      }),
    });
    assert.equal(newTx.status, 201);
    assert.equal(newTx.body.is_anomaly, true);
    const verified = await req(`/finance/transactions/${newTx.body.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'VERIFIED' }),
    });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.status, 'VERIFIED');
    console.log('✓ [6/10] POST /finance/transactions & PATCH status');

    // 5. Persona Decision Advisor
    const advice = await req('/finance/advisor/decision', {
      method: 'POST',
      body: JSON.stringify({
        proposed_action: 'SPENDING',
        amount: 4200000,
        category: 'Mua sắm / Điện tử',
        notes: 'Mua tai nghe Bluetooth',
      }),
    });
    assert.equal(advice.status, 201);
    assert.ok(advice.body.advice_id);
    assert.ok(['PROCEED', 'CAUTION_HOLD', 'STRONGLY_DISCOURAGED'].includes(advice.body.recommendation));
    console.log('✓ [7/10] POST /finance/advisor/decision');

    // 6. RAG Analyze Document + RAG Chat
    const ragDoc = await req('/rag/analyze-document', {
      method: 'POST',
      body: JSON.stringify({
        doc_name: 'Hop_Dong_Vay_Tieu_Dung_Nhanh.pdf',
        text: 'Lãi suất ưu đãi 0.99%/tháng 3 tháng đầu, sau đó thả nổi. Phí tất toán trước hạn 15%.',
      }),
    });
    assert.equal(ragDoc.status, 201);
    assert.equal(ragDoc.body.document_name, 'Hop_Dong_Vay_Tieu_Dung_Nhanh.pdf');
    assert.ok(ragDoc.body.hidden_traps.length >= 1);

    const ragChat = await req('/rag/chat', {
      method: 'POST',
      body: JSON.stringify({
        doc_name: ragDoc.body.document_name,
        document_id: ragDoc.body.document_id,
        question: 'Nếu tôi tất toán trước hạn thì bị phạt bao nhiêu?',
      }),
    });
    assert.equal(ragChat.status, 201);
    assert.ok(ragChat.body.answer.length > 0);
    assert.ok(Array.isArray(ragChat.body.citations));
    console.log('✓ [8/10] POST /rag/analyze-document & POST /rag/chat');

    // 7. Incidents Create + Printable Export
    const inc = await req('/incidents/create-report', {
      method: 'POST',
      body: JSON.stringify({
        summary: 'Bị lừa chuyển tiền qua link giả mạo ngân hàng',
        total_loss: 8500000,
      }),
    });
    assert.equal(inc.status, 201);
    assert.ok(inc.body.incident_code.startsWith('INC-'));
    assert.ok(inc.body.evidence_files.length > 0);

    const pdfHtml = await req(`/incidents/${inc.body.incident_code}/download-pdf`);
    assert.equal(pdfHtml.status, 200);
    assert.ok(String(pdfHtml.body).includes(inc.body.incident_code));
    console.log('✓ [9/10] POST /incidents/create-report & GET download-pdf');

    // 8. Users Persona + Privacy PII Test + Audit Logs + Delete Data
    const persona = await req('/users/persona');
    assert.equal(persona.status, 200);
    assert.equal(persona.body.full_name, 'Nguyễn Minh Anh');

    const piiTest = await req('/privacy/test-pii', {
      method: 'POST',
      body: JSON.stringify({
        text: 'SĐT 0987654123, CCCD 079201008451, STK 10293847561234, OTP: 839201',
      }),
    });
    assert.equal(piiTest.status, 201);
    assert.equal(piiTest.body.masked_count, 4);

    const logs = await req('/privacy/audit-logs');
    assert.equal(logs.status, 200);
    assert.ok(logs.body.length >= 4);

    const del = await req('/privacy/my-data', { method: 'DELETE' });
    assert.equal(del.status, 200);
    assert.equal(del.body.status, 'DELETED');
    console.log('✓ [10/10] GET /users/persona, POST /privacy/test-pii, GET /privacy/audit-logs, DELETE /privacy/my-data');

    console.log('\n🎉 ALL 10 BACKEND E2E SMOKE TESTS PASSED!');
  } finally {
    server.kill();
  }
}

run().catch((err) => {
  console.error('❌ E2E smoke test failed:', err);
  process.exit(1);
});
