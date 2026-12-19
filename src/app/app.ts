import { ChangeDetectionStrategy, Component, DOCUMENT, effect, inject, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Icon } from './icon';
import { BUSINESS, SERVICES } from './services.data';

@Component({
  selector: 'app-root',
  imports: [Icon],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeMenu()' },
})
export class App {
  private readonly doc = inject(DOCUMENT);

  protected readonly services = SERVICES;
  protected readonly biz = BUSINESS;
  protected readonly year = new Date().getFullYear();

  protected readonly menuOpen = signal(false);
  protected readonly openService = signal<string | null>(SERVICES[0].id);

  protected readonly appointmentHref =
    BUSINESS.bookingUrl ||
    BUSINESS.smsHref + '?body=' + encodeURIComponent("Hi, I'd like to make an appointment.");

  protected readonly mapsLink =
    'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(BUSINESS.mapsQuery);
  protected readonly mapEmbed = inject(DomSanitizer).bypassSecurityTrustResourceUrl(
    'https://www.google.com/maps?output=embed&q=' + encodeURIComponent(BUSINESS.mapsQuery),
  );

  constructor() {
    // Lock page scroll while the menu drawer is open.
    effect(() => {
      this.doc.body.style.overflow = this.menuOpen() ? 'hidden' : '';
    });
  }

  toggleMenu() {
    this.menuOpen.update((v) => !v);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  toggleService(id: string) {
    this.openService.update((cur) => (cur === id ? null : id));
  }

  /** From the burger menu: open the service card and scroll to it. */
  goToService(id: string) {
    this.closeMenu();
    this.openService.set(id);
    requestAnimationFrame(() =>
      this.doc.getElementById('svc-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  goTo(sectionId: string) {
    this.closeMenu();
    requestAnimationFrame(() =>
      this.doc.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }
}
