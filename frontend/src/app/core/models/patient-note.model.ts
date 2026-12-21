export interface ISavePatientNote {
  header: string;
  therapyDate: string;
  content: string;
}

export interface IPatientNote extends ISavePatientNote {
  id: string;
  createdById: string | null;
  createdByName: string;
  createdByDisplayName?: string;
  createdByEmail?: string | null;
  updatedAt: string;
}

export type TPatientNoteSort = 'asc' | 'desc';

export interface IPatientNoteQuery {
  search: string;
  sort: TPatientNoteSort;
}

export interface IPatientNoteCursor {
  beforeDate: string;
  beforeId: string;
}

export interface IPatientNotePage {
  notes: IPatientNote[];
  nextCursor: IPatientNoteCursor | null;
}
