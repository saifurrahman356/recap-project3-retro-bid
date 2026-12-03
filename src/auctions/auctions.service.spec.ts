import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { vi } from 'vitest';

import { AuctionsService } from './auctions.service.js';
import { Auction } from './entities/auction.entity.js';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { CreateAuctionInput } from './auctions.types.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { BidsService } from '../bids/bids.service.js';
import { AuthUser } from '../auth/auth.types.js';

const auctionRepository = {
  create: vi.fn(),
  save: vi.fn(),
  find: vi.fn(),
  findOne: vi.fn(),
} satisfies Partial<Repository<Auction>>;

const usersService = {
  findOneOrThrow: vi.fn(),
} satisfies Partial<UsersService>;

const bidsService = {
  placeBid: vi.fn(),
} satisfies Partial<BidsService>;

describe('AuctionsService', () => {
  let service: AuctionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuctionsService,
        {
          provide: getRepositoryToken(Auction),
          useValue: auctionRepository,
        },
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: BidsService,
          useValue: bidsService,
        },
      ],
    }).compile();

    service = module.get<AuctionsService>(AuctionsService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create an auction for the seller and return its response DTO', async () => {
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date('2030-01-01T00:00:00.000Z'),
      seller: 'ada',
    };
    const seller = { id: 'seller-id', username: 'ada' } as User;
    const auction = { ...payload, seller: seller };
    const savedAuction = {
      ...auction,
      id: 'auction-id',
      createdAt: new Date('2029-12-01T00:00:00.000Z'),
    };
    usersService.findOneOrThrow.mockResolvedValue(seller);
    auctionRepository.create.mockReturnValue(auction);
    auctionRepository.save.mockResolvedValue(savedAuction);

    const result = await service.create(payload);

    expect(usersService.findOneOrThrow).toHaveBeenCalledWith('ada');
    expect(auctionRepository.create).toHaveBeenCalledWith({
      ...payload,
      seller: seller,
    });
    expect(auctionRepository.save).toHaveBeenCalledWith(auction);
    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      id: 'auction-id',
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
    });
    expect(result).not.toHaveProperty('user');
  });

  it('should not create an auction when the seller lookup fails', async () => {
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date('2030-01-01T00:00:00.000Z'),
      seller: 'unknown',
    };
    const error = new Error('Seller not found');
    usersService.findOneOrThrow.mockRejectedValue(error);

    await expect(service.create(payload)).rejects.toBe(error);

    expect(auctionRepository.create).not.toHaveBeenCalled();
    expect(auctionRepository.save).not.toHaveBeenCalled();
  });

  it('findAll should return all auctions', async () => {
    const auctions = [
      { id: 'auction-1', title: 'Auction 1', seller: { username: 'ada' } },
      { id: 'auction-2', title: 'Auction 2', seller: { username: 'ada' } },
    ];
    auctionRepository.find.mockResolvedValue(auctions);

    const result = await service.findAll();

    expect(auctionRepository.find).toHaveBeenCalledWith({
      relations: { seller: true },
      order: { endsAt: 'ASC' },
    });
    expect(result).toHaveLength(2);
    expect(result[0]).toBeInstanceOf(AuctionResponseDto);
  });

  it('findById should return an auction by ID', async () => {
    const auction = {
      id: 'auction-id',
      title: 'Auction',
      seller: { username: 'ada' },
    };
    auctionRepository.findOne.mockResolvedValue(auction);

    const result = await service.findById('auction-id');

    expect(auctionRepository.findOne).toHaveBeenCalledWith({
      where: { id: 'auction-id' },
      relations: { seller: true },
    });
    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      id: 'auction-id',
      title: 'Auction',
      seller: 'ada',
    });
  });

  it('findById should throw an error if auction is not found', async () => {
    auctionRepository.findOne.mockResolvedValue(null);

    await expect(service.findById('non-existent-id')).rejects.toThrow(
      'Auction with the given ID non-existent-id not found',
    );
  });

  it('placeBid should call bidsService.placeBid with the resolved auction and bidder', async () => {
    const auction = {
      id: 'auction-id',
      title: 'Auction',
      seller: { username: 'ada' },
    };
    const bidder = {
      id: 'user-id',
      username: 'ada',
    };
    auctionRepository.findOne.mockResolvedValue(auction);
    usersService.findOneOrThrow.mockResolvedValue(bidder);

    const auctionId = 'auction-id';
    const user = {
      id: 'user-id',
      username: 'ada',
      role: 'member',
    } satisfies AuthUser;
    const amountInCents = 1000;

    await service.placeBid(auctionId, user, amountInCents);

    expect(auctionRepository.findOne).toHaveBeenCalledWith({
      where: { id: auctionId },
      relations: { seller: true },
    });
    expect(usersService.findOneOrThrow).toHaveBeenCalledWith(user.username);
    expect(bidsService.placeBid).toHaveBeenCalledWith({
      amountInCents,
      auction,
      bidder,
    });
  });
});
