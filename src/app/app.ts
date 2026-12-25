import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContinentTimeline } from './continent-timeline/continent-timeline';
import { Era, HistorySearchResponse, PeriodPreset } from './models/history.models';
import { HistoryService } from './services/history.service';

@Component({
  selector: 'app-root',
  imports: [FormsModule, ContinentTimeline],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly historyService = inject(HistoryService);

  protected readonly startYear = signal(1914);
  protected readonly startEra = signal<Era>('CE');
  protected readonly endYear = signal(1918);
  protected readonly endEra = signal<Era>('CE');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<HistorySearchResponse | null>(null);

  protected readonly presets: PeriodPreset[] = [
    { label: 'World War I', startYear: 1914, startEra: 'CE', endYear: 1918, endEra: 'CE' },
    { label: 'World War II', startYear: 1939, startEra: 'CE', endYear: 1945, endEra: 'CE' },
    { label: 'Age of Revolution', startYear: 1775, startEra: 'CE', endYear: 1815, endEra: 'CE' },
    { label: 'Fall of Rome', startYear: 376, startEra: 'CE', endYear: 476, endEra: 'CE' },
    { label: 'Classical Greece', startYear: 500, startEra: 'BCE', endYear: 323, endEra: 'BCE' },
  ];

  protected applyPreset(preset: PeriodPreset): void {
    this.startYear.set(preset.startYear);
    this.startEra.set(preset.startEra);
    this.endYear.set(preset.endYear);
    this.endEra.set(preset.endEra);
  }

  protected search(): void {
    const startYear = this.toSignedYear(this.startYear(), this.startEra());
    const endYear = this.toSignedYear(this.endYear(), this.endEra());

    if (startYear === null || endYear === null) {
      this.error.set('Enter whole years greater than zero, then choose BCE or CE.');
      return;
    }
    if (startYear > endYear) {
      this.error.set('The start of the period must come before the end.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.historyService.search(startYear, endYear).subscribe({
      next: (response) => {
        this.result.set(this.sortChronologically(response));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(this.readError(err));
      },
    });
  }

  private sortChronologically(response: HistorySearchResponse): HistorySearchResponse {
    return {
      ...response,
      continents: response.continents.map((continent) => ({
        ...continent,
        events: [...continent.events]
          .sort((left, right) => left.year - right.year)
          .map((event, index) => ({ ...event, rank: index + 1 })),
      })),
    };
  }

  private toSignedYear(year: number, era: Era): number | null {
    if (!Number.isInteger(year) || year < 1) {
      return null;
    }
    return era === 'BCE' ? -year : year;
  }

  private readError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const message = err.error?.error;
      if (typeof message === 'string' && message.trim()) {
        return message;
      }
      if (err.status === 0) {
        return 'Could not reach the history API. Start the app with npm start.';
      }
    }
    return 'The search failed. Try a different period or check the server logs.';
  }
}
