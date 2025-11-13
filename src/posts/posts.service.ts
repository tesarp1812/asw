import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CacheService } from '../common/cache/cache.service';
import { UsersService } from '../users/users.service';
import { TagsService } from '../tags/tags.service';
import { CreatePostDto } from './dto/create-post.dto';
import { GetPostsQueryDto } from './dto/get-posts-query.dto';
import { Post, PostStatus } from './entities/post.entity';
import { slugify } from './utils/slugify';
import { Role } from '../common/constants/role.enum';
import { User } from '../users/entities/user.entity';

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepository: Repository<Post>,
    private readonly dataSource: DataSource,
    private readonly tagsService: TagsService,
    private readonly usersService: UsersService,
    private readonly cacheService: CacheService,
  ) {}

  async createPostWithTags(
    dto: CreatePostDto,
    authorId: number,
  ): Promise<Post> {
    const author = await this.usersService.requireById(authorId);
    const queryRunner = this.dataSource.createQueryRunner();

    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const tags = await this.tagsService.upsertTags(
        dto.tagNames ?? [],
        manager,
      );

      const baseSlug = slugify(dto.title) || `post-${Date.now()}`;
      let slug = baseSlug;
      let counter = 1;

      while (
        await manager.findOne(Post, {
          where: { slug },
        })
      ) {
        slug = `${baseSlug}-${counter++}`;
      }

      const status = dto.status ?? PostStatus.Draft;

      const post = manager.create(Post, {
        title: dto.title,
        content: dto.content,
        status,
        slug,
        author,
        tags,
        publishedAt: status === PostStatus.Published ? new Date() : null,
      });

      const saved = await manager.save(post);

      if (status === PostStatus.Published) {
        await this.usersService.incrementPublishedCount(author.id, manager);
      }

      await queryRunner.commitTransaction();

      if (status === PostStatus.Published) {
        await this.cacheService.invalidatePattern('posts:list:*');
      }

      return this.findById(saved.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async publishPost(postId: number, actingUser: User): Promise<Post> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const post = await manager.findOne(Post, {
        where: { id: postId },
        relations: ['author', 'tags'],
      });

      if (!post) {
        throw new NotFoundException(`Post ${postId} not found`);
      }

      if (actingUser.role !== Role.Admin && post.author.id !== actingUser.id) {
        throw new ForbiddenException('You cannot publish this post');
      }

      if (post.status !== PostStatus.Published) {
        post.status = PostStatus.Published;
        post.publishedAt = new Date();
        await manager.save(post);
        await this.usersService.incrementPublishedCount(
          post.author.id,
          manager,
        );
      }

      await queryRunner.commitTransaction();
      await this.cacheService.invalidatePattern('posts:list:*');

      return this.findById(post.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async findById(id: number): Promise<Post> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['tags', 'author'],
    });

    if (!post) {
      throw new NotFoundException(`Post ${id} not found`);
    }

    return post;
  }

  async findPublished(query: GetPostsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const tagKey = query.tag ? query.tag.toLowerCase() : 'all';
    const cacheKey = `posts:list:${page}:${tagKey}`;

    const cached = await this.cacheService.get<{
      data: Post[];
      total: number;
      page: number;
      limit: number;
    }>(cacheKey);

    if (cached) {
      return cached;
    }

    const qb = this.postsRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.tags', 'tag')
      .leftJoinAndSelect('post.author', 'author')
      .where('post.status = :status', { status: PostStatus.Published })
      .orderBy('post.publishedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.tag) {
      qb.andWhere('tag.name = :tagName', { tagName: query.tag.toLowerCase() });
    }

    const [data, total] = await qb.getManyAndCount();
    const response = { data, total, page, limit };
    await this.cacheService.set(cacheKey, response);
    return response;
  }
}
