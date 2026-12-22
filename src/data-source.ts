import { DataSource } from 'typeorm';
import { User } from './users/entities/user.entity.js';
import { Auction } from './auctions/entities/auction.entity.js';
import { Bid } from './bids/entities/bid.entity.js';

process.loadEnvFile();

const url = process.env.MIGRATIONS_DATABASE_URL;
if (!url) {
  throw new Error('MIGRATIONS_DATABASE_URL is missing in .env');
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  url,
  entities: [User, Auction, Bid],
  migrations: ['dist/migrations/*.js'],
});
