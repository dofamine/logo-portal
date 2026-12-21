import type { IDocument } from '../../../../../../shared/models/document.model';
import type {
  TDocumentAction,
  TDocumentDialogPayload,
} from './documents.model';

export const documentDialogTitles = {
  upload: 'ui.uploadDocuments',
  update: 'ui.updateFilename',
  restore: 'ui.restoreDocument',
  delete: 'ui.deleteDocument',
} satisfies Record<TDocumentDialogPayload['action'], string>;

export const documentActionIcons = {
  update: 'pi pi-pencil',
  restore: 'pi pi-undo',
  delete: 'pi pi-trash',
} satisfies Record<TDocumentAction, string>;

export const documentColumns = [
  ['originalFileName', 'ui.filename'],
  ['createdBy', 'ui.createdBy'],
  ['createdAt', 'ui.created'],
  ['updatedAt', 'ui.updated'],
] satisfies [keyof IDocument, string][];
