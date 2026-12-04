import {
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { AuctionListResponseDto } from './dto/auction-list-response.dto.js';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BidsService } from '../bids/bids.service.js';
import { Auction } from './entities/auction.entity.js';
import { UsersService } from '../users/users.service.js';
import { toDto } from '../common/utils/transform.util.js';
import { CreateAuctionInput } from './auctions.types.js';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';
import { AuthUser } from '../auth/auth.types.js';
import { UpdateAuctionDto } from './dto/update-auction.dto.js';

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
  ): Promise<AuctionListResponseDto[]> {
    const now = new Date();

    const query = this.auctionRepository
      .createQueryBuilder('auction')
      .leftJoinAndSelect('auction.seller', 'seller');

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

    const auctions = await query.getMany();

    return auctions.map((auction) => toDto(AuctionListResponseDto, auction));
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
      currentPriceInCents: payload.startingPriceInCents,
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
    const auction = await this.validateAuctionUpdate(id, user);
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
        `Bid amount must be greater than the current highest bid ${highestBid}.`,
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
