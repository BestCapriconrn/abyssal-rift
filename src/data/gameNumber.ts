const units = [
  { value: 1e16, label: '京' },
  { value: 1e12, label: '兆' },
  { value: 1e8, label: '亿' },
  { value: 1e6, label: '百万' },
];

export function gameNumber(value: number): string {
  if (!Number.isFinite(value)) return Number.isNaN(value) ? '–' : value < 0 ? '−∞' : '∞';
  const magnitude = Math.abs(value);
  if (magnitude >= 1e21) return value.toExponential(2);
  const unit = units.find(candidate => magnitude >= candidate.value);
  return unit ? Number((value / unit.value).toFixed(2)) + unit.label : String(Math.trunc(value));
}
