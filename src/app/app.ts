import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContinentTimeline } from './continent-timeline/continent-timeline';
import { EventMap, MapHistoryEvent } from './event-map/event-map';
import { compareEventDates } from './event-date';
import {
  DEFAULT_EVENT_COUNT,
  Era,
  HistoryEvent,
  HistorySearchResponse,
  MAX_EVENT_COUNT,
  MAX_TOPIC_LENGTH,
  MIN_EVENT_COUNT,
} from './models/history.models';
import { HistoryService } from './services/history.service';

@Component({
  selector: 'app-root',
  imports: [FormsModule, ContinentTimeline, EventMap],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly historyService = inject(HistoryService);

  protected readonly startYear = signal<number | null>(null);
  protected readonly startEra = signal<Era>('CE');
  protected readonly endYear = signal<number | null>(null);
  protected readonly endEra = signal<Era>('CE');
  protected readonly eventCount = signal(DEFAULT_EVENT_COUNT);
  protected readonly topic = signal('');
  protected readonly minEventCount = MIN_EVENT_COUNT;
  protected readonly maxEventCount = MAX_EVENT_COUNT;
  protected readonly maxTopicLength = MAX_TOPIC_LENGTH;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<HistorySearchResponse | null>(null);
  protected readonly hiddenContinentIds = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedEventKey = signal<string | null>(null);
  protected readonly mapPopupKey = signal<string | null>(null);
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
          compareEventDates(left, right) ||
          (continentOrder.get(left.continentId) ?? 0) - (continentOrder.get(right.continentId) ?? 0) ||
          left.title.localeCompare(right.title),
      );
  });
  protected readonly visibleEvents = computed(() => {
    const hidden = this.hiddenContinentIds();
    return this.allEvents().filter((event) => !hidden.has(event.continentId));
  });
  protected readonly timelineStart = computed(() => this.timelineBound('start'));
  protected readonly timelineEnd = computed(() => this.timelineBound('end'));

  protected setStartYear(value: string | number | null): void {
    this.startYear.set(this.readYearInput(value));
  }

  protected setEndYear(value: string | number | null): void {
    this.endYear.set(this.readYearInput(value));
  }

  protected search(): void {
    const startYear = this.toSignedYear(this.startYear(), this.startEra());
    const endYear = this.toSignedYear(this.endYear(), this.endEra());

    if (startYear === 'invalid' || endYear === 'invalid') {
      this.error.set('Enter whole years greater than zero, then choose BCE or CE.');
      return;
    }
    if (startYear !== null && endYear !== null && startYear > endYear) {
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
    if (startYear === null && endYear === null && !topic) {
      this.error.set('Enter a start year, an end year, or a topic.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.result.set(null);
    this.hiddenContinentIds.set(new Set());
    this.selectedEventKey.set(null);
    this.mapPopupKey.set(null);

    this.historyService.search(startYear, endYear, eventCount, topic).subscribe({
      next: (response) => {
        this.result.set(this.sortChronologically(response));
        this.hiddenContinentIds.set(new Set());
        this.selectedEventKey.set(null);
        this.mapPopupKey.set(null);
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

  protected isContinentVisible(continentId: string): boolean {
    return !this.hiddenContinentIds().has(continentId);
  }

  protected setContinentVisible(continentId: string, visible: boolean): void {
    const next = new Set(this.hiddenContinentIds());
    if (visible) {
      next.delete(continentId);
    } else {
      next.add(continentId);
    }
    this.hiddenContinentIds.set(next);

    const selected = this.selectedEventKey();
    if (!visible && selected?.startsWith(`${continentId}:`)) {
      this.selectedEventKey.set(null);
      this.mapPopupKey.set(null);
    }
  }

  protected selectTimelineEvent(continentId: string, event: HistoryEvent): void {
    this.selectEvent(continentId, event.rank, false);
    this.revealSelection('list');
  }

  protected selectListEvent(continentId: string, rank: number): void {
    this.selectEvent(continentId, rank, false);
    this.revealSelection('timeline');
  }

  protected selectMapEvent(event: MapHistoryEvent): void {
    this.selectEvent(event.continentId, event.rank, true);
  }

  private selectEvent(continentId: string, rank: number, showMapPopup: boolean): void {
    const key = this.eventKey(continentId, rank);
    this.selectedEventKey.set(key);
    this.mapPopupKey.set(showMapPopup ? key : null);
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
        const list = target === 'list' ? document.querySelector('.event-list') : null;
        const bounds = list instanceof HTMLElement ? list.getBoundingClientRect() : null;
        const visible = bounds
          ? rect.top >= bounds.top && rect.bottom <= bounds.bottom
          : rect.top >= 0 && rect.bottom <= window.innerHeight;
        if (!visible) {
          element.scrollIntoView({
            block: target === 'list' ? 'nearest' : 'center',
            behavior: 'smooth',
          });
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
          .sort(
            (left, right) => compareEventDates(left, right) || left.title.localeCompare(right.title),
          )
          .map((event, index) => ({ ...event, rank: index + 1 })),
      })),
    };
  }

  private timelineBound(edge: 'start' | 'end'): number {
    const data = this.result();
    if (!data) {
      return edge === 'start' ? 1 : 1;
    }

    const requested = edge === 'start' ? data.startYear : data.endYear;
    if (requested !== null) {
      return requested;
    }

    const years = data.continents.flatMap((continent) => continent.events.map((event) => event.year));
    if (years.length === 0) {
      return data.startYear ?? data.endYear ?? 1;
    }
    return edge === 'start' ? Math.min(...years) : Math.max(...years);
  }

  private readYearInput(value: string | number | null): number | null {
    if (value === '' || value === null) {
      return null;
    }
    const year = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(year) ? year : null;
  }

  private toSignedYear(year: number | null, era: Era): number | null | 'invalid' {
    if (year === null) {
      return null;
    }
    if (!Number.isInteger(year) || year < 1) {
      return 'invalid';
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
