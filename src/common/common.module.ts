import { Module } from '@nestjs/common';
import { CacheService } from './cache/cache.service';
import { RolesGuard } from './guards/roles.guard';

@Module({
  providers: [CacheService, RolesGuard],
  exports: [CacheService, RolesGuard],
})
export class CommonModule {}
import { Module } from '@nestjs/common';
import { CacheService } from './cache/cache.service';
import { RolesGuard } from './guards/roles.guard';

@Module({
  providers: [CacheService, RolesGuard],
  exports: [CacheService, RolesGuard],
})
export class CommonModule {}
