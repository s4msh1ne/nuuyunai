import { createHash } from "node:crypto";
import type { ArsenicAlert } from "@/lib/arsenic-alert-types";
import {
  formatMeasurement,
  formatMeasurementPeriod,
  getLevel,
  type Measurement,
  measurementsByProvince,
} from "@/lib/arsenic-measurements";
import { areaNews } from "@/lib/arsenic-news";
import provinces from "@/lib/thailand-provinces.json";

export const provinceNames = new Map(
  provinces.map(({ code, name }) => [code, name]),
);

function alertId(...parts: unknown[]) {
  return createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("hex")
    .slice(0, 32);
}

function classify(
  value?: number | null,
): Pick<ArsenicAlert, "level" | "advice"> {
  if (value == null) {
    return {
      level: "unknown",
      advice: "ติดตามประกาศท้องถิ่น และใช้น้ำดื่มที่ได้มาตรฐานสำหรับดื่มและทำอาหาร",
    };
  }
  const level = getLevel(value);
  if (level === "risk" || level === "danger") {
    return {
      level: "danger",
      advice:
        "งดดื่มหรือทำอาหารด้วยน้ำจากจุดที่ตรวจพบ ใช้น้ำดื่มที่ได้มาตรฐานและตรวจประกาศท้องถิ่น การต้มไม่กำจัดสารหนู",
    };
  }
  return {
    level: level === "threshold" ? "normal" : "safe",
    advice:
      "ผลนี้ใช้เทียบเฉพาะสารหนูในตัวอย่าง ให้ใช้น้ำที่ผ่านมาตรฐานน้ำดื่มสำหรับดื่มและทำอาหาร",
  };
}

const thaiMonths = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

function newsSortDate(date = "") {
  const match = date.match(/^(?:(\d{1,2}) )?(\S+) (\d{4})$/u);
  if (!match) return "";
  const month = thaiMonths.indexOf(match[2]) + 1;
  if (!month) return "";
  return `${Number(match[3]) - 543}-${String(month).padStart(2, "0")}-${(match[1] ?? "01").padStart(2, "0")}`;
}

const entries: { alert: ArsenicAlert; sortDate: string }[] = [];
for (const [code, { entries: measurements }] of measurementsByProvince) {
  const province = provinceNames.get(code);
  if (!province) continue;
  const batches = new Map<string, Measurement>();
  for (const sample of measurements) {
    if (!sample.period || sample.dateInconsistent) continue;
    const batch = JSON.stringify([sample.period, sample.round, sample.source]);
    const previous = batches.get(batch);
    // Use the highest quantified result in the report for this province.
    if (!previous || (sample.value ?? -1) > (previous.value ?? -1)) {
      batches.set(batch, sample);
    }
  }
  for (const [batch, sample] of batches) {
    entries.push({
      sortDate: sample.period.split("/").at(-1) ?? "",
      alert: {
        id: alertId("measurement", code, batch),
        provinceCode: code,
        title:
          sample.value === null
            ? "ผลตรวจสารหนูในน้ำผิวดิน"
            : "ค่าสารหนูสูงสุดที่วัดได้ในรายงาน",
        amount: formatMeasurement(sample),
        location: [
          sample.site || sample.station,
          sample.river,
          sample.district && `อ.${sample.district}`,
          `จ.${province}`,
        ]
          .filter(Boolean)
          .join(" · "),
        date: formatMeasurementPeriod(sample),
        source: sample.source,
        ...classify(sample.value),
      },
    });
  }
}

for (const news of areaNews) {
  for (const code of news.provinces) {
    const province = provinceNames.get(code);
    if (!province) continue;
    const result = news.waterResults?.[code];
    entries.push({
      sortDate: newsSortDate(news.date),
      alert: {
        id: alertId("news", code, news.href),
        provinceCode: code,
        title: news.title,
        amount: result ? `${result.valueMgL} mg/L` : "ยังไม่มีค่ารายงานในระบบ",
        location: result
          ? `${result.location} · จ.${province}`
          : `จ.${province} (พื้นที่ในข่าว)`,
        date: news.date,
        source: news.source,
        href: news.href,
        ...classify(result?.valueMgL),
      },
    });
  }
}

export const arsenicAlerts = entries
  .sort((a, b) => b.sortDate.localeCompare(a.sortDate))
  .map(({ alert }) => alert);
