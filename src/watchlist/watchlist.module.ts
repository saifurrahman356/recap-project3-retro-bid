import { Module } from '@nestjs/common';
import { WatchlistService } from './watchlist.service.js';
import { WatchlistController } from './watchlist.controller.js';
import { UsersModule } from '../users/users.module.js';
import { AuctionsModule } from '../auctions/auctions.module.js';

@Module({
  imports: [UsersModule, AuctionsModule],
  controllers: [WatchlistController],
  providers: [WatchlistService],
})
export class WatchlistModule {}
