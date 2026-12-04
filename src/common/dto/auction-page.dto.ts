import { PageMetaDto } from './page-meta.dto.js';
import { AuctionResponseDto } from '../../auctions/dto/auction-response.dto.js';

export class AuctionPageDto {
  data: AuctionResponseDto[];
  meta: PageMetaDto;
}
