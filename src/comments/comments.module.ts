import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { Comment } from './entities/comment.entity';
import { UsersModule } from '../users/users.module';
import { AkismetService } from '../integrations/akismet/akismet.service';
import { CommonModule } from '../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Comment]),
    UsersModule,
    ConfigModule,
    CommonModule,
  ],
  controllers: [CommentsController],
  providers: [CommentsService, AkismetService],
})
export class CommentsModule {}
