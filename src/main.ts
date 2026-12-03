import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { SwaggerModule } from '@nestjs/swagger';
import { createOpenApiDocument } from './openapi.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  if (process.env.NODE_ENV !== 'production') {
    SwaggerModule.setup('api', app, () => createOpenApiDocument(app));
  }

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
