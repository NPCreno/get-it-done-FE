/** Board 18's donut: one stroke per non-zero value round a circle of radius `r`, starting at 12 o'clock. */
export function donutSegments(values: number[], r: number): { dasharray: string; dashoffset: number }[] {
  const c = 2 * Math.PI * r;
  const total = values.reduce((n, v) => n + Math.max(0, v), 0);
  if (total <= 0) return [];
  let start = 0;
  const out: { dasharray: string; dashoffset: number }[] = [];
  for (const v of values) {
    if (v <= 0) continue;
    const len = (v / total) * c;
    out.push({ dasharray: `${+len.toFixed(2)} ${+c.toFixed(2)}`, dashoffset: +(0 - start).toFixed(2) });
    start += len;
  }
  return out;
}
