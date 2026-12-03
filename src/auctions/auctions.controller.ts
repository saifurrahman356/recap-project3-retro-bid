import {
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  Get,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import { type AuthUser } from '../auth/auth.types.js';
import { CreateAuctionDto } from './dto/create-auction.dto.js';
import { AuctionsService } from './auctions.service.js';
import { Public } from '../decorators/public.decorator.js';

@Controller('auctions')
export class AuctionsController {
  constructor(private readonly auctionsService: AuctionsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Returns all auctions' })
  getAllAuctions() {
    return this.auctionsService.findAll();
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
}
