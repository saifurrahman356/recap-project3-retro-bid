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
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [User, Auction, Bid],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([User, Auction, Bid]),
        BidsModule,
      ],
    }).compile();

    bidsService = moduleRef.get<BidsService>(BidsService);
    userRepository = moduleRef.get<Repository<User>>(
      getRepositoryToken(User),
      { strict: false },
    );
    auctionRepository = moduleRef.get<Repository<Auction>>(
      getRepositoryToken(Auction),
      { strict: false },
    );
    bidRepository = moduleRef.get<Repository<Bid>>(
      getRepositoryToken(Bid),
      { strict: false },
    );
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
});
