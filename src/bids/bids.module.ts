import { forwardRef, Module } from '@nestjs/common';
import { BidsService } from './bids.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bid } from './entities/bid.entity.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Bid]), UsersModule],
  providers: [BidsService],
  exports: [BidsService],
})
export class BidsModule {}
