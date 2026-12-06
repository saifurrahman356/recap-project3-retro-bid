import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';

import { AuthUser } from '../auth/auth.types.js';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { CreateAuctionDto } from './dto/create-auction.dto.js';
import { UpdateAuctionDto } from './dto/update-auction.dto.js';
import { AuctionsController } from './auctions.controller.js';
import { AuctionsService } from './auctions.service.js';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';
import { AuctionQueryDto } from '../common/dto/auction-query.dto.js';
import { AuthUserAuctionResponseDto } from './dto/auth-user-auction-response.dto.js';

const auctionsService = {
  create: vi.fn(),
  findAll: vi.fn(),
  findByBidder: vi.fn(),
  findById: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  findBidsByAuctionId: vi.fn(),
  placeBid: vi.fn(),
} satisfies Partial<AuctionsService>;

describe('AuctionsController', () => {
  let controller: AuctionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuctionsController],
      providers: [
        {
          provide: AuctionsService,
          useValue: auctionsService,
        },
      ],
    }).compile();

    controller = module.get<AuctionsController>(AuctionsController);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('findMyBids', () => {
    it('should pass the authenticated user ID to the service and return its result', async () => {
      const user: AuthUser = {
        id: 'user-id',
        username: 'ada',
        role: 'user',
      };
      const response = [
        {
          id: 'auction-id',
          title: 'Vintage camera',
          userHighestBid: 6000,
          status: 'leading',
        },
      ] satisfies AuthUserAuctionResponseDto[];
      auctionsService.findByBidder.mockResolvedValue(response);

      const result = await controller.findMyBids(user);

      expect(auctionsService.findByBidder).toHaveBeenCalledWith(user.id);
      expect(result).toBe(response);
    });
  });

  describe('getAllAuctions', () => {
    it('should pass filters and pagination to the service and return the paginated result', async () => {
      const query = {
        status: 'open',
        maxPriceInCents: 5000,
        page: 2,
        limit: 20,
      } satisfies AuctionQueryDto;
      const auctions = [{ id: 'auction-id', title: 'Camera' }];
      auctionsService.findAll.mockResolvedValue([auctions, 21]);

      const result = await controller.getAllAuctions(query);

      expect(auctionsService.findAll).toHaveBeenCalledWith(
        'open',
        5000,
        2,
        20,
      );
      expect(result).toEqual({
        data: auctions,
        meta: { total: 21, page: 2, limit: 20, totalPages: 2 },
      });
    });

    it('should pass default pagination and undefined filters to the service', async () => {
      const query = new AuctionQueryDto();
      auctionsService.findAll.mockResolvedValue([[], 0]);

      await controller.getAllAuctions(query);

      expect(auctionsService.findAll).toHaveBeenCalledWith(
        undefined,
        undefined,
        1,
        10,
      );
    });
  });

  describe('createAuction', () => {
    it('should pass auction details and the authenticated username to the service', async () => {
      const user: AuthUser = {
        id: 'seller-id',
        username: 'ada',
        role: 'user',
      };
      const dto: CreateAuctionDto = {
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date('2030-01-01T00:00:00.000Z'),
      };
      const response = {
        id: 'auction-id',
        title: dto.title,
        seller: user.username,
      } as AuctionResponseDto;
      auctionsService.create.mockResolvedValue(response);

      const result = await controller.createAuction(user, dto);

      expect(auctionsService.create).toHaveBeenCalledWith({
        title: dto.title,
        description: dto.description,
        startingPriceInCents: dto.startingPriceInCents,
        endsAt: dto.endsAt,
        seller: user.username,
      });
      expect(result).toBe(response);
    });

    it('should propagate service errors', async () => {
      const user: AuthUser = {
        id: 'seller-id',
        username: 'ada',
        role: 'user',
      };
      const dto: CreateAuctionDto = {
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date('2030-01-01T00:00:00.000Z'),
      };
      const error = new Error('Auction creation failed');
      auctionsService.create.mockRejectedValue(error);

      await expect(controller.createAuction(user, dto)).rejects.toBe(error);
    });
  });

  describe('getAuctionById', () => {
    it('should call findById on the service and return the result', async () => {
      const response = {
        id: 'auction-id',
        title: 'Auction',
        seller: 'ada',
      } as AuctionResponseDto;
      auctionsService.findById.mockResolvedValue(response);

      const result = await controller.getAuctionById('auction-id');

      expect(auctionsService.findById).toHaveBeenCalledWith('auction-id');
      expect(result).toBe(response);
    });
  });

  describe('updateAuction', () => {
    it('should call update on the service with the auction ID, user, and DTO', async () => {
      const user: AuthUser = {
        id: 'seller-id',
        username: 'ada',
        role: 'user',
      };
      const auctionId = 'auction-id';
      const dto: UpdateAuctionDto = {
        title: 'Updated camera',
        description: 'Updated description',
      };
      const response = {
        id: auctionId,
        title: dto.title,
        description: dto.description,
        seller: user.username,
      } as AuctionResponseDto;
      auctionsService.update.mockResolvedValue(response);

      const result = await controller.updateAuction(user, auctionId, dto);

      expect(auctionsService.update).toHaveBeenCalledWith(auctionId, user, dto);
      expect(result).toBe(response);
    });
  });

  describe('deleteAuction', () => {
    it('should call delete on the service with the auction ID and authenticated user', async () => {
      const user: AuthUser = {
        id: 'seller-id',
        username: 'ada',
        role: 'user',
      };
      const auctionId = 'auction-id';
      auctionsService.delete.mockResolvedValue(undefined);

      await controller.deleteAuction(user, auctionId);

      expect(auctionsService.delete).toHaveBeenCalledWith(auctionId, user);
    });
  });

  describe('getBids', () => {
    it('should call findBidsByAuctionId on the service and return the result', async () => {
      const auctionId = 'auction-id';
      const response = [
        {
          id: 'bid-id',
          amountInCents: 6000,
          bidder: 'bob',
          createdAt: new Date('2029-12-01T00:00:00.000Z'),
        },
      ] satisfies BidResponseDto[];
      auctionsService.findBidsByAuctionId.mockResolvedValue(response);

      const result = await controller.getBids(auctionId);

      expect(auctionsService.findBidsByAuctionId).toHaveBeenCalledWith(
        auctionId,
      );
      expect(result).toBe(response);
    });
  });

  describe('placeBid', () => {
    it('should call placeBid on the service and return the result', async () => {
      const user: AuthUser = {
        id: 'user-id',
        username: 'ada',
        role: 'user',
      };
      const auctionId = 'auction-id';
      const amountInCents = 1000;
      const response = {
        amountInCents,
        auction: { id: auctionId },
        bidder: user.username,
      };

      auctionsService.placeBid.mockResolvedValue(response);

      const result = await controller.placeBid(user, auctionId, {
        amountInCents,
      });

      expect(auctionsService.placeBid).toHaveBeenCalledWith(
        auctionId,
        user,
        amountInCents,
      );
      expect(result).toBe(response);
    });
  });
});
