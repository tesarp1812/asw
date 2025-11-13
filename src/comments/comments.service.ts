import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { CreateCommentDto } from './dto/create-comment.dto';
import { Comment } from './entities/comment.entity';
import { Post } from '../posts/entities/post.entity';
import { UsersService } from '../users/users.service';
import { AkismetService } from '../integrations/akismet/akismet.service';
import { User } from '../users/entities/user.entity';

@Injectable()
export class CommentsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    private readonly akismetService: AkismetService,
    private readonly configService: ConfigService,
  ) {}

  async createComment(
    postId: number,
    user: User,
    dto: CreateCommentDto,
    requestMetadata: { userAgent: string; userIp: string },
  ): Promise<Comment> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const manager = queryRunner.manager;
      const post = await manager.findOne(Post, { where: { id: postId } });
      if (!post) {
        throw new NotFoundException(`Post ${postId} not found`);
      }

      const author = await this.usersService.requireById(user.id);

      const blogUrl = this.configService.get<string>('BLOG_URL');

      const isSpam = await this.akismetService.isSpam({
        userIp: requestMetadata.userIp,
        userAgent: requestMetadata.userAgent,
        commentAuthor: author.name,
        commentAuthorEmail: author.email,
        commentContent: dto.content,
        permalink:
          post.slug && blogUrl ? `${blogUrl}/posts/${post.slug}` : undefined,
      });

      const comment = manager.create(Comment, {
        post,
        user: author,
        content: dto.content,
        isSpam,
      });

      const saved = await manager.save(comment);

      if (!isSpam) {
        await manager.increment(Post, { id: post.id }, 'commentCount', 1);
      }

      await queryRunner.commitTransaction();
      return saved;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
