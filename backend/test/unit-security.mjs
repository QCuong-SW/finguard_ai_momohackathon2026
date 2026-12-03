import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { maskPiiText, maskIpAddress } = require('../dist/common/utils/pii-sanitizer.util');
const { validateUploadedFileMagicBytes } = require('../dist/common/utils/file-validator.util');
const { resolveJwtSecret } = require('../dist/common/auth/auth.types');
const { IncidentsService } = require('../dist/modules/incidents/incidents.service');

test('PII Sanitizer masks Vietnamese phone, CCCD, bank account and IP', () => {
  const res = maskPiiText('Gọi 0987654321 hoặc CCCD 079201012345 chuyển vào STK 19038475612884');
  assert.ok(res.maskedCount >= 2);
  assert.ok(!res.maskedText.includes('0987654321'));
  assert.ok(!res.maskedText.includes('079201012345'));
  assert.equal(maskIpAddress('14.161.22.42'), '14.161.***.42');
});

test('Magic-bytes validator accepts valid PDF, PNG, DOCX and rejects disguised EXE/ELF', () => {
  assert.doesNotThrow(() =>
    validateUploadedFileMagicBytes({
      originalname: 'hop_dong.pdf',
      mimetype: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n'),
    }),
  );

  assert.doesNotThrow(() =>
    validateUploadedFileMagicBytes({
      originalname: 'bien_lai.png',
      mimetype: 'image/png',
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    }),
  );

  assert.doesNotThrow(() =>
    validateUploadedFileMagicBytes({
      originalname: 'bieu_phi.xlsx',
      mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
    }),
  );

  // Disguised Windows EXE renamed to .pdf
  assert.throws(
    () =>
      validateUploadedFileMagicBytes({
        originalname: 'invoice.pdf',
        mimetype: 'application/pdf',
        buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]),
      }),
    /tệp thực thi không an toàn/i,
  );

  // Disguised Linux ELF renamed to .png
  assert.throws(
    () =>
      validateUploadedFileMagicBytes({
        originalname: 'photo.png',
        mimetype: 'image/png',
        buffer: Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]),
      }),
    /tệp thực thi không an toàn/i,
  );

  // Plain text pretending to be .docx
  assert.throws(
    () =>
      validateUploadedFileMagicBytes({
        originalname: 'fake.docx',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        buffer: Buffer.from('not a real zip archive'),
      }),
    /không đúng định dạng Office/i,
  );
});

test('resolveJwtSecret enforces strong secret in production mode', () => {
  const makeConfig = (map) => ({ get: (k) => map[k] });

  assert.throws(() => resolveJwtSecret(makeConfig({ NODE_ENV: 'production', JWT_SECRET: '' })), /FATAL/);
  assert.throws(
    () => resolveJwtSecret(makeConfig({ NODE_ENV: 'production', JWT_SECRET: 'short_secret' })),
    /FATAL/,
  );

  const strong = 'a'.repeat(48);
  assert.equal(resolveJwtSecret(makeConfig({ NODE_ENV: 'production', JWT_SECRET: strong })), strong);
});

test('IncidentsService generates valid Vietnamese PDF and escapes HTML against XSS', async () => {
  const svc = new IncidentsService(
    null,
    {
      getPersonaForUser: () => ({ full_name: 'Nguyễn Văn An', masked_phone: '098****123' }),
      transactions: [],
      scamScans: [],
      incidents: [],
    },
    { summarizeIncident: async () => null },
    { recordAudit: async () => ({}) },
  );

  const report = {
    id: 'inc_1',
    user_id: 'u_1',
    incident_code: 'INC-20261203-777',
    status: 'READY_FOR_EXPORT',
    generated_at: new Date().toISOString(),
    victim_info: { name: '<script>alert(1)</script> Nguyễn Văn An', masked_phone: '098****123' },
    total_financial_loss: 12500000,
    executive_summary: 'Bị lừa đảo chuyển khoản giả danh Công an <img src=x onerror=alert(1)>',
    timeline: [{ time: '09:15', event: 'Nhận cuộc gọi giả danh CSGT' }],
    evidence_files: ['bien_lai_chuyen_khoan.png'],
    attached_scam_ids: [],
    attached_transaction_ids: [],
    download_pdf_url: '/api/v1/incidents/INC-20261203-777/download-pdf',
  };

  const pdfBuf = await svc.generateIncidentPdf(report);
  assert.ok(pdfBuf.length > 15_000, `Expected PDF > 15KB, got ${pdfBuf.length}`);
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');

  const html = svc.renderPrintableHtml(report);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('DLP AES-256-GCM encrypts/decrypts sensitive DB columns and detects tampering', () => {
  const {
    encryptSensitiveText,
    decryptSensitiveText,
    redactSensitiveForLog,
  } = require('../dist/common/utils/crypto-dlp.util');

  const secret = 'Hợp đồng vay 30.000.000đ của Nguyễn Văn A - CCCD 079201012345';
  const enc = encryptSensitiveText(secret);
  assert.ok(enc.startsWith('enc:v1:'), 'Ciphertext must start with enc:v1:');
  assert.ok(!enc.includes('079201012345'), 'Ciphertext must never contain plaintext');
  assert.equal(decryptSensitiveText(enc), secret);

  // Tampered ciphertext must fail authentication tag cleanly
  const tampered = enc.slice(0, -4) + 'AAAA';
  assert.equal(decryptSensitiveText(tampered), '[KHÔNG THỂ GIẢI MÃ DỮ LIỆU]');

  // Legacy plaintext compatibility
  assert.equal(decryptSensitiveText('legacy plain text'), 'legacy plain text');

  // Log redaction strips phone, CCCD, card, email, JWT, API keys
  const rawLog =
    'User demo@finguard.vn phone 0912345678 cccd 079201012345 card 4532015112830366 Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.abc1234567890';
  const safeLog = redactSensitiveForLog(rawLog);
  assert.ok(!safeLog.includes('demo@finguard.vn'));
  assert.ok(!safeLog.includes('0912345678'));
  assert.ok(!safeLog.includes('079201012345'));
  assert.ok(!safeLog.includes('4532015112830366'));
  assert.ok(!safeLog.includes('eyJhbGci'));
});
