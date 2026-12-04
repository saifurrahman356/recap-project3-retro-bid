import { Expose, Transform } from 'class-transformer';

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
  endsAt: Date;
  @Expose()
  createdAt: Date;
  @Expose()
  @Transform(({ obj }) => obj.seller?.username)
  seller: string;
}
