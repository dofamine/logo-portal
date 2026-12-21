import { IPatientNote } from '../../../../../../shared/models/patient-note.model';

export type TNoteDialog =
  { mode: 'create' } | { mode: 'edit' | 'delete'; note: IPatientNote };
