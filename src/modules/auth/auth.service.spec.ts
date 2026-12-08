import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersRepository } from '../users/users.repository';
import { DocumentStorageService } from '../document-storage/document-storage.service';
import { AuthService } from './auth.service';
import type { User } from '../users/user.entity';

jest.mock('argon2', () => ({
  argon2id: 2,
  hash: jest.fn(),
  verify: jest.fn(),
}));

describe('AuthService', () => {
  let authService: AuthService;
  let usersRepository: {
    findByEmail: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    deleteById: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock };
  let documentStorageService: { deleteOwner: jest.Mock };
  const user: User = {
    id: '90e87ff1-435f-4f4e-9ef5-2d995324a305',
    email: 'person@example.com',
    passwordHash: 'stored-hash',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    usersRepository = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      deleteById: jest.fn(),
    };
    jwtService = { signAsync: jest.fn() };
    documentStorageService = { deleteOwner: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersRepository, useValue: usersRepository },
        { provide: JwtService, useValue: jwtService },
        { provide: DocumentStorageService, useValue: documentStorageService },
      ],
    }).compile();

    authService = module.get(AuthService);
  });

  it('normalizes email, hashes the password, and returns a public user', async () => {
    usersRepository.findByEmail.mockResolvedValue(null);
    usersRepository.create.mockResolvedValue(user);
    jest.mocked(argon2.hash).mockResolvedValue('stored-hash');
    jwtService.signAsync.mockResolvedValue('signed-token');

    const result = await authService.register(
      ' Person@Example.com ',
      'long-password',
    );

    expect(usersRepository.create).toHaveBeenCalledWith(
      'person@example.com',
      'stored-hash',
    );
    expect(argon2.hash).toHaveBeenCalledWith('long-password', {
      type: argon2.argon2id,
    });
    expect(result).toEqual({
      accessToken: 'signed-token',
      user: {
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate email before hashing a password', async () => {
    usersRepository.findByEmail.mockResolvedValue(user);

    await expect(
      authService.register(user.email, 'long-password'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(argon2.hash).not.toHaveBeenCalled();
  });

  it('returns the same unauthorized error for an unknown email', async () => {
    usersRepository.findByEmail.mockResolvedValue(null);

    await expect(
      authService.login(user.email, 'incorrect-password'),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    expect(argon2.verify).not.toHaveBeenCalled();
  });

  it('rejects a password that does not match the stored hash', async () => {
    usersRepository.findByEmail.mockResolvedValue(user);
    jest.mocked(argon2.verify).mockResolvedValue(false);

    await expect(
      authService.login(user.email, 'incorrect-password'),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('deletes the account only after verifying the current password', async () => {
    usersRepository.findById.mockResolvedValue(user);
    usersRepository.deleteById.mockResolvedValue(true);
    jest.mocked(argon2.verify).mockResolvedValue(true);

    await expect(
      authService.deleteAccount(user.id, 'current-password'),
    ).resolves.toBeUndefined();

    expect(usersRepository.deleteById).toHaveBeenCalledWith(user.id);
    expect(documentStorageService.deleteOwner).toHaveBeenCalledWith(user.id);
  });

  it('does not delete the account when the current password is incorrect', async () => {
    usersRepository.findById.mockResolvedValue(user);
    jest.mocked(argon2.verify).mockResolvedValue(false);

    await expect(
      authService.deleteAccount(user.id, 'incorrect-password'),
    ).rejects.toThrow(new UnauthorizedException('Invalid current password'));

    expect(usersRepository.deleteById).not.toHaveBeenCalled();
  });
});
