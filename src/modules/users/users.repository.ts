import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmailAlreadyRegisteredError } from './email-already-registered.error';
import type { User as PrismaUser } from '../../generated/prisma/client';
import type { User } from './user.entity';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    return user ? toDomainUser(user) : null;
  }

  async findById(id: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? toDomainUser(user) : null;
  }

  async create(email: string, passwordHash: string): Promise<User> {
    try {
      const user = await this.prisma.user.create({
        data: { email, passwordHash },
      });
      return toDomainUser(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  async deleteById(id: string): Promise<boolean> {
    const result = await this.prisma.user.deleteMany({ where: { id } });
    return result.count === 1;
  }
}

function toDomainUser(user: PrismaUser): User {
  return {
    id: user.id,
    email: user.email,
    passwordHash: user.passwordHash,
    createdAt: user.createdAt,
  };
}
