import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { maskPiiText } from '../utils/pii-sanitizer.util';

@Injectable()
export class PiiMaskingMiddleware implements NestMiddleware {
  private static readonly SKIP_PATHS = ['/api/v1/privacy/test-pii'];
  private static readonly SKIP_KEYS = new Set([
    'password',
    'password_hash',
    'email',
    'doc_name',
    'document_name',
    'file_path',
  ]);

  use(req: Request, res: Response, next: NextFunction) {
    if (req.method === 'OPTIONS') return next();
    if (PiiMaskingMiddleware.SKIP_PATHS.some((p) => req.originalUrl?.startsWith(p))) {
      return next();
    }

    if (req.body && typeof req.body === 'object') {
      let totalMasked = 0;
      const maskRec = (data: any): any => {
        if (typeof data === 'string') {
          const masked = maskPiiText(data);
          totalMasked += masked.maskedCount;
          return masked.maskedText;
        }
        if (Array.isArray(data)) {
          return data.map((item) => maskRec(item));
        }
        if (typeof data === 'object' && data !== null) {
          const out: Record<string, any> = {};
          for (const [key, value] of Object.entries(data)) {
            if (PiiMaskingMiddleware.SKIP_KEYS.has(key)) {
              out[key] = value;
            } else {
              out[key] = maskRec(value);
            }
          }
          return out;
        }
        return data;
      };

      req.body = maskRec(req.body);
      (req as any).piiMaskedCount = totalMasked;
    }
    next();
  }
}
