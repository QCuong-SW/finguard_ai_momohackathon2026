import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { redactSensitiveForLog } from '../utils/crypto-dlp.util';

/**
 * Global Exception Filter chuẩn Production:
 * - Chuẩn hóa JSON lỗi trả về client.
 * - Tuyệt đối không để lộ stack trace hoặc thông báo SQL nội bộ ra ngoài.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.headers['x-request-id'] as string) || randomUUID().slice(0, 8);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Đã xảy ra lỗi hệ thống, vui lòng thử lại sau.';
    let errorCode = 'INTERNAL_SERVER_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resBody = exception.getResponse();
      if (typeof resBody === 'string') {
        message = resBody;
      } else if (typeof resBody === 'object' && resBody !== null) {
        const obj = resBody as Record<string, any>;
        message = obj.message || exception.message;
        errorCode = obj.error || HttpStatus[status] || errorCode;
      }
    } else {
      const errName = exception instanceof Error ? exception.name : 'UnknownError';
      const errMsg = redactSensitiveForLog(
        exception instanceof Error ? exception.message : String(exception),
      );
      const safeUrl = redactSensitiveForLog(request.url || '');
      this.logger.error(`[${requestId}] ${request.method} ${safeUrl} -> ${errName}: ${errMsg}`);
    }

    response.status(status).json({
      statusCode: status,
      error: errorCode,
      message,
      request_id: requestId,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
