import { Auction } from './entities/auction.entity.js';

export type CreateAuctionInput = Pick<
  Auction,
  'title' | 'description' | 'startingPriceInCents' | 'endsAt'
> & {
  seller: string;
};

export const AuctionStatus = {
  OPEN: 'open',
  CLOSED: 'closed',
} as const;

export type AuctionStatus = (typeof AuctionStatus)[keyof typeof AuctionStatus];
