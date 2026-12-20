import type { IDocument } from '../../../../../../core/models/document.model';
import type {
  TDocumentAction,
  TDocumentDialogPayload,
} from './documents.model';

export const documentDialogTitles = {
  upload: 'Upload documents',
  update: 'Update filename',
  restore: 'Restore document',
  delete: 'Delete document',
} satisfies Record<TDocumentDialogPayload['action'], string>;

export const documentActionIcons = {
  update: 'pi pi-pencil',
  restore: 'pi pi-undo',
  delete: 'pi pi-trash',
} satisfies Record<TDocumentAction, string>;

export const documentColumns = [
  ['originalFileName', 'Filename'],
  ['createdBy', 'Created by'],
  ['createdAt', 'Created'],
  ['updatedAt', 'Updated'],
] satisfies [keyof IDocument, string][];
