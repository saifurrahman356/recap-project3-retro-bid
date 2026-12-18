import { App } from 'supertest/types.js';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import request from 'supertest';
import { signUp } from './utils/sign-up.js';
import { clearDatabase } from './utils/test-database.js';

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  const user = {
    username: 'test@example.com',
    password: 'password123456789065',
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    await clearDatabase(app);

    token = await signUp(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it('should register a new user successfully', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(user)
      .expect(201);
  });

  it('should register a new user and same username returns 409', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(user)
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send(user)
      .expect(409);
  });

  it('should login successfully with correct credentials', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(user)
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(user)
      .expect(200);

    expect(response.body).toHaveProperty('accessToken');
  });

  it('should fail login with incorrect credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        username: user.username,
        password: 'wrongpassword',
      })
      .expect(401);
  });

  it('should return current user info with /auth/me', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveProperty('id');
    expect(response.body).toHaveProperty('username', 'Adam');
  });
});
