import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Icon } from './icon';
import { addDays, nowInBusinessTz, parseDate } from './schedule';

interface Cell {
  date: string;
  day: number;
  inMonth: boolean;
  enabled: boolean;
  today: boolean;
  count: number;
}

/** Month calendar. Dates are 'YYYY-MM-DD' strings. */
@Component({
  selector: 'app-calendar',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cal">
      <div class="cal__head">
        <button type="button" class="cal__nav" (click)="shift(-1)" [disabled]="!canGoBack()" aria-label="Previous month">
          <app-icon name="chevron" class="rot-l" />
        </button>
        <span class="cal__month" aria-live="polite">{{ monthLabel() }}</span>
        <button type="button" class="cal__nav" (click)="shift(1)" aria-label="Next month">
          <app-icon name="chevron" class="rot-r" />
        </button>
      </div>
      <div class="cal__grid" role="grid">
        @for (w of weekdays; track w) {
          <span class="cal__wd" aria-hidden="true">{{ w }}</span>
        }
        @for (c of cells(); track c.date) {
          <button
            type="button"
            class="cal__day"
            [class.out]="!c.inMonth"
            [class.today]="c.today"
            [class.selected]="c.date === selected()"
            [disabled]="!c.enabled"
            [attr.aria-pressed]="c.date === selected()"
            [attr.aria-label]="ariaLabel(c)"
            (click)="select.emit(c.date)"
          >
            {{ c.day }}
            @if (c.count) {
              <span class="cal__count">{{ c.count }}</span>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .cal { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px; box-shadow: var(--shadow); min-width: 0; }
    .cal__head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
    .cal__month { font-weight: 800; color: var(--navy-800); font-size: 1.1rem; }
    .cal__nav { width: 38px; height: 38px; border-radius: 50%; border: 0; background: var(--navy-50); display: grid; place-items: center; font-size: 1.2rem; color: var(--navy-800); }
    .cal__nav:disabled { opacity: .35; cursor: default; }
    .rot-l { transform: rotate(90deg); } .rot-r { transform: rotate(-90deg); }
    .cal__grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .cal__wd { text-align: center; font-size: .75rem; font-weight: 700; color: var(--muted); padding: 4px 0; }
    .cal__day { position: relative; min-width: 0; padding: 0; aspect-ratio: 1; border: 1.5px solid transparent; border-radius: 10px; background: var(--navy-50); font-weight: 600; font-size: .92rem; color: var(--ink); }
    .cal__day:hover:not(:disabled) { border-color: var(--navy-700); }
    .cal__day:disabled { background: none; color: #b5bdcc; cursor: default; }
    .cal__day.out { visibility: hidden; }
    .cal__day.today { border-color: var(--line); }
    .cal__day.selected { background: var(--navy-800); color: var(--white); border-color: var(--navy-800); }
    .cal__count { position: absolute; top: -5px; right: -5px; z-index: 1; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: #1fa35b; color: #fff; font-size: .62rem; font-weight: 700; line-height: 16px; box-shadow: 0 0 0 2px var(--white); }
  `,
})
export class Calendar {
  /** Currently selected date. */
  readonly selected = input<string | null>(null);
  /** Which dates can be clicked. */
  readonly isEnabled = input<(date: string) => boolean>(() => true);
  /** Optional badge count per date (e.g. number of bookings). */
  readonly counts = input<Record<string, number>>({});
  /** Allow navigating to months before the current one. */
  readonly allowPast = input(false);
  readonly select = output<string>();

  protected readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  private readonly today = nowInBusinessTz().date;
  /** First day of the displayed month, 'YYYY-MM-01'. */
  protected readonly month = signal(this.today.slice(0, 8) + '01');

  protected readonly monthLabel = computed(() =>
    parseDate(this.month()).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }),
  );

  protected readonly canGoBack = computed(() => this.allowPast() || this.month() > this.today.slice(0, 8) + '01');

  protected readonly cells = computed<Cell[]>(() => {
    const first = this.month();
    const start = addDays(first, -parseDate(first).getUTCDay());
    const enabled = this.isEnabled();
    const counts = this.counts();
    const out: Cell[] = [];
    for (let i = 0; i < 42; i++) {
      const date = addDays(start, i);
      const inMonth = date.slice(0, 7) === first.slice(0, 7);
      out.push({
        date,
        day: parseDate(date).getUTCDate(),
        inMonth,
        enabled: inMonth && enabled(date),
        today: date === this.today,
        count: counts[date] ?? 0,
      });
    }
    // drop a trailing week that's entirely outside the month
    return out.slice(35).every((c) => !c.inMonth) ? out.slice(0, 35) : out;
  });

  protected shift(delta: number) {
    const d = parseDate(this.month());
    d.setUTCMonth(d.getUTCMonth() + delta);
    this.month.set(d.toISOString().slice(0, 8) + '01');
  }

  protected ariaLabel(c: Cell) {
    const label = parseDate(c.date).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
    return c.count ? `${label}, ${c.count} booked` : label;
  }
}
