import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';

import { AuthUser } from '../auth/auth.types.js';
import { WatchlistController } from './watchlist.controller.js';
import { WatchlistService } from './watchlist.service.js';
import { CreateWatchlistDto } from './dto/create-watchlist.dto.js';
import { WatchlistResponseDto } from './dto/watchlist-response.dto.js';

const watchlistService = {
  create: vi.fn(),
  findAll: vi.fn(),
  remove: vi.fn(),
} satisfies Partial<WatchlistService>;

describe('WatchlistController', () => {
  let controller: WatchlistController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WatchlistController],
      providers: [
        {
          provide: WatchlistService,
          useValue: watchlistService,
        },
      ],
    }).compile();

    controller = module.get<WatchlistController>(WatchlistController);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should pass the username and auction ID to the service and return the result', async () => {
      const user: AuthUser = {
        id: 'user-id',
        username: 'ada',
        role: 'member',
      };
      const dto: CreateWatchlistDto = {
        auctionId: 'auction-id',
      };
      const response = {
        id: dto.auctionId,
        title: 'Vintage camera',
        currentPriceInCents: 5000,
        status: 'open',
      } as WatchlistResponseDto;
      watchlistService.create.mockResolvedValue(response);

      const result = await controller.create(user, dto);

      expect(watchlistService.create).toHaveBeenCalledWith(
        user.username,
        dto.auctionId,
      );
      expect(result).toBe(response);
    });

    it('should propagate service errors', async () => {
      const user: AuthUser = {
        id: 'user-id',
        username: 'ada',
        role: 'member',
      };
      const dto: CreateWatchlistDto = {
        auctionId: 'auction-id',
      };
      const error = new Error('Watchlist creation failed');
      watchlistService.create.mockRejectedValue(error);

      await expect(controller.create(user, dto)).rejects.toBe(error);
    });
  });

  describe('findAll', () => {
    it('should pass the authenticated username to the service and return the result', async () => {
      const user: AuthUser = {
        id: 'user-id',
        username: 'ada',
        role: 'member',
      };
      const response = [
        {
          id: 'auction-id',
          title: 'Vintage camera',
          currentPriceInCents: 5000,
          status: 'open',
        },
      ] as WatchlistResponseDto[];
      watchlistService.findAll.mockResolvedValue(response);

      const result = await controller.findAll(user);

      expect(watchlistService.findAll).toHaveBeenCalledWith(user.username);
      expect(result).toBe(response);
    });
  });

  describe('remove', () => {
    it('should pass the username and auction ID to the service and return the result', async () => {
      const user: AuthUser = {
        id: 'user-id',
        username: 'ada',
        role: 'member',
      };
      const auctionId = 'auction-id';
      const response = { removed: true };
      watchlistService.remove.mockResolvedValue(response);

      const result = await controller.remove(user, auctionId);

      expect(watchlistService.remove).toHaveBeenCalledWith(
        user.username,
        auctionId,
      );
      expect(result).toBe(response);
    });
  });
});
