import type { IDocument } from '../../../../../../core/models/document.model';

export type TDocumentAction = 'update' | 'replace' | 'delete' | 'restore';
export type TDocumentDialogPayload =
  { action: 'upload' } | { action: TDocumentAction; doc: IDocument };
export type TDocumentSubmission =
  | { action: 'upload'; files: File[]; queue: File[] }
  | { action: 'replace'; file: File }
  | { action: 'update'; name: string }
  | { action: 'delete' | 'restore' };
