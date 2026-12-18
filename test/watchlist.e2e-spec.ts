import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from '../src/app.module.js';
import { signUp } from './utils/sign-up.js';
import { clearDatabase } from './utils/test-database.js';

describe('WatchlistController (e2e)', () => {
  let app: INestApplication<App>;
  let sellerToken: string;
  let userToken: string;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    await clearDatabase(app);

    sellerToken = await signUp(app, 'seller');
    userToken = await signUp(app, 'watcher');
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires authentication for watchlist operations', async () => {
    await request(app.getHttpServer())
      .post('/watchlist')
      .send({
        auctionId: crypto.randomUUID(),
      })
      .expect(401);
    await request(app.getHttpServer()).get('/watchlist').expect(401);
    await request(app.getHttpServer())
      .delete(`/watchlist/${crypto.randomUUID()}`)
      .expect(401);
  });

  it('adds an auction, lists it, and removes it', async () => {
    const auction = await createAuction(app, sellerToken);

    const created = await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ auctionId: auction.body.id })
      .expect(201);

    expect(created.body).toMatchObject({
      id: auction.body.id,
      title: 'Vintage camera',
      currentPriceInCents: 0,
      status: 'open',
    });

    const watchlist = await request(app.getHttpServer())
      .get('/watchlist')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(watchlist.body).toEqual([
      expect.objectContaining({
        id: auction.body.id,
        title: 'Vintage camera',
      }),
    ]);

    await request(app.getHttpServer())
      .delete(`/watchlist/${auction.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/watchlist')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200)
      .expect([]);
  });

  it('rejects invalid or missing auction IDs', async () => {
    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ auctionId: 'invalid-id' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ auctionId: crypto.randomUUID() })
      .expect(404);
  });

  it('returns 404 when removing an auction not in the watchlist', async () => {
    const auction = await createAuction(app, sellerToken);

    await request(app.getHttpServer())
      .delete(`/watchlist/${auction.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(404);
  });
});

async function createAuction(app: INestApplication<App>, token: string) {
  return request(app.getHttpServer())
    .post('/auctions')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000).toISOString(),
    })
    .expect(201);
}
