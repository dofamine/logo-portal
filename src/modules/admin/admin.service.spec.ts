import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer } from '@nestjs/mail';
import { Test, type TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import { AdminService } from './admin.service.js';

describe('AdminService', () => {
  const findUnique = vi.fn();
  const email = 'invitee@example.test';
  let module: TestingModule;
  let adminService: AdminService;

  beforeEach(async () => {
    findUnique.mockReset();
    module = await Test.createTestingModule({
      providers: [
        AdminService,
        {
          provide: PrismaService,
          useValue: { invitation: { findUnique } },
        },
        { provide: Mailer, useValue: { send: vi.fn() } },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            FRONTEND_URL: 'https://app.example.test/',
          }),
        },
      ],
    }).compile();

    adminService = module.get(AdminService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('returns an encoded link for an active invitation', async () => {
    findUnique.mockResolvedValue({ id: 'guest/1' });

    await expect(adminService.getInvitationLink(email)).resolves.toEqual({
      url: 'https://app.example.test/invite/guest%2F1',
    });
    expect(findUnique).toHaveBeenCalledExactlyOnceWith({
      where: { email, expiresAt: { gt: expect.any(Date) } },
      select: { id: true },
    });
  });

  it('rejects invitations that are missing or expired', async () => {
    findUnique.mockResolvedValue(null);

    await expect(adminService.getInvitationLink(email)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
