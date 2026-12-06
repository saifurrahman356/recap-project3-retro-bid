import { PickType } from '@nestjs/swagger';

import { AuctionListResponseDto } from '../../auctions/dto/auction-list-response.dto.js';

export class WatchlistResponseDto extends PickType(AuctionListResponseDto, [
  'id',
  'title',
  'currentPriceInCents',
  'status',
] as const) {}
