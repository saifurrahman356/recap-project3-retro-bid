import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  MinDate,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { THREE_DAYS_IN_MS } from '../../constants/constances.js';

export class CreateAuctionDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  startingPriceInCents: number = 1;

  @Transform(({ value }) =>
    typeof value === 'string' ? new Date(value) : value,
  )
  @IsDate()
  @MinDate(() => new Date(), {
    message: 'Auction end date must be in the future',
  })
  @ApiPropertyOptional({ type: String, format: 'date-time' })
  endsAt: Date = new Date(Date.now() + THREE_DAYS_IN_MS);
}
