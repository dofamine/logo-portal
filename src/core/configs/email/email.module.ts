import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  FileMailTransport,
  FileTemplateEngine,
  MailModule,
  type MailModuleOptions,
  SesTransport,
} from '@nestjs/mail';
import { join } from 'node:path';

function createMailOptions(configService: ConfigService): MailModuleOptions {
  const mailTransport = configService.get<string>('MAIL_TRANSPORT') || 'file';
  const templates = new FileTemplateEngine({
    dir: join(import.meta.dirname, '../../../mail/templates'),
    layout: 'layout',
    cache: configService.get<string>('NODE_ENV') === 'production',
  });

  if (mailTransport === 'file') {
    return {
      templates,
      transport: new FileMailTransport({
        directory: join(process.cwd(), 'var', 'mail'),
      }),
      from: 'forRoot <logo-system@gmail.com>',
    };
  }

  if (mailTransport !== 'ses') {
    throw new Error('MAIL_TRANSPORT must be "file" or "ses"');
  }

  const from = configService.get<string>('MAIL_FROM')?.trim();
  if (!from) {
    throw new Error('MAIL_FROM is required when MAIL_TRANSPORT=ses');
  }

  return { templates, transport: createSesTransport(configService), from };
}

function createSesTransport(configService: ConfigService): SesTransport {
  const region =
    configService.get<string>('SES_REGION')?.trim() ||
    configService.get<string>('AWS_REGION')?.trim();
  if (!region) {
    throw new Error('Set SES_REGION or AWS_REGION when MAIL_TRANSPORT=ses');
  }

  const profile =
    configService.get<string>('SES_AWS_PROFILE')?.trim() || undefined;
  return new SesTransport({
    region,
    credentials: defaultProvider({ profile }),
  });
}

@Global()
@Module({
  imports: [
    MailModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: createMailOptions,
    }),
  ],
  exports: [MailModule],
})
export class EmailModule {}
