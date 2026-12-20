import { ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DomSanitizer } from '@angular/platform-browser';
import { Icon } from '../../shared/icon';
import { BUSINESS, SERVICES } from '../../shared/services.data';

@Component({
  selector: 'app-home',
  imports: [Icon, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeMenu()' },
})
export class Home {
  private readonly doc = inject(DOCUMENT);

  protected readonly services = SERVICES;
  protected readonly biz = BUSINESS;
  protected readonly year = new Date().getFullYear();

  protected readonly menuOpen = signal(false);
  protected readonly openService = signal<string | null>(null);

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
    inject(DestroyRef).onDestroy(() => (this.doc.body.style.overflow = ''));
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
