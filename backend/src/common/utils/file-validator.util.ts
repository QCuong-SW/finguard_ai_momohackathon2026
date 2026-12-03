import { BadRequestException } from '@nestjs/common';

const ALLOWED_TEXT_EXTS = new Set(['.txt', '.md', '.markdown', '.csv', '.tsv', '.json', '.rtf']);
const ALLOWED_OFFICE_ZIP_EXTS = new Set(['.docx', '.xlsx', '.pptx']);
const ALLOWED_LEGACY_OFFICE_EXTS = new Set(['.doc', '.xls', '.ppt']);
const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff', '.heic']);

const EXECUTABLE_SIGNATURES: Array<{ label: string; bytes: number[] }> = [
  { label: 'Windows Executable (PE/MZ)', bytes: [0x4d, 0x5a] },
  { label: 'Linux Executable (ELF)', bytes: [0x7f, 0x45, 0x4c, 0x46] },
  { label: 'Mach-O Binary', bytes: [0xcf, 0xfa, 0xed, 0xfe] },
  { label: 'Mach-O Binary (64)', bytes: [0xfe, 0xed, 0xfa, 0xcf] },
];

function startsWithBytes(buf: Buffer, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (buf[i] !== sig[i]) return false;
  }
  return true;
}

function getExt(filename: string): string {
  const idx = (filename || '').lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

/**
 * Xác thực tệp tải lên bằng magic bytes (không chỉ tin phần mở rộng hoặc Content-Type từ client).
 * Chặn tệp thực thi giả mạo (.exe/.elf đổi đuôi .pdf/.png) và từ chối định dạng ngoài danh sách cho phép.
 */
export function validateUploadedFileMagicBytes(file: {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}): void {
  const buf = file?.buffer;
  if (!buf || buf.length === 0) {
    throw new BadRequestException('Tệp tải lên rỗng hoặc không hợp lệ.');
  }

  for (const sig of EXECUTABLE_SIGNATURES) {
    if (startsWithBytes(buf, sig.bytes)) {
      throw new BadRequestException(`Từ chối tệp thực thi không an toàn (${sig.label}).`);
    }
  }

  const ext = getExt(file.originalname);

  if (ext === '.pdf') {
    const head = buf.subarray(0, 16).toString('ascii');
    if (!head.includes('%PDF-')) {
      throw new BadRequestException('Tệp .pdf không đúng cấu trúc PDF chuẩn (sai chữ ký tệp).');
    }
    return;
  }

  if (ALLOWED_OFFICE_ZIP_EXTS.has(ext)) {
    // OOXML (.docx/.xlsx/.pptx) là file ZIP (chữ ký PK\x03\x04 hoặc PK\x05\x06)
    const isZip =
      startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04]) ||
      startsWithBytes(buf, [0x50, 0x4b, 0x05, 0x06]);
    if (!isZip) {
      throw new BadRequestException(
        `Tệp ${ext} không đúng định dạng Office chuẩn (không khớp cấu trúc ZIP/OOXML).`,
      );
    }
    return;
  }

  if (ALLOWED_LEGACY_OFFICE_EXTS.has(ext)) {
    // OLE2 Compound Document (D0 CF 11 E0) hoặc văn bản/RTF
    const isOle2 = startsWithBytes(buf, [0xd0, 0xcf, 0x11, 0xe0]);
    const isZip = startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04]);
    const isRtf = buf.subarray(0, 5).toString('ascii') === '{\\rtf';
    if (!isOle2 && !isZip && !isRtf) {
      // Cho phép fallback text thuần không chứa quá nhiều byte null
      const sample = buf.subarray(0, Math.min(buf.length, 512));
      const nullBytes = sample.filter((b) => b === 0).length;
      if (nullBytes > sample.length * 0.1) {
        throw new BadRequestException(`Tệp ${ext} không đúng định dạng tài liệu hợp lệ.`);
      }
    }
    return;
  }

  if (ALLOWED_IMAGE_EXTS.has(ext) || (file.mimetype || '').startsWith('image/')) {
    const isPng = startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47]);
    const isJpeg = startsWithBytes(buf, [0xff, 0xd8, 0xff]);
    const isGif = startsWithBytes(buf, [0x47, 0x49, 0x46, 0x38]);
    const isBmp = startsWithBytes(buf, [0x42, 0x4d]);
    const isWebp =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP';
    const isTiff =
      startsWithBytes(buf, [0x49, 0x49, 0x2a, 0x00]) ||
      startsWithBytes(buf, [0x4d, 0x4d, 0x00, 0x2a]);
    const isHeic = buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp';

    if (!isPng && !isJpeg && !isGif && !isBmp && !isWebp && !isTiff && !isHeic) {
      throw new BadRequestException('Tệp hình ảnh không đúng chữ ký định dạng ảnh hợp lệ.');
    }
    return;
  }

  if (ALLOWED_TEXT_EXTS.has(ext) || (file.mimetype || '').startsWith('text/')) {
    const sample = buf.subarray(0, Math.min(buf.length, 1024));
    const nullBytes = sample.filter((b) => b === 0).length;
    if (nullBytes > 8) {
      throw new BadRequestException('Tệp văn bản chứa dữ liệu nhị phân bất thường.');
    }
    return;
  }

  throw new BadRequestException(
    `Định dạng tệp "${ext || file.mimetype || 'không xác định'}" chưa được hỗ trợ. Vui lòng chọn Word, Excel, PDF, PowerPoint, Markdown, Văn bản hoặc Ảnh.`,
  );
}
