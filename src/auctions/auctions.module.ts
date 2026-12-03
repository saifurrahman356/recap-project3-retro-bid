import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Auction } from './entities/auction.entity.js';
import { AuctionsService } from './auctions.service.js';
import { AuctionsController } from './auctions.controller.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Auction]), UsersModule],
  providers: [AuctionsService],
  controllers: [AuctionsController],
})
export class AuctionsModule {}
