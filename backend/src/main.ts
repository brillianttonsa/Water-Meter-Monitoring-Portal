import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

function validateEnvironment(): void {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }
  if (
    !process.env.AUTH_SECRET
    || process.env.AUTH_SECRET.startsWith('replace-with-')
    || Buffer.byteLength(process.env.AUTH_SECRET, 'utf8') < 32
  ) {
    throw new Error('AUTH_SECRET must be a non-placeholder value containing at least 32 bytes');
  }
  if (
    process.env.AUTH_COOKIE_SECURE !== undefined
    && !['true', 'false'].includes(process.env.AUTH_COOKIE_SECURE)
  ) {
    throw new Error('AUTH_COOKIE_SECURE must be true or false');
  }
}

async function bootstrap() {
  validateEnvironment();
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));
  app.useGlobalFilters(new AllExceptionsFilter());
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AquaMeter API')
    .setDescription('Water meter monitoring, readings, top-ups, consumption, and alerts')
    .setVersion('1.0')
    .addTag('meters')
    .addTag('alerts')
    .addTag('health')
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
