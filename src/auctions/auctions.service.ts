import {
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BidsService } from '../bids/bids.service.js';
import { Auction } from './entities/auction.entity.js';
import { UsersService } from '../users/users.service.js';
import { toDto } from '../common/utils/transform.util.js';
import { AuthUserBidStatus, CreateAuctionInput } from './auctions.types.js';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';
import { AuthUser } from '../auth/auth.types.js';
import { UpdateAuctionDto } from './dto/update-auction.dto.js';
import { Bid } from '../bids/entities/bid.entity.js';
import { AuthUserAuctionResponseDto } from './dto/auth-user-auction-response.dto.js';

@Injectable()
export class AuctionsService {
  constructor(
    @InjectRepository(Auction)
    private readonly auctionRepository: Repository<Auction>,
    private readonly bidService: BidsService,
    private readonly userService: UsersService,
  ) {}

  async findAll(
    status?: 'open' | 'closed',
    maxPriceInCents?: number,
    page?: number,
    limit?: number,
  ): Promise<[AuctionResponseDto[], number]> {
    const now = new Date();

    const query = this.auctionRepository
      .createQueryBuilder('auction')
      .leftJoinAndSelect('auction.seller', 'seller');

    query.addSelect(
      (subQuery) =>
        subQuery
          .select('COUNT(bid.id)')
          .from(Bid, 'bid')
          .where('bid.auctionId = auction.id'),
      'bidCount',
    );

    if (maxPriceInCents !== undefined) {
      query.andWhere('auction.currentPriceInCents <= :maxPriceInCents', {
        maxPriceInCents,
      });
    }
    if (status === 'open') {
      query
        .andWhere('auction.endsAt > :now', { now })
        .orderBy('auction.endsAt', 'ASC');
    } else if (status === 'closed') {
      query
        .andWhere('auction.endsAt <= :now', { now })
        .orderBy('auction.endsAt', 'DESC');
    } else {
      query.orderBy('auction.endsAt', 'ASC');
    }

    query.addOrderBy('auction.id', 'ASC');

    if (page !== undefined && limit !== undefined) {
      query.skip((page - 1) * limit).take(limit);
    }

    const { entities, raw } = await query.getRawAndEntities();

    const auctions = await Promise.all(
      entities.map(async (auction, index) => {
        const highestBid = await this.bidService.findHighestBid(auction.id);

        return {
          ...auction,
          bidCount: Number(raw[index].bidCount),
          winnerBid: auction.endsAt < now ? highestBid : null,
          now: now,
        };
      }),
    );

    const total = await query.getCount();

    return [
      auctions.map((auction) => toDto(AuctionResponseDto, auction)),
      total,
    ];
  }

  async findById(id: string): Promise<AuctionResponseDto> {
    const auction = await this.findOneWithoutBidsOrThrow(id);
    return await this.mapAuctionWithBidDetails(auction);
  }

  async create(payload: CreateAuctionInput): Promise<AuctionResponseDto> {
    const seller = await this.userService.findOneOrThrow(payload.seller);

    const auction = this.auctionRepository.create({
      ...payload,
      seller: seller,
    });

    const savedAuction = await this.auctionRepository.save(auction);
    return await this.mapAuctionWithBidDetails(savedAuction);
  }

  async update(
    id: string,
    user: AuthUser,
    dto: UpdateAuctionDto,
  ): Promise<AuctionResponseDto> {
    const auction = await this.validateAuctionUpdate(id, user);
    this.auctionRepository.merge(auction, dto);
    const updatedAuction = await this.auctionRepository.save(auction);
    return await this.mapAuctionWithBidDetails(updatedAuction);
  }

  async delete(id: string, user: AuthUser): Promise<void> {
    let auction: Auction;
    if (user.role !== 'admin') {
      auction = await this.validateAuctionUpdate(id, user);
    } else {
      auction = await this.findOneWithoutBidsOrThrow(id);
    }
    await this.auctionRepository.remove(auction);
  }

  async placeBid(
    auctionId: string,
    user: AuthUser,
    amountInCents: number,
  ): Promise<BidResponseDto> {
    const auction = await this.findOneWithoutBidsOrThrow(auctionId);
    await this.validateBid(auction, user, amountInCents);
    const bidder = await this.userService.findOneOrThrow(user.username);

    const result = await this.auctionRepository
      .createQueryBuilder()
      .update(Auction)
      .set({ currentPriceInCents: amountInCents })
      .where('id = :auctionId', { auctionId })
      .andWhere('endsAt > :now', { now: new Date() })
      .andWhere(
        '((currentPriceInCents IS NULL AND startingPriceInCents <= :amountInCents) OR currentPriceInCents < :amountInCents)',
        { amountInCents },
      )
      .execute();

    if (result.affected === 0) {
      throw new ConflictException(
        'Bid could not be placed. It may be lower than the current highest bid or the auction has ended.',
      );
    }

    auction.currentPriceInCents = amountInCents;
    await this.auctionRepository.save(auction);
    return this.bidService.placeBid({ amountInCents, auction, bidder });
  }

