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
          yearLabel: '1914 CE',
          title: 'Outbreak of World War I',
          summary: 'War begins in Europe.',
          location: 'Europe',
        },
        {
          rank: 2,
          year: 1918,
          yearLabel: '1918 CE',
          title: 'Armistice',
          summary: 'Fighting ends.',
          location: 'France',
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
});
