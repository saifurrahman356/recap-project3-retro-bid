import { Test, TestingModule } from '@nestjs/testing';
import { BidsService } from './bids.service.js';
import type { Repository } from 'typeorm';
import { Bid } from './entities/bid.entity.js';
import { getRepositoryToken } from '@nestjs/typeorm';

const bidRepository = {
  create: vi.fn(),
  save: vi.fn(),
  createQueryBuilder: vi.fn(),
  count: vi.fn(),
  find: vi.fn(),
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

  describe('findHighestBid', () => {
    it('should return the highest bid with its bidder for the requested auction', async () => {
      const queryBuilder = {
        leftJoinAndSelect: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        getOne: vi.fn().mockResolvedValue({
          id: 'bid-id',
          amountInCents: 7500,
          bidder: { username: 'ada' },
        }),
      };
      bidRepository.createQueryBuilder.mockReturnValue(
        queryBuilder as unknown as ReturnType<
          Repository<Bid>['createQueryBuilder']
        >,
      );

      const result = await service.findHighestBid('auction-id');

      expect(bidRepository.createQueryBuilder).toHaveBeenCalledWith('bid');
      expect(queryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'bid.bidder',
        'bidder',
      );
      expect(queryBuilder.where).toHaveBeenCalledWith(
        'bid.auctionId = :auctionId',
        { auctionId: 'auction-id' },
      );
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'bid.amountInCents',
        'DESC',
      );
      expect(queryBuilder.getOne).toHaveBeenCalledOnce();
      expect(result).toMatchObject({
        id: 'bid-id',
        amountInCents: 7500,
        bidder: { username: 'ada' },
      });
    });

    it('should return null when the auction has no bids', async () => {
      const queryBuilder = {
        leftJoinAndSelect: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        getOne: vi.fn().mockResolvedValue(null),
      };
      bidRepository.createQueryBuilder.mockReturnValue(
        queryBuilder as unknown as ReturnType<
          Repository<Bid>['createQueryBuilder']
        >,
      );

      await expect(
        service.findHighestBid('auction-without-bids'),
      ).resolves.toBe(null);
    });
  });

  describe('countBidsByAuctionId', () => {
    it('should count bids for the requested auction', async () => {
      bidRepository.count.mockResolvedValue(3);

      const result = await service.countBidsByAuctionId('auction-id');

      expect(bidRepository.count).toHaveBeenCalledWith({
        where: { auction: { id: 'auction-id' } },
      });
      expect(result).toBe(3);
    });
  });

  it(`findBidsByAuctionId should return bids for the given auction`, async () => {
    const bids = [
      { amountInCents: 1000, bidder: { username: 'ada' } },
      { amountInCents: 2000, bidder: { username: 'bob' } },
    ] as Bid[];

    const expected = bids.map((bid) => ({
      amountInCents: bid.amountInCents,
      bidder: bid.bidder.username,
    }));

    bidRepository.find.mockResolvedValue(bids);

    const result = await service.findBidsByAuctionId('auction-id');

    expect(bidRepository.find).toHaveBeenCalledWith({
      where: { auction: { id: 'auction-id' } },
      relations: { bidder: true },
      order: { amountInCents: 'DESC' },
    });

    expect(result).toEqual(expected);
  });

  it(`findBidsByAuctionId should return an empty array when there are no bids`, async () => {
    bidRepository.find.mockResolvedValue([]);

    const result = await service.findBidsByAuctionId('auction-id');

    expect(bidRepository.find).toHaveBeenCalledWith({
      where: { auction: { id: 'auction-id' } },
      relations: { bidder: true },
      order: { amountInCents: 'DESC' },
    });

    expect(result).toEqual([]);
  });
});
