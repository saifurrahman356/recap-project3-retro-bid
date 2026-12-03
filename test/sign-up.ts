import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Repository } from 'typeorm/browser/repository/Repository.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Role, User } from '../src/users/entities/user.entity.js';

export async function signUp(
  app: INestApplication<App>,
  username = 'Adam',
  role: Role = 'member',
): Promise<string> {
  const password = 'correct horse battery staple';
  await request(app.getHttpServer())
    .post('/auth/register')
    .send({ username, password: password })
    .expect(201);

  if (role !== 'member') {
    const users = app.get<Repository<User>>(getRepositoryToken(User));
    await users.update({ username }, { role });
  }
  const response = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ username, password })
    .expect(200);
  return response.body.accessToken;
}
