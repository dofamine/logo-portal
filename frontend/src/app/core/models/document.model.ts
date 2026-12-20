import type { EPatientFileType } from '@prisma-shared/enums';

export interface IDocument {
  type: EPatientFileType;
  resourceUrl: string;
  createdBy: string | null;
  creatorEmail: string | null;
  originalFileName: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  scheduledDeletionAt: string | null;
}
