import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';

import { AuctionsModule } from './auctions.module.js';
import { AuctionsService } from './auctions.service.js';
import { Auction } from './entities/auction.entity.js';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { CreateAuctionInput } from './auctions.types.js';
import { UsersService } from '../users/users.service.js';
import { AuthUser } from '../auth/auth.types.js';

describe('AuctionsService integration', () => {
  let moduleRef: TestingModule;
  let auctionsService: AuctionsService;
  let usersService: UsersService;
  let auctionRepository: Repository<Auction>;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          autoLoadEntities: true,
          synchronize: true,
        }),
        AuctionsModule,
      ],
    }).compile();

    auctionsService = moduleRef.get<AuctionsService>(AuctionsService);
    usersService = moduleRef.get<UsersService>(UsersService);
    auctionRepository = moduleRef.get<Repository<Auction>>(
      getRepositoryToken(Auction),
      { strict: false },
    );
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('should persist the auction and associate it with the seller', async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };

    const result = await auctionsService.create(payload);
    const persistedAuction = await auctionRepository.findOne({
      where: { id: result.id },
      relations: { seller: true },
    });

    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
    });
    expect(persistedAuction).not.toBeNull();
    expect(persistedAuction?.seller.username).toBe(seller.username);
  });

  it('should not persist an auction when the seller does not exist', async () => {
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: 'unknown',
    };

    await expect(auctionsService.create(payload)).rejects.toThrow(
      new NotFoundException('User with username unknown not found'),
    );

    expect(await auctionRepository.count()).toBe(0);
  });

  it('findAll should return all auctions', async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };
    await auctionsService.create(payload);

    const result = await auctionsService.findAll();

    expect(result).toHaveLength(1);
    expect(result[0]).toBeInstanceOf(AuctionResponseDto);
    expect(result[0]).toMatchObject({
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
    });
  });

  it('findById should return an auction by ID', async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };
    const createdAuction = await auctionsService.create(payload);

    const result = await auctionsService.findById(createdAuction.id);

    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      id: createdAuction.id,
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
    });
  });

  it(`place a bid successfully`, async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const bidder = await usersService.create('bob', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };
    const createdAuction = await auctionsService.create(payload);

    const authUser = {
      id: bidder.id,
      username: bidder.username,
      role: 'member',
    } satisfies AuthUser;
    const amountInCents = 6000;

    const bidPlaceResponse = await auctionsService.placeBid(
      createdAuction.id,
      authUser,
      amountInCents,
    );

    expect(bidPlaceResponse).toBeDefined();
    expect(bidPlaceResponse.amountInCents).toBe(amountInCents);
    expect(bidPlaceResponse.bidder).toBe(bidder.username);
  });
});
