import { Expose, Transform } from 'class-transformer';
import { Auction } from '../entities/auction.entity.js';
import type { AuctionStatus } from '../auctions.types.js';

export class AuctionListResponseDto {
  @Expose()
  id: string;
  @Expose()
  title: string;
  @Expose()
  description: string;
  @Expose()
  startingPriceInCents: number;
  @Expose()
  currentPriceInCents: number;
  @Expose()
  endsAt: Date;
  @Expose()
  createdAt: Date;
  @Expose()
  @Transform(({ obj }) => obj.seller?.username)
  seller: string;

  @Expose()
  @Transform(({ obj }) => (obj.endsAt < new Date() ? 'closed' : 'open'))
  status: AuctionStatus;
}
