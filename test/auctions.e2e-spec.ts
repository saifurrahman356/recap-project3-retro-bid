import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { signUp } from './sign-up.js';

describe('AuctionsController (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    token = await signUp(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates an auction for the authenticated seller', async () => {
    const response = await request(app.getHttpServer())
      .post('/auctions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000).toISOString(),
      })
      .expect(201);

    expect(response.body).toMatchObject({
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      sellerUsername: 'Adam',
    });
    expect(response.body.id).toEqual(expect.any(String));
  });

  it('rejects auction creation without authentication', async () => {
    await request(app.getHttpServer())
      .post('/auctions')
      .send({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000).toISOString(),
      })
      .expect(401);
  });
});
