import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  IPatientNote,
  IPatientNoteCursor,
  IPatientNotePage,
  IPatientNoteQuery,
  ISavePatientNote,
} from '../models/patient-note.model';

@Injectable({ providedIn: 'root' })
export class PatientNoteService {
  constructor(private readonly http: HttpClient) {}

  getNotes(
    patientId: string,
    cursor: IPatientNoteCursor | null = null,
    query?: IPatientNoteQuery,
  ): Promise<IPatientNotePage> {
    return firstValueFrom(
      this.http.get<IPatientNotePage>(this.getNotesUrl(patientId), {
        params: { ...cursor, ...query },
      }),
    );
  }

  createNote(
    patientId: string,
    payload: ISavePatientNote,
  ): Promise<IPatientNote> {
    return firstValueFrom(
      this.http.post<IPatientNote>(this.getNotesUrl(patientId), payload),
    );
  }

  updateNote(
    patientId: string,
    noteId: string,
    payload: ISavePatientNote,
  ): Promise<IPatientNote> {
    const url = `${this.getNotesUrl(patientId)}/${encodeURIComponent(noteId)}`;
    return firstValueFrom(this.http.patch<IPatientNote>(url, payload));
  }

  deleteNote(patientId: string, noteId: string): Promise<void> {
    const url = `${this.getNotesUrl(patientId)}/${encodeURIComponent(noteId)}`;
    return firstValueFrom(this.http.delete<void>(url));
  }

  private getNotesUrl(patientId: string): string {
    return `/api/patients/${encodeURIComponent(patientId)}/notes`;
  }
}
