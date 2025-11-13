/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { AuthService } from '../src/auth/auth.service';
import { UsersService } from '../src/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../src/common/constants/role.enum';
import { User } from '../src/users/entities/user.entity';

type FindByEmailFn = UsersService['findByEmail'];
type CreateUserFn = UsersService['createUser'];
type SignAsyncFn = JwtService['signAsync'];

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: {
    findByEmail: jest.MockedFunction<FindByEmailFn>;
    createUser: jest.MockedFunction<CreateUserFn>;
  };
  let jwtService: {
    signAsync: jest.MockedFunction<SignAsyncFn>;
  };

  beforeEach(async () => {
    usersService = {
      findByEmail: jest.fn<
        ReturnType<FindByEmailFn>,
        Parameters<FindByEmailFn>
      >(),
      createUser: jest.fn<ReturnType<CreateUserFn>, Parameters<CreateUserFn>>(),
    };
    jwtService = {
      signAsync: jest.fn<ReturnType<SignAsyncFn>, Parameters<SignAsyncFn>>(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    authService = moduleRef.get(AuthService);
  });

  it('registers a new user and returns a token', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    usersService.createUser.mockImplementation((data) => {
      const createdUser: User = {
        id: 1,
        name: data.name,
        email: data.email,
        role: data.role ?? Role.Reader,
        passwordHash: data.passwordHash,
        publishedCount: 0,
        avatarUrl: null,
        posts: [],
        comments: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      return Promise.resolve(createdUser);
    });
    jwtService.signAsync.mockResolvedValue('signed-token');

    const result = await authService.register({
      name: 'Jane Doe',
      email: 'jane@example.com',
      password: 'Secret123!',
    });

    expect(result.accessToken).toBe('signed-token');
    expect(result.user).toEqual(
      expect.objectContaining({
        id: 1,
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: Role.Reader,
      }),
    );

    const [[createArgs]] = usersService.createUser.mock.calls;
    const passwordHash = createArgs.passwordHash;
    expect(await bcrypt.compare('Secret123!', passwordHash)).toBe(true);
  });

  it('logs in an existing user', async () => {
    const passwordHash = await bcrypt.hash('Secret123!', 12);
    usersService.findByEmail.mockResolvedValue({
      id: 1,
      name: 'Jane Doe',
      email: 'jane@example.com',
      role: Role.Author,
      passwordHash,
      publishedCount: 0,
      avatarUrl: null,
      posts: [],
      comments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    jwtService.signAsync.mockResolvedValue('jwt-token');

    const result = await authService.login({
      email: 'jane@example.com',
      password: 'Secret123!',
    });

    expect(result.accessToken).toBe('jwt-token');
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: 1,
      email: 'jane@example.com',
      role: Role.Author,
      name: 'Jane Doe',
    });
  });
});
/* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
