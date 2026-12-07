import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmailAlreadyRegisteredError } from './email-already-registered.error';
import { UsersRepository } from './users.repository';

describe('UsersRepository', () => {
  let usersRepository: UsersRepository;
  const prismaService = {
    user: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersRepository,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    usersRepository = module.get(UsersRepository);
  });

  it('translates a unique constraint error into a domain error', async () => {
    prismaService.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.10.1',
      }),
    );

    await expect(
      usersRepository.create('person@example.com', 'password-hash'),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
  });
});
