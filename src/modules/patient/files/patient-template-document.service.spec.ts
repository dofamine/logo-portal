import { Readable } from 'node:stream';
import PizZip from 'pizzip';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import type { TSessionUser } from '../../../shared/types/session-user.js';
import type { TemplateDocumentService } from '../../template-document/template-document.service.js';
import {
  DOCX_CONTENT_TYPE,
  PatientTemplateDocumentService,
} from './patient-template-document.service.js';

function createTemplate(): Buffer {
  const zip = new PizZip();
  zip.file(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
  );
  zip.file(
    '_rels/.rels',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
  );
  zip.file(
    'word/document.xml',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      '<w:p><w:r><w:t>Patient: {{ patient.name }} ({{ patient.birthday }})</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>Staff: {{ staff.name }}</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>Date: {{ now }}</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>First: {{ contact.name }}</w:t></w:r></w:p>' +
      '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Name</w:t></w:r></w:p></w:tc>' +
      '<w:tc><w:p><w:r><w:t>Phone</w:t></w:r></w:p></w:tc></w:tr>' +
      '<w:tr><w:tc><w:p><w:r><w:t>{{#patient.contacts}}{{ contact.name }}</w:t></w:r></w:p></w:tc>' +
      '<w:tc><w:p><w:r><w:t>[{{ contact.phoneNumber }}]{{/patient.contacts}}</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
      '</w:body></w:document>',
  );
  return zip.generate({ type: 'nodebuffer' });
}

async function getGeneratedXml(
  contacts: { name: string; phoneNumber: string | null }[],
): Promise<string> {
  const prismaService = {
    patient: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        name: 'Maria',
        birthday: new Date('2001-02-03'),
        contacts,
      }),
    },
  } as unknown as PrismaService;
  const templateDocumentService = {
    getTemplateDocumentContent: vi.fn().mockResolvedValue({
      originalFileName: 'contacts.docx',
      contentType: DOCX_CONTENT_TYPE,
      stream: Readable.from([createTemplate()]),
    }),
  } as unknown as TemplateDocumentService;
  const service = new PatientTemplateDocumentService(
    prismaService,
    templateDocumentService,
  );
  const document = await service.generatePatientDocument(
    'patient',
    'template',
    {
      name: 'Elena',
    } as TSessionUser,
  );
  return new PizZip(document.content).file('word/document.xml')!.asText();
}

describe('PatientTemplateDocumentService', () => {
  it('uses the first contact outside the loop and the current contact in each table row', async () => {
    const xml = await getGeneratedXml([
      { name: 'Luca', phoneNumber: '123' },
      { name: 'Anna & Co', phoneNumber: null },
    ]);

    expect(xml).toContain('Patient: Maria (2001-02-03)');
    expect(xml).toContain('Staff: Elena');
    expect(xml).toContain('First: Luca');
    const rows = xml.match(/<w:tr>.*?<\/w:tr>/g);
    expect(rows).toHaveLength(3);
    expect(rows?.[1]).toContain('Luca');
    expect(rows?.[1]).toContain('[123]');
    expect(rows?.[2]).toContain('Anna &amp; Co');
    expect(rows?.[2]).toContain('[]');
  });

  it('leaves scalar contact fields blank and omits the repeating row when there are no contacts', async () => {
    const xml = await getGeneratedXml([]);

    expect(xml).toContain('First: </w:t>');
    expect(xml.match(/<w:tr>/g)).toHaveLength(1);
    expect(xml).not.toContain('{{');
  });

  it('formats the generation date using the calendar day in Rome', async () => {
    vi.setSystemTime(new Date('2026-07-04T22:30:00Z'));
    try {
      expect(await getGeneratedXml([])).toContain('Date: 05/07/2026');
    } finally {
      vi.useRealTimers();
    }
  });
});
