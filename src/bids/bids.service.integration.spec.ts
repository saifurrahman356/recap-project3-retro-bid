import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Auction } from '../auctions/entities/auction.entity.js';
import { User } from '../users/entities/user.entity.js';
import { BidResponseDto } from './dto/bid-response.dto.js';
import { Bid } from './entities/bid.entity.js';
import { BidsModule } from './bids.module.js';
import { BidsService } from './bids.service.js';

describe('BidsService integration', () => {
  let moduleRef: TestingModule;
  let bidsService: BidsService;
  let userRepository: Repository<User>;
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

        TypeOrmModule.forFeature([User, Auction, Bid]),
        BidsModule,
      ],
    }).compile();

    bidsService = moduleRef.get<BidsService>(BidsService);
    userRepository = moduleRef.get<Repository<User>>(getRepositoryToken(User), {
      strict: false,
    });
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

  it('should persist the bid with its auction and bidder and return a DTO', async () => {
    const seller = await userRepository.save(
      userRepository.create({
        username: 'seller',
        passwordHash: 'password-hash',
      }),
    );
    const bidder = await userRepository.save(
      userRepository.create({
        username: 'ada',
        passwordHash: 'password-hash',
      }),
    );
    const auction = await auctionRepository.save(
      auctionRepository.create({
        title: 'Vintage camera',
        description: 'A camera in good condition',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );

    const result = await bidsService.placeBid({
      amountInCents: 7500,
      auction,
      bidder,
    });
    const persistedBid = await bidRepository.findOne({
      where: { id: result.id },
      relations: { auction: true, bidder: true },
    });

    expect(result).toBeInstanceOf(BidResponseDto);
    expect(result).toMatchObject({
      id: expect.any(String),
      amountInCents: 7500,
      bidder: 'ada',
      createdAt: expect.any(Date),
    });
    expect(persistedBid).not.toBeNull();
    expect(persistedBid?.amountInCents).toBe(7500);
    expect(persistedBid?.auction.id).toBe(auction.id);
    expect(persistedBid?.bidder.id).toBe(bidder.id);
  });

  it('should return the highest bid for the requested auction or zero when empty', async () => {
    const seller = await userRepository.save(
      userRepository.create({
        username: 'seller',
        passwordHash: 'password-hash',
      }),
    );
    const bidder = await userRepository.save(
      userRepository.create({
        username: 'bidder',
        passwordHash: 'password-hash',
      }),
    );
    const auction1 = await auctionRepository.save(
      auctionRepository.create({
        title: 'Camera',
        description: 'Vintage camera',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );
    const auction2 = await auctionRepository.save(
      auctionRepository.create({
        title: 'Lens',
        description: 'Vintage lens',
        startingPriceInCents: 3000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );

    await bidRepository.save([
      bidRepository.create({
        amountInCents: 6000,
        auction: auction1,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 7500,
        auction: auction1,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 12000,
        auction: auction2,
        bidder,
      }),
    ]);

    await expect(bidsService.findHighestBidAmount(auction1.id)).resolves.toBe(
      7500,
    );
    await expect(bidsService.findHighestBidAmount(auction2.id)).resolves.toBe(
      12000,
    );

    const auctionWithoutBids = await auctionRepository.save(
      auctionRepository.create({
        title: 'Tripod',
        description: 'Vintage tripod',
        startingPriceInCents: 1000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );
    await expect(
      bidsService.findHighestBidAmount(auctionWithoutBids.id),
    ).resolves.toBe(0);
  });

  it('should find the highest bid and count bids only for the requested auction', async () => {
    const seller = await userRepository.save(
      userRepository.create({
        username: 'seller',
        passwordHash: 'password-hash',
      }),
    );
    const bidder = await userRepository.save(
      userRepository.create({
        username: 'bidder',
        passwordHash: 'password-hash',
      }),
    );
    const createAuction = (title: string) =>
      auctionRepository.save(
        auctionRepository.create({
          title,
          description: `${title} description`,
          startingPriceInCents: 5000,
          endsAt: new Date(Date.now() + 60_000),
          seller,
        }),
      );
    const auction1 = await createAuction('Camera');
    const auction2 = await createAuction('Lens');
    const auctionWithoutBids = await createAuction('Tripod');

    await bidRepository.save([
      bidRepository.create({
        amountInCents: 6000,
        auction: auction1,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 7500,
        auction: auction1,
        bidder,
      }),
      bidRepository.create({
        amountInCents: 12000,
        auction: auction2,
        bidder,
      }),
    ]);

    const highestBid = await bidsService.findHighestBid(auction1.id);

    expect(highestBid).toMatchObject({
      amountInCents: 7500,
      bidder: { username: bidder.username },
    });
    await expect(bidsService.countBidsByAuctionId(auction1.id)).resolves.toBe(
      2,
    );
    await expect(bidsService.countBidsByAuctionId(auction2.id)).resolves.toBe(
      1,
    );
    await expect(
      bidsService.countBidsByAuctionId(auctionWithoutBids.id),
    ).resolves.toBe(0);
  });

  it('should return bids for the given auction', async () => {
    const seller = await userRepository.save(
      userRepository.create({
        username: 'seller',
        passwordHash: 'password-hash',
      }),
    );
    const bidder = await userRepository.save(
      userRepository.create({
        username: 'bidder',
        passwordHash: 'password-hash',
      }),
    );
    const auction = await auctionRepository.save(
      auctionRepository.create({
        title: 'Camera',
        description: 'Vintage camera',
        startingPriceInCents: 5000,
        endsAt: new Date(Date.now() + 60_000),
        seller,
      }),
    );

    const bid1 = await bidRepository.save(
      bidRepository.create({
        amountInCents: 1000,
        auction,
        bidder,
      }),
    );
    const bid2 = await bidRepository.save(
      bidRepository.create({
        amountInCents: 2000,
        auction,
        bidder,
      }),
    );

    const result = await bidsService.findBidsByAuctionId(auction.id);

    expect(result).toEqual([
      {
        id: bid2.id,
        amountInCents: bid2.amountInCents,
        bidder: bidder.username,
        createdAt: bid2.createdAt,
      },
      {
        id: bid1.id,
        amountInCents: bid1.amountInCents,
        bidder: bidder.username,
        createdAt: bid1.createdAt,
      },
    ]);
  });
});
