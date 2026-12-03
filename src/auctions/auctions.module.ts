import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Auction } from './entities/auction.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Auction])],
})
export class AuctionsModule {}
