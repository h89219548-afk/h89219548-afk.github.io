/** Shared UI pieces. */
export const StatGrid = ({ items }: { items: [string, string][] }) => (
  <dl className="politics-stats">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
);
