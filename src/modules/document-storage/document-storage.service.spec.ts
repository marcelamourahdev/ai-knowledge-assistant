import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DocumentStorageService } from './document-storage.service';

describe('DocumentStorageService', () => {
  let service: DocumentStorageService;
  let module: TestingModule;
  let rootPath: string;

  beforeEach(async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'ai-knowledge-documents-'));
    module = await Test.createTestingModule({
      providers: [
        DocumentStorageService,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn().mockReturnValue(rootPath),
          },
        },
      ],
    }).compile();
    service = module.get(DocumentStorageService);
  });

  afterEach(async () => {
    await module.close();
    await rm(rootPath, { recursive: true, force: true });
  });

  it('stores documents with restrictive file permissions and deletes owner files', async () => {
    const ownerId = '4ae24af6-7615-45fb-8d35-c043ad800f54';
    const documentId = '90e87ff1-435f-4f4e-9ef5-2d995324a305';
    const content = Buffer.from('private document');

    await service.saveDocument(ownerId, documentId, 'txt', content);

    const documentPath = join(rootPath, ownerId, `${documentId}.txt`);
    await expect(readFile(documentPath)).resolves.toEqual(content);
    const fileStats = await stat(documentPath);
    expect(fileStats.mode & 0o777).toBe(0o600);

    await service.deleteOwner(ownerId);
    await expect(readFile(documentPath)).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('rejects identifiers that could escape the storage root', async () => {
    await expect(service.deleteOwner('../outside')).rejects.toThrow(
      'Storage identifiers must be valid UUIDs',
    );
  });
});
