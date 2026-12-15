import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { vi } from 'vitest';

import { AuctionsService } from './auctions.service.js';
import { Auction } from './entities/auction.entity.js';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { CreateAuctionInput } from './auctions.types.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { BidsService } from '../bids/bids.service.js';
import { AuthUser } from '../auth/auth.types.js';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';
import { AuctionListResponseDto } from './dto/auction-list-response.dto.js';
import { UpdateAuctionDto } from './dto/update-auction.dto.js';
import { AuthUserAuctionResponseDto } from './dto/auth-user-auction-response.dto.js';

const auctionQueryBuilder = {
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  innerJoin: vi.fn().mockReturnThis(),
  leftJoinAndSelect: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  addSelect: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  andWhere: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
  distinct: vi.fn().mockReturnThis(),
  skip: vi.fn().mockReturnThis(),
  take: vi.fn().mockReturnThis(),
  addOrderBy: vi.fn().mockReturnThis(),
  getMany: vi.fn(),
  getManyAndCount: vi.fn(),
  getRawAndEntities: vi.fn(),
  getCount: vi.fn(),
  getRawMany: vi.fn(),
  execute: vi.fn(),
};

const auctionRepository = {
  create: vi.fn(),
  save: vi.fn(),
  merge: vi.fn(),
  remove: vi.fn(),
  createQueryBuilder: vi.fn(() => auctionQueryBuilder),
  find: vi.fn(),
  findOne: vi.fn(),
};

const usersService = {
  findOneOrThrow: vi.fn(),
} satisfies Partial<UsersService>;

