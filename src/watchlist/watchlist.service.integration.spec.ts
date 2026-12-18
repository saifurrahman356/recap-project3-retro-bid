import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';

import { Auction } from '../auctions/entities/auction.entity.js';
import { Bid } from '../bids/entities/bid.entity.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { WatchlistResponseDto } from './dto/watchlist-response.dto.js';
import { WatchlistModule } from './watchlist.module.js';
import { WatchlistService } from './watchlist.service.js';
import { NotFoundException } from '@nestjs/common';

describe('WatchlistService integration', () => {
  let moduleRef: TestingModule;
  let watchlistService: WatchlistService;
  let usersService: UsersService;
  let userRepository: Repository<User>;
  let auctionRepository: Repository<Auction>;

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

        TypeOrmModule.forFeature([User, Auction, Bid]),
        WatchlistModule,
      ],
    }).compile();

    watchlistService = moduleRef.get<WatchlistService>(WatchlistService);
    usersService = moduleRef.get<UsersService>(UsersService);
    userRepository = moduleRef.get<Repository<User>>(getRepositoryToken(User), {
      strict: false,
    });
    auctionRepository = moduleRef.get<Repository<Auction>>(
      getRepositoryToken(Auction),
      { strict: false },
    );
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('should persist, list, and remove watchlist auctions', async () => {
    const seller = await usersService.create('seller', 'password-hash');
    const user = await usersService.create('ada', 'password-hash');
    const auction = await auctionRepository.save(
      auctionRepository.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        currentPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );

    const created = await watchlistService.create(user.username, auction.id);

    expect(created).toBeInstanceOf(WatchlistResponseDto);
    expect(created).toMatchObject({
      id: auction.id,
      title: auction.title,
      currentPriceInCents: 5000,
      status: 'open',
    });

    await expect(watchlistService.findAll(user.username)).resolves.toEqual([
      expect.objectContaining({
        id: auction.id,
        title: auction.title,
        currentPriceInCents: 5000,
      }),
    ]);

    await watchlistService.remove(user.username, auction.id);

    await expect(watchlistService.findAll(user.username)).resolves.toEqual([]);
  });

  it('should reject removing an auction that is not in the watchlist', async () => {
    const seller = await usersService.create('seller', 'password-hash');
    const user = await usersService.create('ada', 'password-hash');
    const auction = await auctionRepository.save(
      auctionRepository.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        currentPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );

    await expect(
      watchlistService.remove(user.username, auction.id),
    ).rejects.toThrow(
      new NotFoundException(
        `Auction with id ${auction.id} not found in user's watchlist`,
      ),
    );

    const persistedUser = await userRepository.findOne({
      where: { id: user.id },
      relations: { watchlist: true },
    });
    expect(persistedUser?.watchlist).toEqual([]);
  });
});
