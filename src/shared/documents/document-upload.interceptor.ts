import {
  BadRequestException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { fileTypeFromFile } from 'file-type';
import { tmpdir } from 'node:os';
import { extname } from 'node:path';
import { rm } from 'node:fs/promises';

const DOCUMENT_UPLOAD_LIMIT_BYTES = 50 * 1024 * 1024;
const documentUploadOptions = {
  dest: tmpdir(),
  limits: { fileSize: DOCUMENT_UPLOAD_LIMIT_BYTES, files: 1, fields: 0 },
};

export const DocumentUploadInterceptor = createDocumentUploadInterceptor(0);

export interface IUploadedDocument {
  path: string;
  originalname: string;
  size: number;
}

export function displayName(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim().length > 1024 ||
    // eslint-disable-next-line no-control-regex -- reject control characters in download names
    /[\x00-\x1f\x7f/\\]/u.test(value)
  ) {
    throw new BadRequestException(
      'Expected a file name of 1 to 1024 characters without path separators or control characters',
    );
  }
  return value.trim();
}

async function getDocumentType(
  file: IUploadedDocument,
  allowPdf: boolean,
): Promise<string> {
  const ext = extname(file.originalname).toLowerCase();
  const type = await fileTypeFromFile(file.path).catch(() => {});
  if (
    (allowPdf && ext === '.pdf' && type?.ext === 'pdf') ||
    (ext === '.docx' && type?.ext === 'docx')
  )
    return type.mime;
  throw new UnsupportedMediaTypeException(
    allowPdf ? 'Expected a PDF or DOCX document' : 'Expected a DOCX document',
  );
}

export function createDocumentUploadInterceptor(
  fields: number,
  defParamCharset?: string,
): ReturnType<typeof FileInterceptor> {
  return FileInterceptor('file', {
    ...documentUploadOptions,
    defParamCharset,
    limits: { ...documentUploadOptions.limits, fields },
  });
}

export async function withValidatedDocumentUpload<T>(
  file: IUploadedDocument | undefined,
  save: (
    document: IUploadedDocument,
    name: string,
    contentType: string,
  ) => Promise<T>,
  { allowPdf = true } = {},
): Promise<T> {
  if (!file) {
    throw new BadRequestException('Expected a multipart file field named file');
  }

  try {
    const name = displayName(file.originalname);
    const contentType = await getDocumentType(file, allowPdf);
    return await save(file, name, contentType);
  } finally {
    await rm(file.path, { force: true });
  }
}
