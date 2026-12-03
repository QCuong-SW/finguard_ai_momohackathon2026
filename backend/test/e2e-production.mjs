import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const PORT = process.env.TEST_BACKEND_PORT || '4123';
const BASE = `http://127.0.0.1:${PORT}/api/v1`;
const INTERNAL_KEY = 'finguard_test_internal_key_2026_secure';
const JWT_SECRET = 'finguard_test_jwt_secret_minimum_32_characters_long_2026';

async function waitForHealth(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res.json();
    } catch {}
    await delay(400);
  }
  throw new Error('Backend server did not become healthy within timeout');
}

async function api(path, { method = 'GET', token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let reqBody;
  if (formData) {
    reqBody = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    reqBody = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: reqBody });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
  }
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, json };
}

async function run() {
  const storageMode = process.env.STORAGE_MODE || 'memory';
  console.log(`🚀 Starting E2E Production Verification (STORAGE_MODE=${storageMode}, port=${PORT})...`);

  const server = spawn('node', ['dist/main.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      BACKEND_PORT: PORT,
      STORAGE_MODE: storageMode,
      JWT_SECRET,
      INTERNAL_API_KEY: INTERNAL_KEY,
      ALLOW_MOCK_FALLBACK: 'true',
      AI_ENGINE_URL: process.env.AI_ENGINE_URL || 'http://127.0.0.1:8000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  server.stdout.on('data', (d) => (serverLogs += d.toString()));
  server.stderr.on('data', (d) => (serverLogs += d.toString()));

  try {
    // 1. Public Health + Helmet headers
    const healthRes = await waitForHealth(`${BASE}/health`);
    assert.ok(['ok', 'degraded'].includes(healthRes.status));
    assert.ok(healthRes.db);
    assert.ok(healthRes.ai_engine);
    console.log(`[1/11] GET /health -> OK (status=${healthRes.status}, db=${healthRes.db}, ai=${healthRes.ai_engine})`);

    const rawHealth = await fetch(`${BASE}/health`);
    assert.equal(rawHealth.headers.get('x-content-type-options'), 'nosniff');
    console.log('[2/11] Helmet security headers verified (x-content-type-options: nosniff)');

    // 2. Public supported formats
    const fmts = await api('/rag/supported-formats');
    assert.equal(fmts.status, 200);
    assert.ok(fmts.json.categories.word && fmts.json.categories.excel && fmts.json.categories.powerpoint);
    console.log('[3/11] GET /rag/supported-formats -> 200 (public)');

    // 3. Global JwtAuthGuard blocks unauthenticated access
    for (const protectedPath of ['/scam/history', '/users/persona', '/finance/anomalies', '/incidents']) {
      const unauth = await api(protectedPath);
      assert.equal(unauth.status, 401, `Expected 401 on ${protectedPath}, got ${unauth.status}`);
    }
    console.log('[4/11] Global JwtAuthGuard blocks unauthenticated requests -> 401');

    // 4. Register User A & User B + /auth/me + /auth/demo
    const suffix = Date.now();
    const regA = await api('/auth/register', {
      method: 'POST',
      body: { email: `alice_${suffix}@finguard.test`, password: 'StrongPassword123!', full_name: 'Nguyễn Thị Lan' },
    });
    assert.equal(regA.status, 201);
    const tokenA = regA.json.token;

    const regB = await api('/auth/register', {
      method: 'POST',
      body: { email: `bob_${suffix}@finguard.test`, password: 'StrongPassword123!', full_name: 'Trần Văn Bình' },
    });
    assert.equal(regB.status, 201);
    const tokenB = regB.json.token;

    const meA = await api('/auth/me', { token: tokenA });
    assert.equal(meA.status, 200);
    assert.equal(meA.json.full_name, 'Nguyễn Thị Lan');

    const demo = await api('/auth/demo', { method: 'POST' });
    assert.equal(demo.status, 201);
    assert.ok(demo.json.token);
    console.log('[5/11] Register User A/B, GET /auth/me & POST /auth/demo -> OK');

    // 5. Update Persona (PATCH /users/persona) isolated per user
    const patchA = await api('/users/persona', {
      method: 'PATCH',
      token: tokenA,
      body: { monthly_income: 28000000, safe_spending_limit: 7000000, risk_appetite: 'LOW' },
    });
    assert.equal(patchA.status, 200);
    assert.equal(patchA.json.monthly_income, 28000000);
    assert.equal(patchA.json.risk_appetite, 'LOW');

    const personaB = await api('/users/persona', { token: tokenB });
    assert.equal(personaB.status, 200);
    assert.notEqual(personaB.json.monthly_income, 28000000);
    console.log('[6/11] PATCH /users/persona isolated cleanly between User A and User B');

    // 6. User A scans scam + imports CSV statement + creates incident
    const scanA = await api('/scam/scan', {
      method: 'POST',
      token: tokenA,
      body: {
        type: 'TEXT',
        content: 'CÔNG AN TP: Tài khoản của bạn liên quan rửa tiền, bấm http://cand-xacminh.xyz để xác minh trong 24h.',
      },
    });
    assert.equal(scanA.status, 201);
    assert.equal(scanA.json.risk_level, 'CRITICAL');

    const csvForm = new FormData();
    csvForm.append(
      'file',
      new Blob(['so_tien,nguoi_nhan,danh_muc\n150000,Highlands Coffee,Ăn uống\n9500000,TK LA 9988,Chuyển khoản\n'], {
        type: 'text/csv',
      }),
      'sao_ke_thang12.csv',
    );
    const impA = await api('/finance/import-statement', { method: 'POST', token: tokenA, formData: csvForm });
    assert.equal(impA.status, 201);
    assert.equal(impA.json.imported_count, 2);
    assert.equal(impA.json.anomaly_count, 1);

    const incA = await api('/incidents/create-report', {
      method: 'POST',
      token: tokenA,
      body: { summary: 'Báo cáo lừa đảo giả danh Công an', total_loss: 9500000 },
    });
    assert.equal(incA.status, 201);
    const codeA = incA.json.incident_code;
    console.log(`[7/11] User A created scam scan, imported 2 CSV txs, and generated incident ${codeA}`);

    // 7. Anti-IDOR Data Isolation: User B cannot see User A's data or download User A's PDF
    const scansB = await api('/scam/history', { token: tokenB });
    assert.equal(scansB.json.length, 0);
    const txsB = await api('/finance/transactions', { token: tokenB });
    assert.equal(txsB.json.length, 0);
    const pdfForbidden = await api(`/incidents/${codeA}/download-pdf`, { token: tokenB });
    assert.equal(pdfForbidden.status, 404);
    console.log('[8/11] Anti-IDOR verified: User B sees 0 of User A data & gets 404 on User A PDF');

    // 8. User A downloads REAL binary Vietnamese PDF
    const pdfA = await api(`/incidents/${codeA}/download-pdf`, { token: tokenA });
    assert.equal(pdfA.status, 200);
    assert.ok(pdfA.buffer.length > 15000);
    assert.equal(pdfA.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
    console.log(`[9/11] User A downloaded real binary PDF (${pdfA.buffer.length} bytes, %PDF-)`);

    // 9. Magic-Bytes validation rejects disguised .exe uploaded as .pdf
    const fakePdfForm = new FormData();
    fakePdfForm.append(
      'file',
      new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00])], { type: 'application/pdf' }),
      'trojan_disguised.pdf',
    );
    const badUpload = await api('/rag/upload-document', {
      method: 'POST',
      token: tokenA,
      formData: fakePdfForm,
    });
    assert.equal(badUpload.status, 400);
    console.log('[10/11] Magic-bytes check blocked disguised EXE renamed to .pdf -> 400');

    // 10. Privacy DELETE /privacy/my-data wipes only User A's data
    const wipeA = await api('/privacy/my-data', { method: 'DELETE', token: tokenA });
    assert.equal(wipeA.status, 200);
    assert.equal(wipeA.json.status, 'DELETED');
    const scansAfter = await api('/scam/history', { token: tokenA });
    assert.equal(scansAfter.json.length, 0);
    const txsAfter = await api('/finance/transactions', { token: tokenA });
    assert.equal(txsAfter.json.length, 0);
    console.log('[11/11] DELETE /privacy/my-data wiped all User A records cleanly -> OK');

    console.log('\n✅ ALL 11/11 E2E PRODUCTION CHECKS PASSED!');
  } catch (err) {
    console.error('\n❌ E2E Production Verification FAILED:', err);
    console.error('--- Server Logs ---\n', serverLogs);
    process.exitCode = 1;
  } finally {
    server.kill('SIGTERM');
  }
}

run();
