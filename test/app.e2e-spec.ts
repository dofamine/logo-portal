import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/core/configs/prisma/prisma.service.js';
import { AuthService } from '../src/core/services/auth/auth.service.js';
import { CalendarAlertService } from '../src/modules/calendar/alerts/calendar-alert.service.js';

describe('Application routes', () => {
  const getSessionUser = vi.fn();
  const getAlerts = vi.fn<CalendarAlertService['getAlerts']>();
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          FRONTEND_URL: 'https://app.example.test',
          MAIL_TRANSPORT: 'file',
        }),
      )
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(AuthService)
      .useValue({ getSessionUser })
      .overrideProvider(CalendarAlertService)
      .useValue({ getAlerts })
      .compile();

    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  beforeEach(() => {
    getSessionUser.mockReset().mockResolvedValue(null);
    getAlerts.mockReset();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('requires a session to access the root route', async () => {
    await request(app.getHttpServer()).get('/').expect(401);
  });

  it('returns the welcome response for an authenticated request', async () => {
    getSessionUser.mockResolvedValue({ id: 'user-1' });

    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect({ msg: 'Hello World!' });
  });

  it('does not fetch calendar alerts without a session', async () => {
    await request(app.getHttpServer()).get('/api/calendar/alerts').expect(401);

    expect(getAlerts).not.toHaveBeenCalled();
  });

  it('returns uncached alerts for the signed-in user', async () => {
    const alert = {
      id: 'reminder-1',
      type: 'reminder',
      title: 'Calendar entry',
      start: new Date('2027-01-01T10:00:00Z'),
      allDay: false,
    } as const;
    getSessionUser.mockResolvedValue({ id: 'user-1' });
    getAlerts.mockResolvedValue([alert]);

    await request(app.getHttpServer())
      .get('/api/calendar/alerts')
      .query({ userId: 'other-user' })
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect([{ ...alert, start: alert.start.toISOString() }]);

    expect(getAlerts).toHaveBeenCalledExactlyOnceWith('user-1');
  });
});
