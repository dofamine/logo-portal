import {
  Injectable,
  UnsupportedMediaTypeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { buffer } from 'node:stream/consumers';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import type { Patient, PatientContact } from '../../../generated/prisma/client.js';
import type { TSessionUser } from '../../../shared/types/session-user.js';
import { TemplateDocumentService } from '../../template-document/template-document.service.js';
import {
  contactFields,
  patientFields,
  staffFields,
} from '../../template-document/template-variable.catalog.js';
import { patientContactListSelection } from '../contacts/patient-contact.service.js';
import { patientQuery } from '../patient-query.js';

interface IGeneratedPatientDocument {
  fileName: string;
  content: Buffer;
}

export const DOCX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const documentDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Rome',
});

@Injectable()
export class PatientTemplateDocumentService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly templateDocumentService: TemplateDocumentService,
  ) {}

  async generatePatientDocument(
    patientId: string,
    templateId: string,
    staff: TSessionUser,
  ): Promise<IGeneratedPatientDocument> {
    const patient = await patientQuery(
      this.prismaService.patient.findUniqueOrThrow({
        where: { id: patientId },
        include: patientContactListSelection,
      }),
      'Patient',
    );
    const template =
      await this.templateDocumentService.getTemplateDocumentContent(templateId);
    if (template.contentType !== DOCX_CONTENT_TYPE) {
      template.stream.destroy();
      throw new UnsupportedMediaTypeException('Choose a DOCX template.');
    }

    const data = this.getTemplateData(patient, staff);
    const source = await buffer(template.stream);
    return {
      fileName: template.originalFileName,
      content: this.renderTemplateDocument(source, data),
    };
  }

  private renderTemplateDocument(
    source: Buffer,
    data: Record<string, unknown>,
  ): Buffer {
    try {
      const document = new Docxtemplater(new PizZip(source), {
        delimiters: { start: '{{', end: '}}' },
        paragraphLoop: true,
        linebreaks: true,
        errorLogging: false,
        nullGetter: () => '',
        parser: (tag) => {
          const path = tag.trim().split('.');
          return {
            get: (scope: unknown, context): unknown =>
              context.meta.part.module === 'rawxml'
                ? ''
                : this.getTemplateValue(scope, path),
          };
        },
      });
      document.render(data);
      return document.toBuffer();
    } catch {
      throw new UnprocessableEntityException(
        'Could not generate the document. Check the template and its placeholders.',
      );
    }
  }

  private getTemplateData(
    patient: Patient & { contacts: PatientContact[] },
    staff: TSessionUser,
  ): Record<string, unknown> {
    const contacts = patient.contacts.map((contact) =>
      this.getTemplateFields(contact, contactFields),
    );
    return {
      patient: {
        ...this.getTemplateFields(patient, patientFields),
        contacts: contacts.map((contact) => ({ ...contact, contact })),
      },
      contact: contacts[0],
      staff: this.getTemplateFields(staff, staffFields),
      now: documentDateFormatter.format(new Date()),
    };
  }

  private getTemplateFields<T extends object>(
    record: T,
    fields: Partial<Record<keyof T, string>>,
  ): Record<string, string> {
    return Object.fromEntries(
      Object.keys(fields).map((field) => {
        const value = record[field as keyof T];
        const text =
          value instanceof Date
            ? value.toISOString().slice(0, 10)
            : String(value ?? '');
        return [field, text];
      }),
    );
  }

  private getTemplateValue(scope: unknown, path: string[]): unknown {
    let value = scope;
    for (const key of path) {
      if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) {
        return undefined;
      }
      value = (value as Record<string, unknown>)[key];
    }
    return value;
  }
}
