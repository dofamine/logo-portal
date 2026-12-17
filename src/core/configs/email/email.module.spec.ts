import { FileMailTransport, Mailer, MailTransport } from '@nestjs/mail';
import { Test, type TestingModule } from '@nestjs/testing';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { ForgotPasswordMail } from '../../../shared/notifications/forgot-password.mail.js';
import { InvitationMail } from '../../../shared/notifications/invitation.mail.js';
import { EmailModule } from './email.module.js';

const sender = 'portal@example.invalid';
const recipient = 'recipient@example.invalid';
let emailModule: TestingModule | undefined;

async function createEmailModule(
  settings: Record<string, string> = {},
): Promise<TestingModule> {
  for (const key of [
    'MAIL_TRANSPORT',
    'MAIL_FROM',
    'SES_REGION',
    'SES_AWS_PROFILE',
    'AWS_REGION',
  ]) {
    vi.stubEnv(key, settings[key]);
  }
  emailModule = await Test.createTestingModule({
    imports: [EmailModule],
    providers: [InvitationMail, ForgotPasswordMail],
  }).compile();
  return emailModule;
}

afterEach(async () => {
  await emailModule?.close();
  emailModule = undefined;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('uses the file transport by default', async () => {
  const module = await createEmailModule();
  expect(module.get(MailTransport)).toBeInstanceOf(FileMailTransport);
});

it.each([
  [{ MAIL_TRANSPORT: 'smtp' }, 'MAIL_TRANSPORT must be "file" or "ses"'],
  [{ MAIL_TRANSPORT: 'ses' }, 'MAIL_FROM is required'],
  [
    { MAIL_TRANSPORT: 'ses', MAIL_FROM: sender },
    'Set SES_REGION or AWS_REGION',
  ],
])('rejects invalid mail settings %j', async (settings, message) => {
  await expect(createEmailModule(settings)).rejects.toThrow(message);
});

it('signs with the SES profile when the application uses another AWS profile', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'portal-ses-profiles-'));
  try {
    const credentialsFile = join(directory, 'credentials');
    await writeFile(
      credentialsFile,
      '[storage-profile]\naws_access_key_id=storage-key\naws_secret_access_key=storage-secret\n' +
        '[mail-profile]\naws_access_key_id=mail-key\naws_secret_access_key=mail-secret\n',
    );
    vi.stubEnv('AWS_CONFIG_FILE', join(directory, 'config'));
    vi.stubEnv('AWS_SHARED_CREDENTIALS_FILE', credentialsFile);
    vi.stubEnv('AWS_PROFILE', 'storage-profile');
    vi.stubEnv('AWS_ACCESS_KEY_ID', undefined);
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', undefined);
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      Response.json({ MessageId: 'ses-message-id' }),
    );
    vi.stubGlobal('fetch', fetch);

    const module = await createEmailModule({
      MAIL_TRANSPORT: 'ses',
      MAIL_FROM: sender,
      SES_REGION: 'eu-north-1',
      SES_AWS_PROFILE: 'mail-profile',
    });
    await module
      .get(Mailer)
      .send({ to: recipient, subject: 'Test', text: 'Test' });

    expect(fetch).toHaveBeenCalledTimes(1);
    const headers = new Headers(fetch.mock.calls[0][1]?.headers);
    expect(headers.get('authorization')).toContain('Credential=mail-key/');
    expect(process.env.AWS_PROFILE).toBe('storage-profile');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([
  ['eu-north-1', 'eu-north-1'],
  ['', 'eu-west-1'],
])(
  'sends both notification templates through SES_REGION=%j',
  async (region, expectedRegion) => {
    vi.stubEnv('AWS_PROFILE', undefined);
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'test-access-key');
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'test-secret-key');
    vi.stubEnv('AWS_SESSION_TOKEN', 'test-session-token');
    const fetch = vi.fn<typeof globalThis.fetch>(async () =>
      Response.json({ MessageId: 'ses-message-id' }),
    );
    vi.stubGlobal('fetch', fetch);

    const module = await createEmailModule({
      MAIL_TRANSPORT: 'ses',
      MAIL_FROM: `Portal <${sender}>`,
      SES_REGION: region,
      AWS_REGION: 'eu-west-1',
    });
    const mailer = module.get(Mailer);
    const invitationUrl = 'https://portal.example.invalid/invite/test';
    const resetUrl = 'https://portal.example.invalid/reset-password?token=test';
    const invitation = await mailer.send(InvitationMail, {
      to: recipient,
      data: { invitationUrl },
    });
    const passwordReset = await mailer.send(ForgotPasswordMail, {
      to: recipient,
      data: { resetUrl, userName: 'Test' },
    });

    expect(invitation.providerMessageId).toBe('ses-message-id');
    expect(passwordReset.providerMessageId).toBe('ses-message-id');
    expect(fetch).toHaveBeenCalledTimes(2);
    expectSesRequest(fetch.mock.calls[0], expectedRegion, invitationUrl);
    expectSesRequest(fetch.mock.calls[1], expectedRegion, resetUrl);
  },
);

function expectSesRequest(
  [url, options]: Parameters<typeof globalThis.fetch>,
  region: string,
  link: string,
): void {
  expect(url).toBe(
    `https://email.${region}.amazonaws.com/v2/email/outbound-emails`,
  );
  expect(options?.method).toBe('POST');
  const headers = new Headers(options?.headers);
  expect(headers.get('authorization')).toContain(`/${region}/ses/aws4_request`);
  expect(headers.get('x-amz-security-token')).toBe('test-session-token');

  const payload = JSON.parse(String(options?.body));
  expect(payload).toMatchObject({
    FromEmailAddress: sender,
    Destination: { ToAddresses: [recipient] },
  });
  const mime = Buffer.from(payload.Content.Raw.Data, 'base64')
    .toString()
    .replace(/=\r?\n/g, '')
    .replaceAll('=3D', '=');
  expect(mime).toContain(`From: Portal <${sender}>`);
  expect(mime).toContain(link);
}
