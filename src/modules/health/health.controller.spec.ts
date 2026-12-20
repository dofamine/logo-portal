import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
// @ts-ignore
import type { App } from 'supertest/types';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import { AuthGuard } from '../../core/guards/auth/auth.guard.js';
import { RoleGuard } from '../../core/guards/role/role.guard.js';
import { AuthService } from '../../core/services/auth/auth.service.js';
import { HealthModule } from './health.module.js';

describe('GET /health', () => {
  const queryDatabase = vi.fn();
  const getSessionUser = vi.fn().mockResolvedValue(null);
  const prismaService = {
    $runCommandRaw: vi
      .fn()
      .mockRejectedValue(new Error('Use the mongodb provider')),
    $queryRawUnsafe: queryDatabase,
  };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [HealthModule],
      providers: [
        { provide: AuthService, useValue: { getSessionUser } },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RoleGuard },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaService)
      .compile();

    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  beforeEach(() => {
    queryDatabase.mockReset();
    getSessionUser.mockClear();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns 200 without authentication when the database responds', async () => {
    queryDatabase.mockResolvedValue([{ '?column?': 1 }]);

    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect('Cache-Control', /no-store/)
      .expect({
        status: 'ok',
        info: { database: { status: 'up' } },
        error: {},
        details: { database: { status: 'up' } },
      });

    expect(queryDatabase).toHaveBeenCalledWith('SELECT 1');
    expect(getSessionUser).not.toHaveBeenCalled();
  });

  it.each([
    [
      'rejects the query',
      () =>
        Promise.reject(
          Object.assign(new Error('Connection to internal-db failed'), {
            code: 'ECONNREFUSED',
          }),
        ),
    ],
    ['does not respond', () => new Promise<never>(() => {})],
  ])('returns a sanitized 503 when the database %s', async (_, query) => {
    queryDatabase.mockImplementation(query);

    await request(app.getHttpServer())
      .get('/health')
      .expect(503)
      .expect('Cache-Control', /no-store/)
      .expect({
        status: 'error',
        info: {},
        error: { database: { status: 'down' } },
        details: { database: { status: 'down' } },
      });

    expect(getSessionUser).not.toHaveBeenCalled();
  });
});
