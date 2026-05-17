import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    bodyParser: true,
  });

  const allowedOrigins = process.env.CORS_ORIGINS?.split(',').map(s => s.trim()).filter(Boolean)
    || ['http://localhost:5173', 'http://127.0.0.1:5173'];
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));

  const config = new DocumentBuilder()
    .setTitle('Hermes AI API')
    .setDescription('Backend API for Hermes AI Chat Assistant')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth')
    .addTag('chat')
    .addTag('documents')
    .addTag('company')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  await app.listen(3000);
  console.log('Hermes AI Backend running on http://localhost:3000');
  console.log('Swagger docs at http://localhost:3000/api');
}

bootstrap();
