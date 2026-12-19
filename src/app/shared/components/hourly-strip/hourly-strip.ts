import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { HourlyWeather } from '../../../core/models/weather.models';
import { I18nService } from '../../../core/services/i18n.service';
import { SettingsService } from '../../../core/services/settings.service';
import { MetricValuePipe } from '../../pipes/metric-value.pipe';
import { WeatherIconUrlPipe } from '../../pipes/weather-icon-url.pipe';
import { hourLabel, isDaytime } from '../../utils/hourly.util';
import { convertSpeed, speedUnitLabel } from '../../utils/units.util';

// Ab dieser Mausbewegung in px gilt ein Klick als Ziehen und löst keine Auswahl aus
const DRAG_THRESHOLD_PX = 5;
// Anteil der sichtbaren Breite, der pro Chevron-Klick gescrollt wird
const SCROLL_PAGE_FACTOR = 0.8;

interface HourCard {
  hour: HourlyWeather;
  label: string;
  isDay: boolean;
  isPast: boolean;
  windRotation: number | null;
  windSpeed: number | string;
}

@Component({
  selector: 'app-hourly-strip',
  imports: [MetricValuePipe, WeatherIconUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hourly-strip.html',
  styleUrl: './hourly-strip.scss',
})
export class HourlyStrip {
  readonly hours = input<HourlyWeather[]>([]);
  readonly currentIndex = input<number | null>(null);
  readonly sunrise = input<Date | string | undefined>(undefined);
  readonly sunset = input<Date | string | undefined>(undefined);
  readonly selectedIndex = input<number | null>(null);

  readonly hourSelected = output<number | null>();

  protected readonly i18n = inject(I18nService);
  protected readonly units = inject(SettingsService).unitSystem;
  protected readonly speedUnit = computed(() => speedUnitLabel(this.units()));

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  private readonly cardElements = viewChildren('hourCard', { read: ElementRef });

  protected readonly canScrollPrev = signal(false);
  protected readonly canScrollNext = signal(false);
  protected readonly dragging = signal(false);

  protected readonly cards = computed<HourCard[]>(() => {
    const current = this.currentIndex();
    const units = this.units();
    return this.hours().map((hour, index) => ({
      hour,
      label: current === index ? this.i18n.t('weather.now') : hourLabel(hour.time),
      isDay: isDaytime(hour.time, this.sunrise(), this.sunset()),
      isPast: current !== null && index < current,
      // Pfeil zeigt in die Richtung, in die der Wind weht (Angabe ist die Herkunft)
      windRotation: hour.windDirection10m === undefined ? null : hour.windDirection10m + 180,
      windSpeed: hour.windSpeed10m === undefined ? '–' : convertSpeed(hour.windSpeed10m, units),
    }));
  });

  // Ändert sich nur bei einem anderen Tag, nicht bei jedem Neuladen der Daten
  private readonly dayKey = computed(() => String(this.hours()[0]?.time ?? '').slice(0, 10));

  private dragStartX = 0;
  private dragStartScroll = 0;
  private pointerDown = false;
  private suppressNextClick = false;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const element = this.scroller().nativeElement;
      const observer = new ResizeObserver(() => this.updateScrollState());
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    // Bei neuem Tag zur aktuellen Stunde springen (heute) bzw. an den Anfang (andere Tage).
    // Eine Stunde davor bleibt sichtbar, damit "Jetzt" nicht im ausgeblendeten Rand liegt.
    afterRenderEffect(() => {
      this.dayKey();
      const current = this.currentIndex();
      untracked(() => this.scrollToIndex(Math.max(0, (current ?? 0) - 1)));
    });
  }

  protected onCardClick(index: number): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    this.hourSelected.emit(this.selectedIndex() === index ? null : index);
  }

  protected scrollPage(direction: 1 | -1): void {
    const element = this.scroller().nativeElement;
    element.scrollBy({ left: direction * element.clientWidth * SCROLL_PAGE_FACTOR, behavior: 'smooth' });
  }

  protected updateScrollState(): void {
    const element = this.scroller().nativeElement;
    const maxScroll = element.scrollWidth - element.clientWidth;
    this.canScrollPrev.set(element.scrollLeft > 1);
    this.canScrollNext.set(element.scrollLeft < maxScroll - 1);
  }

  // Ziehen mit der Maus. Touch und Trackpad scrollen bereits nativ.
  protected onPointerDown(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || event.button !== 0) {
      return;
    }
    this.pointerDown = true;
    this.suppressNextClick = false;
    this.dragStartX = event.clientX;
    this.dragStartScroll = this.scroller().nativeElement.scrollLeft;
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.pointerDown) {
      return;
    }
    const element = this.scroller().nativeElement;
    const deltaX = event.clientX - this.dragStartX;
    if (!this.dragging() && Math.abs(deltaX) > DRAG_THRESHOLD_PX) {
      this.dragging.set(true);
      // Capture erst beim Ziehen setzen, sonst landet ein normaler Klick nicht mehr auf der Karte
      element.setPointerCapture(event.pointerId);
    }
    if (this.dragging()) {
      element.scrollLeft = this.dragStartScroll - deltaX;
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.pointerDown) {
      return;
    }
    this.pointerDown = false;
    if (this.dragging()) {
      this.dragging.set(false);
      this.suppressNextClick = true;
      const element = this.scroller().nativeElement;
      if (element.hasPointerCapture(event.pointerId)) {
        element.releasePointerCapture(event.pointerId);
      }
    }
  }

  private scrollToIndex(index: number): void {
    const element = this.scroller().nativeElement;
    const card = this.cardElements()[index]?.nativeElement as HTMLElement | undefined;
    // Der Scroller ist position: relative, daher ist offsetLeft relativ zu seinem Inhalt.
    // Genau auf den Kartenanfang springen, sonst zieht scroll-snap die Position wieder zurück.
    const left = card ? card.offsetLeft : 0;
    element.scrollTo({ left, behavior: 'auto' });
    this.updateScrollState();
  }
}
