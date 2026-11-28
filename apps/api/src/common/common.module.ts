import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { MediaStorageService } from './media-storage.service';

@Global()
@Module({
  providers: [CacheService, MediaStorageService],
  exports: [CacheService, MediaStorageService],
})
export class CommonModule {}
