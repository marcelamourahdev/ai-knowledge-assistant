import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../database/prisma.service';
import { DocumentsRepository } from './documents.repository';

describe('DocumentsRepository', () => {
  let repository: DocumentsRepository;
  let module: TestingModule;
  const prismaService = {
    knowledgeDocument: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    module = await Test.createTestingModule({
      providers: [
        DocumentsRepository,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();
    repository = module.get(DocumentsRepository);
  });

  afterEach(async () => {
    await module.close();
  });

  it('scopes detail queries to both document and owner identifiers', async () => {
    prismaService.knowledgeDocument.findFirst.mockResolvedValue(null);

    await repository.findByIdAndOwner(
      '90e87ff1-435f-4f4e-9ef5-2d995324a305',
      '4ae24af6-7615-45fb-8d35-c043ad800f54',
    );

    expect(prismaService.knowledgeDocument.findFirst).toHaveBeenCalledWith({
      where: {
        id: '90e87ff1-435f-4f4e-9ef5-2d995324a305',
        ownerId: '4ae24af6-7615-45fb-8d35-c043ad800f54',
      },
    });
  });

  it('scopes deletion to the authenticated owner', async () => {
    prismaService.knowledgeDocument.deleteMany.mockResolvedValue({ count: 0 });

    await expect(
      repository.deleteByIdAndOwner(
        '90e87ff1-435f-4f4e-9ef5-2d995324a305',
        '4ae24af6-7615-45fb-8d35-c043ad800f54',
      ),
    ).resolves.toBe(false);

    expect(prismaService.knowledgeDocument.deleteMany).toHaveBeenCalledWith({
      where: {
        id: '90e87ff1-435f-4f4e-9ef5-2d995324a305',
        ownerId: '4ae24af6-7615-45fb-8d35-c043ad800f54',
      },
    });
  });
});
