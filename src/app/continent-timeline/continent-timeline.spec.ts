import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ContinentTimeline } from './continent-timeline';

describe('ContinentTimeline', () => {
  let fixture: ComponentFixture<ContinentTimeline>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContinentTimeline],
    }).compileComponents();

    fixture = TestBed.createComponent(ContinentTimeline);
    fixture.componentRef.setInput('continent', {
      id: 'europe',
      name: 'Europe',
      events: [
        {
          rank: 1,
          year: 1914,
          month: 7,
          day: 28,
          yearLabel: 'July 28, 1914 CE',
          title: 'Outbreak of World War I',
          summary: 'War begins in Europe.',
          location: 'Europe',
          latitude: 50.8503,
          longitude: 4.3517,
        },
        {
          rank: 2,
          year: 1918,
          month: 11,
          day: 11,
          yearLabel: 'November 11, 1918 CE',
          title: 'Armistice',
          summary: 'Fighting ends.',
          location: 'France',
          latitude: 49.2583,
          longitude: 2.9333,
        },
      ],
    });
    fixture.componentRef.setInput('startYear', 1914);
    fixture.componentRef.setInput('endYear', 1918);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render a timeline marker for each event', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('.marker').length).toBe(2);
    expect(compiled.querySelector('h3')?.textContent).toContain('Europe');
    expect(compiled.querySelector('.timeline-card')?.getAttribute('data-continent')).toBe('europe');
    expect([...compiled.querySelectorAll('.tick')].map((tick) => tick.textContent?.trim())).toEqual([
      '1914 CE',
      '1915 CE',
      '1917 CE',
      '1918 CE',
    ]);
  });

  it('should attach a tooltip to each timeline marker', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const tooltips = compiled.querySelectorAll('.tooltip');
    expect(tooltips.length).toBe(2);
    expect(tooltips[0]?.textContent).toContain('Outbreak of World War I');
    expect(tooltips[0]?.textContent).toContain('War begins in Europe.');
  });

  it('should dismiss a marker tooltip after the event is clicked', async () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const marker = compiled.querySelector('.marker') as HTMLButtonElement;

    marker.click();
    await fixture.whenStable();

    expect(marker.classList.contains('tooltip-dismissed')).toBe(true);

    marker.dispatchEvent(new Event('mouseleave'));
    await fixture.whenStable();

    expect(marker.classList.contains('tooltip-dismissed')).toBe(false);
  });

  it('should place same-year events by month and day and show the full date', async () => {
    fixture.componentRef.setInput('continent', {
      id: 'europe',
      name: 'Europe',
      events: [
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
        },
      ],
    });
    fixture.componentRef.setInput('startYear', 1914);
    fixture.componentRef.setInput('endYear', 1914);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const markers = [...compiled.querySelectorAll('.marker')] as HTMLElement[];
    const firstLeft = Number.parseFloat(markers[0]?.style.left ?? '');
    const secondLeft = Number.parseFloat(markers[1]?.style.left ?? '');

    expect(compiled.querySelector('.tooltip')?.textContent).toContain('June 28, 1914 CE');
    expect(markers[1]?.querySelector('.tooltip')?.textContent).toContain('August 4, 1914 CE');
    expect(firstLeft).toBeLessThan(secondLeft);
    expect(markers[0]?.style.getPropertyValue('--lane')).toBe('0');
    expect(markers[1]?.style.getPropertyValue('--lane')).toBe('0');
    expect([...compiled.querySelectorAll('.tick')].map((tick) => tick.textContent?.trim())).toEqual([
      '1914 CE',
    ]);
  });

  it('should hide timeline events when the continent checkbox is unchecked', async () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const checkbox = compiled.querySelector('.timeline-toggle input') as HTMLInputElement;
    const visibility: boolean[] = [];
    fixture.componentInstance.visibleChange.subscribe((visible) => visibility.push(visible));

    expect(checkbox.checked).toBe(true);
    expect(checkbox.getAttribute('aria-label')).toBe('Show Europe events');
    expect(compiled.querySelectorAll('.marker').length).toBe(2);

    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    fixture.componentRef.setInput('visible', false);
    await fixture.whenStable();

    expect(visibility).toEqual([false]);
    expect(compiled.querySelectorAll('.marker').length).toBe(0);
    expect(compiled.querySelectorAll('.tick').length).toBe(4);
    expect(compiled.textContent).toContain('2 events');
  });
});
