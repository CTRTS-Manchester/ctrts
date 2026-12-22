import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Appointment, BookingService } from '../../shared/booking.service';
import { Calendar } from '../../shared/calendar';
import { formatPhone } from '../../shared/contact';
import { ADMIN_EMAIL } from '../../shared/firebase.config';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { SERVICES } from '../../shared/services.data';
import { TIME_ZONE, addDays, formatLongDate, formatTime, nowInBusinessTz, slotsForDate } from '../../shared/schedule';

/** How far back the admin view loads past appointments. */
const HISTORY_DAYS = 60;

@Component({
  selector: 'app-admin',
  imports: [Calendar, Icon, PageHeader],
  templateUrl: './admin.html',
  styleUrl: './admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Admin {
  protected readonly booking = inject(BookingService);
  protected readonly formatTime = formatTime;
  protected readonly formatLongDate = formatLongDate;
  protected readonly formatPhone = formatPhone;
  protected readonly today = nowInBusinessTz().date;

  protected readonly user = this.booking.user;
  protected readonly isAdmin = computed(() => this.booking.isAdmin(this.user()));
  protected readonly authError = signal<string | null>(null);
  protected readonly authInfo = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly email = signal(ADMIN_EMAIL);
  protected readonly password = signal('');

  protected readonly appointments = signal<Appointment[]>([]);
  protected readonly loadError = signal<string | null>(null);
  protected readonly date = signal(this.today);
  protected readonly confirmCancel = signal<string | null>(null);
  protected readonly cancelling = signal<string | null>(null);

  protected readonly counts = computed(() => {
    const c: Record<string, number> = {};
    for (const a of this.appointments()) c[a.date] = (c[a.date] ?? 0) + 1;
    return c;
  });

  /** Every 15-min slot for the selected day, with its booking if any. */
  protected readonly daySlots = computed(() => {
    const d = this.date();
    const byTime = new Map(this.appointments().filter((a) => a.date === d).map((a) => [a.time, a]));
    // include bookings outside current opening hours (e.g. hours were changed later)
    const times = [...new Set([...slotsForDate(d), ...byTime.keys()])].sort();
    return times.map((time) => ({ time, appt: byTime.get(time) ?? null }));
  });

  protected readonly filters = [
    { key: 'all', label: 'All' },
    { key: 'open', label: 'Open' },
    { key: 'booked', label: 'Booked' },
  ] as const;
  protected readonly filter = signal<'all' | 'open' | 'booked'>('all');

  protected readonly filterCounts = computed(() => {
    const all = this.daySlots().length;
    const booked = this.daySlots().filter((s) => s.appt).length;
    return { all, open: all - booked, booked };
  });

  protected readonly visibleSlots = computed(() => {
    const f = this.filter();
    return this.daySlots().filter((s) => f === 'all' || (f === 'booked') === !!s.appt);
  });

  protected readonly upcoming = computed(() => {
    const now = nowInBusinessTz();
    const nowTime = `${String(Math.floor(now.minutes / 60)).padStart(2, '0')}:${String(now.minutes % 60).padStart(2, '0')}`;
    return this.appointments()
      .filter((a) => a.date > now.date || (a.date === now.date && a.time >= nowTime))
      .slice(0, 8);
  });

  protected readonly allDates = () => true;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Keep the admin page out of search results.
    const meta = inject(Meta);
    meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    destroyRef.onDestroy(() => meta.removeTag("name='robots'"));
    destroyRef.onDestroy(this.booking.watchAuth());

    let unsub: (() => void) | null = null;
    effect(() => {
      unsub?.();
      unsub = null;
      this.appointments.set([]);
      if (!this.isAdmin()) return;
      unsub = this.booking.watchAppointments(
        addDays(this.today, -HISTORY_DAYS),
        (list) => {
          this.appointments.set(list);
          this.loadError.set(null);
        },
        (e) => {
          console.error(e);
          this.loadError.set('Could not load appointments. Check that the Firestore rules are published.');
        },
      );
    });
    destroyRef.onDestroy(() => unsub?.());
  }

  protected async signIn(ev: Event) {
    ev.preventDefault();
    if (!this.email().trim() || !this.password()) {
      this.authError.set('Enter your email and password.');
      return;
    }
    await this.run(async () => {
      await this.booking.signIn(this.email(), this.password());
      this.password.set('');
    });
  }

  protected forgot() {
    if (!this.email().trim()) {
      this.authError.set('Enter your email first, then tap “Forgot password?”.');
      return;
    }
    return this.run(async () => {
      await this.booking.resetPassword(this.email());
      this.authInfo.set(`If an account exists for ${this.email().trim()}, a reset link is on its way.`);
    });
  }

  protected sendVerification() {
    return this.run(async () => {
      await this.booking.sendVerification();
      this.authInfo.set('Verification link sent. Check the inbox (and spam folder).');
    });
  }

  protected checkVerified() {
    return this.run(async () => {
      await this.booking.refreshUser();
      if (!this.booking.isAdmin(this.user())) {
        this.authError.set('Not verified yet. Click the link in the email first, then try again.');
      }
    });
  }

  /** Runs an auth action with busy state and friendly errors. */
  private async run(fn: () => Promise<void>) {
    this.authError.set(null);
    this.authInfo.set(null);
    this.busy.set(true);
    try {
      await fn();
    } catch (e: any) {
      const code: string = e?.code ?? '';
      this.authError.set(
        code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email'
          ? 'Incorrect email or password.'
          : code === 'auth/too-many-requests'
            ? 'Too many attempts. Please wait a few minutes and try again.'
            : 'Something went wrong. Please try again.',
      );
      if (!code.startsWith('auth/')) console.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected val(ev: Event) {
    return (ev.target as HTMLInputElement).value;
  }

  protected async cancel(id: string) {
    this.cancelling.set(id);
    try {
      await this.booking.cancel(id);
      this.confirmCancel.set(null);
    } catch (e) {
      console.error(e);
      this.loadError.set('Could not cancel that appointment. Please try again.');
    } finally {
      this.cancelling.set(null);
    }
  }

  protected goTo(date: string) {
    this.date.set(date);
    this.confirmCancel.set(null);
  }

  /** Stable colour per service for the tag (1–6). */
  protected serviceColor(service: string) {
    const i = SERVICES.findIndex((s) => s.name === service);
    return i < 0 ? 0 : (i % 6) + 1;
  }

  protected bookedOn(a: Appointment) {
    const d = a.createdAt?.toDate?.();
    return d
      ? d.toLocaleString('en-US', { timeZone: TIME_ZONE, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
      : '—';
  }

  protected shortDate(date: string) {
    return formatLongDate(date).replace(/, \d{4}$/, '');
  }
}
