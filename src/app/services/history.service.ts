import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { HistorySearchResponse } from '../models/history.models';

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly http = inject(HttpClient);

  search(
    startYear: number,
    endYear: number,
    eventCount: number,
    topic: string | null,
  ): Observable<HistorySearchResponse> {
    return this.http.post<HistorySearchResponse>('/api/events', {
      startYear,
      endYear,
      eventCount,
      topic,
    });
  }
}
