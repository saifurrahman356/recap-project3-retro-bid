import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { vi } from 'vitest';

import { UsersService } from './users.service.js';
import { User } from './entities/user.entity.js';

const users = {
  findOneBy: vi.fn(),
  existsBy: vi.fn(),
  create: vi.fn(),
  save: vi.fn(),
} satisfies Partial<Repository<User>>;

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: users,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('findByUsername', () => {
    it('should return a user when username exists', async () => {
      const user = { username: 'ada' } as User;
      users.findOneBy.mockResolvedValue(user);

      const result = await service.findByUsername('ada');

      expect(result).toBe(user);
      expect(users.findOneBy).toHaveBeenCalledWith({
        username: 'ada',
      });
    });

    it('should return null when username does not exist', async () => {
      users.findOneBy.mockResolvedValue(null);

      const result = await service.findByUsername('unknown');

      expect(result).toBeNull();
      expect(users.findOneBy).toHaveBeenCalledWith({
        username: 'unknown',
      });
    });
  });

  describe('findOneOrThrow', () => {
    it('should return a user when username exists', async () => {
      const user = { username: 'ada' } as User;
      users.findOneBy.mockResolvedValue(user);

      const result = await service.findOneOrThrow('ada');

      expect(result).toBe(user);
      expect(users.findOneBy).toHaveBeenCalledWith({
        username: 'ada',
      });
    });

    it('should throw NotFoundException when username does not exist', async () => {
      users.findOneBy.mockResolvedValue(null);

      await expect(service.findOneOrThrow('unknown')).rejects.toThrow(
        new NotFoundException(`User with username unknown not found`),
      );

      expect(users.findOneBy).toHaveBeenCalledWith({
        username: 'unknown',
      });
    });
  });

  describe('create', () => {
    it('should create and return a user', async () => {
      const user = {
        username: 'ada',
        passwordHash: 'hashed-password',
      } as User;

      users.existsBy.mockResolvedValue(false);
      users.create.mockReturnValue(user);
      users.save.mockResolvedValue(user);

      const result = await service.create('ada', 'hashed-password');

      expect(result).toBe(user);
      expect(users.existsBy).toHaveBeenCalledWith({
        username: 'ada',
      });
      expect(users.create).toHaveBeenCalledWith({
        username: 'ada',
        passwordHash: 'hashed-password',
      });
      expect(users.save).toHaveBeenCalledWith(user);
    });

    it('should throw ConflictException when username already exists', async () => {
      users.existsBy.mockResolvedValue(true);

      await expect(service.create('ada', 'hashed-password')).rejects.toThrow(
        new ConflictException('Username already exists'),
      );

      expect(users.create).not.toHaveBeenCalled();
      expect(users.save).not.toHaveBeenCalled();
    });
  });

  describe('setRole', () => {
    it('should update and return the user role', async () => {
      const user = {
        username: 'ada',
        role: 'member',
      } as User;

      users.findOneBy.mockResolvedValue(user);
      users.save.mockImplementation(async (entity) => entity);

      const result = await service.setRole('ada', 'member');

      expect(result.role).toBe('member');
      expect(users.findOneBy).toHaveBeenCalledWith({
        username: 'ada',
      });
      expect(users.save).toHaveBeenCalledWith(user);
    });

    it('should throw NotFoundException when user does not exist', async () => {
      users.findOneBy.mockResolvedValue(null);

      await expect(service.setRole('unknown', 'member')).rejects.toThrow(
        new NotFoundException('User with username unknown not found'),
      );

      expect(users.save).not.toHaveBeenCalled();
    });
  });
});
