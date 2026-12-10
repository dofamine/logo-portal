import { Module } from '@nestjs/common';
import { TemplateDocumentController } from './template-document.controller.js';
import { TemplateDocumentService } from './template-document.service.js';

@Module({
  controllers: [TemplateDocumentController],
  providers: [TemplateDocumentService],
  exports: [TemplateDocumentService],
})
export class TemplateDocumentModule {}
