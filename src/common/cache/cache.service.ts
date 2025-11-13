import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Cache } from 'cache-manager';
import type { Pipeline, Redis } from 'ioredis';

type RedisStore = {
  getClient?: () => Redis;
  client?: Redis;
};

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(@Inject(CACHE_MANAGER) private readonly cacheManager: Cache) {}

  async get<T>(key: string): Promise<T | null> {
    return (await this.cacheManager.get<T>(key)) ?? null;
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    await this.cacheManager.set(key, value, ttlSeconds ?? 60);
  }

  async del(key: string): Promise<void> {
    await this.cacheManager.del(key);
  }

  /**
   * Clears cache entries matching the provided glob-style pattern.
   * Relies on the underlying ioredis store implementation.
   */
  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const store = this.cacheManager.store as unknown as RedisStore;
      const client: Redis | undefined = store.getClient?.() ?? store.client;

      if (!client) {
        this.logger.warn('Cache store does not support pattern invalidation');
        return;
      }

      const keys = await client.keys(pattern);
      if (!keys.length) {
        return;
      }

      const pipeline: Pipeline = client.pipeline();
      keys.forEach((key) => {
        pipeline.del(key);
      });
      await pipeline.exec();
    } catch (error) {
      this.logger.error(
        `Failed to invalidate cache pattern ${pattern}`,
        error as Error,
      );
    }
  }
}
