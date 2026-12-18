import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';
import { Bid } from '../../bids/entities/bid.entity.js';

@Entity('auctions')
export class Auction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column()
  description: string;

  @Column()
  startingPriceInCents: number;

  @Column()
  currentPriceInCents: number = 0;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @ManyToOne(() => User, (user) => user.auctions, { onDelete: 'CASCADE' })
  seller: Relation<User>;

  @OneToMany(() => Bid, (bid) => bid.auction)
  bids: Relation<Bid[]>;
}
