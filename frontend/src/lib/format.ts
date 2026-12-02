export function formatVnd(amount: number, maskSensitive = false): string {
  if (maskSensitive) {
    return '•••••••• đ';
  }
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

export function formatDateTimeVi(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  const time = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const day = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return `${time}, ${day}`;
}

export function sanitizePiiPreview(rawText: string): {
  sanitized: string;
  maskedCount: number;
} {
  let count = 0;
  let result = rawText;

  // Mask Vietnamese phone numbers (10 digits starting with 0 or +84)
  result = result.replace(/(?:\+84|0)(?:\d[\s.-]?){8}\d/g, (match) => {
    count += 1;
    const digits = match.replace(/\D/g, '');
    return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
  });

  // Mask 12-digit CCCD / ID numbers
  result = result.replace(/\b\d{12}\b/g, (match) => {
    count += 1;
    return `CCCD-****${match.slice(-4)}`;
  });

  // Mask bank account numbers (8-16 digits)
  result = result.replace(/\b\d{8,16}\b/g, (match) => {
    count += 1;
    return `STK-****${match.slice(-4)}`;
  });

  return { sanitized: result, maskedCount: count };
}
