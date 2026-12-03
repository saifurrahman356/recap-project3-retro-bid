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

const auctionRepository = {
  create: vi.fn(),
  save: vi.fn(),
} satisfies Partial<Repository<Auction>>;

const usersService = {
  findOneOrThrow: vi.fn(),
} satisfies Partial<UsersService>;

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
      sellerUsername: 'ada',
    };
    const seller = { id: 'seller-id', username: 'ada' } as User;
    const auction = { ...payload, user: seller };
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
      user: seller,
    });
    expect(auctionRepository.save).toHaveBeenCalledWith(auction);
    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      id: 'auction-id',
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      sellerUsername: seller.username,
    });
    expect(result).not.toHaveProperty('user');
  });

  it('should not create an auction when the seller lookup fails', async () => {
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date('2030-01-01T00:00:00.000Z'),
      sellerUsername: 'unknown',
    };
    const error = new Error('Seller not found');
    usersService.findOneOrThrow.mockRejectedValue(error);

    await expect(service.create(payload)).rejects.toBe(error);

    expect(auctionRepository.create).not.toHaveBeenCalled();
    expect(auctionRepository.save).not.toHaveBeenCalled();
  });
});
