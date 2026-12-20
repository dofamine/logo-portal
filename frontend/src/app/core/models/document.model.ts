export interface IDocument {
  resourceUrl: string;
  createdBy: string | null;
  creatorEmail: string | null;
  originalFileName: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  scheduledDeletionAt: string | null;
}
