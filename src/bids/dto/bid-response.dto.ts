import { Expose, Transform } from 'class-transformer';

export class BidResponseDto {
  @Expose()
  id: string;

  @Expose()
  amountInCents: number;

  @Expose()
  createdAt: Date;

  @Transform(({ obj }) => obj.bidder?.username)
  @Expose()
  bidder: string;
}
