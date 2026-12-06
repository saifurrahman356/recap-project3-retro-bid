import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Auction } from './entities/auction.entity.js';
import { AuctionsService } from './auctions.service.js';
import { AuctionsController } from './auctions.controller.js';
import { UsersModule } from '../users/users.module.js';
import { BidsModule } from '../bids/bids.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Auction]), UsersModule, BidsModule],
  providers: [AuctionsService],
  controllers: [AuctionsController],
  exports: [AuctionsService],
})
export class AuctionsModule {}
