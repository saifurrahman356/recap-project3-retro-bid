import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  type Relation,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { Auction } from '../../auctions/entities/auction.entity.js';

@Entity(`bids`)
export class Bid {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  amountInCents: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => User, (user) => user.bids, { onDelete: 'CASCADE' })
  bidder: Relation<User>;

  @ManyToOne(() => Auction, (auction) => auction.bids, { onDelete: 'CASCADE' })
  auction: Relation<Auction>;
}
