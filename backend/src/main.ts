import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const isProd = process.env.NODE_ENV === 'production';

  app.enableCors({
    origin: true, // Cho phép mọi domain (tự động phản hồi đúng Origin thay vì '*')
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders: 'Content-Type, Accept, Authorization, X-Requested-With',
    exposedHeaders: ['Content-Disposition'],
  });

  // HTTP Security Headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.setGlobalPrefix('api/v1');

  // DLP Cache-Control middleware: tuyệt đối không cho trình duyệt / proxy lưu cache dữ liệu tài chính nhạy cảm
  app.use('/api/v1', (_req: any, res: any, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Tắt Swagger trên Production trừ khi bật rõ ENABLE_SWAGGER=true
  if (!isProd || process.env.ENABLE_SWAGGER === 'true') {
    const config = new DocumentBuilder()
      .setTitle('FinGuard AI API Documentation')
      .setDescription('Backend REST API cho hệ thống Trợ lý Tài chính & Chống Lừa Đảo FinGuard AI')
      .setVersion('1.1')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  // Graceful Shutdown khi deploy rolling update / restart container
  app.enableShutdownHooks();

  const port = Number(process.env.BACKEND_PORT || 4000);
  await app.listen(port, '0.0.0.0');
  logger.log(`FinGuard Backend running at http://0.0.0.0:${port}/api/v1 (env=${process.env.NODE_ENV || 'development'})`);
  if (!isProd || process.env.ENABLE_SWAGGER === 'true') {
    logger.log(`Swagger Docs available at http://localhost:${port}/api/docs`);
  }
}
bootstrap();
