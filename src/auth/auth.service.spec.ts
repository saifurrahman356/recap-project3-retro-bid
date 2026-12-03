import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { vi } from 'vitest';

import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';

vi.mock('argon2', () => ({
  hash: vi.fn(),
  verify: vi.fn(),
}));

const usersService = {
  create: vi.fn(),
  findByUsername: vi.fn(),
} satisfies Partial<UsersService>;

const jwtService = {
  signAsync: vi.fn(),
} satisfies Partial<JwtService>;

describe('AuthService', () => {
  let service: AuthService;
  const hash = vi.mocked(argon2.hash);
  const verify = vi.mocked(argon2.verify);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: JwtService,
          useValue: jwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('register', () => {
    it('should hash the password and create a user with the username and hash', async () => {
      const dto = {
        username: 'ada',
        password: 'a-secure-password',
      } as RegisterDto;
      const user = { username: 'ada' } as User;

      hash.mockResolvedValue('hashed-password');
      usersService.create.mockResolvedValue(user);

      const result = await service.register(dto);

      expect(result).toBe(user);
      expect(hash).toHaveBeenCalledWith(dto.password);
      expect(usersService.create).toHaveBeenCalledWith(
        dto.username,
        'hashed-password',
      );
    });

    it('should not create a user when password hashing fails', async () => {
      const dto = {
        username: 'ada',
        password: 'a-secure-password',
      } as RegisterDto;
      const error = new Error('Hashing failed');
      hash.mockRejectedValue(error);

      await expect(service.register(dto)).rejects.toBe(error);

      expect(usersService.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    const dto: LoginDto = {
      username: 'ada',
      password: 'a-secure-password',
    };

    it('should verify the password and return a signed access token', async () => {
      const user = {
        id: 'user-id',
        username: 'ada',
        passwordHash: 'hashed-password',
        role: 'member',
      } as User;
      usersService.findByUsername.mockResolvedValue(user);
      verify.mockResolvedValue(true);
      jwtService.signAsync.mockResolvedValue('signed-token');

      const result = await service.login(dto);

      expect(usersService.findByUsername).toHaveBeenCalledWith(dto.username);
      expect(verify).toHaveBeenCalledWith(user.passwordHash, dto.password);
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: user.id,
        username: user.username,
        role: user.role,
      });
      expect(result).toEqual({ accessToken: 'signed-token' });
    });

    it('should reject login when the user does not exist', async () => {
      usersService.findByUsername.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(
        new UnauthorizedException('User not found'),
      );

      expect(verify).not.toHaveBeenCalled();
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should reject login when the password is invalid', async () => {
      const user = {
        passwordHash: 'hashed-password',
      } as User;
      usersService.findByUsername.mockResolvedValue(user);
      verify.mockResolvedValue(false);

      await expect(service.login(dto)).rejects.toThrow(
        new UnauthorizedException('Invalid email or password'),
      );

      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });
  });
});
