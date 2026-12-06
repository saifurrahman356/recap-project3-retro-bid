import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { Repository } from 'typeorm/browser/repository/Repository.js';
import { InjectRepository } from '@nestjs/typeorm';
import { User, Role } from './entities/user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async findByUsername(username: string): Promise<User | null> {
    return this.users.findOneBy({ username });
  }

  async findOneOrThrow(username: string): Promise<User> {
    const user = await this.users.findOneBy({ username });
    if (!user) {
      throw new NotFoundException(`User with username ${username} not found`);
    }
    return user;
  }

  async findOneWithWatchlistOrThrow(username: string): Promise<User> {
    const user = await this.users.findOne({
      where: { username },
      relations: { watchlist: true },
    });
    if (!user) {
      throw new NotFoundException(`User with username ${username} not found`);
    }
    return user;
  }

  async create(username: string, passwordHash: string): Promise<User> {
    const existingUser = await this.users.existsBy({ username });

    if (existingUser) {
      throw new ConflictException('Username already exists');
    }

    const user = this.users.create({ username, passwordHash });
    return this.users.save(user);
  }

  async setRole(username: string, role: Role): Promise<User> {
    const user = await this.findByUsername(username);
    console.log(user);
    if (!user) {
      throw new NotFoundException(`User with username ${username} not found`);
    }
    user.role = role;
    return this.users.save(user);
  }

  async save(user: User): Promise<User> {
    return this.users.save(user);
  }
}
