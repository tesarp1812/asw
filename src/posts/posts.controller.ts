import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post as HttpPost,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request as ExpressRequest } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { Role } from '../common/constants/role.enum';
import { CreatePostDto } from './dto/create-post.dto';
import { GetPostsQueryDto } from './dto/get-posts-query.dto';
import { PostsService } from './posts.service';
import { User } from '../users/entities/user.entity';

interface AuthenticatedRequest extends ExpressRequest {
  user: User;
}

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @HttpPost()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.Admin, Role.Author)
  create(@Body() dto: CreatePostDto, @Request() req: AuthenticatedRequest) {
    return this.postsService.createPostWithTags(dto, req.user.id);
  }

  @Patch(':id/publish')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(Role.Admin, Role.Author)
  publish(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.postsService.publishPost(id, req.user);
  }

  @Get()
  findPublished(@Query() query: GetPostsQueryDto) {
    return this.postsService.findPublished(query);
  }
}
