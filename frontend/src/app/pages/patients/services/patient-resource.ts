import { HttpErrorResponse } from '@angular/common/http';

export function patientResource(
  id: string,
  resource: 'activity' | 'care' | 'contacts',
): string {
  return `/api/patients/${encodeURIComponent(id)}/${resource}`;
}

export async function optionalPatientRecord<T>(
  request: Promise<T>,
): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof HttpErrorResponse && error.status === 404) return null;
    throw error;
  }
}
