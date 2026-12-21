import type { IDocument } from '../../../../../../shared/models/document.model';

export type TDocumentAction = 'update' | 'delete' | 'restore';
export type TDocumentDialogPayload =
  { action: 'upload' } | { action: TDocumentAction; doc: IDocument };
export type TDocumentSubmission =
  | { action: 'upload'; files: File[]; queue: File[] }
  | { action: 'update'; name: string }
  | { action: 'delete' | 'restore' };
