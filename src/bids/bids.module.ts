import { forwardRef, Module } from '@nestjs/common';
import { BidsService } from './bids.service.js';
import { BidsController } from './bids.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bid } from './entities/bid.entity.js';
import { UsersModule } from '../users/users.module.js';
import { AuctionsModule } from '../auctions/auctions.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Bid]), UsersModule],
  controllers: [BidsController],
  providers: [BidsService],
  exports: [BidsService],
})
export class BidsModule {}
