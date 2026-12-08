import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DocumentStorageModule } from '../document-storage/document-storage.module';
import { DocumentsController } from './documents.controller';
import { DocumentsRepository } from './documents.repository';
import { DocumentsService } from './documents.service';

@Module({
  imports: [AuthModule, DocumentStorageModule],
  controllers: [DocumentsController],
  providers: [DocumentsRepository, DocumentsService, JwtAuthGuard],
})
export class DocumentsModule {}
