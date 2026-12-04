import { Expose, Transform } from 'class-transformer';
import { AuctionListResponseDto } from './auction-list-response.dto.js';

export class AuctionResponseDto extends AuctionListResponseDto {
  @Expose()
  @Transform(({ obj }) => obj.bids?.length ?? 0)
  bidCount: number;
}
