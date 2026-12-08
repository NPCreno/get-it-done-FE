// Pure row builders for ChartDataTable. Each takes the same prop array its chart renders,
// so the table can never show different numbers than the chart.

export type TableRow = (string | number)[];

export interface TrendPoint {
  day: string;
  completed: number;
}

export interface DistributionPoint {
  title: string;
  value: number;
}

export const TREND_COLUMNS = ["Day", "Completed"];
export const DISTRIBUTION_COLUMNS = ["Project", "Completed"];

export function trendRows(data: TrendPoint[]): TableRow[] {
  return data.map((d) => [d.day, d.completed]);
}

export function distributionRows(data: DistributionPoint[]): TableRow[] {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  return [...data.map((d) => [d.title, d.value]), ["Total", total]];
}

