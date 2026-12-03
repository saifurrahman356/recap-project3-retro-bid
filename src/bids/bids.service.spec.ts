import { Test, TestingModule } from '@nestjs/testing';
import { BidsService } from './bids.service.js';
import type { Repository } from 'typeorm';
import { Bid } from './entities/bid.entity.js';
import { getRepositoryToken } from '@nestjs/typeorm';

const bidRepository = {
  create: vi.fn(),
  save: vi.fn(),
  createQueryBuilder: vi.fn(),
} satisfies Partial<Repository<Bid>>;

describe('BidsService', () => {
  let service: BidsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BidsService,
        {
          provide: getRepositoryToken(Bid),
          useValue: bidRepository,
        },
      ],
    }).compile();

    service = module.get<BidsService>(BidsService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('placeBid', () => {
    it('should create and return a bid', async () => {
      const bid = {
        amountInCents: 15000,
        auction: { id: 'auction-id' },
        bidder: { username: 'ada' },
      } as Bid;

      const savedBid = {
        ...bid,
        id: 'bid-id',
      } as Bid;

      bidRepository.create.mockReturnValue(bid);
      bidRepository.save.mockResolvedValue(savedBid);

      const result = await service.placeBid(bid);

      expect(bidRepository.create).toHaveBeenCalledWith(bid);
      expect(bidRepository.save).toHaveBeenCalledWith(bid);

      expect(result).toMatchObject({
        id: 'bid-id',
        amountInCents: 15000,
      });
    });

    it('should propagate repository errors', async () => {
      const bid = {
        amountInCents: 15000,
        auction: { id: 'auction-id' },
        bidder: { username: 'ada' },
      } as Bid;

      bidRepository.create.mockReturnValue(bid);
      bidRepository.save.mockRejectedValue(new Error('Database error'));

      await expect(service.placeBid(bid)).rejects.toThrow('Database error');
    });
  });

  describe('findHighestBidAmount', () => {
    it('should query the highest bid for the requested auction', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        getRawOne: vi.fn().mockResolvedValue({ highestBid: 2500 }),
      };

      bidRepository.createQueryBuilder.mockReturnValue(
        queryBuilder as unknown as ReturnType<
          Repository<Bid>['createQueryBuilder']
        >,
      );

      const result = await service.findHighestBidAmount('auction-id');

      expect(bidRepository.createQueryBuilder).toHaveBeenCalledWith('bid');

      expect(queryBuilder.select).toHaveBeenCalledWith(
        'MAX(bid.amountInCents)',
        'highestBid',
      );

      expect(queryBuilder.where).toHaveBeenCalledWith(
        'bid.auctionId = :auctionId',
        { auctionId: 'auction-id' },
      );

      expect(queryBuilder.getRawOne).toHaveBeenCalledOnce();
      expect(result).toBe(2500);
    });

    it('should return zero when the auction has no bids', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        getRawOne: vi.fn().mockResolvedValue({ highestBid: null }),
      };
      bidRepository.createQueryBuilder.mockReturnValue(
        queryBuilder as unknown as ReturnType<
          Repository<Bid>['createQueryBuilder']
        >,
      );

      await expect(
        service.findHighestBidAmount('auction-without-bids'),
      ).resolves.toBe(0);
    });

    it('should return zero when the query returns no result', async () => {
      const queryBuilder = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        getRawOne: vi.fn().mockResolvedValue(undefined),
      };
      bidRepository.createQueryBuilder.mockReturnValue(
        queryBuilder as unknown as ReturnType<
          Repository<Bid>['createQueryBuilder']
        >,
      );

      await expect(service.findHighestBidAmount('auction-id')).resolves.toBe(0);
    });
  });
});
