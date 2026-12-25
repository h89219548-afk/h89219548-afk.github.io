export function formatPhase(phase: number, total: number): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(phase)} / ${pad(total)}`;
}
