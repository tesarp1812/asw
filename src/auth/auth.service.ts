import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { Role } from '../common/constants/role.enum';
import { User } from '../users/entities/user.entity';

type SerializedUser = Pick<
  User,
  | 'id'
  | 'name'
  | 'email'
  | 'role'
  | 'avatarUrl'
  | 'publishedCount'
  | 'createdAt'
  | 'updatedAt'
>;

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(
    dto: RegisterDto,
  ): Promise<{ user: SerializedUser; accessToken: string }> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.usersService.createUser({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role ?? Role.Reader,
    });

    const token = await this.signToken(
      user.id,
      user.email,
      user.role,
      user.name,
    );
    return {
      user: this.serializeUser(user),
      accessToken: token,
    };
  }

  async login(
    dto: LoginDto,
  ): Promise<{ user: SerializedUser; accessToken: string }> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = await this.signToken(
      user.id,
      user.email,
      user.role,
      user.name,
    );
    return {
      user: this.serializeUser(user),
      accessToken: token,
    };
  }

  async validateUser(payload: JwtPayload): Promise<User> {
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }

  private signToken(
    sub: number,
    email: string,
    role: Role,
    name: string,
  ): Promise<string> {
    const payload: JwtPayload = { sub, email, role, name };
    /* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
    return this.jwtService.signAsync(payload);
    /* eslint-enable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
  }

  private serializeUser(user: User): SerializedUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl ?? null,
      publishedCount: user.publishedCount,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
