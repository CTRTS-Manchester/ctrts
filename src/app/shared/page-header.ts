import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';
import { BUSINESS } from './services.data';

/** Slim header for inner pages (booking, admin). */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="ph">
      <div class="container ph__inner" [class.wide]="wide()">
        <a routerLink="/" class="ph__brand">
          <img src="logo-tight.png" alt="CT Registration and Title Services – home" width="1881" height="540" />
        </a>
        <div class="ph__actions">
          <a routerLink="/" class="btn btn--outline btn--sm ph__home">Home</a>
          <a class="btn btn--primary btn--sm" [href]="biz.phoneHref">
            <app-icon name="phone" /> <span class="ph__phone">{{ biz.phone }}</span>
          </a>
        </div>
      </div>
    </header>
  `,
  styles: `
    .ph { position: sticky; top: 0; z-index: 40; background: rgba(255,255,255,.95); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
    .ph__inner.wide { width: min(1480px, 100% - 40px); }
    .ph__inner { height: var(--header-h); display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .ph__brand img { height: 56px; width: auto; }
    .ph__actions { display: flex; gap: 8px; }
    @media (max-width: 560px) {
      .ph__brand img { height: 38px; }
      .ph__home { display: none; }
      .ph__phone { display: none; }
    }
  `,
})
export class PageHeader {
  /** Match the wider admin layout. */
  readonly wide = input(false);
  protected readonly biz = BUSINESS;
}
