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
}
