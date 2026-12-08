export type ComparisonDelta = {
  current: number;
  previous: number | null;
  absolute: number | null;
  percent: number | null;
  percentLabel: string;
};

export function computeComparison(current: number, previous: number | null | undefined): ComparisonDelta {
  if (previous == null) {
    return { current, previous: null, absolute: null, percent: null, percentLabel: "—" };
  }
  const absolute = current - previous;
  let percent: number | null = null;
  let percentLabel = "—";
  if (previous === 0) {
    if (current === 0) percentLabel = "0%";
    else percentLabel = "New activity";
  } else {
    percent = (absolute / previous) * 100;
    const rounded = Math.round(percent * 10) / 10;
    if (!Number.isFinite(rounded)) percentLabel = "—";
    else percentLabel = `${rounded >= 0 ? "+" : ""}${rounded}%`;
  }
  return { current, previous, absolute, percent, percentLabel };
}

export function formatAbsoluteDelta(value: number | null): string {
  if (value == null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value}`;
}