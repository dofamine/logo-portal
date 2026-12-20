import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { SessionUser } from '../../../core/decorators/session-user.decorator.js';
import { EPatientFileType } from '../../../generated/prisma/enums.js';
import type { TSessionUser } from '../../../shared/types/session-user.js';
import {
  PatientFileService,
  type PatientFileListItem,
  type PatientFileMetadata,
} from './patient-file.service.js';
import {
  DOCX_CONTENT_TYPE,
  PatientTemplateDocumentService,
} from './patient-template-document.service.js';
import {
  displayName,
  DocumentUploadInterceptor,
  withValidatedDocumentUpload,
  type IUploadedDocument,
} from '../../../shared/documents/document-upload.interceptor.js';

@Controller('patients/:patientId/files')
export class PatientFileController {
  constructor(
    private readonly fileService: PatientFileService,
    private readonly patientTemplateDocumentService: PatientTemplateDocumentService,
  ) {}

  @Get()
  list(
    @Param('patientId') patient: string,
    @Query('type') type?: unknown,
  ): Promise<PatientFileListItem[]> {
    return this.fileService.list(patient, this.getFileType(type));
  }

  @Get(':id/download')
  download(@Param('patientId') patient: string, @Param('id') id: string) {
    return this.fileService.download(patient, id);
  }

  @Get(':id/modification-history')
  history(@Param('patientId') patient: string, @Param('id') id: string) {
    return this.fileService.history(patient, id);
  }

  @Post()
  @UseInterceptors(DocumentUploadInterceptor)
  create(
    @Param('patientId') patient: string,
    @SessionUser() user: TSessionUser,
    @UploadedFile() file?: IUploadedDocument,
    @Query('type') type?: unknown,
  ): Promise<PatientFileMetadata> {
    return withValidatedDocumentUpload(file, (document, name, contentType) =>
      this.fileService.upload(
        patient,
        user.id,
        document,
        name,
        contentType,
        this.getFileType(type),
      ),
    );
  }

  @Post('generate/:templateId')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async generatePatientDocument(
    @Param('patientId') patientId: string,
    @Param('templateId', ParseUUIDPipe) templateId: string,
    @SessionUser() staff: TSessionUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const document =
      await this.patientTemplateDocumentService.generatePatientDocument(
        patientId,
        templateId,
        staff,
      );
    response.attachment(document.fileName);
    return new StreamableFile(document.content, { type: DOCX_CONTENT_TYPE });
  }

  @Put(':id/content')
  @UseInterceptors(DocumentUploadInterceptor)
  replace(
    @Param('patientId') patient: string,
    @Param('id') id: string,
    @SessionUser() user: TSessionUser,
    @UploadedFile() file?: IUploadedDocument,
  ) {
    return withValidatedDocumentUpload(file, (document, name, contentType) =>
      this.fileService.replace(
        patient,
        id,
        user.id,
        document,
        name,
        contentType,
      ),
    );
  }

  @Patch(':id')
  rename(
    @Param('patientId') patient: string,
    @Param('id') id: string,
    @SessionUser() user: TSessionUser,
    @Body('name') name: unknown,
  ) {
    return this.fileService.rename(patient, id, user.id, displayName(name));
  }

  @Delete(':id')
  remove(
    @Param('patientId') patient: string,
    @Param('id') id: string,
    @SessionUser() user: TSessionUser,
  ) {
    return this.fileService.remove(patient, id, user.id);
  }

  @Post(':id/restore')
  restore(
    @Param('patientId') patient: string,
    @Param('id') id: string,
    @SessionUser() user: TSessionUser,
  ) {
    return this.fileService.restore(patient, id, user.id);
  }

  private getFileType(type: unknown): EPatientFileType | undefined {
    if (
      type === undefined ||
      type === EPatientFileType.personal ||
      type === EPatientFileType.medical
    ) {
      return type;
    }

    throw new BadRequestException(
      'Expected a file type of personal or medical',
    );
  }
}
