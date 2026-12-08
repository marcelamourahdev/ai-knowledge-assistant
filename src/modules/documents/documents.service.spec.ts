import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Readable } from 'node:stream';
import { DocumentsRepository } from './documents.repository';
import { DocumentsService } from './documents.service';
import type { DocumentRecord } from './document.entity';
import { DocumentStorageService } from '../document-storage/document-storage.service';

describe('DocumentsService', () => {
  let service: DocumentsService;
  let module: TestingModule;
  const documentsRepository = {
    create: jest.fn(),
    findAllByOwner: jest.fn(),
    findByIdAndOwner: jest.fn(),
    deleteByIdAndOwner: jest.fn(),
  };
  const documentStorageService = {
    saveDocument: jest.fn(),
    deleteDocument: jest.fn(),
  };
  const document: DocumentRecord = {
    id: '90e87ff1-435f-4f4e-9ef5-2d995324a305',
    ownerId: '4ae24af6-7615-45fb-8d35-c043ad800f54',
    originalName: 'notes.txt',
    fileExtension: 'txt',
    mimeType: 'text/plain',
    sizeBytes: 16,
    status: 'EXTRACTED',
    createdAt: new Date('2026-12-08T12:00:00.000Z'),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    module = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: DocumentsRepository, useValue: documentsRepository },
        {
          provide: DocumentStorageService,
          useValue: documentStorageService,
        },
      ],
    }).compile();
    service = module.get(DocumentsService);
    documentStorageService.saveDocument.mockResolvedValue(undefined);
    documentStorageService.deleteDocument.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    await module.close();
  });

  it('stores validated text and metadata for the authenticated owner', async () => {
    documentsRepository.create.mockResolvedValue(document);

    await expect(
      service.upload(
        document.ownerId,
        createFile('../notes.txt', Buffer.from('document content')),
      ),
    ).resolves.toEqual(document);

    expect(documentsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: document.ownerId,
        originalName: 'notes.txt',
        fileExtension: 'txt',
        extractedText: 'document content',
      }),
    );
    expect(documentStorageService.saveDocument).toHaveBeenCalledWith(
      document.ownerId,
      expect.any(String),
      'txt',
      Buffer.from('document content'),
    );
  });

  it('removes the stored original if metadata persistence fails', async () => {
    documentsRepository.create.mockRejectedValue(new Error('database failure'));

    await expect(
      service.upload(
        document.ownerId,
        createFile('notes.txt', Buffer.from('document content')),
      ),
    ).rejects.toThrow('database failure');

    expect(documentStorageService.deleteDocument).toHaveBeenCalledWith(
      document.ownerId,
      expect.any(String),
      'txt',
    );
  });

  it('does not access another owner document when it is not found', async () => {
    documentsRepository.findByIdAndOwner.mockResolvedValue(null);

    await expect(
      service.delete(document.ownerId, document.id),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(documentsRepository.findByIdAndOwner).toHaveBeenCalledWith(
      document.id,
      document.ownerId,
    );
    expect(documentStorageService.deleteDocument).not.toHaveBeenCalled();
    expect(documentsRepository.deleteByIdAndOwner).not.toHaveBeenCalled();
  });

  it('deletes only a document owned by the authenticated user', async () => {
    documentsRepository.findByIdAndOwner.mockResolvedValue(document);
    documentsRepository.deleteByIdAndOwner.mockResolvedValue(true);

    await expect(
      service.delete(document.ownerId, document.id),
    ).resolves.toBeUndefined();

    expect(documentStorageService.deleteDocument).toHaveBeenCalledWith(
      document.ownerId,
      document.id,
      document.fileExtension,
    );
    expect(documentsRepository.deleteByIdAndOwner).toHaveBeenCalledWith(
      document.id,
      document.ownerId,
    );
  });
});

function createFile(originalname: string, buffer: Buffer): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname,
    encoding: '7bit',
    mimetype: 'text/plain',
    size: buffer.length,
    destination: '',
    filename: '',
    path: '',
    buffer,
    stream: Readable.from(buffer),
  };
}
