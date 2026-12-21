import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  ITemplateDocument,
  ITemplateDocumentUpload,
  ITemplateVariableGroup,
} from '../../shared/models/template-document.model';

@Injectable()
export class TemplateDocumentService {
  private readonly resourceUrl = '/api/template-documents';

  constructor(private readonly httpClient: HttpClient) {}

  getTemplateDocuments(): Promise<ITemplateDocument[]> {
    return firstValueFrom(
      this.httpClient.get<ITemplateDocument[]>(this.resourceUrl),
    );
  }

  getTemplateVariables(): Promise<ITemplateVariableGroup[]> {
    return firstValueFrom(
      this.httpClient.get<ITemplateVariableGroup[]>(
        this.resourceUrl + '/placeholders',
      ),
    );
  }

  uploadTemplateDocument(
    upload: ITemplateDocumentUpload,
  ): Promise<ITemplateDocument> {
    const data = new FormData();
    data.append('file', upload.file);
    if (upload.displayName) data.append('displayName', upload.displayName);

    return firstValueFrom(
      this.httpClient.post<ITemplateDocument>(this.resourceUrl, data),
    );
  }

  getTemplateDocumentDownloadUrl(id: string): string {
    return this.getTemplateDocumentUrl(id) + '/download';
  }

  deleteTemplateDocument(id: string): Promise<void> {
    return firstValueFrom(
      this.httpClient.delete<void>(this.getTemplateDocumentUrl(id)),
    );
  }

  private getTemplateDocumentUrl(id: string): string {
    return this.resourceUrl + '/' + encodeURIComponent(id);
  }
}
