import observations from "@/lib/thailand-arsenic-measurements.json";

export type Measurement = (typeof observations)[number];
export { observations };

// The dataset stores results in µg/L and screens against the WHO provisional
// guideline of 10 µg/L. The map keeps the same unit so censored results such as
// "<10 µg/L" stay comparable with measured values.
export const arsenicStandard = 10;
export const dangerStandard = 500;
export const levels = {
  safe: { label: "ต่ำกว่าเกณฑ์", range: "< 10" },
  threshold: { label: "เท่ากับเกณฑ์", range: "= 10" },
  risk: { label: "เกินเกณฑ์", range: "> 10 ถึง < 500" },
  danger: { label: "ระดับวิกฤต", range: "≥ 500" },
} as const;
export type Level = keyof typeof levels;

export function getLevel(value: number): Level {
  if (value >= dangerStandard) return "danger";
  if (value > arsenicStandard) return "risk";
  if (value === arsenicStandard) return "threshold";
  return "safe";
}

const thaiMonths = [
  ["ม.ค.", "มกราคม"],
  ["ก.พ.", "กุมภาพันธ์"],
  ["มี.ค.", "มีนาคม"],
  ["เม.ย.", "เมษายน"],
  ["พ.ค.", "พฤษภาคม"],
  ["มิ.ย.", "มิถุนายน"],
  ["ก.ค.", "กรกฎาคม"],
  ["ส.ค.", "สิงหาคม"],
  ["ก.ย.", "กันยายน"],
  ["ต.ค.", "ตุลาคม"],
  ["พ.ย.", "พฤศจิกายน"],
  ["ธ.ค.", "ธันวาคม"],
] as const;

export function formatMeasurementPeriod({
  month,
  year,
}: Pick<Measurement, "month" | "year">) {
  if (!year) return month || "ไม่ทราบช่วงเวลา";
  if (!month) return `ปี ${year}`;
  const fullMonth = thaiMonths.reduce(
    (label, [shortName, fullName]) =>
      label
        .replaceAll(`${shortName}(ต้น)`, `ต้น${fullName}`)
        .replaceAll(`${shortName}(ปลาย)`, `ปลาย${fullName}`)
        .replaceAll(shortName, fullName),
    month,
  );
  return `${fullMonth.replaceAll("–", " - ")} ${year}`;
}

function periodOrder({ date, month, year }: Measurement) {
  const timestamp = date ? Date.parse(date) : Number.NaN;
  if (!Number.isNaN(timestamp)) return timestamp;
  if (!year) return Number.NEGATIVE_INFINITY;
  // Sort ranges by their last month while displaying the original period.
  const lastMonth = month.split("–").at(-1) ?? month;
  const monthIndex = thaiMonths.findIndex(([name]) =>
    lastMonth.startsWith(name),
  );
  return year * 100 + monthIndex * 3 + (month.includes("(ต้น)") ? 0 : 1);
}

export type ProvinceMeasurements = {
  entries: Measurement[];
  peak?: Measurement & { value: number };
  aboveStandard: number;
  quantifiedCount: number;
};

export const measurementsByProvince = new Map<string, ProvinceMeasurements>();

// Rows without a resolved province still appear as map stations when they have
// coordinates, but they cannot contribute to a province's peak.
for (const entry of [...observations].sort(
  (a, b) => periodOrder(b) - periodOrder(a) || b.round - a.round,
)) {
  if (!entry.provinceCode) continue;
  let province = measurementsByProvince.get(entry.provinceCode);
  if (!province) {
    province = { entries: [], aboveStandard: 0, quantifiedCount: 0 };
    measurementsByProvince.set(entry.provinceCode, province);
  }
  province.entries.push(entry);
  const { value } = entry;
  if (value === null) continue;
  province.quantifiedCount++;
  if (value > arsenicStandard) province.aboveStandard++;
  if (!province.peak || value > province.peak.value) {
    province.peak = { ...entry, value };
  }
}

export function formatMeasurement({ raw }: Measurement) {
  if (raw === "-") return "ไม่มีค่าในไฟล์";
  if (raw === "ND") return "ตรวจไม่พบ (ไม่ทราบขีดจำกัด)";
  if (raw.includes("µg/L")) return raw;
  // Status-only strings such as "ไม่มีผลรายงาน" have no unit to append.
  if (/^[<>≤≥]?\s*\d/.test(raw)) return `${raw} µg/L`;
  return raw;
}
