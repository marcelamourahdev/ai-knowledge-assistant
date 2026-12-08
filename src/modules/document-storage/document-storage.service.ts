import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export type DocumentFileExtension = 'pdf' | 'txt';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class DocumentStorageService {
  private readonly rootPath: string;

  constructor(configService: ConfigService) {
    this.rootPath = resolve(
      configService.getOrThrow<string>('DOCUMENT_STORAGE_PATH'),
    );
  }

  async saveDocument(
    ownerId: string,
    documentId: string,
    extension: DocumentFileExtension,
    content: Buffer,
  ): Promise<void> {
    const filePath = this.getFilePath(ownerId, documentId, extension);
    await mkdir(dirname(filePath), { recursive: true, mode: 0o700 });
    await writeFile(filePath, content, { flag: 'wx', mode: 0o600 });
  }

  async deleteDocument(
    ownerId: string,
    documentId: string,
    extension: DocumentFileExtension,
  ): Promise<void> {
    await rm(this.getFilePath(ownerId, documentId, extension), {
      force: true,
    });
  }

  async deleteOwner(ownerId: string): Promise<void> {
    assertUuid(ownerId);
    await rm(resolve(this.rootPath, ownerId), {
      recursive: true,
      force: true,
    });
  }

  private getFilePath(
    ownerId: string,
    documentId: string,
    extension: DocumentFileExtension,
  ): string {
    assertUuid(ownerId);
    assertUuid(documentId);
    return resolve(this.rootPath, ownerId, `${documentId}.${extension}`);
  }
}

function assertUuid(value: string): void {
  if (!UUID_PATTERN.test(value)) {
    throw new Error('Storage identifiers must be valid UUIDs');
  }
}
