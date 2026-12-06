import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';

import { Auction } from '../auctions/entities/auction.entity.js';
import { AuctionsService } from '../auctions/auctions.service.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { WatchlistResponseDto } from './dto/watchlist-response.dto.js';
import { WatchlistService } from './watchlist.service.js';

const usersService = {
  findOneOrThrow: vi.fn(),
  findOneWithWatchlistOrThrow: vi.fn(),
  save: vi.fn(),
} satisfies Partial<UsersService>;

const auctionsService = {
  findOneWithoutBidsOrThrow: vi.fn(),
} satisfies Partial<AuctionsService>;

describe('WatchlistService', () => {
  let service: WatchlistService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchlistService,
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: AuctionsService,
          useValue: auctionsService,
        },
      ],
    }).compile();

    service = module.get<WatchlistService>(WatchlistService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should add an auction to the user watchlist and return a DTO', async () => {
      const auction = {
        id: 'auction-id',
        title: 'Vintage camera',
        currentPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
      } as Auction;
      const user = {
        id: 'user-id',
        username: 'ada',
        watchlist: [],
      } as unknown as User;
      usersService.findOneWithWatchlistOrThrow.mockResolvedValue(user);
      auctionsService.findOneWithoutBidsOrThrow.mockResolvedValue(auction);
      usersService.save.mockResolvedValue(user);

      const result = await service.create(user.username, auction.id);

      expect(usersService.findOneWithWatchlistOrThrow).toHaveBeenCalledWith(
        'ada',
      );
      expect(auctionsService.findOneWithoutBidsOrThrow).toHaveBeenCalledWith(
        'auction-id',
      );
      expect(user.watchlist).toContain(auction);
      expect(usersService.save).toHaveBeenCalledWith(user);
      expect(result).toBeInstanceOf(WatchlistResponseDto);
      expect(result).toMatchObject({
        id: auction.id,
        title: auction.title,
        currentPriceInCents: auction.currentPriceInCents,
        status: 'open',
      });
    });

    it('should propagate user lookup failures', async () => {
      const error = new NotFoundException(
        'User with username unknown not found',
      );
      usersService.findOneWithWatchlistOrThrow.mockRejectedValue(error);

      await expect(service.create('unknown', 'auction-id')).rejects.toBe(error);

      expect(auctionsService.findOneWithoutBidsOrThrow).not.toHaveBeenCalled();
      expect(usersService.save).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return watchlist auctions as DTOs', async () => {
      const auction = {
        id: 'auction-id',
        title: 'Vintage camera',
        currentPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
      } as Auction;
      usersService.findOneWithWatchlistOrThrow.mockResolvedValue({
        username: 'ada',
        watchlist: [auction],
      } as unknown as User);

      const result = await service.findAll('ada');

      expect(usersService.findOneWithWatchlistOrThrow).toHaveBeenCalledWith(
        'ada',
      );
      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(WatchlistResponseDto);
      expect(result[0]).toMatchObject({
        id: auction.id,
        title: auction.title,
        status: 'open',
      });
    });

    it('should return an empty array when the watchlist is absent', async () => {
      usersService.findOneWithWatchlistOrThrow.mockResolvedValue({
        username: 'ada',
        watchlist: undefined,
      } as unknown as User);

      await expect(service.findAll('ada')).resolves.toEqual([]);
    });
  });

  describe('remove', () => {
    it('should remove the auction and save the user', async () => {
      const auction = { id: 'auction-id' } as Auction;
      const user = {
        username: 'ada',
        watchlist: [auction],
      } as unknown as User;
      usersService.findOneWithWatchlistOrThrow.mockResolvedValue(user);
      usersService.save.mockResolvedValue(user);

      await service.remove('ada', auction.id);

      expect(user.watchlist).toEqual([]);
      expect(usersService.save).toHaveBeenCalledWith(user);
    });

    it('should reject when the auction is not in the watchlist', async () => {
      const user = {
        username: 'ada',
        watchlist: [{ id: 'another-auction-id' } as Auction],
      } as unknown as User;
      usersService.findOneWithWatchlistOrThrow.mockResolvedValue(user);

      await expect(service.remove('ada', 'missing-auction-id')).rejects.toThrow(
        new NotFoundException(
          `Auction with id missing-auction-id not found in user's watchlist`,
        ),
      );

      expect(usersService.save).not.toHaveBeenCalled();
    });
  });
});
