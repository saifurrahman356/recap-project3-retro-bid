import { Expose, Transform } from 'class-transformer';
import { AuctionListResponseDto } from './auction-list-response.dto.js';

export class AuctionResponseDto extends AuctionListResponseDto {
  @Expose()
  @Transform(({ obj }) => obj.bidCount ?? 0)
  bidCount: number;

  @Expose()
  @Transform(({ obj }) => obj.winnerBid?.bidder?.username ?? null)
  winner: string;
}
