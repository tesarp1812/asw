import { PostsService } from '../src/posts/posts.service';
import { Post, PostStatus } from '../src/posts/entities/post.entity';
import { Role } from '../src/common/constants/role.enum';
import type {
  Repository,
  DataSource,
  EntityManager,
  QueryRunner,
} from 'typeorm';
import type { TagsService } from '../src/tags/tags.service';
import type { UsersService } from '../src/users/users.service';
import type { CacheService } from '../src/common/cache/cache.service';
import type { Tag } from '../src/tags/entities/tag.entity';
import type { User } from '../src/users/entities/user.entity';

describe('PostsService', () => {
  type FindOneFn = Repository<Post>['findOne'];
  type UpsertTagsFn = (
    names: string[],
    manager?: EntityManager,
  ) => Promise<Tag[]>;
  type RequireByIdFn = (id: number) => Promise<User>;
  type IncrementPublishedCountFn = (
    userId: number,
    manager?: EntityManager,
  ) => Promise<void>;
  type InvalidatePatternFn = (pattern: string) => Promise<void>;

  let postsRepository: {
    findOne: jest.MockedFunction<FindOneFn>;
  };
  let managerMock: {
    findOne: jest.Mock<
      Promise<Post | null>,
      [unknown, { where: Partial<Post> }]
    >;
    create: jest.Mock<Post, [unknown, Partial<Post>]>;
    save: jest.Mock<Promise<Post>, [Post]>;
  };
  let queryRunner: Pick<
    QueryRunner,
    | 'manager'
    | 'connect'
    | 'startTransaction'
    | 'commitTransaction'
    | 'rollbackTransaction'
    | 'release'
  >;
  let dataSource: {
    createQueryRunner: jest.MockedFunction<() => QueryRunner>;
  };
  let tagsService: {
    upsertTags: jest.MockedFunction<UpsertTagsFn>;
  };
  let usersService: {
    requireById: jest.MockedFunction<RequireByIdFn>;
    incrementPublishedCount: jest.MockedFunction<IncrementPublishedCountFn>;
  };
  let cacheService: {
    invalidatePattern: jest.MockedFunction<InvalidatePatternFn>;
  };
  let service: PostsService;

  const createPromiseMock = () =>
    jest.fn<Promise<void>, []>(() => Promise.resolve());

  beforeEach(() => {
    postsRepository = {
      findOne: jest.fn<ReturnType<FindOneFn>, Parameters<FindOneFn>>(),
    };

    managerMock = {
      findOne: jest.fn<
        Promise<Post | null>,
        [unknown, { where: Partial<Post> }]
      >(),
      create: jest.fn<Post, [unknown, Partial<Post>]>(),
      save: jest.fn<Promise<Post>, [Post]>(),
    };

    queryRunner = {
      manager: managerMock as unknown as EntityManager,
      connect: createPromiseMock(),
      startTransaction: createPromiseMock(),
      commitTransaction: createPromiseMock(),
      rollbackTransaction: createPromiseMock(),
      release: createPromiseMock(),
    };

    dataSource = {
      createQueryRunner: jest.fn<QueryRunner, []>(
        () => queryRunner as QueryRunner,
      ),
    };

    tagsService = {
      upsertTags: jest.fn<ReturnType<UpsertTagsFn>, Parameters<UpsertTagsFn>>(
        () => Promise.resolve([]),
      ),
    };

    usersService = {
      requireById: jest.fn<
        ReturnType<RequireByIdFn>,
        Parameters<RequireByIdFn>
      >(),
      incrementPublishedCount: jest.fn<
        ReturnType<IncrementPublishedCountFn>,
        Parameters<IncrementPublishedCountFn>
      >(() => Promise.resolve()),
    };

    cacheService = {
      invalidatePattern: jest.fn<
        ReturnType<InvalidatePatternFn>,
        Parameters<InvalidatePatternFn>
      >(() => Promise.resolve()),
    };

    service = new PostsService(
      postsRepository as Repository<Post>,
      dataSource as DataSource,
      tagsService as TagsService,
      usersService as UsersService,
      cacheService as CacheService,
    );

    managerMock.findOne.mockResolvedValue(null);
    managerMock.create.mockImplementation(
      (_entity, data: Partial<Post>) => data as Post,
    );
    managerMock.save.mockImplementation((data: Post) =>
      Promise.resolve({
        ...data,
        id: 1,
      }),
    );

    (usersService.requireById as jest.Mock).mockResolvedValue({
      id: 99,
      name: 'Author',
      email: 'author@example.com',
      role: Role.Author,
      passwordHash: 'hash',
      publishedCount: 0,
      avatarUrl: null,
      posts: [],
      comments: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    tagsService.upsertTags.mockResolvedValue([{ id: 1, name: 'nest' }]);
    postsRepository.findOne.mockResolvedValue({
      id: 1,
      title: 'Hello',
      slug: 'hello',
      tags: [],
      author: { id: 99 },
      status: PostStatus.Published,
      content: 'Test content',
      commentCount: 0,
      publishedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  it('creates a post with tags in a transaction and invalidates cache when published', async () => {
    await service.createPostWithTags(
      {
        title: 'Hello World',
        content: 'Test content',
        status: PostStatus.Published,
        tagNames: ['Nest'],
      },
      99,
    );

    expect(dataSource.createQueryRunner).toHaveBeenCalledTimes(1);
    expect(queryRunner.startTransaction).toHaveBeenCalledTimes(1);
    expect(tagsService.upsertTags).toHaveBeenCalledWith(
      ['Nest'],
      queryRunner.manager,
    );
    expect(usersService.incrementPublishedCount).toHaveBeenCalledWith(
      99,
      queryRunner.manager,
    );
    expect(cacheService.invalidatePattern).toHaveBeenCalledWith('posts:list:*');
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });
});
