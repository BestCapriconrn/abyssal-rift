const units = [
  { value: 1e68, label: '无量大数' },
  { value: 1e64, label: '不可思议' },
  { value: 1e60, label: '那由他' },
  { value: 1e56, label: '阿僧祇' },
  { value: 1e52, label: '恒河沙' },
  { value: 1e48, label: '极' },
  { value: 1e44, label: '载' },
  { value: 1e40, label: '正' },
  { value: 1e36, label: '涧' },
  { value: 1e32, label: '沟' },
  { value: 1e28, label: '穰' },
  { value: 1e24, label: '秭' },
  { value: 1e20, label: '垓' },
  { value: 1e16, label: '京' },
  { value: 1e12, label: '兆' },
  { value: 1e8, label: '亿' },
  { value: 1e6, label: '百万' },
];

export function gameNumber(value: number): string {
  if (!Number.isFinite(value)) return Number.isNaN(value) ? '–' : value < 0 ? '−∞' : '∞';
  const magnitude = Math.abs(value);
  if (magnitude >= 1e72) return value.toExponential(2);
  const index = units.findIndex(unit => magnitude >= unit.value);
  if (index < 0) return String(Math.trunc(value));
  const unit = units[index];
  const scaled = Number((value / unit.value).toFixed(2));
  const higherUnit = units[index - 1];
  if (higherUnit && Math.abs(scaled) >= higherUnit.value / unit.value) {
    return Number((value / higherUnit.value).toFixed(2)) + higherUnit.label;
  }
  return scaled + unit.label;
}
