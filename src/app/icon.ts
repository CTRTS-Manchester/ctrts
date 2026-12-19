import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Simple inline SVG icon set (24x24, stroke-based). */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  styles: `:host{display:inline-flex;width:1em;height:1em} svg{width:100%;height:100%}`,
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      @switch (name()) {
        @case ('car') {
          <path d="M5 16V11l2-5h10l2 5v5" /><path d="M3 16h18v3H3z" /><path d="M5 11h14" />
          <circle cx="7.5" cy="16" r="1.4" /><circle cx="16.5" cy="16" r="1.4" />
        }
        @case ('document') {
          <path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /><path d="M9 11h6M9 14h6M9 17h4" />
        }
        @case ('clock') { <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /> }
        @case ('check') { <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /> }
        @case ('tow') {
          <path d="M2 16v-3l2-3h6l2 3v3" /><path d="M12 16h6V9l3-4" /><path d="M21 5v3" />
          <circle cx="5" cy="17" r="1.5" /><circle cx="15" cy="17" r="1.5" />
        }
        @case ('map') { <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /> }
        @case ('plate') { <rect x="2.5" y="7" width="19" height="10" rx="2" /><path d="M7 12h10" /><circle cx="5" cy="9.5" r=".4" /><circle cx="19" cy="9.5" r=".4" /> }
        @case ('copy') { <rect x="8" y="8" width="12" height="13" rx="1.5" /><path d="M16 8V4.5A1.5 1.5 0 0 0 14.5 3h-9A1.5 1.5 0 0 0 4 4.5v12A1.5 1.5 0 0 0 5.5 18H8" /> }
        @case ('handshake') {
          <path d="M2 11l4-4 4 2 3-2 3 1 6 4" /><path d="M6 7v7l5 5c.8.8 2 .8 2.8 0L19 14" /><path d="M10 13l3 3M12 11l3 3" />
        }
        @case ('phone') { <path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" /> }
        @case ('message') { <path d="M4 5h16v11H9l-5 4z" /> }
        @case ('pin') { <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /> }
        @case ('menu') { <path d="M4 7h16M4 12h16M4 17h16" /> }
        @case ('close') { <path d="M6 6l12 12M18 6L6 18" /> }
        @case ('chevron') { <path d="M6 9l6 6 6-6" /> }
        @case ('bolt') { <path d="M13 2L4 14h7l-1 8 9-12h-7z" /> }
        @case ('shield') { <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /> }
        @case ('smile') { <circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" /><path d="M9 9.5h.01M15 9.5h.01" /> }
        @case ('calendar') { <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M8.5 15l2 2 4-4" /> }
        @case ('mail') { <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /> }
      }
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<string>();
}
