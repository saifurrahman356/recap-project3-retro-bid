import {
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  Get,
  Query,
  Patch,
  Delete,
} from '@nestjs/common';
import { AuctionQueryDto } from '../common/dto/auction-query.dto.js';
import { UpdateAuctionDto } from './dto/update-auction.dto.js';

import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { type AuthUser } from '../auth/auth.types.js';
import { AuthUserAuctionResponseDto } from './dto/auth-user-auction-response.dto.js';
import { CreateAuctionDto } from './dto/create-auction.dto.js';
import { AuctionsService } from './auctions.service.js';
import { Public } from '../decorators/public.decorator.js';
import { CreateBidDto } from '../bids/dto/create-bid.dto.js';

@Controller('auctions')
export class AuctionsController {
  constructor(private readonly auctionsService: AuctionsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Returns all auctions' })
  async getAllAuctions(@Query() query: AuctionQueryDto) {
    const { status, maxPriceInCents, page, limit } = query;
    const [auctions, total] = await this.auctionsService.findAll(
      status,
      maxPriceInCents,
      page,
      limit,
    );

    return {
      data: auctions,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  @Get('/my-bids')
  @ApiOperation({ summary: 'Returns all auctions the current user has bid on' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async findMyBids(
    @CurrentUser() user: AuthUser,
  ): Promise<AuthUserAuctionResponseDto[]> {
    return this.auctionsService.findByBidder(user.id);
  }

  @Get('/:id')
  @Public()
  @ApiOperation({ summary: 'Returns an auction by ID' })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  getAuctionById(@Param('id', ParseUUIDPipe) id: string) {
    return this.auctionsService.findById(id);
  }

  

  @Post()
  @ApiOperation({ summary: 'Creates a new auction' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  createAuction(@CurrentUser() user: AuthUser, @Body() dto: CreateAuctionDto) {
    return this.auctionsService.create({
      title: dto.title,
      description: dto.description,
      startingPriceInCents: dto.startingPriceInCents,
      endsAt: dto.endsAt,
      seller: user.username,
    });
  }

  @Patch('/:id')
  @ApiOperation({
    summary:
      'Updates an auction by ID, only by the seller, if the auction has not ended and no bids have been placed',
  })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  updateAuction(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAuctionDto,
  ) {
    return this.auctionsService.update(id, user, dto);
  }

  @Delete('/:id')
  @ApiOperation({ summary: 'Deletes an auction by ID' })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  deleteAuction(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.auctionsService.delete(id, user);
  }

  @Get('/:id/bids')
  @Public()
  @ApiOperation({ summary: 'Returns all bids for an auction' })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  getBids(@Param('id', ParseUUIDPipe) auctionId: string) {
    return this.auctionsService.findBidsByAuctionId(auctionId);
  }

  @Post(`/:id/bids`)
  @ApiOperation({ summary: 'Places a bid on an auction' })
  @ApiNotFoundResponse({ description: 'Auction not found' })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiConflictResponse({ description: 'Conflict' })
  placeBid(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) auctionId: string,
    @Body() dto: CreateBidDto,
  ) {
    return this.auctionsService.placeBid(auctionId, user, dto.amountInCents);
  }
}
