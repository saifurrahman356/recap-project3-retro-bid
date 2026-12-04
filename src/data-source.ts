import { DataSource } from 'typeorm';
import { User } from './users/entities/user.entity.js';
import { Auction } from './auctions/entities/auction.entity.js';
import { Bid } from './bids/entities/bid.entity.js';

process.loadEnvFile();
const databasePath = process.env.DATABASE_PATH;

if (!databasePath) {
  throw new Error('DATABASE_PATH is not defined in the environment variables.');
}

export const AppDataSource = new DataSource({
  type: 'better-sqlite3',
  database: databasePath,
  entities: [User, Auction, Bid],
  migrations: ['dist/migrations/*.js'],
});
