import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CalendarRefreshService {
  private readonly refreshRequests = new Subject<void>();
  readonly refreshRequested$ = this.refreshRequests.asObservable();

  requestRefresh(): void {
    this.refreshRequests.next();
  }
}
