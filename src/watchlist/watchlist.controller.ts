import { Controller, Get, Post, Body, Param, Delete } from '@nestjs/common';

import { WatchlistService } from './watchlist.service.js';
import { CreateWatchlistDto } from './dto/create-watchlist.dto.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser } from '../auth/auth.types.js';

@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Post()
  @ApiOperation({ summary: "Adds an auction to the current user's watchlist" })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateWatchlistDto) {
    return this.watchlistService.create(user.username, dto.auctionId);
  }

  @Get()
  @ApiOperation({
    summary: "Returns all auctions in the current user's watchlist",
  })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  findAll(@CurrentUser() user: AuthUser) {
    return this.watchlistService.findAll(user.username);
  }

  @Delete(':id')
  @ApiOperation({
    summary: "Removes an auction from the current user's watchlist.",
  })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.watchlistService.remove(user.username, id);
  }
}
