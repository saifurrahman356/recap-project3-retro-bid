import { Expose, Transform } from 'class-transformer';

export class AuctionResponseDto {
  @Expose()
  id: string;
  @Expose()
  title: string;
  @Expose()
  description: string;
  @Expose()
  startingPriceInCents: number;
  @Expose()
  endsAt: Date;
  @Expose()
  createdAt: Date;
  @Expose()
  @Transform(({ obj }) => obj.seller?.username)
  seller: string;

  @Expose()
  @Transform(({ obj }) => {
    if (obj.highestBid === undefined || obj.highestBid === null) {
      return obj.startingPriceInCents;
    }
    return obj.highestBid;
  })
  currentPriceInCents: number;

  @Expose()
  @Transform(({ obj }) => obj.bids?.length ?? 0)
  bidCount: number;
}
