import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { EPatientFileType } from '@prisma-shared/enums';
import type { IDocument } from '../models/document.model';

@Injectable({ providedIn: 'root' })
export class DocumentService {
  constructor(private readonly http: HttpClient) {}

  getDocuments(
    patientId: string,
    type: EPatientFileType,
  ): Promise<IDocument[]> {
    return firstValueFrom(
      this.http.get<IDocument[]>(this.getPatientFilesUrl(patientId), {
        params: { type },
      }),
    );
  }

  uploadDocument(
    patientId: string,
    file: File,
    type: EPatientFileType,
  ): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(
        this.getPatientFilesUrl(patientId),
        this.createFileFormData(file),
        { params: { type } },
      ),
    );
  }

  generateDocument(patientId: string, templateId: string): Promise<Blob> {
    const url =
      this.getPatientFilesUrl(patientId) +
      '/generate/' +
      encodeURIComponent(templateId);
    return firstValueFrom(this.http.post(url, null, { responseType: 'blob' }));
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

  getDocumentDownloadUrl(doc: IDocument): Promise<{ url: string }> {
    return firstValueFrom(
      this.http.get<{ url: string }>(doc.resourceUrl + '/download'),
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
