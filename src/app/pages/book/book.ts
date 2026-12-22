import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ConfirmationResult } from 'firebase/auth';
import { BookingService, SlotTakenError } from '../../shared/booking.service';
import { Calendar } from '../../shared/calendar';
import { emailProblem, emailSuggestion, formatPhone, toE164 } from '../../shared/contact';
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
  protected readonly formatPhone = formatPhone;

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

  // phone verification
  protected readonly phoneE164 = computed(() => toE164(this.phone()));
  /** The number proven by SMS code (stays valid only while the field still holds that number). */
  protected readonly verifiedPhone = signal<string | null>(null);
  protected readonly phoneVerified = computed(
    () => !!this.verifiedPhone() && this.verifiedPhone() === this.phoneE164(),
  );
  protected readonly verifyStep = signal<'idle' | 'sending' | 'code' | 'checking'>('idle');
  protected readonly phoneBlurred = signal(false);
  /** Checks the number as it's typed (after leaving the box, or once it's long enough). */
  protected readonly phoneHint = computed(() => {
    const v = this.phone().trim();
    const digits = v.replace(/\D/g, '').replace(/^1(?=\d{10})/, '');
    const show = this.touched() || this.phoneBlurred() || digits.length >= 10;
    if (!show || this.phoneE164()) return null;
    if (!v) return this.touched() ? 'Please enter your mobile number.' : null;
    if (/[a-z]/i.test(v)) return 'Use numbers only.';
    if (digits.length < 10) return `That’s ${digits.length} digits. US numbers have 10 (area code + number).`;
    if (digits.length > 10) return 'That’s too many digits for a US number.';
    return 'That doesn’t look like a valid US number. Check the area code.';
  });
  protected readonly codeSentTo = signal<string | null>(null);
  protected readonly code = signal('');
  protected readonly verifyError = signal<string | null>(null);
  private confirmation: ConfirmationResult | null = null;

  // email
  protected readonly emailSuggestion = computed(() => emailSuggestion(this.email()));
  protected readonly emailBlurred = signal(false);

  protected readonly slots = computed(() => {
    const d = this.date();
    if (!d) return [];
    const taken = this.taken();
    return slotsForDate(d).map((t) => ({ time: t, available: !taken.has(t) && !isSlotPast(d, t) }));
  });

  protected readonly hasOpenSlots = computed(() => this.slots().some((s) => s.available));

  protected readonly errors = computed(() => ({
    name: this.name().trim() ? null : 'Please enter your name.',
    phone: this.phoneVerified() ? null : 'Please verify your mobile number.',
    service: this.service() ? null : 'Please choose a service.',
    email: emailProblem(this.email()),
  }));

  protected readonly valid = computed(() => Object.values(this.errors()).every((e) => !e));

  private unsub: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.unsub?.();
      this.booking.signOutCustomer();
    });
  }

  /* ---------- phone verification ---------- */

  protected onPhoneInput(v: string) {
    this.phone.set(v);
    this.verifyError.set(null);
    // Typing a different number cancels a pending code.
    if (this.codeSentTo() && toE164(v) !== this.codeSentTo()) this.resetVerify();
  }

  private resetVerify() {
    this.verifyStep.set('idle');
    this.codeSentTo.set(null);
    this.code.set('');
    this.confirmation = null;
  }

  protected async sendCode() {
    const e164 = this.phoneE164();
    if (!e164) {
      this.verifyError.set('Enter a valid 10-digit US phone number first.');
      return;
    }
    if (this.verifyStep() === 'sending') return;
    this.verifyStep.set('sending');
    this.verifyError.set(null);
    try {
      this.confirmation = await this.booking.sendPhoneCode(e164, 'recaptcha-box');
      this.codeSentTo.set(e164);
      this.code.set('');
      this.verifyStep.set('code');
      queueMicrotask(() => document.getElementById('code')?.focus());
    } catch (e: any) {
      console.error(e);
      this.verifyStep.set(this.codeSentTo() ? 'code' : 'idle');
      this.verifyError.set(this.authMessage(e?.code));
    }
  }

  protected async checkCode(ev?: Event) {
    ev?.preventDefault();
    const code = this.code().replace(/\D/g, '');
    if (code.length !== 6 || !this.confirmation || this.verifyStep() === 'checking') {
      if (code.length !== 6) this.verifyError.set('Enter the 6-digit code from the text message.');
      return;
    }
    this.verifyStep.set('checking');
    this.verifyError.set(null);
    try {
      const cred = await this.confirmation.confirm(code);
      this.verifiedPhone.set(cred.user.phoneNumber);
      this.resetVerify();
    } catch (e: any) {
      console.error(e);
      this.verifyStep.set('code');
      this.verifyError.set(this.authMessage(e?.code));
    }
  }

  private authMessage(code: string | undefined): string {
    switch (code) {
      case 'auth/invalid-phone-number':
        return 'That phone number doesn’t look right. Please check it.';
      case 'auth/invalid-verification-code':
        return 'That code is incorrect. Please check the text and try again.';
      case 'auth/code-expired':
      case 'auth/session-expired':
        return 'That code expired. Tap “Resend code” to get a new one.';
      case 'auth/too-many-requests':
      case 'auth/quota-exceeded':
        return `Too many attempts. Please wait a few minutes, or call us at ${BUSINESS.phone}.`;
      case 'auth/invalid-app-credential':
      case 'auth/captcha-check-failed':
        // reCAPTCHA rejected. Real numbers always fail like this on localhost (use a test number there).
        return 'We couldn’t confirm you’re not a robot. Please refresh the page and try again.';
      case 'auth/network-request-failed':
        return 'Network problem. Check your connection and try again.';
      case 'auth/admin-restricted-operation':
        // Firebase console → Authentication → Settings → User actions → "Enable create (sign-up)" is off.
        return `Online phone verification is turned off right now. Please call or text ${BUSINESS.phone} to book. (code: sign-up disabled)`;
      case 'auth/operation-not-allowed':
        return `Phone verification isn’t enabled yet. Please call or text ${BUSINESS.phone} to book. (code: phone provider off)`;
      default:
        return `We couldn’t verify your number right now. Please call or text ${BUSINESS.phone} to book.`
          + (code ? ` (code: ${code.replace('auth/', '')})` : '');
    }
  }

  /* ---------- email ---------- */

  protected useSuggestion() {
    const s = this.emailSuggestion();
    if (s) this.email.set(s);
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
    const phone = this.verifiedPhone()!;

    this.submitting.set(true);
    this.submitError.set(null);
    try {
      await this.booking.book({
        date,
        time,
        name: this.name(),
        phone,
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
