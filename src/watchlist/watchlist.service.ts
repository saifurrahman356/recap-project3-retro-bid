import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { WatchlistResponseDto } from './dto/watchlist-response.dto.js';
import { toDto } from '../common/utils/transform.util.js';
import { AuctionsService } from '../auctions/auctions.service.js';

@Injectable()
export class WatchlistService {
  constructor(
    private readonly usersService: UsersService,
    private readonly auctionsService: AuctionsService,
  ) {}

  async create(
    username: string,
    auctionId: string,
  ): Promise<WatchlistResponseDto> {
    const user = await this.usersService.findOneWithWatchlistOrThrow(username);

    const auction =
      await this.auctionsService.findOneWithoutBidsOrThrow(auctionId);

    user.watchlist = user.watchlist || [];
    user.watchlist.push(auction);
    await this.usersService.save(user);

    return toDto(WatchlistResponseDto, auction);
  }

  async findAll(username: string): Promise<WatchlistResponseDto[]> {
    const user = await this.usersService.findOneWithWatchlistOrThrow(username);
    const watchlist = user.watchlist || [];
    return watchlist.map((auction) => toDto(WatchlistResponseDto, auction));
  }

  async remove(username: string, auctionId: string): Promise<void> {
    const user = await this.usersService.findOneWithWatchlistOrThrow(username);
    const watchlist = user.watchlist || [];
    const index = watchlist.findIndex((auction) => auction.id === auctionId);
    if (index === -1) {
      throw new NotFoundException(
        `Auction with id ${auctionId} not found in user's watchlist`,
      );
    }
    watchlist.splice(index, 1);
    user.watchlist = watchlist;
    await this.usersService.save(user);
  }
}
