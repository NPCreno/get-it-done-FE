/**
 * Board 18's trend drawing in a 300 × 130 box: the baseline at y 120, 11 px per task (the board's scale) until the
 * busiest day would pass the top grid line, then scaled to fit 100 px. No points draws the flat baseline.
 */
export function trendPaths(values: number[]): { line: string; area: string } {
  if (values.length === 0) return { line: "M0 120 L300 120", area: "M0 120 L300 120 Z" };
  const max = Math.max(...values, 0);
  const unit = max > 0 ? Math.min(11, 100 / max) : 0;
  const step = values.length > 1 ? 300 / (values.length - 1) : 0;
  const pts = values.map((v, i) => `${+(i * step).toFixed(2)} ${+(120 - v * unit).toFixed(2)}`);
  const line = values.length > 1 ? `M${pts.join(" L")}` : `M0 ${pts[0].split(" ")[1]} L300 ${pts[0].split(" ")[1]}`;
  return { line, area: `${line} L300 120 L0 120 Z` };
}