const bidsService = {
  placeBid: vi.fn(),
  findHighestBidAmount: vi.fn(),
  findBidsByAuctionId: vi.fn(),
  countBidsByAuctionId: vi.fn(),
  findHighestBid: vi.fn(),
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
      currentPriceInCents: payload.startingPriceInCents,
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
      currentPriceInCents: payload.startingPriceInCents,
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

  describe('findAll', () => {
    it('should return all auctions ordered by end date when no filters are given', async () => {
      const auctions = [
        { id: 'auction-id', title: 'Camera', seller: { username: 'ada' } },
      ];
      auctionQueryBuilder.getRawAndEntities.mockResolvedValue({
        entities: auctions,
        raw: [{ bidCount: '2' }],
      });
      auctionQueryBuilder.getCount.mockResolvedValue(1);

      const [result, total] = await service.findAll();

      expect(auctionRepository.createQueryBuilder).toHaveBeenCalledWith(
        'auction',
      );
      expect(auctionQueryBuilder.leftJoinAndSelect).toHaveBeenCalledWith(
        'auction.seller',
        'seller',
      );
      expect(auctionQueryBuilder.andWhere).not.toHaveBeenCalled();
      expect(auctionQueryBuilder.orderBy).toHaveBeenCalledWith(
        'auction.endsAt',
        'ASC',
      );
      expect(result).toHaveLength(1);
      expect(result[0]).toBeInstanceOf(AuctionListResponseDto);
      expect(result[0].bidCount).toBe(2);
      expect(total).toBe(1);
    });

    it('should filter open auctions by current price and order by nearest end date', async () => {
      auctionQueryBuilder.getRawAndEntities.mockResolvedValue({
        entities: [],
        raw: [],
      });
      auctionQueryBuilder.getCount.mockResolvedValue(0);

      await service.findAll('open', 5000);

      expect(auctionQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        1,
        'auction.currentPriceInCents <= :maxPriceInCents',
        { maxPriceInCents: 5000 },
      );
      expect(auctionQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        2,
        'auction.endsAt > :now',
        expect.objectContaining({ now: expect.any(Date) }),
      );
      expect(auctionQueryBuilder.orderBy).toHaveBeenCalledWith(
        'auction.endsAt',
        'ASC',
      );
    });

    it('should filter closed auctions including a zero price limit and order by most recently ended', async () => {
      auctionQueryBuilder.getRawAndEntities.mockResolvedValue({
        entities: [],
        raw: [],
      });
      auctionQueryBuilder.getCount.mockResolvedValue(0);

      await service.findAll('closed', 0);

      expect(auctionQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        1,
        'auction.currentPriceInCents <= :maxPriceInCents',
        { maxPriceInCents: 0 },
      );
      expect(auctionQueryBuilder.andWhere).toHaveBeenNthCalledWith(
        2,
        'auction.endsAt <= :now',
        expect.objectContaining({ now: expect.any(Date) }),
      );
      expect(auctionQueryBuilder.orderBy).toHaveBeenCalledWith(
        'auction.endsAt',
        'DESC',
      );
    });
  });

  describe('findByBidder', () => {
    it("should return the bidder's auctions with status based on their highest bid", async () => {
      auctionQueryBuilder.getRawMany.mockResolvedValue([
        {
          id: 'leading-id',
          title: 'Leading auction',
          endsAt: '2099-01-01T00:00:00.000Z',
          highestBid: 6000,
          userHighestBid: 6000,
        },
        {
          id: 'outbid-id',
          title: 'Outbid auction',
          endsAt: '2099-01-01T00:00:00.000Z',
          highestBid: 8000,
          userHighestBid: 6000,
        },
        {
          id: 'won-id',
          title: 'Won auction',
          endsAt: '2000-01-01T00:00:00.000Z',
          highestBid: 6000,
          userHighestBid: 6000,
        },
        {
          id: 'lost-id',
          title: 'Lost auction',
          endsAt: '2000-01-01T00:00:00.000Z',
          highestBid: 8000,
          userHighestBid: 6000,
        },
      ]);

      const result = await service.findByBidder('user-id');

      expect(auctionRepository.createQueryBuilder).toHaveBeenCalledWith(
        'auction',
      );
      expect(auctionQueryBuilder.innerJoin).toHaveBeenCalledWith(
        'auction.bids',
        'userBid',
        'userBid.bidderId = :userId',
        { userId: 'user-id' },
      );
      expect(auctionQueryBuilder.select).toHaveBeenCalledWith(
        'auction.id',
        'id',
      );
      expect(auctionQueryBuilder.addSelect).toHaveBeenCalledWith(
        'auction.title',
        'title',
      );
      expect(auctionQueryBuilder.addSelect).toHaveBeenCalledWith(
        'auction.endsAt',
        'endsAt',
      );
      expect(auctionQueryBuilder.addSelect).toHaveBeenCalledWith(
        expect.any(Function),
        'highestBid',
      );
      expect(auctionQueryBuilder.addSelect).toHaveBeenCalledWith(
        expect.any(Function),
        'userHighestBid',
      );
      expect(auctionQueryBuilder.distinct).toHaveBeenCalledOnce();
      expect(auctionQueryBuilder.getRawMany).toHaveBeenCalledOnce();
      expect(
        result.every((item) => item instanceof AuthUserAuctionResponseDto),
      ).toBe(true);
      expect(result).toMatchObject([
        { id: 'leading-id', userHighestBid: 6000, status: 'leading' },
        { id: 'outbid-id', userHighestBid: 6000, status: 'outbid' },
        { id: 'won-id', userHighestBid: 6000, status: 'won' },
        { id: 'lost-id', userHighestBid: 6000, status: 'lost' },
      ]);
    });

    it('should return an empty array when the bidder has no auctions', async () => {
      auctionQueryBuilder.getRawMany.mockResolvedValue([]);

      await expect(service.findByBidder('user-without-bids')).resolves.toEqual(
        [],
      );
    });
  });

  describe('findById', () => {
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
        currentPriceInCents: undefined,
        bidCount: 0,
      });
    });

    it(`findById should return bidCount and currentPriceInCents`, async () => {
      const auction = {
        id: 'auction-id',
        title: 'Auction',
        seller: { username: 'ada' },
        bids: [{ amountInCents: 1000 }, { amountInCents: 2000 }],
        currentPriceInCents: 2000,
      };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findHighestBidAmount.mockResolvedValue(2000);
      bidsService.countBidsByAuctionId.mockResolvedValue(2);

      const result = await service.findById('auction-id');

      expect(result).toMatchObject({
        bidCount: 2,
        currentPriceInCents: 2000,
        winner: null,
      });
    });

    it(`findById should return startingPriceInCents as currentPriceInCents if there are no bids`, async () => {
      const auction = {
        id: 'auction-id',
        title: 'Auction',
        startingPriceInCents: 500,
        seller: { username: 'ada' },
        currentPriceInCents: 500,
        bids: [],
      };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findHighestBidAmount.mockResolvedValue(undefined);
      bidsService.countBidsByAuctionId.mockResolvedValue(0);

      const result = await service.findById('auction-id');

      expect(result).toMatchObject({
        bidCount: 0,
        currentPriceInCents: 500,
      });
    });

    it('findById should throw an error if auction is not found', async () => {
      auctionRepository.findOne.mockResolvedValue(null);

      await expect(service.findById('non-existent-id')).rejects.toThrow(
        'Auction with the given ID non-existent-id not found',
      );
    });

    it('findById should return winner if auction has ended and there is a highest bid', async () => {
      const auction = {
        id: 'auction-id',
        title: 'Auction',
        seller: { username: 'ada' },
        bids: [{ amountInCents: 1000 }, { amountInCents: 2000 }],
        currentPriceInCents: 2000,
        endsAt: new Date(Date.now() - 60_000),
      };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findHighestBidAmount.mockResolvedValue(2000);
      bidsService.findHighestBid.mockResolvedValue({
        amountInCents: 2000,
        bidder: { username: 'ada' },
      });
      bidsService.countBidsByAuctionId.mockResolvedValue(2);

      const result = await service.findById('auction-id');

      expect(result).toMatchObject({
        bidCount: 2,
        currentPriceInCents: 2000,
        winner: 'ada',
      });
    });
  });

  describe('update', () => {
    const user = {
      id: 'seller-id',
      username: 'ada',
      role: 'user',
    } satisfies AuthUser;
    const dto: UpdateAuctionDto = {
      title: 'Updated camera',
      description: 'Updated description',
    };

    it('should update an auction without bids and return its response DTO', async () => {
      const auction = {
        id: 'auction-id',
        title: 'Vintage camera',
        description: 'Original description',
        endsAt: new Date(Date.now() + 60_000),
        seller: { username: user.username },
      };
      const updatedAuction = { ...auction, ...dto };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findBidsByAuctionId.mockResolvedValue([]);
      auctionRepository.save.mockResolvedValue(updatedAuction);

      const result = await service.update(auction.id, user, dto);

      expect(auctionRepository.findOne).toHaveBeenCalledWith({
        where: { id: auction.id },
        relations: { seller: true },
      });
      expect(bidsService.findBidsByAuctionId).toHaveBeenCalledWith(auction.id);
      expect(auctionRepository.merge).toHaveBeenCalledWith(auction, dto);
      expect(auctionRepository.save).toHaveBeenCalledWith(auction);
      expect(result).toBeInstanceOf(AuctionResponseDto);
      expect(result).toMatchObject({
        id: auction.id,
        title: dto.title,
        description: dto.description,
        seller: user.username,
      });
    });

    it('should reject updates by anyone other than the seller', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() + 60_000),
        seller: { username: 'another-seller' },
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.update(auction.id, user, dto)).rejects.toThrow(
        new ForbiddenException(
          'Only the seller is allowed to perform this action on the auction.',
        ),
      );

      expect(bidsService.findBidsByAuctionId).not.toHaveBeenCalled();
      expect(auctionRepository.merge).not.toHaveBeenCalled();
      expect(auctionRepository.save).not.toHaveBeenCalled();
    });

    it('should reject updates when the auction has ended', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() - 60_000),
        seller: { username: user.username },
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.update(auction.id, user, dto)).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction that has already ended.',
        ),
      );

      expect(bidsService.findBidsByAuctionId).not.toHaveBeenCalled();
      expect(auctionRepository.merge).not.toHaveBeenCalled();
      expect(auctionRepository.save).not.toHaveBeenCalled();
    });

    it('should reject updates when the auction has bids', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() + 60_000),
        seller: { username: user.username },
      };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findBidsByAuctionId.mockResolvedValue([
        { id: 'bid-id' } as BidResponseDto,
      ]);

      await expect(service.update(auction.id, user, dto)).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction with existing bids.',
        ),
      );

      expect(bidsService.findBidsByAuctionId).toHaveBeenCalledWith(auction.id);
      expect(auctionRepository.merge).not.toHaveBeenCalled();
      expect(auctionRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    const user = {
      id: 'seller-id',
      username: 'ada',
      role: 'user',
    } satisfies AuthUser;

    it('should allow an admin to remove an auction without seller or auction-state validation', async () => {
      const admin = {
        id: 'admin-id',
        username: 'admin',
        role: 'admin',
      } satisfies AuthUser;
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() - 60_000),
        seller: { username: 'another-seller' },
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await service.delete(auction.id, admin);

      expect(auctionRepository.findOne).toHaveBeenCalledWith({
        where: { id: auction.id },
        relations: { seller: true },
      });
      expect(bidsService.findBidsByAuctionId).not.toHaveBeenCalled();
      expect(auctionRepository.remove).toHaveBeenCalledWith(auction);
    });

    it('should remove the auction after validating it can be changed', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() + 60_000),
        seller: { username: user.username },
      };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findBidsByAuctionId.mockResolvedValue([]);

      await service.delete(auction.id, user);

      expect(auctionRepository.findOne).toHaveBeenCalledWith({
        where: { id: auction.id },
        relations: { seller: true },
      });
      expect(bidsService.findBidsByAuctionId).toHaveBeenCalledWith(auction.id);
      expect(auctionRepository.remove).toHaveBeenCalledWith(auction);
    });

    it('should not remove the auction when the user is not its seller', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() + 60_000),
        seller: { username: 'another-seller' },
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.delete(auction.id, user)).rejects.toThrow(
        new ForbiddenException(
          'Only the seller is allowed to perform this action on the auction.',
        ),
      );

      expect(bidsService.findBidsByAuctionId).not.toHaveBeenCalled();
      expect(auctionRepository.remove).not.toHaveBeenCalled();
    });

    it('should not remove the auction after it has ended', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() - 60_000),
        seller: { username: user.username },
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.delete(auction.id, user)).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction that has already ended.',
        ),
      );

      expect(bidsService.findBidsByAuctionId).not.toHaveBeenCalled();
      expect(auctionRepository.remove).not.toHaveBeenCalled();
    });

    it('should not remove the auction when it has bids', async () => {
      const auction = {
        id: 'auction-id',
        endsAt: new Date(Date.now() + 60_000),
        seller: { username: user.username },
      };
      auctionRepository.findOne.mockResolvedValue(auction);
      bidsService.findBidsByAuctionId.mockResolvedValue([
        { id: 'bid-id' } as BidResponseDto,
      ]);

      await expect(service.delete(auction.id, user)).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction with existing bids.',
        ),
      );

      expect(bidsService.findBidsByAuctionId).toHaveBeenCalledWith(auction.id);
      expect(auctionRepository.remove).not.toHaveBeenCalled();
    });
  });

  it('findBidsByAuctionId should return bids from the bids service', async () => {
    const auctionId = 'auction-id';
    const bids = [
      {
        id: 'bid-id',
        amountInCents: 6000,
        bidder: 'bob',
        createdAt: new Date('2029-12-01T00:00:00.000Z'),
      },
    ] satisfies BidResponseDto[];
    bidsService.findBidsByAuctionId.mockResolvedValue(bids);

    const result = await service.findBidsByAuctionId(auctionId);

    expect(bidsService.findBidsByAuctionId).toHaveBeenCalledWith(auctionId);
    expect(result).toBe(bids);
  });

  it('placeBid should call bidsService.placeBid with the resolved auction and bidder', async () => {
    const auction = {
      id: 'auction-id',
      title: 'Auction',
      seller: { username: 'ada' },
      endsAt: new Date(Date.now() + 60_000),
      startingPriceInCents: 500,
    };
    const bidder = {
      id: 'user-id',
      username: 'ada1',
    };
    auctionRepository.findOne.mockResolvedValue(auction);
    usersService.findOneOrThrow.mockResolvedValue(bidder);
    bidsService.findHighestBidAmount.mockResolvedValue(0);
    auctionQueryBuilder.execute.mockResolvedValue({ affected: 1 });
    auctionRepository.save.mockResolvedValue(auction);

    const auctionId = 'auction-id';
    const user = {
      id: 'user-id',
      username: 'ada1',
      role: 'user',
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

  describe('placeBid validation', () => {
    const user = {
      id: 'user-id',
      username: 'bob',
      role: 'user',
    } satisfies AuthUser;
    const futureDate = new Date(Date.now() + 60_000);

    it('should reject a bid by the auction seller', async () => {
      const auction = {
        id: 'auction-id',
        seller: { username: user.username },
        endsAt: futureDate,
        startingPriceInCents: 5000,
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.placeBid('auction-id', user, 6000)).rejects.toThrow(
        new ForbiddenException('The seller cannot bid on their own auction.'),
      );

      expect(bidsService.findHighestBidAmount).not.toHaveBeenCalled();
      expect(bidsService.placeBid).not.toHaveBeenCalled();
    });

    it('should reject a bid on an auction that has ended', async () => {
      const auction = {
        id: 'auction-id',
        seller: { username: 'ada' },
        endsAt: new Date(Date.now() - 60_000),
        startingPriceInCents: 5000,
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.placeBid('auction-id', user, 6000)).rejects.toThrow(
        new ConflictException('The auction has already ended.'),
      );

      expect(bidsService.findHighestBidAmount).not.toHaveBeenCalled();
      expect(bidsService.placeBid).not.toHaveBeenCalled();
    });

    it('should reject a bid below the starting price', async () => {
      const auction = {
        id: 'auction-id',
        seller: { username: 'ada' },
        endsAt: futureDate,
        startingPriceInCents: 5000,
      };
      auctionRepository.findOne.mockResolvedValue(auction);

      await expect(service.placeBid('auction-id', user, 4999)).rejects.toThrow(
        new ConflictException('Bid amount must be at least 5000.'),
      );

      expect(bidsService.findHighestBidAmount).not.toHaveBeenCalled();
      expect(bidsService.placeBid).not.toHaveBeenCalled();
    });

    it.each([6000, 5999])(
      'should reject a bid that does not exceed the current highest bid (%i)',
      async (amountInCents) => {
        const auction = {
          id: 'auction-id',
          seller: { username: 'ada' },
          endsAt: futureDate,
          startingPriceInCents: 5000,
        };
        auctionRepository.findOne.mockResolvedValue(auction);
        bidsService.findHighestBidAmount.mockResolvedValue(6000);

        await expect(
          service.placeBid('auction-id', user, amountInCents),
        ).rejects.toThrow(
          new ConflictException(
            'Bid amount must be greater than the current highest bid 6000.',
          ),
        );

        expect(bidsService.findHighestBidAmount).toHaveBeenCalledWith(
          auction.id,
        );
        expect(bidsService.placeBid).not.toHaveBeenCalled();
      },
    );
  });
});
