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
import { CreateAuctionInput } from './auctions.types.js';
import { BidResponseDto } from '../bids/dto/bid-response.dto.js';
import { AuthUser } from '../auth/auth.types.js';

@Injectable()
export class AuctionsService {
  constructor(
    @InjectRepository(Auction)
    private readonly auctionRepository: Repository<Auction>,
    private readonly bidService: BidsService,
    private readonly userService: UsersService,
  ) {}

  async findAll(): Promise<AuctionResponseDto[]> {
    const auctions = await this.auctionRepository.find({
      relations: { seller: true },
      order: { endsAt: 'ASC' },
    });
    return auctions.map((auction) => toDto(AuctionResponseDto, auction));
  }

  async findById(id: string): Promise<AuctionResponseDto> {
    const auction = await this.findOneOrThrow(id);
    const highestBid = await this.bidService.findHighestBidAmount(auction.id);
    return toDto(AuctionResponseDto, { ...auction, highestBid });
  }

  async create(payload: CreateAuctionInput): Promise<AuctionResponseDto> {
    const seller = await this.userService.findOneOrThrow(payload.seller);

    const auction = this.auctionRepository.create({
      ...payload,
      seller: seller,
    });

    const savedAuction = await this.auctionRepository.save(auction);
    return toDto(AuctionResponseDto, savedAuction);
  }

  async placeBid(
    auctionId: string,
    user: AuthUser,
    amountInCents: number,
  ): Promise<BidResponseDto> {
    const auction = await this.findOneOrThrow(auctionId);
    await this.validateBid(auction, user, amountInCents);
    const bidder = await this.userService.findOneOrThrow(user.username);
    return this.bidService.placeBid({ amountInCents, auction, bidder });
  }

  async findOneOrThrow(id: string): Promise<Auction> {
    const auction = await this.auctionRepository.findOne({
      where: { id },
      relations: { seller: true, bids: true },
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
}
