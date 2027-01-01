import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { HistoryEvent } from '../models/history.models';

export interface MapHistoryEvent extends HistoryEvent {
  continentId: string;
  continentName: string;
}

interface PlottedEvent {
  event: MapHistoryEvent;
  key: string;
  latitude: number;
  longitude: number;
}

const CONTINENT_COLORS: Record<string, string> = {
  europe: '#2c5d86',
  northAmerica: '#9c4038',
  southAmerica: '#a34d72',
  asia: '#8a6d18',
  africa: '#2f6d4a',
  australia: '#6d4b32',
};

const DEFAULT_COLOR = '#3d4760';

@Component({
  selector: 'app-event-map',
  templateUrl: './event-map.html',
  styleUrl: './event-map.scss',
})
export class EventMap implements OnDestroy {
  readonly events = input<MapHistoryEvent[]>([]);
  readonly selectedKey = input<string | null>(null);
  readonly popupKey = input<string | null>(null);
  readonly eventSelected = output<MapHistoryEvent>();

  private readonly mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');

  protected readonly mappedCount = computed(
    () => this.events().filter((event) => this.hasCoordinates(event)).length,
  );

  private map: L.Map | null = null;
  private readonly markers = new Map<string, L.CircleMarker>();
  private lastEventSignature = '';
  private lastSelectedKey: string | null = null;
  private lastPopupKey: string | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    afterNextRender(() => this.initMap());
    effect(() => {
      this.events();
      this.selectedKey();
      this.popupKey();
      this.syncMap();
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.clearMarkers();
    this.map?.remove();
    this.map = null;
  }

  protected eventKey(event: MapHistoryEvent): string {
    return `${event.continentId}:${event.rank}`;
  }

  private initMap(): void {
    if (this.map) {
      return;
    }

    const container = this.mapContainer().nativeElement;
    this.map = L.map(container, {
      center: [20, 0],
      zoom: 2,
      minZoom: 2,
      maxZoom: 18,
      worldCopyJump: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(this.map);

    this.map.on('zoomend', () => this.drawMarkers(false));
    this.syncMap();
    requestAnimationFrame(() => this.map?.invalidateSize());
    this.watchMapSize(container);
  }

  private watchMapSize(container: HTMLDivElement): void {
    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    this.resizeObserver = new ResizeObserver(() => {
      this.map?.invalidateSize();
    });
    this.resizeObserver.observe(container);
  }

  private syncMap(): void {
    if (!this.map) {
      return;
    }

    const signature = this.events()
      .map(
        (event) =>
          `${this.eventKey(event)}:${event.latitude ?? ''}:${event.longitude ?? ''}:${event.title}`,
      )
      .join('|');
    const eventsChanged = signature !== this.lastEventSignature;
    this.lastEventSignature = signature;
    this.drawMarkers(eventsChanged);

    const selectedKey = this.selectedKey();
    const popupKey = this.popupKey();
    if (!eventsChanged && (selectedKey !== this.lastSelectedKey || popupKey !== this.lastPopupKey)) {
      this.focusSelected();
    }
    this.lastSelectedKey = selectedKey;
    this.lastPopupKey = popupKey;
  }

  private drawMarkers(fitBounds: boolean): void {
    if (!this.map) {
      return;
    }

    this.clearMarkers();
    const plotted = this.spreadOverlaps(this.plottableEvents());
    const selectedKey = this.selectedKey();

    for (const item of plotted) {
      const selected = item.key === selectedKey;
      const color = CONTINENT_COLORS[item.event.continentId] ?? DEFAULT_COLOR;
      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius: selected ? 10 : 7,
        color,
        weight: selected ? 3 : 2,
        fillColor: color,
        fillOpacity: selected ? 1 : 0.82,
      });

      marker.bindPopup(this.popupHtml(item.event), {
        className: `event-map-popup continent-${item.event.continentId}`,
        maxWidth: 280,
        autoPan: true,
        autoPanPadding: [24, 24],
      });
      marker.on('click', () => this.eventSelected.emit(item.event));
      marker.addTo(this.map);
      if (selected) {
        marker.bringToFront();
      }
      this.markers.set(item.key, marker);
    }

    if (fitBounds) {
      this.fitToMarkers(plotted);
    }
    this.syncPopup();
  }

  private fitToMarkers(plotted: PlottedEvent[]): void {
    if (!this.map) {
      return;
    }

    if (plotted.length === 0) {
      this.map.setView([20, 0], 2);
      return;
    }
    if (plotted.length === 1) {
      this.map.setView([plotted[0].latitude, plotted[0].longitude], 5);
      return;
    }

    const bounds = L.latLngBounds(plotted.map((item) => [item.latitude, item.longitude]));
    this.map.fitBounds(bounds, { padding: [28, 28], maxZoom: 6 });
  }

  private focusSelected(): void {
    const selectedKey = this.selectedKey();
    if (!this.map || !selectedKey) {
      this.map?.closePopup();
      return;
    }

    const marker = this.markers.get(selectedKey);
    if (!marker) {
      return;
    }

    marker.bringToFront();
    this.map.panTo(marker.getLatLng());
    this.syncPopup();
  }

  private syncPopup(): void {
    const popupKey = this.popupKey();
    if (!popupKey) {
      this.map?.closePopup();
      return;
    }
    this.markers.get(popupKey)?.openPopup();
  }

  private plottableEvents(): PlottedEvent[] {
    return this.events().flatMap((event) => {
      if (!this.hasCoordinates(event)) {
        return [];
      }
      return [
        {
          event,
          key: this.eventKey(event),
          latitude: event.latitude,
          longitude: event.longitude,
        },
      ];
    });
  }

  private spreadOverlaps(events: PlottedEvent[]): PlottedEvent[] {
    if (!this.map || events.length < 2) {
      return events;
    }

    const groups = new Map<string, PlottedEvent[]>();
    for (const event of events) {
      const key = `${event.latitude.toFixed(3)},${event.longitude.toFixed(3)}`;
      const group = groups.get(key) ?? [];
      group.push(event);
      groups.set(key, group);
    }

    const spread: PlottedEvent[] = [];
    for (const group of groups.values()) {
      if (group.length === 1) {
        spread.push(group[0]);
        continue;
      }

      const origin = this.map.latLngToLayerPoint([group[0].latitude, group[0].longitude]);
      const radius = 12 + group.length;
      group.forEach((event, index) => {
        const angle = (index / group.length) * Math.PI * 2 - Math.PI / 2;
        const point = origin.add(L.point(Math.cos(angle) * radius, Math.sin(angle) * radius));
        const latLng = this.map!.layerPointToLatLng(point);
        spread.push({
          ...event,
          latitude: latLng.lat,
          longitude: latLng.lng,
        });
      });
    }
    return spread;
  }

  private popupHtml(event: MapHistoryEvent): string {
    return [
      `<div class="event-map-popup-body" data-continent="${this.escapeHtml(event.continentId)}">`,
      `<p class="event-map-popup-meta">${this.escapeHtml(event.yearLabel)} · ${this.escapeHtml(event.continentName)}</p>`,
      `<strong>${this.escapeHtml(event.title)}</strong>`,
      `<p class="event-map-popup-location">${this.escapeHtml(event.location)}</p>`,
      `<p>${this.escapeHtml(event.summary)}</p>`,
      `</div>`,
    ].join('');
  }

  private hasCoordinates(
    event: MapHistoryEvent,
  ): event is MapHistoryEvent & { latitude: number; longitude: number } {
    return (
      typeof event.latitude === 'number' &&
      Number.isFinite(event.latitude) &&
      typeof event.longitude === 'number' &&
      Number.isFinite(event.longitude)
    );
  }

  private clearMarkers(): void {
    for (const marker of this.markers.values()) {
      marker.remove();
    }
    this.markers.clear();
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }
}
