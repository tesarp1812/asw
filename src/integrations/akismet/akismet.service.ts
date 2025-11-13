import axios from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AkismetPayload {
  userIp: string;
  userAgent: string;
  commentAuthor: string;
  commentAuthorEmail: string;
  commentContent: string;
  permalink?: string;
}

@Injectable()
export class AkismetService {
  private readonly logger = new Logger(AkismetService.name);

  private readonly apiKey: string | undefined;
  private readonly blogUrl: string | undefined;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('AKISMET_API_KEY');
    this.blogUrl = this.configService.get<string>('BLOG_URL');
  }

  async isSpam(payload: AkismetPayload): Promise<boolean> {
    if (!this.apiKey || !this.blogUrl) {
      return false;
    }

    const endpoint = `https://${this.apiKey}.rest.akismet.com/1.1/comment-check`;
    const params = new URLSearchParams({
      blog: this.blogUrl,
      user_ip: payload.userIp,
      user_agent: payload.userAgent,
      comment_type: 'comment',
      comment_author: payload.commentAuthor,
      comment_author_email: payload.commentAuthorEmail,
      comment_content: payload.commentContent,
      permalink: payload.permalink ?? this.blogUrl,
    });

    try {
      const response = await axios.post<string>(endpoint, params.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      return response.data === 'true';
    } catch (error) {
      this.logger.error('Akismet check failed', error as Error);
      return false;
    }
  }
}
