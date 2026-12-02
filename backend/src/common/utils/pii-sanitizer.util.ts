/**
 * Tiện ích che dữ liệu nhạy cảm (PII Sanitizer) dùng chung cho Middleware & Privacy API.
 * Tự động phát hiện và che: Số thẻ/STK ngân hàng, SĐT Việt Nam, CCCD 12 số, mã OTP.
 */
export interface PiiMaskResult {
  maskedText: string;
  maskedCount: number;
  maskedTypes: string[];
}

export function maskPiiText(text: string): PiiMaskResult {
  let result = text;
  let count = 0;
  const types = new Set<string>();

  // 1. Mã OTP (4-6 chữ số liền sau từ khóa OTP)
  result = result.replace(/(otp[:\s]+)(\d{4,6})/gi, (_, prefix) => {
    count += 1;
    types.add('OTP');
    return `${prefix}******`;
  });

  // 2. Số thẻ / Số tài khoản ngân hàng (10-19 chữ số, có thể có khoảng trắng hoặc gạch nối)
  result = result.replace(/\b(\d{4})[ -]?(\d{2,11})[ -]?(\d{4})\b/g, (match, first, _mid, last) => {
    // Tránh bắt nhầm SĐT 10 số bắt đầu bằng 0 (sẽ xử lý ở rule SĐT)
    const digitsOnly = match.replace(/\D/g, '');
    if (digitsOnly.length === 10 && digitsOnly.startsWith('0')) {
      return match;
    }
    if (digitsOnly.length === 12 && digitsOnly.startsWith('0')) {
      // CCCD 12 số bắt đầu bằng 0 -> để rule CCCD xử lý rõ ràng
      return match;
    }
    count += 1;
    types.add('BANK_ACCOUNT');
    return `${first} **** **** ${last}`;
  });

  // 3. Số Căn cước công dân Việt Nam (12 chữ số)
  result = result.replace(/\b(\d{3})(\d{6})(\d{3})\b/g, (_, p1, _mid, p3) => {
    count += 1;
    types.add('CCCD');
    return `${p1}******${p3}`;
  });

  // 4. Số điện thoại Việt Nam (10 số bắt đầu bằng 0 hoặc +84)
  result = result.replace(/(\+84|0)(\d{2})(\d{4})(\d{3})\b/g, (_, prefix, d2, _mid, d4) => {
    count += 1;
    types.add('PHONE');
    return `${prefix}${d2}****${d4}`;
  });

  return {
    maskedText: result,
    maskedCount: count,
    maskedTypes: Array.from(types),
  };
}

export function maskIpAddress(rawIp?: string): string {
  if (!rawIp) return '127.0.***.1';
  const cleaned = rawIp.replace('::ffff:', '');
  const parts = cleaned.split('.');
  if (parts.length === 4) {
    return `${parts[0]}.${parts[1]}.***.${parts[3]}`;
  }
  return '14.161.***.42';
}
