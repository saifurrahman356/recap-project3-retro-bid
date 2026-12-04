import { PartialType, PickType } from '@nestjs/mapped-types';
import { CreateAuctionDto } from './create-auction.dto.js';

export class UpdateAuctionDto extends PartialType(
  PickType(CreateAuctionDto, ['title', 'description']),
  { skipNullProperties: false },
) {}
