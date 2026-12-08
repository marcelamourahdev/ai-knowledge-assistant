import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DocumentStorageService } from './../src/modules/document-storage/document-storage.service';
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
  let documentStorage: DocumentStorageService;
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
    documentStorage = app.get(DocumentStorageService);
    await app.init();
  });

  afterEach(async () => {
    if (testEmails.length > 0) {
      const users = await prisma.user.findMany({
        where: { email: { in: testEmails } },
        select: { id: true },
      });
      await Promise.all(
        users.map((user) => documentStorage.deleteOwner(user.id)),
      );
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
    await request(app.getHttpServer()).get('/documents').expect(401);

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

  it('uploads, lists, and deletes documents only for their owner', async () => {
    const ownerEmail = `documents-${randomUUID()}@example.com`;
    const otherEmail = `other-${randomUUID()}@example.com`;
    testEmails.push(ownerEmail, otherEmail);

    const ownerRegistration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: ownerEmail, password: 'a-secure-test-password' })
      .expect(201);
    const owner = parseAuthResponse(ownerRegistration.body);
    const otherRegistration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: otherEmail, password: 'a-secure-test-password' })
      .expect(201);
    const other = parseAuthResponse(otherRegistration.body);

    const uploaded = await request(app.getHttpServer())
      .post('/documents')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .attach('file', Buffer.from('A document for its owner'), {
        filename: 'Política interna de férias.txt',
        contentType: 'text/plain',
      })
      .expect(201);
    const document = parseDocumentResponse(uploaded.body);
    expect(document.originalName).toBe('Política interna de férias.txt');
    expect(uploaded.body).not.toHaveProperty('ownerId');
    expect(uploaded.body).not.toHaveProperty('extractedText');

    const list = await request(app.getHttpServer())
      .get('/documents')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    const listBody = parseDocumentListResponse(list.body);
    expect(listBody.items).toHaveLength(1);
    expect(listBody.items[0].id).toBe(document.id);

    await request(app.getHttpServer())
      .get(`/documents/${document.id}`)
      .set('Authorization', `Bearer ${other.accessToken}`)
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/documents/${document.id}`)
      .set('Authorization', `Bearer ${other.accessToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/documents/${document.id}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(204);
    const emptyList = await request(app.getHttpServer())
      .get('/documents')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    expect(parseDocumentListResponse(emptyList.body).items).toHaveLength(0);
  });

  it('rejects invalid or missing document files', async () => {
    const email = `invalid-document-${randomUUID()}@example.com`;
    testEmails.push(email);
    const registration = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password: 'a-secure-test-password' })
      .expect(201);
    const { accessToken } = parseAuthResponse(registration.body);

    await request(app.getHttpServer())
      .post('/documents')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    await request(app.getHttpServer())
      .post('/documents')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', Buffer.from([0xff]), {
        filename: 'broken.txt',
        contentType: 'text/plain',
      })
      .expect(400);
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

function parseDocumentListResponse(value: unknown): {
  items: DocumentResponse[];
  limit: number;
  offset: number;
} {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('items' in value) ||
    !Array.isArray(value.items) ||
    !('limit' in value) ||
    typeof value.limit !== 'number' ||
    !('offset' in value) ||
    typeof value.offset !== 'number'
  ) {
    throw new Error('Invalid document list response');
  }

  return {
    items: value.items.map(parseDocumentResponse),
    limit: value.limit,
    offset: value.offset,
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

interface DocumentResponse {
  id: string;
  originalName: string;
  fileExtension: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  createdAt: string;
}

function parseDocumentResponse(value: unknown): DocumentResponse {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    !('originalName' in value) ||
    typeof value.originalName !== 'string' ||
    !('fileExtension' in value) ||
    typeof value.fileExtension !== 'string' ||
    !('mimeType' in value) ||
    typeof value.mimeType !== 'string' ||
    !('sizeBytes' in value) ||
    typeof value.sizeBytes !== 'number' ||
    !('status' in value) ||
    typeof value.status !== 'string' ||
    !('createdAt' in value) ||
    typeof value.createdAt !== 'string'
  ) {
    throw new Error('Invalid document response');
  }

  return {
    id: value.id,
    originalName: value.originalName,
    fileExtension: value.fileExtension,
    mimeType: value.mimeType,
    sizeBytes: value.sizeBytes,
    status: value.status,
    createdAt: value.createdAt,
  };
}
