import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContinentTimeline } from './continent-timeline/continent-timeline';
import {
  DEFAULT_EVENT_COUNT,
  Era,
  HistoryEvent,
  HistorySearchResponse,
  MAX_EVENT_COUNT,
  MAX_TOPIC_LENGTH,
  MIN_EVENT_COUNT,
  PeriodPreset,
} from './models/history.models';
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
  protected readonly eventCount = signal(DEFAULT_EVENT_COUNT);
  protected readonly topic = signal('');
  protected readonly minEventCount = MIN_EVENT_COUNT;
  protected readonly maxEventCount = MAX_EVENT_COUNT;
  protected readonly maxTopicLength = MAX_TOPIC_LENGTH;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<HistorySearchResponse | null>(null);
  protected readonly listFilter = signal('all');
  protected readonly selectedEventKey = signal<string | null>(null);
  protected readonly allEvents = computed(() => {
    const data = this.result();
    if (!data) {
      return [];
    }

    const continentOrder = new Map(data.continents.map((continent, index) => [continent.id, index]));
    return data.continents
      .flatMap((continent) =>
        continent.events.map((event) => ({
          ...event,
          continentId: continent.id,
          continentName: continent.name,
        })),
      )
      .sort(
        (left, right) =>
          left.year - right.year ||
          (continentOrder.get(left.continentId) ?? 0) - (continentOrder.get(right.continentId) ?? 0) ||
          left.title.localeCompare(right.title),
      );
  });
  protected readonly visibleEvents = computed(() => {
    const filter = this.listFilter();
    const events = this.allEvents();
    return filter === 'all' ? events : events.filter((event) => event.continentId === filter);
  });
  protected readonly listTitle = computed(() => {
    const filter = this.listFilter();
    if (filter === 'all') {
      return 'All events';
    }
    return this.result()?.continents.find((continent) => continent.id === filter)?.name ?? 'Events';
  });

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

    const eventCount = this.eventCount();
    if (!Number.isInteger(eventCount) || eventCount < MIN_EVENT_COUNT || eventCount > MAX_EVENT_COUNT) {
      this.error.set(`Enter a whole number of events from ${MIN_EVENT_COUNT} to ${MAX_EVENT_COUNT}.`);
      return;
    }

    const topic = this.normalizeTopic(this.topic());
    if (topic && topic.length > MAX_TOPIC_LENGTH) {
      this.error.set(`Keep the topic to ${MAX_TOPIC_LENGTH} characters or fewer.`);
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.result.set(null);
    this.listFilter.set('all');
    this.selectedEventKey.set(null);

    this.historyService.search(startYear, endYear, eventCount, topic).subscribe({
      next: (response) => {
        this.result.set(this.sortChronologically(response));
        this.listFilter.set('all');
        this.selectedEventKey.set(null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(this.readError(err));
      },
    });
  }

  protected eventKey(continentId: string, rank: number): string {
    return `${continentId}:${rank}`;
  }

  protected selectedRankFor(continentId: string): number | null {
    const key = this.selectedEventKey();
    if (!key?.startsWith(`${continentId}:`)) {
      return null;
    }
    const rank = Number(key.slice(continentId.length + 1));
    return Number.isInteger(rank) ? rank : null;
  }

  protected showContinentList(continentId: string): void {
    this.listFilter.set(continentId);
  }

  protected selectTimelineEvent(continentId: string, event: HistoryEvent): void {
    this.selectEvent(continentId, event.rank);
    if (this.listFilter() !== 'all' && this.listFilter() !== continentId) {
      this.listFilter.set('all');
    }
    this.revealSelection('list');
  }

  protected selectListEvent(continentId: string, rank: number): void {
    this.selectEvent(continentId, rank);
    this.revealSelection('timeline');
  }

  private selectEvent(continentId: string, rank: number): void {
    this.selectedEventKey.set(this.eventKey(continentId, rank));
  }

  private revealSelection(target: 'list' | 'timeline'): void {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const selector = target === 'list' ? '.event-list .event-item.selected' : '.marker.selected';
        const element = document.querySelector(selector);
        if (!element) {
          return;
        }
        const rect = element.getBoundingClientRect();
        const visible = rect.top >= 0 && rect.bottom <= window.innerHeight;
        if (!visible) {
          element.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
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

  private normalizeTopic(value: string): string | null {
    const topic = value.trim().replace(/\s+/g, ' ');
    return topic ? topic : null;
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
