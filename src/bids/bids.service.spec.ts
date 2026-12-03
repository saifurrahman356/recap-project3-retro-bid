import { Test, TestingModule } from '@nestjs/testing';
import { BidsService } from './bids.service.js';
import type { Repository } from 'typeorm';
import { Bid } from './entities/bid.entity.js';
import { getRepositoryToken } from '@nestjs/typeorm';

const bidRepository = {
  create: vi.fn(),
  save: vi.fn(),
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
});
