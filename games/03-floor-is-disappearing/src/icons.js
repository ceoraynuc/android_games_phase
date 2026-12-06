// Show icon set: chunky rounded line icons drawn for this game (24-unit grid, 2.6 stroke, round
// caps), coloured with currentColor so they take the UI ink.
const S = (body, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICON = {
  // a squiggly spring with an up arrow
  spring: S('<path d="M7 20h10M8 16.5c2.6-1.6 5.4 1.6 8 0M8 13c2.6-1.6 5.4 1.6 8 0"/><path d="M12 10V3.5M8.8 6.5 12 3.3l3.2 3.2"/>'),
  // old TV with antenna = "studio" (home)
  tv: S('<rect x="3.5" y="8" width="17" height="12" rx="3.5"/><path d="M9 3.5 12 7l3-3.5"/><path d="M17 12.5v3"/>'),
  replay: S('<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4 4.5v4.3h4.3"/>'),
  next: S('<path d="M6 5.5 13 12l-7 6.5"/><path d="M13 5.5 20 12l-7 6.5"/>'),
  gear: S('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5"/>'),
  shirt: S('<path d="M8.5 3.5 4 6.5l2 4 2-1v11h8v-11l2 1 2-4-4.5-3c-.8 1.4-2 2.2-3.5 2.2S9.3 4.9 8.5 3.5Z"/>'),
  ticket: S('<path d="M3.5 7.5a2 2 0 0 0 0 4v5h17v-5a2 2 0 0 1 0-4v-3h-17Z" transform="translate(0 1)"/><path d="M14 5.5v13" stroke-dasharray="2 2.6"/>'),
  mic: S('<rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'),
  pause: S('<path d="M9 6v12M15 6v12"/>'),
  sound: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  mute: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
  back: S('<path d="M15 5 8 12l7 7"/>'),
  lock: S('<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'),
  check: S('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  skip: S('<path d="M6 5.5 14 12l-8 6.5Z"/><path d="M18 5.5v13"/>'),
  coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#FFD43B" stroke="#16306E" stroke-width="2.2"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#E8A800" stroke-width="1.4"/><path d="m12 7.6 1.3 2.8 3 .3-2.3 2 .7 3-2.7-1.6-2.7 1.6.7-3-2.3-2 3-.3Z" fill="#FF6FB5" stroke="#16306E" stroke-width="1"/></svg>',
  clap: S('<path d="M8.5 13.5 5 10a1.5 1.5 0 0 1 2.1-2.1l4.2 4.2M9.4 9.1 7.6 7.3a1.5 1.5 0 0 1 2.1-2.1l4.6 4.6M12.2 7.7l-.9-.9a1.5 1.5 0 0 1 2.1-2.1l4.8 4.8a6 6 0 0 1-8.5 8.5l-3.2-3.2"/><path d="M17.5 3.5 18.5 2M20.5 6.5 22 5.5"/>'),
  arrow: S('<path d="M12 20V5M6 10.5 12 4.5l6 6"/>'),
  exit: S('<path d="M14 4.5h4.5v15H14"/><path d="M10 8 6 12l4 4M6 12h9"/>'),
};
