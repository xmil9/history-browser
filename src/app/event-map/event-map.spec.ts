import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EventMap, MapHistoryEvent } from './event-map';

const sampleEvents: MapHistoryEvent[] = [
  {
    rank: 1,
    year: 1914,
    month: 6,
    day: 28,
    yearLabel: 'June 28, 1914 CE',
    title: 'Assassination of Archduke Franz Ferdinand',
    summary: 'The archduke is assassinated in Sarajevo.',
    location: 'Sarajevo',
    latitude: 43.8563,
    longitude: 18.4131,
    continentId: 'europe',
    continentName: 'Europe',
  },
  {
    rank: 2,
    year: 1914,
    month: 8,
    day: 4,
    yearLabel: 'August 4, 1914 CE',
    title: 'Britain declares war',
    summary: 'Britain enters the war.',
    location: 'London',
    latitude: 51.5074,
    longitude: -0.1278,
    continentId: 'europe',
    continentName: 'Europe',
  },
];

describe('EventMap', () => {
  let fixture: ComponentFixture<EventMap>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventMap],
    }).compileComponents();

    fixture = TestBed.createComponent(EventMap);
    fixture.componentRef.setInput('events', sampleEvents);
    await fixture.whenStable();
  });

  it('should render a map for the current events', async () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.event-map-canvas')).toBeTruthy();
    expect(compiled.textContent).toContain('2 events');
  });

  it('should note events that have no map coordinates', async () => {
    fixture.componentRef.setInput('events', [
      ...sampleEvents,
      {
        ...sampleEvents[0],
        rank: 3,
        title: 'Unlocated event',
        latitude: null,
        longitude: null,
      },
    ]);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('2 of 3 events have map coordinates');
  });

  it('should highlight a selected event without opening its overlay', async () => {
    fixture.componentRef.setInput('selectedKey', 'europe:1');
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.leaflet-popup')).toBeNull();
  });

  it('should show the overlay only when the popup key matches the selected event', async () => {
    fixture.componentRef.setInput('selectedKey', 'europe:1');
    fixture.componentRef.setInput('popupKey', 'europe:1');
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.leaflet-popup-content')?.textContent).toContain(
      'Assassination of Archduke Franz Ferdinand',
    );
  });
});
