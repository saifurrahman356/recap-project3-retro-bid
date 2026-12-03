import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  type Relation,
} from 'typeorm';
import { Auction } from '../../auctions/entities/auction.entity.js';
import { Bid } from '../../bids/entities/bid.entity.js';

export type Role = 'member' | 'moderator';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 40, unique: true })
  username: string;

  @Column()
  passwordHash: string;

  @Column({ type: 'text', default: 'member' })
  role: Role;

  @OneToMany(() => Auction, (auction) => auction.seller)
  auctions: Relation<Auction[]>;

  @OneToMany(() => Bid, (bid) => bid.bidder)
  bids: Relation<Bid[]>;
}
