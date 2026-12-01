const base = { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': true } as const;
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const PlayIcon = () => <svg {...base} fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>;
export const PauseIcon = () => <svg {...base} fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></svg>;
export const PrevIcon = () => <svg {...base} {...line}><path d="m15 6-6 6 6 6" /></svg>;
export const NextIcon = () => <svg {...base} {...line}><path d="m9 6 6 6-6 6" /></svg>;
export const DownIcon = () => <svg {...base} {...line}><path d="m6 9 6 6 6-6" /></svg>;
export const BookmarkIcon = ({ filled }: { filled?: boolean }) => <svg {...base} {...line} fill={filled ? 'currentColor' : 'none'}><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4.2L6 21Z" /></svg>;
export const CloseIcon = () => <svg {...base} {...line}><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const SpotifyIcon = () => <svg {...base} {...line}><path d="M5 8.600c4.600-1.4 10-1 14 1.200" strokeWidth={2.600} /><path d="M6.2 12.800c3.8-1.1 8.100-.7 11.200 1.100" strokeWidth={2.2} /><path d="M7.4 16.700c2.900-.8 6.100-.5 8.500.9" strokeWidth={1.900} /></svg>;
export const PlusIcon = () => <svg {...base} {...line} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>;
export const OverviewIcon = () => <svg {...base} {...line}><path d="m3 7 6-3 6 3 6-3v13l-6 3-6-3-6 3V7Zm6-3v13m6-10v13" /></svg>;
export const TargetIcon = () => <svg {...base} {...line}><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>;
export const ExpandIcon = () => <svg {...base} {...line} strokeWidth={2.4}><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></svg>;
export const SearchIcon = () => <svg {...base} {...line}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
export const PersonIcon = () => <svg {...base} {...line}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-3.6 4.4-5 8-5s6.500 1.4 8 5" /></svg>;
export const CameraIcon = () => <svg {...base} {...line}><path d="M3 8a2 2 0 0 1 2-2h2.5L9 4h6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /><circle cx="12" cy="12.5" r="3.5" /></svg>;
export const PinIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Z" />
    <circle cx="12" cy="10.5" r="2.3" />
  </svg>
);
export const LocateIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
  </svg>
);
