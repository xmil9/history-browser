import { Component, computed, input, output, signal } from '@angular/core';
import { assignTimelineLanes, eventTimelinePercent, timelineTickYears } from '../event-date';
import { ContinentHistory, HistoryEvent } from '../models/history.models';

interface TimelineMarker {
  event: HistoryEvent;
  left: number;
  lane: number;
}

interface TimelineTick {
  year: number;
  label: string;
  left: number;
  align: 'start' | 'middle' | 'end';
}

@Component({
  selector: 'app-continent-timeline',
  templateUrl: './continent-timeline.html',
  styleUrl: './continent-timeline.scss',
})
export class ContinentTimeline {
  readonly continent = input.required<ContinentHistory>();
  readonly startYear = input.required<number>();
  readonly endYear = input.required<number>();
  readonly selectedRank = input<number | null>(null);
  readonly visible = input(true);
  readonly eventSelected = output<HistoryEvent>();
  readonly visibleChange = output<boolean>();

  protected readonly ticks = computed(() => this.buildTicks());
  protected readonly markers = computed(() => (this.visible() ? this.buildMarkers() : []));
  protected readonly laneCount = computed(() =>
    Math.max(1, ...this.markers().map((marker) => marker.lane + 1)),
  );
  protected readonly dismissedTooltipRank = signal<number | null>(null);

  protected selectEvent(event: HistoryEvent, clickEvent: Event): void {
    const marker = clickEvent.currentTarget;
    if (marker instanceof HTMLElement) {
      marker.blur();
    }
    this.dismissedTooltipRank.set(event.rank);
    this.eventSelected.emit(event);
  }

  protected restoreTooltip(rank: number): void {
    if (this.dismissedTooltipRank() === rank) {
      this.dismissedTooltipRank.set(null);
    }
  }

  protected toggleVisible(event: Event): void {
    const input = event.currentTarget;
    if (input instanceof HTMLInputElement) {
      this.visibleChange.emit(input.checked);
    }
  }

  private buildTicks(): TimelineTick[] {
    const startYear = this.startYear();
    const endYear = this.endYear();
    const years = timelineTickYears(startYear, endYear);

    return years.map((year, index) => ({
      year,
      label: this.formatYear(year),
      left: years.length === 1 ? 0 : (index / (years.length - 1)) * 100,
      align: index === 0 ? 'start' : index === years.length - 1 ? 'end' : 'middle',
    }));
  }

  private buildMarkers(): TimelineMarker[] {
    const startYear = this.startYear();
    const endYear = this.endYear();
    const events = this.continent().events;
    const positions = events.map((event) =>
      Math.min(96, Math.max(4, eventTimelinePercent(event, startYear, endYear))),
    );
    const lanes = assignTimelineLanes(positions);

    return events.map((event, index) => ({
      event,
      left: positions[index] ?? 4,
      lane: lanes[index] ?? 0,
    }));
  }

  private formatYear(year: number): string {
    return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
  }
}
