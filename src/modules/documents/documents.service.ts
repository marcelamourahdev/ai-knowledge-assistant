import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DocumentStorageService } from '../document-storage/document-storage.service';
import type { DocumentRecord } from './document.entity';
import {
  DocumentContentExtractor,
  MAX_DOCUMENT_SIZE_BYTES,
} from './document-content-extractor.service';
import { DocumentsRepository } from './documents.repository';

@Injectable()
export class DocumentsService {
  private readonly contentExtractor = new DocumentContentExtractor();

  constructor(
    private readonly documentsRepository: DocumentsRepository,
    private readonly documentStorageService: DocumentStorageService,
  ) {}

  async upload(
    ownerId: string,
    file: Express.Multer.File,
  ): Promise<DocumentRecord> {
    if (
      file.size > MAX_DOCUMENT_SIZE_BYTES ||
      file.buffer.length > MAX_DOCUMENT_SIZE_BYTES
    ) {
      throw new PayloadTooLargeException('Maximum file size is 10 MB');
    }

    const originalName = sanitizeFileName(file.originalname);
    const extracted = await this.contentExtractor.extract(
      originalName,
      file.buffer,
    );
    const id = randomUUID();

    await this.documentStorageService.saveDocument(
      ownerId,
      id,
      extracted.extension,
      file.buffer,
    );

    try {
      return await this.documentsRepository.create({
        id,
        ownerId,
        originalName,
        fileExtension: extracted.extension,
        mimeType: extracted.mimeType,
        sizeBytes: file.buffer.length,
        extractedText: extracted.text,
      });
    } catch (error) {
      try {
        await this.documentStorageService.deleteDocument(
          ownerId,
          id,
          extracted.extension,
        );
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          'Document metadata creation and file cleanup both failed',
        );
      }
      throw error;
    }
  }

  async list(
    ownerId: string,
    limit: number,
    offset: number,
  ): Promise<{ items: DocumentRecord[]; limit: number; offset: number }> {
    const items = await this.documentsRepository.findAllByOwner(
      ownerId,
      limit,
      offset,
    );
    return { items, limit, offset };
  }

  async findOne(ownerId: string, id: string): Promise<DocumentRecord> {
    const document = await this.documentsRepository.findByIdAndOwner(
      id,
      ownerId,
    );
    if (!document) {
      throw new NotFoundException('Document not found');
    }
    return document;
  }

  async delete(ownerId: string, id: string): Promise<void> {
    const document = await this.findOne(ownerId, id);
    await this.documentStorageService.deleteDocument(
      ownerId,
      document.id,
      document.fileExtension,
    );

    const deleted = await this.documentsRepository.deleteByIdAndOwner(
      document.id,
      ownerId,
    );
    if (!deleted) {
      throw new NotFoundException('Document not found');
    }
  }
}

function sanitizeFileName(fileName: string): string {
  const baseName = fileName.replace(/\\/g, '/').split('/').pop() ?? '';
  const sanitized = Array.from(baseName.trim())
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint >= 0x20 && codePoint !== 0x7f;
    })
    .slice(0, 255)
    .join('');
  if (!sanitized) {
    throw new BadRequestException('Uploaded file must have a valid name');
  }
  return sanitized;
}
