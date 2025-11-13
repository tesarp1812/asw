import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post as HttpPost,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request as ExpressRequest } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/constants/role.enum';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { User } from '../users/entities/user.entity';

interface AuthenticatedRequest extends ExpressRequest {
  user: User;
}

@Controller('posts/:postId/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @HttpPost()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.Admin, Role.Author, Role.Reader)
  async create(
    @Param('postId', ParseIntPipe) postId: number,
    @Body() dto: CreateCommentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const userAgent = req.get('user-agent') ?? 'unknown';
    const userIp = req.ip ?? req.socket.remoteAddress ?? '0.0.0.0';
    return this.commentsService.createComment(postId, req.user, dto, {
      userAgent,
      userIp,
    });
  }
}
