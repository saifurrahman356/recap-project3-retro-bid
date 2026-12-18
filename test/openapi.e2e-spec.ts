import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { createOpenApiDocument } from '../src/openapi.js';
import { clearDatabase } from './utils/test-database.js';

const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;

describe('OpenAPI document (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    await clearDatabase(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it('documents 401 for every route that needs a token', () => {
    const { paths } = createOpenApiDocument(app);

    for (const [path, pathItem] of Object.entries(paths)) {
      for (const method of methods) {
        const operation = pathItem[method];
        const isPublic = JSON.stringify(operation?.security) === '[{}]';
        if (operation && !isPublic) {
          expect(operation.responses, `${method} ${path}`).toHaveProperty(
            '401',
          );
        }
      }
    }
  });
});
