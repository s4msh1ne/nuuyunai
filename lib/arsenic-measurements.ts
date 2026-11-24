import measurements from "@/lib/thailand-arsenic-measurements.json";

export type Measurement = (typeof measurements)[number];

export const arsenicStandard = 0.01;
export const levels = {
  safe: { label: "ต่ำกว่าเกณฑ์", range: "< 0.01" },
  threshold: { label: "เท่ากับเกณฑ์", range: "= 0.01" },
  risk: { label: "เกินเกณฑ์", range: "> 0.01 ถึง < 0.50" },
  danger: { label: "ระดับวิกฤต", range: "≥ 0.50" },
} as const;
export type Level = keyof typeof levels;

export function getLevel(value: number): Level {
  if (value >= 0.5) return "danger";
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

function periodOrder({ month, year }: Measurement) {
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

// Converted from the supplied CSV. A lab reporting limit, ND, and missing
// reading have no measured concentration and cannot assign a map level.
for (const entry of [...measurements].sort(
  (a, b) => periodOrder(b) - periodOrder(a) || b.round - a.round,
)) {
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
  if (raw === "ND") return "ตรวจไม่พบ (ND)";
  return `${raw} mg/L`;
}
