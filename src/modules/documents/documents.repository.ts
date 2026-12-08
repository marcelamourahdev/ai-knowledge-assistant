import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { CreateDocument, DocumentRecord } from './document.entity';

@Injectable()
export class DocumentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(document: CreateDocument): Promise<DocumentRecord> {
    const created = await this.prisma.knowledgeDocument.create({
      data: {
        ...document,
        status: 'EXTRACTED',
      },
    });
    return toDocumentRecord(created);
  }

  async findAllByOwner(
    ownerId: string,
    limit: number,
    offset: number,
  ): Promise<DocumentRecord[]> {
    const documents = await this.prisma.knowledgeDocument.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
    return documents.map(toDocumentRecord);
  }

  async findByIdAndOwner(
    id: string,
    ownerId: string,
  ): Promise<DocumentRecord | null> {
    const document = await this.prisma.knowledgeDocument.findFirst({
      where: { id, ownerId },
    });
    return document ? toDocumentRecord(document) : null;
  }

  async deleteByIdAndOwner(id: string, ownerId: string): Promise<boolean> {
    const result = await this.prisma.knowledgeDocument.deleteMany({
      where: { id, ownerId },
    });
    return result.count === 1;
  }
}

function toDocumentRecord(document: {
  id: string;
  ownerId: string;
  originalName: string;
  fileExtension: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  createdAt: Date;
}): DocumentRecord {
  if (document.fileExtension !== 'pdf' && document.fileExtension !== 'txt') {
    throw new Error('Unsupported document extension stored in database');
  }
  if (document.status !== 'EXTRACTED') {
    throw new Error('Unsupported document status stored in database');
  }

  return {
    id: document.id,
    ownerId: document.ownerId,
    originalName: document.originalName,
    fileExtension: document.fileExtension,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes,
    status: document.status,
    createdAt: document.createdAt,
  };
}
