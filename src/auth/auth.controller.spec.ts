import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { UserResponseDto } from '../users/dto/user-response.dto.js';
import { User } from '../users/entities/user.entity.js';

const authService = {
  register: vi.fn(),
} satisfies Partial<AuthService>;

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('create', () => {
    it('should register the user and return the public user response DTO', async () => {
      const registerDto = {
        username: 'ada',
        password: 'a-secure-password',
      } as RegisterDto;
      const user = {
        id: 'user-id',
        username: 'ada',
        passwordHash: 'secret-hash',
        role: 'member',
      } as User;
      authService.register.mockResolvedValue(user);

      const result = await controller.create(registerDto);

      expect(authService.register).toHaveBeenCalledWith(registerDto);
      expect(result).toBeInstanceOf(UserResponseDto);
      expect(result).toEqual({ id: 'user-id', username: 'ada' });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('should propagate registration errors', async () => {
      const registerDto = {
        username: 'ada',
        password: 'a-secure-password',
      } as RegisterDto;
      const error = new Error('Registration failed');
      authService.register.mockRejectedValue(error);

      await expect(controller.create(registerDto)).rejects.toBe(error);
    });
  });
});
