import { Expose, Transform } from 'class-transformer';
import type { AuthUserBidStatus } from '../auctions.types.js';

export class AuthUserAuctionResponseDto {
  @Expose()
  id: string;
  @Expose()
  title: string;

  @Expose()
  @Transform(({ obj }) => obj.userHighestBid)
  userHighestBid: number;

  @Expose()
  @Transform(({ obj }) => obj.status)
  status: AuthUserBidStatus;
}
