import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class CreateBidDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountInCents: number;
}
