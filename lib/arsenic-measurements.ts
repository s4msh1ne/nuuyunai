import measurements from "@/lib/thailand-arsenic-measurements.json";

export type Measurement = (typeof measurements)[number];

export const arsenicStandard = 0.01;
export const levels = {
  safe: { label: "ต่ำกว่าเกณฑ์", range: "< 0.01" },
  threshold: { label: "เท่ากับเกณฑ์", range: "= 0.01" },
  risk: { label: "เกินเกณฑ์", range: "> 0.01 ถึง < 0.50" },
  danger: { label: "สูงกว่าเกณฑ์มาก", range: "≥ 0.50" },
} as const;
export type Level = keyof typeof levels;

export function getLevel(value: number): Level {
  if (value >= 0.5) return "danger";
  if (value > arsenicStandard) return "risk";
  if (value === arsenicStandard) return "threshold";
  return "safe";
}

const monthFormat = new Intl.DateTimeFormat("th-TH", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const dateFormat = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatMeasurementPeriod({
  period,
  round,
}: Pick<Measurement, "period" | "round">) {
  const label = period
    ? period.split("/").map(formatPeriodPart).join(" – ")
    : "ไม่ระบุช่วงเวลา";
  return round ? `${label} · รอบที่ ${round}` : label;
}

function formatPeriodPart(part: string) {
  if (/^\d{4}$/.test(part)) return String(Number(part) + 543);
  if (/^\d{4}-\d{2}$/.test(part)) {
    return monthFormat.format(new Date(`${part}-01T00:00:00Z`));
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(part)) {
    return dateFormat.format(new Date(`${part}T00:00:00Z`));
  }
  return part;
}

export type ProvinceMeasurements = {
  entries: Measurement[];
  peak?: Measurement & { value: number };
  aboveStandard: number;
  quantifiedCount: number;
};

export const measurementsByProvince = new Map<string, ProvinceMeasurements>();

function addMeasurement(summary: ProvinceMeasurements, entry: Measurement) {
  summary.entries.push(entry);
  const { value } = entry;
  if (value === null) return;
  summary.quantifiedCount++;
  if (value > arsenicStandard) summary.aboveStandard++;
  if (!summary.peak || value > summary.peak.value) {
    summary.peak = { ...entry, value };
  }
}

export function summarizeMeasurements(
  entries: Measurement[],
): ProvinceMeasurements {
  const summary: ProvinceMeasurements = {
    entries: [],
    aboveStandard: 0,
    quantifiedCount: 0,
  };
  for (const entry of entries) addMeasurement(summary, entry);
  return summary;
}

// Sort ranges by their last month. Only exact readings determine map colors.
for (const entry of [...measurements].sort(
  (a, b) =>
    (b.period.split("/").at(-1) ?? "").localeCompare(
      a.period.split("/").at(-1) ?? "",
    ) || (b.round ?? 0) - (a.round ?? 0),
)) {
  let province = measurementsByProvince.get(entry.provinceCode);
  if (!province) {
    province = { entries: [], aboveStandard: 0, quantifiedCount: 0 };
    measurementsByProvince.set(entry.provinceCode, province);
  }
  addMeasurement(province, entry);
}

export function formatMeasurement({ value, limit, qualifier }: Measurement) {
  if (value !== null) return `${value} mg/L`;
  if (limit !== null) return `${qualifier} ${limit} mg/L`;
  return "ตรวจไม่พบ (ND)";
}

export function getStationLabel({
  station,
  stationKey,
  district,
}: Measurement): string {
  const relocation = stationKey.endsWith(":before_move")
    ? "ก่อนย้ายจุด"
    : stationKey.endsWith(":after_move")
      ? "หลังย้ายจุด"
      : undefined;
  return [station, district && `อ.${district}`, relocation]
    .filter(Boolean)
    .join(" ");
}