  async findBidsByAuctionId(auctionId: string): Promise<BidResponseDto[]> {
    const bids = await this.bidService.findBidsByAuctionId(auctionId);
    return bids;
  }

  async findOneWithoutBidsOrThrow(id: string): Promise<Auction> {
    const auction = await this.auctionRepository.findOne({
      where: { id },
      relations: { seller: true },
    });

    if (!auction) {
      throw new NotFoundException(`Auction with the given ID ${id} not found`);
    }
    return auction;
  }

  async findByBidder(userId: string): Promise<AuthUserAuctionResponseDto[]> {
    const raw = await this.auctionRepository
      .createQueryBuilder('auction')
      .innerJoin('auction.bids', 'userBid', 'userBid.bidderId = :userId', {
        userId,
      })
      .select('auction.id', 'id')
      .addSelect('auction.title', 'title')
      .addSelect('auction.endsAt', 'endsAt')
      .addSelect(
        (subQuery) =>
          subQuery
            .select('MAX(bid.amountInCents)')
            .from(Bid, 'bid')
            .where('bid.auctionId = auction.id'),
        'highestBid',
      )
      .addSelect(
        (subQuery) =>
          subQuery
            .select('MAX(myBid.amountInCents)')
            .from(Bid, 'myBid')
            .where('myBid.auctionId = auction.id')
            .andWhere('myBid.bidderId = :userId'),
        'userHighestBid',
      )
      .distinct(true)
      .getRawMany();

    const auctionDtos: AuthUserAuctionResponseDto[] = [];
    const now = new Date();
    for (const auction of raw) {
      const highestBid = Number(auction.highestBid);
      const userHighestBid = Number(auction.userHighestBid);
      const isFinished = new Date(auction.endsAt) <= now;

      const status: AuthUserBidStatus = isFinished
        ? userHighestBid >= highestBid
          ? 'won'
          : 'lost'
        : userHighestBid >= highestBid
          ? 'leading'
          : 'outbid';

      auctionDtos.push(
        toDto(AuthUserAuctionResponseDto, {
          ...auction,
          userHighestBid: auction.userHighestBid,
          status: status,
        }),
      );
    }

    return auctionDtos;
  }

  private async validateBid(
    auction: Auction,
    user: AuthUser,
    amountInCents: number,
  ): Promise<void> {
    if (auction.seller.username === user.username) {
      throw new ForbiddenException(
        'The seller cannot bid on their own auction.',
      );
    }

    if (auction.endsAt <= new Date()) {
      throw new ConflictException('The auction has already ended.');
    }

    if (amountInCents < auction.startingPriceInCents) {
      throw new ConflictException(
        `Bid amount must be at least ${auction.startingPriceInCents}.`,
      );
    }

    const highestBid = await this.bidService.findHighestBidAmount(auction.id);

    if (amountInCents <= highestBid) {
      throw new ConflictException(
        `Bid amount must be greater than the current highest bid ${highestBid / 100}.`,
      );
    }
  }

  private async validateAuctionUpdate(id: string, user: AuthUser) {
    const auction = await this.findOneWithoutBidsOrThrow(id);
    if (auction.seller.username !== user.username) {
      throw new ForbiddenException(
        'Only the seller is allowed to perform this action on the auction.',
      );
    }

    if (auction.endsAt <= new Date()) {
      throw new ConflictException(
        'Cannot perform this action on an auction that has already ended.',
      );
    }

    const bids = await this.bidService.findBidsByAuctionId(auction.id);
    if (bids.length > 0) {
      throw new ConflictException(
        'Cannot perform this action on an auction with existing bids.',
      );
    }
    return auction;
  }

  private async mapAuctionWithBidDetails(
    auction: Auction,
  ): Promise<AuctionResponseDto> {
    let winnerBid = null;
    const highestBid = await this.bidService.findHighestBidAmount(auction.id);
    if (auction.endsAt <= new Date()) {
      winnerBid = await this.bidService.findHighestBid(auction.id);
    }

    const bidCount = await this.bidService.countBidsByAuctionId(auction.id);
    return toDto(AuctionResponseDto, {
      ...auction,
      highestBid,
      winnerBid,
      bidCount,
    });
  }
}
