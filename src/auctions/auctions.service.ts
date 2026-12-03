import { Injectable, NotFoundException } from '@nestjs/common';
import { AuctionResponseDto } from './dto/auction-response.dto.js';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Auction } from './entities/auction.entity.js';
import { UsersService } from '../users/users.service.js';
import { toDto } from '../common/utils/transform.util.js';
import { CreateAuctionInput } from './auctions.types.js';

@Injectable()
export class AuctionsService {
  constructor(
    @InjectRepository(Auction)
    private readonly auctionRepository: Repository<Auction>,
    private readonly userService: UsersService,
  ) {}

  async findAll(): Promise<AuctionResponseDto[]> {
    const auctions = await this.auctionRepository.find({
      relations: { seller: true },
      order: { endsAt: 'ASC' },
    });
    return auctions.map((auction) => toDto(AuctionResponseDto, auction));
  }

  async findById(id: string): Promise<AuctionResponseDto> {
    const auction = await this.findOneOrThrow(id);
    return toDto(AuctionResponseDto, auction);
  }

  async create(payload: CreateAuctionInput): Promise<AuctionResponseDto> {
    const seller = await this.userService.findOneOrThrow(payload.seller);

    const auction = this.auctionRepository.create({
      ...payload,
      seller: seller,
    });

    const savedAuction = await this.auctionRepository.save(auction);
    return toDto(AuctionResponseDto, savedAuction);
  }

  async findOneOrThrow(id: string): Promise<Auction> {
    const auction = await this.auctionRepository.findOne({
      where: { id },
      relations: { seller: true },
    });

    if (!auction) {
      throw new NotFoundException(`Auction with the given ID ${id} not found`);
    }
    return auction;
  }
}
