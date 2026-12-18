import { UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AuthModule } from './auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuctionsModule } from '../auctions/auctions.module.js';

import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { User } from '../users/entities/user.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

describe('AuthService Integration', () => {
  let service: AuthService;
  let jwtService: JwtService;

  let module: TestingModule;
  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', 'integration-test-secret');

    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: process.env.DATABASE_URL,
          dropSchema: true,
          autoLoadEntities: true,
          synchronize: true,
        }),

        AuthModule,
        UsersModule,
        AuctionsModule,
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await module?.close();
  });

  it('should register a user', async () => {
    const dto: RegisterDto = {
      username: 'testuser',
      password: 'a-secure-password',
    };
    const result = await service.register(dto);

    expect(result).toBeInstanceOf(User);
    expect(result.username).toBe(dto.username);
    expect(result.passwordHash).not.toBe(dto.password);
  });

  it('should log in a registered user and return a valid access token', async () => {
    const registerDto: RegisterDto = {
      username: 'testuser',
      password: 'a-secure-password',
    };
    const user = await service.register(registerDto);
    const loginDto: LoginDto = {
      username: registerDto.username,
      password: registerDto.password,
    };

    const result = await service.login(loginDto);
    const payload = await jwtService.verifyAsync(result.accessToken);

    expect(payload).toMatchObject({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
  });

  it('should reject login when the user does not exist', async () => {
    const loginDto: LoginDto = {
      username: 'unknown',
      password: 'a-secure-password',
    };

    await expect(service.login(loginDto)).rejects.toThrow(
      new UnauthorizedException('User not found'),
    );
  });

  it('should reject login when the password is invalid', async () => {
    const registerDto: RegisterDto = {
      username: 'testuser',
      password: 'a-secure-password',
    };
    await service.register(registerDto);

    await expect(
      service.login({
        username: registerDto.username,
        password: 'incorrect-password',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });
});
