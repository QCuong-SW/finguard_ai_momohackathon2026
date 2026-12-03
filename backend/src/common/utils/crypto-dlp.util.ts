import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { ValueTransformer } from 'typeorm';

const ENC_PREFIX = 'enc:v1:';

function resolveEncryptionKey(): Buffer {
  const rawSecret =
    process.env.DLP_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'finguard_dev_dlp_fallback_key_2026';
  return createHash('sha256').update(rawSecret).digest(); // 32 bytes for AES-256-GCM
}

/**
 * Mã hóa văn bản nhạy cảm bằng AES-256-GCM trước khi ghi xuống PostgreSQL.
 * Định dạng lưu trữ: enc:v1:<iv_b64>:<authTag_b64>:<ciphertext_b64>
 */
export function encryptSensitiveText(plain: string | null | undefined): string | null {
  if (plain === null || plain === undefined) return null;
  const text = String(plain);
  if (!text || text.startsWith(ENC_PREFIX)) return text;

  const key = resolveEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENC_PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Giải mã văn bản đã mã hóa AES-256-GCM khi đọc từ PostgreSQL.
 * Tương thích ngược với các bản ghi cũ chưa mã hóa (không có prefix enc:v1:).
 */
export function decryptSensitiveText(stored: string | null | undefined): string | null {
  if (stored === null || stored === undefined) return null;
  const text = String(stored);
  if (!text.startsWith(ENC_PREFIX)) return text;

  const parts = text.slice(ENC_PREFIX.length).split(':');
  if (parts.length !== 3) return '[DỮ LIỆU MÃ HÓA KHÔNG HỢP LỆ]';

  try {
    const key = resolveEncryptionKey();
    const iv = Buffer.from(parts[0], 'base64');
    const authTag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');

    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[KHÔNG THỂ GIẢI MÃ DỮ LIỆU]';
  }
}

/**
 * TypeORM ValueTransformer mã hóa cột nhạy cảm tự động (Transparent Column-Level Encryption).
 */
export const EncryptedTextTransformer: ValueTransformer = {
  to(value: string | null | undefined): string | null {
    return encryptSensitiveText(value);
  },
  from(value: string | null | undefined): string | null {
    return decryptSensitiveText(value);
  },
};

/**
 * DLP Log Redaction: Che toàn bộ PII, JWT, API key trước khi ghi vào log hệ thống.
 */
export function redactSensitiveForLog(input: string): string {
  if (!input) return '';
  let out = String(input);
  // JWT tokens
  out = out.replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[REDACTED_JWT]');
  // Bearer headers & API keys
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED_TOKEN]');
  out = out.replace(/(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,})/g, '[REDACTED_API_KEY]');
  // Emails
  out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
  // 13-19 digit card/bank numbers
  out = out.replace(/(?<!\d)\d{13,19}(?!\d)/g, '[REDACTED_CARD_OR_ACC]');
  // 12-digit Vietnamese CCCD
  out = out.replace(/(?<!\d)0\d{11}(?!\d)/g, '[REDACTED_CCCD]');
  // Vietnamese phone numbers
  out = out.replace(/(?<!\d)(?:0[35789]\d{8}|(?:\+84)[35789]\d{8})(?!\d)/g, '[REDACTED_PHONE]');
  return out;
}
