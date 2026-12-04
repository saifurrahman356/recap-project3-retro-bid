import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';

import { AuthUser } from '../auth/auth.types.js';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { CreateAuctionDto } from './dto/create-auction.dto.js';
import { AuctionsController } from './auctions.controller.js';
import { AuctionsService } from './auctions.service.js';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';

const auctionsService = {
  create: vi.fn(),
  findAll: vi.fn(),
  findById: vi.fn(),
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

  describe('createAuction', () => {
    it('should pass auction details and the authenticated username to the service', async () => {
      const user: AuthUser = {
        id: 'seller-id',
        username: 'ada',
        role: 'member',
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
        role: 'member',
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

  describe('getAllAuctions', () => {
    it('should call findAll on the service and return the result', async () => {
      const response = [
        { id: 'auction-1', title: 'Auction 1', seller: 'ada' },
        { id: 'auction-2', title: 'Auction 2', seller: 'ada' },
      ] as AuctionResponseDto[];
      auctionsService.findAll.mockResolvedValue(response);

      const result = await controller.getAllAuctions();

      expect(auctionsService.findAll).toHaveBeenCalled();
      expect(result).toBe(response);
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
        role: 'member',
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
