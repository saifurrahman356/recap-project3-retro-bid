import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';

import { AuctionsModule } from './auctions.module.js';
import { AuctionsService } from './auctions.service.js';
import { Auction } from './entities/auction.entity.js';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { CreateAuctionInput } from './auctions.types.js';
import { Bid } from '../bids/entities/bid.entity.js';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';
import { UsersService } from '../users/users.service.js';
import { AuthUser } from '../auth/auth.types.js';
import { AuctionListResponseDto } from './dto/auction-list-response.dto.js';
import { UpdateAuctionDto } from './dto/update-auction.dto.js';
import { AuthUserAuctionResponseDto } from './dto/auth-user-auction-response.dto.js';

describe('AuctionsService integration', () => {
  let moduleRef: TestingModule;
  let auctionsService: AuctionsService;
  let usersService: UsersService;
  let auctionRepository: Repository<Auction>;
  let bidRepository: Repository<Bid>;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: process.env.DATABASE_URL,
          dropSchema: true,
          autoLoadEntities: true,
          synchronize: true,
        }),

        AuctionsModule,
      ],
    }).compile();

    auctionsService = moduleRef.get<AuctionsService>(AuctionsService);
    usersService = moduleRef.get<UsersService>(UsersService);
    auctionRepository = moduleRef.get<Repository<Auction>>(
      getRepositoryToken(Auction),
      { strict: false },
    );
    bidRepository = moduleRef.get<Repository<Bid>>(getRepositoryToken(Bid), {
      strict: false,
    });
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('should persist the auction and associate it with the seller', async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };

    const result = await auctionsService.create(payload);
    const persistedAuction = await auctionRepository.findOne({
      where: { id: result.id },
      relations: { seller: true },
    });

    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
    });
    expect(persistedAuction).not.toBeNull();
    expect(persistedAuction?.seller.username).toBe(seller.username);
  });

  it('should not persist an auction when the seller does not exist', async () => {
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: 'unknown',
    };

    await expect(auctionsService.create(payload)).rejects.toThrow(
      new NotFoundException('User with username unknown not found'),
    );

    expect(await auctionRepository.count()).toBe(0);
  });

  it('findAll should return all auctions', async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };
    await auctionsService.create(payload);

    const [result, total] = await auctionsService.findAll();

    expect(result).toHaveLength(1);
    expect(total).toBe(1);
    expect(result[0]).toBeInstanceOf(AuctionListResponseDto);
    expect(result[0]).toMatchObject({
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
    });
  });

  it('findAll should filter by status and maximum current price, with status-specific ordering', async () => {
    const seller = await usersService.create('filter-seller', 'password-hash');
    const createAuction = (
      title: string,
      endsAt: Date,
      currentPriceInCents: number,
    ): CreateAuctionInput => ({
      title,
      description: `${title} description`,
      startingPriceInCents: currentPriceInCents,
      endsAt,
      seller: seller.username,
    });
    const openLater = await auctionsService.create(
      createAuction('Open later', new Date(Date.now() + 180_000), 4000),
    );
    const openSoon = await auctionsService.create(
      createAuction('Open soon', new Date(Date.now() + 60_000), 5000),
    );
    const openOverLimit = await auctionsService.create(
      createAuction('Open over limit', new Date(Date.now() + 120_000), 6000),
    );
    const closedOlder = await auctionsService.create(
      createAuction('Closed older', new Date(Date.now() - 180_000), 4000),
    );
    const closedRecent = await auctionsService.create(
      createAuction('Closed recent', new Date(Date.now() - 60_000), 5000),
    );
    const closedOverLimit = await auctionsService.create(
      createAuction('Closed over limit', new Date(Date.now() - 120_000), 6000),
    );

    await auctionRepository.update(
      { id: openLater.id },
      { currentPriceInCents: 4000 },
    );
    await auctionRepository.update(
      { id: openSoon.id },
      { currentPriceInCents: 5000 },
    );
    await auctionRepository.update(
      { id: openOverLimit.id },
      { currentPriceInCents: 6000 },
    );
    await auctionRepository.update(
      { id: closedOlder.id },
      { currentPriceInCents: 4000 },
    );
    await auctionRepository.update(
      { id: closedRecent.id },
      { currentPriceInCents: 5000 },
    );
    await auctionRepository.update(
      { id: closedOverLimit.id },
      { currentPriceInCents: 6000 },
    );

    const [openAuctions] = await auctionsService.findAll('open', 5000);
    const [closedAuctions] = await auctionsService.findAll('closed', 5000);

    expect(openAuctions.map(({ id }) => id)).toEqual([
      openSoon.id,
      openLater.id,
    ]);
    expect(closedAuctions.map(({ id }) => id)).toEqual([
      closedRecent.id,
      closedOlder.id,
    ]);
  });

  it('findById should return an auction by ID', async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };
    const createdAuction = await auctionsService.create(payload);

    const result = await auctionsService.findById(createdAuction.id);

    expect(result).toBeInstanceOf(AuctionResponseDto);
    expect(result).toMatchObject({
      id: createdAuction.id,
      title: payload.title,
      description: payload.description,
      startingPriceInCents: payload.startingPriceInCents,
      seller: seller.username,
      bidCount: 0,
      winner: null,
    });
  });

  it('findByBidder should return the users auctions with correct highest bids and statuses', async () => {
    const seller = await usersService.create(
      'bid-status-seller',
      'password-hash',
    );

    const bidder = await usersService.create(
      'bid-status-user',
      'password-hash',
    );

    const otherBidder = await usersService.create(
      'bid-status-other',
      'password-hash',
    );

    const createAuction = (title: string, endsAt: Date) =>
      auctionRepository.save(
        auctionRepository.create({
          title,
          description: `${title} description`,
          startingPriceInCents: 5000,
          endsAt,
          seller,
        }),
      );

    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const leadingAuction = await createAuction('Leading', future);
    const outbidAuction = await createAuction('Outbid', future);
    const wonAuction = await createAuction('Won', past);
    const lostAuction = await createAuction('Lost', past);
    const otherUserAuction = await createAuction('Other user only', future);

    await bidRepository.save([
      // Leading: user's highest bid is 7000
      bidRepository.create({
        amountInCents: 6000,
        auction: leadingAuction,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 7000,
        auction: leadingAuction,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 6500,
        auction: leadingAuction,
        bidder: otherBidder,
      }),

      // Outbid: user's highest bid is 6000, overall highest is 8000
      bidRepository.create({
        amountInCents: 6000,
        auction: outbidAuction,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 8000,
        auction: outbidAuction,
        bidder: otherBidder,
      }),

      // Won: auction ended and user has the highest bid
      bidRepository.create({
        amountInCents: 6000,
        auction: wonAuction,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 5000,
        auction: wonAuction,
        bidder: otherBidder,
      }),

      // Lost: auction ended and another user has the highest bid
      bidRepository.create({
        amountInCents: 6000,
        auction: lostAuction,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 8000,
        auction: lostAuction,
        bidder: otherBidder,
      }),

      // This auction should not be returned
      bidRepository.create({
        amountInCents: 9000,
        auction: otherUserAuction,
        bidder: otherBidder,
      }),
    ]);

    const result = await auctionsService.findByBidder(bidder.id);

    expect(result).toHaveLength(4);

    expect(
      result.every((item) => item instanceof AuthUserAuctionResponseDto),
    ).toBe(true);

    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: leadingAuction.id,
          title: 'Leading',
          userHighestBid: 7000,
          status: 'leading',
        }),
        expect.objectContaining({
          id: outbidAuction.id,
          title: 'Outbid',
          userHighestBid: 6000,
          status: 'outbid',
        }),
        expect.objectContaining({
          id: wonAuction.id,
          title: 'Won',
          userHighestBid: 6000,
          status: 'won',
        }),
        expect.objectContaining({
          id: lostAuction.id,
          title: 'Lost',
          userHighestBid: 6000,
          status: 'lost',
        }),
      ]),
    );

    expect(result.some((item) => item.id === otherUserAuction.id)).toBe(false);
  });

  describe('update', () => {
    const dto: UpdateAuctionDto = {
      title: 'Updated camera',
      description: 'Updated description',
    };

    it('should persist the updated auction details', async () => {
      const seller = await usersService.create(
        'update-seller',
        'password-hash',
      );
      const payload: CreateAuctionInput = {
        title: 'Vintage camera',
        description: 'Original description',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      };
      const createdAuction = await auctionsService.create(payload);
      const user = {
        id: seller.id,
        username: seller.username,
        role: 'user',
      } satisfies AuthUser;

      const result = await auctionsService.update(createdAuction.id, user, dto);
      const persistedAuction = await auctionRepository.findOne({
        where: { id: createdAuction.id },
        relations: { seller: true },
      });

      expect(result).toBeInstanceOf(AuctionResponseDto);
      expect(result).toMatchObject({
        id: createdAuction.id,
        title: dto.title,
        description: dto.description,
        seller: seller.username,
      });
      expect(persistedAuction).toMatchObject({
        title: dto.title,
        description: dto.description,
        seller: { username: seller.username },
      });
    });

    it('should not update an auction when the user is not its seller', async () => {
      const seller = await usersService.create('owner', 'password-hash');
      const otherUser = await usersService.create(
        'other-user',
        'password-hash',
      );
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'Original description',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      });
      const user = {
        id: otherUser.id,
        username: otherUser.username,
        role: 'user',
      } satisfies AuthUser;

      await expect(
        auctionsService.update(createdAuction.id, user, dto),
      ).rejects.toThrow(
        new ForbiddenException(
          'Only the seller is allowed to perform this action on the auction.',
        ),
      );

      const persistedAuction = await auctionRepository.findOneByOrFail({
        id: createdAuction.id,
      });
      expect(persistedAuction.title).toBe('Vintage camera');
      expect(persistedAuction.description).toBe('Original description');
    });

    it('should not update an auction that has ended', async () => {
      const seller = await usersService.create('ended-owner', 'password-hash');
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'Original description',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() - 60_000),
        seller: seller.username,
      });
      const user = {
        id: seller.id,
        username: seller.username,
        role: 'user',
      } satisfies AuthUser;

      await expect(
        auctionsService.update(createdAuction.id, user, dto),
      ).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction that has already ended.',
        ),
      );

      const persistedAuction = await auctionRepository.findOneByOrFail({
        id: createdAuction.id,
      });
      expect(persistedAuction.title).toBe('Vintage camera');
      expect(persistedAuction.description).toBe('Original description');
    });

    it('should not update an auction that already has bids', async () => {
      const seller = await usersService.create('bid-owner', 'password-hash');
      const bidder = await usersService.create('bidder', 'password-hash');
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'Original description',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      });
      const persistedAuction = await auctionRepository.findOneByOrFail({
        id: createdAuction.id,
      });
      await bidRepository.save(
        bidRepository.create({
          amountInCents: 6000,
          auction: persistedAuction,
          bidder,
        }),
      );
      const user = {
        id: seller.id,
        username: seller.username,
        role: 'user',
      } satisfies AuthUser;

      await expect(
        auctionsService.update(createdAuction.id, user, dto),
      ).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction with existing bids.',
        ),
      );

      const unchangedAuction = await auctionRepository.findOneByOrFail({
        id: createdAuction.id,
      });
      expect(unchangedAuction.title).toBe('Vintage camera');
      expect(unchangedAuction.description).toBe('Original description');
    });
  });

  describe('delete', () => {
    it('should allow an admin to delete another seller auction even with bids', async () => {
      const seller = await usersService.create(
        'admin-delete-owner',
        'password-hash',
      );
      const bidder = await usersService.create(
        'admin-delete-bidder',
        'password-hash',
      );
      const admin = await usersService.create(
        'admin-delete-user',
        'password-hash',
      );
      await usersService.setRole(admin.username, 'admin');
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      });
      const persistedAuction = await auctionRepository.findOneByOrFail({
        id: createdAuction.id,
      });
      await bidRepository.save(
        bidRepository.create({
          amountInCents: 6000,
          auction: persistedAuction,
          bidder,
        }),
      );
      const adminUser = {
        id: admin.id,
        username: admin.username,
        role: 'admin',
      } satisfies AuthUser;

      await auctionsService.delete(createdAuction.id, adminUser);

      await expect(
        auctionRepository.findOneBy({ id: createdAuction.id }),
      ).resolves.toBeNull();
    });

    it('should delete the auction from the database', async () => {
      const seller = await usersService.create(
        'delete-seller',
        'password-hash',
      );
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      });
      const user = {
        id: seller.id,
        username: seller.username,
        role: 'user',
      } satisfies AuthUser;

      await auctionsService.delete(createdAuction.id, user);

      await expect(
        auctionRepository.findOneBy({ id: createdAuction.id }),
      ).resolves.toBeNull();
    });

    it('should not delete the auction when the user is not its seller', async () => {
      const seller = await usersService.create('delete-owner', 'password-hash');
      const otherUser = await usersService.create(
        'delete-other-user',
        'password-hash',
      );
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      });
      const user = {
        id: otherUser.id,
        username: otherUser.username,
        role: 'user',
      } satisfies AuthUser;

      await expect(
        auctionsService.delete(createdAuction.id, user),
      ).rejects.toThrow(
        new ForbiddenException(
          'Only the seller is allowed to perform this action on the auction.',
        ),
      );

      await expect(
        auctionRepository.findOneBy({ id: createdAuction.id }),
      ).resolves.not.toBeNull();
    });

    it('should not delete an auction that has ended', async () => {
      const seller = await usersService.create('delete-ended', 'password-hash');
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() - 60_000),
        seller: seller.username,
      });
      const user = {
        id: seller.id,
        username: seller.username,
        role: 'user',
      } satisfies AuthUser;

      await expect(
        auctionsService.delete(createdAuction.id, user),
      ).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction that has already ended.',
        ),
      );

      await expect(
        auctionRepository.findOneBy({ id: createdAuction.id }),
      ).resolves.not.toBeNull();
    });

    it('should not delete an auction that has bids', async () => {
      const seller = await usersService.create(
        'delete-bid-owner',
        'password-hash',
      );
      const bidder = await usersService.create(
        'delete-bidder',
        'password-hash',
      );
      const createdAuction = await auctionsService.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller: seller.username,
      });
      const persistedAuction = await auctionRepository.findOneByOrFail({
        id: createdAuction.id,
      });
      await bidRepository.save(
        bidRepository.create({
          amountInCents: 6000,
          auction: persistedAuction,
          bidder,
        }),
      );
      const user = {
        id: seller.id,
        username: seller.username,
        role: 'user',
      } satisfies AuthUser;

      await expect(
        auctionsService.delete(createdAuction.id, user),
      ).rejects.toThrow(
        new ConflictException(
          'Cannot perform this action on an auction with existing bids.',
        ),
      );

      await expect(
        auctionRepository.findOneBy({ id: createdAuction.id }),
      ).resolves.not.toBeNull();
    });
  });

  it('should return only the auction bids ordered by amount, or an empty array', async () => {
    const seller = await usersService.create('seller', 'password-hash');
    const bidder = await usersService.create('bidder', 'password-hash');
    const createAuction = (title: string): CreateAuctionInput => ({
      title,
      description: `${title} description`,
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    });
    const auction1 = await auctionsService.create(createAuction('Camera'));
    const auction2 = await auctionsService.create(createAuction('Lens'));
    const auctionWithoutBids = await auctionsService.create(
      createAuction('Tripod'),
    );
    const persistedAuction1 = await auctionRepository.findOneByOrFail({
      id: auction1.id,
    });
    const persistedAuction2 = await auctionRepository.findOneByOrFail({
      id: auction2.id,
    });

    await bidRepository.save([
      bidRepository.create({
        amountInCents: 6000,
        auction: persistedAuction1,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 8000,
        auction: persistedAuction1,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 12000,
        auction: persistedAuction2,
        bidder,
      }),
    ]);

    const result = await auctionsService.findBidsByAuctionId(auction1.id);

    expect(result).toHaveLength(2);
    expect(result[0]).toBeInstanceOf(BidResponseDto);
    expect(result).toMatchObject([
      { amountInCents: 8000, bidder: bidder.username },
      { amountInCents: 6000, bidder: bidder.username },
    ]);
    await expect(
      auctionsService.findBidsByAuctionId(auctionWithoutBids.id),
    ).resolves.toEqual([]);
  });

  it(`place a bid successfully`, async () => {
    const seller = await usersService.create('ada', 'password-hash');
    const bidder = await usersService.create('bob', 'password-hash');
    const payload: CreateAuctionInput = {
      title: 'Vintage camera',
      description: 'A camera in good condition',
      startingPriceInCents: 5000,
      endsAt: new Date(Date.now() + 60_000),
      seller: seller.username,
    };
    const createdAuction = await auctionsService.create(payload);

    const authUser = {
      id: bidder.id,
      username: bidder.username,
      role: 'user',
    } satisfies AuthUser;
    const amountInCents = 6000;

    const bidPlaceResponse = await auctionsService.placeBid(
      createdAuction.id,
      authUser,
      amountInCents,
    );

    expect(bidPlaceResponse).toBeDefined();
    expect(bidPlaceResponse.amountInCents).toBe(amountInCents);
    expect(bidPlaceResponse.bidder).toBe(bidder.username);
  });
});
