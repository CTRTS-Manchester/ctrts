import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookingService, SlotTakenError } from '../../shared/booking.service';
import { Calendar } from '../../shared/calendar';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import {
  formatLongDate,
  formatTime,
  isBookableDate,
  isSlotPast,
  slotsForDate,
} from '../../shared/schedule';
import { BUSINESS, SERVICES } from '../../shared/services.data';

@Component({
  selector: 'app-book',
  imports: [Calendar, Icon, PageHeader, RouterLink],
  templateUrl: './book.html',
  styleUrl: './book.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Book {
  private readonly booking = inject(BookingService);
  protected readonly configured = this.booking.configured;
  protected readonly services = SERVICES;
  protected readonly biz = BUSINESS;
  protected readonly isBookableDate = isBookableDate;
  protected readonly formatTime = formatTime;
  protected readonly formatLongDate = formatLongDate;

  protected readonly date = signal<string | null>(null);
  protected readonly time = signal<string | null>(null);
  protected readonly taken = signal<Set<string>>(new Set());
  protected readonly loadingSlots = signal(false);
  protected readonly loadError = signal(false);

  // form
  protected readonly name = signal('');
  protected readonly phone = signal('');
  protected readonly service = signal('');
  protected readonly email = signal('');
  protected readonly notes = signal('');
  protected readonly touched = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly confirmed = signal<{ date: string; time: string; service: string; name: string } | null>(null);

  protected readonly slots = computed(() => {
    const d = this.date();
    if (!d) return [];
    const taken = this.taken();
    return slotsForDate(d).map((t) => ({ time: t, available: !taken.has(t) && !isSlotPast(d, t) }));
  });

  protected readonly hasOpenSlots = computed(() => this.slots().some((s) => s.available));

  protected readonly errors = computed(() => ({
    name: this.name().trim() ? null : 'Please enter your name.',
    phone: this.phone().replace(/\D/g, '').length >= 10 ? null : 'Please enter a 10-digit phone number.',
    service: this.service() ? null : 'Please choose a service.',
    email:
      !this.email().trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim())
        ? null
        : 'Please enter a valid email or leave it blank.',
  }));

  protected readonly valid = computed(() => Object.values(this.errors()).every((e) => !e));

  private unsub: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.unsub?.());
  }

  protected pickDate(d: string) {
    if (d === this.date()) return;
    this.date.set(d);
    this.time.set(null);
    this.submitError.set(null);
    this.unsub?.();
    this.taken.set(new Set());
    if (!this.configured) return;
    this.loadingSlots.set(true);
    this.loadError.set(false);
    this.unsub = this.booking.watchTakenSlots(
      d,
      (times) => {
        this.taken.set(times);
        this.loadingSlots.set(false);
        // If the chosen time got booked by someone else meanwhile, clear it.
        const t = this.time();
        if (t && times.has(t)) this.time.set(null);
      },
      () => {
        this.loadingSlots.set(false);
        this.loadError.set(true);
      },
    );
  }

  protected pickTime(t: string) {
    this.time.set(t);
    this.submitError.set(null);
    queueMicrotask(() =>
      document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  protected async submit(ev: Event) {
    ev.preventDefault();
    this.touched.set(true);
    const date = this.date();
    const time = this.time();
    if (!date || !time || !this.valid() || this.submitting()) return;

    this.submitting.set(true);
    this.submitError.set(null);
    try {
      await this.booking.book({
        date,
        time,
        name: this.name(),
        phone: this.phone(),
        service: this.service(),
        email: this.email(),
        notes: this.notes(),
      });
      this.confirmed.set({ date, time, service: this.service(), name: this.name().trim() });
      this.unsub?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      if (e instanceof SlotTakenError) {
        this.time.set(null);
        this.submitError.set('Sorry, someone just booked that time. Please pick another slot.');
      } else {
        console.error(e);
        this.submitError.set(`Something went wrong. Please try again or call us at ${BUSINESS.phone}.`);
      }
    } finally {
      this.submitting.set(false);
    }
  }

  protected val(ev: Event) {
    return (ev.target as HTMLInputElement).value;
  }
}
