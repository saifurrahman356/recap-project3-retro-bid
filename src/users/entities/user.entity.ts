import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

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
}
