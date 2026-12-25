const P = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10', bank: 'M3 9l9-5 9 5zM6 10v8M10 10v8M14 10v8M18 10v8M3 20h18',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-7', users: 'M9 11a3 3 0 100-6 3 3 0 000 6M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 010 6M18 14c2 1 3 3 3 6',
  shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', link: 'M9 15l6-6M8 11l-3 3a4 4 0 005 5l3-3M16 13l3-3a4 4 0 00-5-5l-3 3',
  build: 'M4 21V8l8-5 8 5v13M9 21v-6h6v6', cube: 'M12 3l8 5v8l-8 5-8-5V8zM4 8l8 5 8-5M12 13v8',
  menu: 'M4 6h16M4 12h16M4 18h16', play: 'M7 5l12 7-12 7z', pause: 'M8 5v14M16 5v14',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01', check: 'M4 12l5 5L20 6', box: 'M5 5h14v14H5z',
  star: 'M12 3l3 6 6 1-4.5 4 1 7-5.5-3-5.5 3 1-7L3 10l6-1z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c4 5 4 13 0 18-4-5-4-13 0-18',
  north: 'M12 3l6 18-6-4-6 4z', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  target: 'M12 7a5 5 0 100 10 5 5 0 000-10M12 2v3M12 19v3M2 12h3M19 12h3',
  info: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 11v6M12 7h.01',
};
export const Icon = ({ name, label }: { name: keyof typeof P; label?: string }) => (
  <svg className="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path d={P[name]} /></svg>
);
