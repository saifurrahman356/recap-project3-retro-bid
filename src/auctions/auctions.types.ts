import { Auction } from './entities/auction.entity.js';

export type CreateAuctionInput = Pick<
  Auction,
  'title' | 'description' | 'startingPriceInCents' | 'endsAt'
> & {
  sellerUsername: string;
};
