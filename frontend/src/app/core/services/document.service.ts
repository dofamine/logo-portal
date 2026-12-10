import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { IDocument, IDocumentVersion } from '../models/document.model';

@Injectable({ providedIn: 'root' })
export class DocumentService {
  constructor(private readonly http: HttpClient) {}

  getDocuments(patientId: string): Promise<IDocument[]> {
    return firstValueFrom(
      this.http.get<IDocument[]>(this.getPatientFilesUrl(patientId)),
    );
  }

  uploadDocument(patientId: string, file: File): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(this.getPatientFilesUrl(patientId), this.createFileFormData(file)),
    );
  }

  generateDocument(patientId: string, templateId: string): Promise<Blob> {
    const url =
      this.getPatientFilesUrl(patientId) + '/generate/' + encodeURIComponent(templateId);
    return firstValueFrom(this.http.post(url, null, { responseType: 'blob' }));
  }

  replaceDocumentContent(doc: IDocument, file: File): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(doc.resourceUrl + '/content', this.createFileFormData(file)),
    );
  }

  renameDocument(doc: IDocument, name: string): Promise<void> {
    return firstValueFrom(this.http.patch<void>(doc.resourceUrl, { name }));
  }

  deleteDocument(doc: IDocument): Promise<void> {
    return firstValueFrom(this.http.delete<void>(doc.resourceUrl));
  }

  restoreDocument(doc: IDocument): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(doc.resourceUrl + '/restore', {}),
    );
  }

  getDocumentHistory(doc: IDocument): Promise<IDocumentVersion[]> {
    return firstValueFrom(
      this.http.get<IDocumentVersion[]>(
        doc.resourceUrl + '/modification-history',
      ),
    );
  }

  getDocumentDownloadUrl(doc: IDocument, entry?: number): Promise<{ url: string }> {
    const resource =
      entry === undefined
        ? doc.resourceUrl
        : doc.resourceUrl + '/modification-history/' + entry;

    return firstValueFrom(
      this.http.get<{ url: string }>(resource + '/download'),
    );
  }

  private createFileFormData(file: File): FormData {
    const data = new FormData();
    data.append('file', file);

    return data;
  }

  private getPatientFilesUrl(patientId: string): string {
    return '/api/patients/' + encodeURIComponent(patientId) + '/files';
  }
}
