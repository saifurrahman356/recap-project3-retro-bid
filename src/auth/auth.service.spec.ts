import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { vi } from 'vitest';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';

vi.mock('argon2', () => ({
  hash: vi.fn(),
}));

const usersService = {
  create: vi.fn(),
} satisfies Partial<UsersService>;

describe('AuthService', () => {
  let service: AuthService;
  const hash = vi.mocked(argon2.hash);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: usersService,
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
});
