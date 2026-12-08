import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersRepository } from '../users/users.repository';
import { DocumentStorageService } from '../document-storage/document-storage.service';
import { EmailAlreadyRegisteredError } from '../users/email-already-registered.error';
import type { AuthenticatedUser, AuthResponse, PublicUser } from './auth-user';
import type { User } from '../users/user.entity';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly jwtService: JwtService,
    private readonly documentStorageService: DocumentStorageService,
  ) {}

  async register(email: string, password: string): Promise<AuthResponse> {
    const normalizedEmail = normalizeEmail(email);
    const existingUser =
      await this.usersRepository.findByEmail(normalizedEmail);
    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    let user: User;
    try {
      user = await this.usersRepository.create(normalizedEmail, passwordHash);
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }

    return this.createAuthResponse(user);
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await this.usersRepository.findByEmail(normalizeEmail(email));
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createAuthResponse(user);
  }

  getCurrentUser(user: AuthenticatedUser): PublicUser {
    return {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
    };
  }

  async deleteAccount(id: string, currentPassword: string): Promise<void> {
    const user = await this.usersRepository.findById(id);
    if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException('Invalid current password');
    }

    const deleted = await this.usersRepository.deleteById(id);
    if (!deleted) {
      throw new UnauthorizedException('Account no longer exists');
    }

    await this.documentStorageService.deleteOwner(id);
  }

  private async createAuthResponse(user: User): Promise<AuthResponse> {
    const accessToken = await this.jwtService.signAsync({ sub: user.id });
    return {
      accessToken,
      user: toPublicUser(user),
    };
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
  };
}
