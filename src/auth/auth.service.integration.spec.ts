import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { vi } from 'vitest';
import { AuthModule } from './auth.module.js';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';

describe('AuthService Integration', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          autoLoadEntities: true,
          synchronize: true,
        }),
        AuthModule,
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should register a user', async () => {
    const dto: RegisterDto = {
      username: 'testuser',
      password: 'password',
    };
    const result = await service.register(dto);

    expect(result).toBeInstanceOf(User);
    expect(result.username).toBe(dto.username);
  });
});
