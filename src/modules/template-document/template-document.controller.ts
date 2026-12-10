import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../core/decorators/roles.decorator.js';
import { SessionUser } from '../../core/decorators/session-user.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import {
  createDocumentUploadInterceptor,
  withValidatedDocumentUpload,
  type IUploadedDocument,
} from '../../shared/documents/document-upload.interceptor.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import {
  TemplateDocumentService,
  type TTemplateDocument,
} from './template-document.service.js';
import {
  templateVariableCatalog,
  type ITemplateVariableGroup,
} from './template-variable.catalog.js';

@Controller('template-documents')
export class TemplateDocumentController {
  constructor(
    private readonly templateDocumentService: TemplateDocumentService,
  ) {}

  @Get()
  getTemplateDocuments(): Promise<TTemplateDocument[]> {
    return this.templateDocumentService.getTemplateDocuments();
  }

  @Get('placeholders')
  getTemplateVariables(): ITemplateVariableGroup[] {
    return templateVariableCatalog;
  }

  @Get(':id/download')
  async downloadTemplateDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const document =
      await this.templateDocumentService.getTemplateDocumentContent(id);

    response.attachment(document.originalFileName);
    response.type(document.contentType);
    response.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(document.stream, { length: document.sizeBytes });
  }

  @Post()
  @Roles([Role.admin])
  @UseInterceptors(createDocumentUploadInterceptor(1, 'utf8'))
  createTemplateDocument(
    @SessionUser() user: TSessionUser,
    @Body('displayName') name: unknown,
    @UploadedFile() file?: IUploadedDocument,
  ): Promise<TTemplateDocument> {
    return withValidatedDocumentUpload(
      file,
      (document, originalFileName, contentType) =>
        this.templateDocumentService.createTemplateDocument(document.path, {
          originalFileName,
          contentType,
          displayName: this.getTemplateDisplayName(name),
          sizeBytes: document.size,
          uploadedById: user.id,
        }),
      { allowPdf: false },
    );
  }

  @Delete(':id')
  @Roles([Role.admin])
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteTemplateDocument(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.templateDocumentService.deleteTemplateDocument(id);
  }

  private getTemplateDisplayName(value: unknown): string | null {
    if (value === undefined) return null;
    if (typeof value !== 'string' || value.trim().length > 1024) {
      throw new BadRequestException(
        'Display name must be at most 1024 characters',
      );
    }

    return value.trim() || null;
  }
}
