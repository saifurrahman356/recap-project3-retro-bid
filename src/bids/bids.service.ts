import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Bid } from './entities/bid.entity.js';
import { BidResponseDto } from './dto/bid-response.dto.js';
import { toDto } from '../common/utils/transform.util.js';

@Injectable()
export class BidsService {
  constructor(
    @InjectRepository(Bid)
    private readonly bidRepository: Repository<Bid>,
  ) {}

  async placeBid(
    bid: Pick<Bid, 'amountInCents' | 'auction' | 'bidder'>,
  ): Promise<BidResponseDto> {
    const newBid = this.bidRepository.create(bid);
    const savedBid = await this.bidRepository.save(newBid);

    return toDto(BidResponseDto, savedBid);
  }

  async findHighestBidAmount(auctionId: string): Promise<number> {
    const result = await this.bidRepository
      .createQueryBuilder('bid')
      .select('MAX(bid.amountInCents)', 'highestBid')
      .where('bid.auctionId = :auctionId', { auctionId })
      .getRawOne<{ highestBid: number | null }>();

    return result?.highestBid ?? 0;
  }

  async findHighestBid(auctionId: string): Promise<Bid | null> {
    return this.bidRepository
      .createQueryBuilder('bid')
      .leftJoinAndSelect('bid.bidder', 'bidder')
      .where('bid.auctionId = :auctionId', { auctionId })
      .orderBy('bid.amountInCents', 'DESC')
      .getOne();
  }

  async countBidsByAuctionId(auctionId: string): Promise<number> {
    return this.bidRepository.count({
      where: { auction: { id: auctionId } },
    });
  }

  async findBidsByAuctionId(auctionId: string): Promise<BidResponseDto[]> {
    const bids = await this.bidRepository.find({
      where: { auction: { id: auctionId } },
      relations: { bidder: true },
      order: { amountInCents: 'DESC' },
    });
    return bids.map((bid) => toDto(BidResponseDto, bid));
  }
}
