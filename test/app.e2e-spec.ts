import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/modules/database/prisma.service';

interface PublicUserResponse {
  id: string;
  email: string;
  createdAt: string;
}

interface AuthResponse {
  accessToken: string;
  user: PublicUserResponse;
}

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const testEmails: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    prisma = app.get(PrismaService);
    await app.init();
  });

  afterEach(async () => {
    if (testEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: testEmails } },
      });
      testEmails.length = 0;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('AI Knowledge Assistant API');
  });

  it('registers a user, issues a token, and returns the authenticated user', async () => {
    const email = `test-${randomUUID()}@example.com`;
    testEmails.push(email);

    const registration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: ` ${email.toUpperCase()} `,
        password: 'a-secure-test-password',
      })
      .expect(201);
    const registrationBody = parseAuthResponse(registration.body);

    expect(registrationBody.user.email).toBe(email);
    expect(registrationBody.accessToken).toEqual(expect.any(String));

    const currentUser = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${registrationBody.accessToken}`)
      .expect(200);
    const currentUserBody = parsePublicUser(currentUser.body);
    expect(currentUserBody.id).toBe(registrationBody.user.id);
    expect(currentUserBody.email).toBe(email);

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'a-secure-test-password' })
      .expect(200);
    expect(parseAuthResponse(login.body).user.id).toBe(
      registrationBody.user.id,
    );
  });

  it('rejects duplicate registrations and invalid credentials', async () => {
    const email = `test-${randomUUID()}@example.com`;
    testEmails.push(email);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password: 'a-secure-test-password' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password: 'a-secure-test-password' })
      .expect(409);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'incorrect-password' })
      .expect(401);
  });

  it('protects the current-user endpoint and validates registration input', async () => {
    const invalidEmail = `invalid-${randomUUID()}`;
    testEmails.push(invalidEmail);

    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer())
      .delete('/auth/me')
      .send({ currentPassword: 'a-secure-test-password' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: invalidEmail, password: 'short' })
      .expect(400);
  });

  it('permanently deletes the account after password confirmation', async () => {
    const email = `delete-${randomUUID()}@example.com`;
    const password = 'a-secure-test-password';
    testEmails.push(email);

    const registration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password })
      .expect(201);
    const { accessToken } = parseAuthResponse(registration.body);

    await request(app.getHttpServer())
      .delete('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'incorrect-password' })
      .expect(401);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .delete('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: password })
      .expect(204);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(401);
  });
});

function parseAuthResponse(value: unknown): AuthResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('accessToken' in value) ||
    typeof value.accessToken !== 'string' ||
    !('user' in value)
  ) {
    throw new Error('Invalid authentication response');
  }

  return {
    accessToken: value.accessToken,
    user: parsePublicUser(value.user),
  };
}

function parsePublicUser(value: unknown): PublicUserResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    !('email' in value) ||
    typeof value.email !== 'string' ||
    !('createdAt' in value) ||
    typeof value.createdAt !== 'string' ||
    'passwordHash' in value
  ) {
    throw new Error('Invalid public user response');
  }

  return {
    id: value.id,
    email: value.email,
    createdAt: value.createdAt,
  };
}
