import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { signUp } from './sign-up.js';

describe('AuctionsController (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;
  let bidderToken: string;
  let adaToken: string;
  let bobToken: string;
  let eveToken: string;
  let adminToken: string;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    token = await signUp(app);
    bidderToken = await signUp(app, 'bidder');
    adaToken = await signUp(app, 'ada');
    bobToken = await signUp(app, 'bob');
    eveToken = await signUp(app, 'eve');
    adminToken = await signUp(app, 'admin', 'admin');
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates an auction for the authenticated seller', async () => {
    const response = await createAnAuction(app, token);

    expect(response.body).toMatchObject({
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      seller: 'Adam',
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

  it('retrieves all auctions', async () => {
    await createAnAuction(app, token, 5000);

    const response = await request(app.getHttpServer())
      .get('/auctions')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toBeInstanceOf(Array);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      seller: 'Adam',
    });
  });

  it(`retrieves all auctions with filters`, async () => {
    const response = await request(app.getHttpServer())
      .get('/auctions?status=open&maxPriceInCents=5000')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toBeInstanceOf(Array);
  });

  it(`retrieves an auction by ID, 404 if not found`, async () => {
    await request(app.getHttpServer())
      .get('/auctions/' + crypto.randomUUID())
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it(`retrieves an auction by ID, 400 if invalid ID`, async () => {
    await request(app.getHttpServer())
      .get('/auctions/invalid-id')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  describe(`deleting an auction`, () => {
    it(`deletes an auction, 401 if no authorization token is provided`, async () => {
      await request(app.getHttpServer())
        .delete('/auctions/' + crypto.randomUUID())
        .expect(401);
    });

    it(`deletes an auction, 403 if user is not the seller`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .delete(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${bidderToken}`)
        .expect(403);
    });

    it(`deletes an auction, 404 if auction not found`, async () => {
      await request(app.getHttpServer())
        .delete('/auctions/' + crypto.randomUUID())
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it(`deletes an auction, 409 if auction has bids`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${bidderToken}`)
        .send({
          amountInCents: 6000,
        })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(409);
    });

    it(`deletes an auction, 200 if successful`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .delete(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
    });

    it(`allows an admin to delete another user's auction with bids`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);
      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${bidderToken}`)
        .send({ amountInCents: 6000 })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });
  });

  describe('Update an auction', () => {
    it(`updates an auction, 404 if auction not found`, async () => {
      await request(app.getHttpServer())
        .patch('/auctions/' + crypto.randomUUID())
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated title',
        })
        .expect(404);
    });

    it(`updates an auction, 200 if successful`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .patch(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Updated title',
        })
        .expect(200);
    });

    it(`updates an auction, 403 if not the owner`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .patch(`/auctions/${auctionId}`)
        .set('Authorization', `Bearer ${bidderToken}`)
        .send({
          title: 'Updated title',
        })
        .expect(403);
    });
  });

  describe('Bids', () => {
    it(`pleace a bid on an auction`, async () => {
      const auctionResponse = await createAnAuction(app, token, 5000);

      const auctionId = auctionResponse.body.id;

      const bidResponse = await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${bidderToken}`)
        .send({
          amountInCents: 6000,
        })
        .expect(201);

      expect(bidResponse.body).toMatchObject({
        amountInCents: 6000,
        bidder: 'bidder',
      });
    });

    it(`returns 409 when bid lower than the minimum bid amount, succeeded when meets minimum`, async () => {
      const auctionResponse = await createAnAuction(app, adaToken, 5000);

      console.log(auctionResponse.body.currentPriceInCents);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          amountInCents: 4000,
        })
        .expect(409);

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          amountInCents: 5000,
        })
        .expect(201);
    });

    it(`returns 409 if bid amount is less than current highest bid`, async () => {
      const auctionResponse = await createAnAuction(app, adaToken, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({
          amountInCents: 6000,
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${eveToken}`)
        .send({
          amountInCents: 5000,
        })
        .expect(409);
    });

    it(`returns 403 when bid own auction`, async () => {
      const auctionResponse = await createAnAuction(app, adaToken, 5000);

      const auctionId = auctionResponse.body.id;

      await request(app.getHttpServer())
        .post(`/auctions/${auctionId}/bids`)
        .set('Authorization', `Bearer ${adaToken}`)
        .send({
          amountInCents: 5000,
        })
        .expect(403);
    });
  });

  it(`returns all bids for an auction`, async () => {
    const auctionResponse = await createAnAuction(app, token, 5000);

    const auctionId = auctionResponse.body.id;

    await request(app.getHttpServer())
      .post(`/auctions/${auctionId}/bids`)
      .set('Authorization', `Bearer ${bidderToken}`)
      .send({
        amountInCents: 6000,
      })
      .expect(201);

    const bidsResponse = await request(app.getHttpServer())
      .get(`/auctions/${auctionId}/bids`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(bidsResponse.body).toBeInstanceOf(Array);
    expect(bidsResponse.body).toHaveLength(1);
    expect(bidsResponse.body[0]).toMatchObject({
      amountInCents: 6000,
      bidder: 'bidder',
    });
  });

  it(`my-bbid returns all bids for the authenticated user`, async () => {
    const response = await request(app.getHttpServer())
      .get('/auctions/my-bids')
      .set('Authorization', `Bearer ${bidderToken}`)
      .expect(200);

    expect(response.body).toBeInstanceOf(Array);
  });

  it('should accept only one of two concurrent bids with the same amount', async () => {
    const auction = await createAnAuction(app, token, 5000);

    const responses = await Promise.all([
      request(app.getHttpServer())
        .post(`/auctions/${auction.body.id}/bids`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ amountInCents: 6000 }),

      request(app.getHttpServer())
        .post(`/auctions/${auction.body.id}/bids`)
        .set('Authorization', `Bearer ${eveToken}`)
        .send({ amountInCents: 6000 }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);

    const bids = await request(app.getHttpServer())
      .get(`/auctions/${auction.body.id}/bids`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .then((res) => res.body);

    expect(bids).toHaveLength(1);
    expect(bids[0].amountInCents).toBe(6000);
  });
});

async function createAnAuction(
  app: INestApplication<App>,
  token: string,
  startingPriceInCents: number = 5000,
) {
  return await request(app.getHttpServer())
    .post('/auctions')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60000).toISOString(),
    })
    .expect(201);
}
