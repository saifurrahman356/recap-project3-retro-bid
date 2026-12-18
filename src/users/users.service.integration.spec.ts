import { TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service.js';
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users.module.js';
import { AuctionsModule } from '../auctions/auctions.module.js';
import { Role } from './entities/user.entity.js';

describe('UsersService Integration', () => {
  let moduleRef: TestingModule;
  let usersService: UsersService;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: process.env.DATABASE_URL,
          dropSchema: true,
          autoLoadEntities: true,
          synchronize: true,
        }),

        UsersModule,
        AuctionsModule,
      ],
    }).compile();

    usersService = moduleRef.get<UsersService>(UsersService);
  });

  it('Create a user, find it successfully by username', async () => {
    const username = 'testuser';
    await usersService.create(username, 'password');
    const foundUser = await usersService.findByUsername(username);
    expect(foundUser).toBeDefined();
    expect(foundUser?.username).toBe(username);
  });

  it('Create a user, returns conflict when username already exists', async () => {
    const username = 'testuser';
    await usersService.create(username, 'password');
    await expect(usersService.create(username, 'password')).rejects.toThrow(
      new ConflictException('Username already exists'),
    );
  });

  it('Find a non-existing user by username returns undefined', async () => {
    const foundUser = await usersService.findByUsername('nonexistentuser');
    expect(foundUser).toBeNull();
  });

  it('Create a user and set Role', async () => {
    const username = 'testuser';
    const createdUser = await usersService.create(username, 'password');
    const updatedUser = await usersService.setRole(
      createdUser.username,
      'moderator' as Role,
    );
    expect(updatedUser).toBeDefined();
    expect(updatedUser?.role).toBe('moderator');
  });
});
