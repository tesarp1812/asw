import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../common/constants/role.enum';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role?: Role;
    avatarUrl?: string | null;
  }): Promise<User> {
    const user = this.usersRepository.create({
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role ?? Role.Reader,
      avatarUrl: data.avatarUrl ?? null,
    });

    return this.usersRepository.save(user);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }

  async findById(id: number): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async incrementPublishedCount(
    userId: number,
    manager = this.usersRepository.manager,
  ): Promise<void> {
    await manager.increment(User, { id: userId }, 'publishedCount', 1);
  }

  async ensureAdminSeed(admin: {
    name: string;
    email: string;
    passwordHash: string;
  }): Promise<User> {
    let user = await this.findByEmail(admin.email);
    if (user) {
      if (user.role !== Role.Admin) {
        user.role = Role.Admin;
        user.name = admin.name;
        user.passwordHash = admin.passwordHash;
        user = await this.usersRepository.save(user);
      }
      return user;
    }

    return this.createUser({
      ...admin,
      role: Role.Admin,
    });
  }

  async requireById(id: number): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }
}
