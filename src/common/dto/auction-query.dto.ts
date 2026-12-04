import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from './pagination-query.dto.js';
import { IsOptional, IsEnum } from 'class-validator';
import { AuctionStatus } from '../../auctions/auctions.types.js';

export class AuctionQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(AuctionStatus)
  @ApiPropertyOptional({ enum: AuctionStatus })
  status?: AuctionStatus;

  @IsOptional()
  @ApiPropertyOptional()
  maxPriceInCents?: number;
}
