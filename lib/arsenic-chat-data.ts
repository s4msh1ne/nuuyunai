import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import Decimal from "decimal.js-light";
import defaultPlaceNames from "@/arsenic_dataset/arsenic_place_names.json";

export const queryIntents = [
  "lookup",
  "maximum",
  "exceedances",
  "summary",
  "trend",
  "compare",
] as const;

const administrativeFields = [
  ["province", "จังหวัด"],
  ["district", "อำเภอ"],
  ["subdistrict", "ตำบล"],
] as const;
export const placeFields = [
  "province",
  "district",
  "subdistrict",
  "waterbody",
  "station",
] as const;

type Place = Partial<Record<(typeof placeFields)[number], string>>;
type Query = {
  intent: (typeof queryIntents)[number];
  matrix: "surface_water" | "tap_water";
  places: Place[];
  year_from: number;
  year_to: number;
  month: number;
};
type CsvRow = Record<string, string>;
type StationNames = Partial<
  Record<
    "province" | "district" | "subdistrict" | "location_raw" | "water" | "site",
    string
  >
>;
type PlaceNames = {
  stationsBySource?: Record<string, StationNames>;
  stations?: Record<string, StationNames>;
  districtsByProvince?: Record<string, Record<string, string>>;
  watersByStationPrefix?: Record<string, Record<string, string>>;
};

const reference = 10;
const referenceUrl = "https://www.who.int/news-room/fact-sheets/detail/arsenic";
const unit = "µg/L";
const matrixLabels = { surface_water: "น้ำผิวดิน", tap_water: "น้ำประปา" };
const statusLabels: Record<string, string> = {
  measured: "ตรวจวัดได้เป็นตัวเลข",
  left_censored: "ค่าจริงต่ำกว่าขอบเขตที่รายงาน",
  right_censored: "ค่าจริงสูงกว่าขอบเขตที่รายงาน",
  not_detected_limit_unknown: "ตรวจไม่พบและไม่ทราบขีดตรวจวัด",
  not_reported: "ไม่มีการรายงานผล",
  unit_unresolved: "ยืนยันหน่วยไม่ได้",
};
const screeningLabels: Record<string, string> = {
  below_guideline: "ต่ำกว่าค่าอ้างอิง",
  at_guideline: "เท่าค่าอ้างอิง",
  above_guideline: "สูงกว่าค่าอ้างอิง",
  at_or_below_guideline: "อยู่ที่หรือต่ำกว่าค่าอ้างอิงตามข้อมูลต้นทาง",
  insufficient_data: "ข้อมูลไม่พอเปรียบเทียบ",
};
const censorSymbols: Record<string, string> = {
  left_censored: "<",
  right_censored: ">",
};

function normalize(value = "") {
  return value
    .normalize("NFC")
    .replaceAll("ํา", "ำ")
    .toLowerCase()
    .replace(/\s/gu, "");
}

function readNumber(value: string) {
  const text = value.trim();
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(text)) return null;
  const number = new Decimal(text.replace(/^\+/, ""));
  return number.lt(0) ? null : number;
}

function readCoordinate(row: CsvRow) {
  const latitude = readNumber(row.latitude);
  const longitude = readNumber(row.longitude);
  if (!latitude || !longitude || latitude.gt(90) || longitude.gt(180))
    return null;

  const crs = row.coordinate_crs;
  return {
    latitude: latitude.toNumber(),
    longitude: longitude.toNumber(),
    crs: crs || null,
    map_ready: ["wgs84", "epsg:4326"].includes(normalize(crs)),
  };
}

function prepareMeasurement(
  row: CsvRow,
  station: CsvRow | undefined,
  source: CsvRow | undefined,
  placeNames: PlaceNames,
) {
  const isSurfaceWater = row.sample_matrix === "surface_water";
  const names = isSurfaceWater
    ? (placeNames.stationsBySource?.[`${row.source_id}:${row.station_key}`] ??
      placeNames.stations?.[row.station_key])
    : undefined;
  const province = names?.province ?? (row.province || station?.province || "");
  const rawDistrict = row.district || station?.district || "";
  const district =
    names?.district ??
    placeNames.districtsByProvince?.[province]?.[rawDistrict.trim()] ??
    rawDistrict;
  const subdistrict =
    names?.subdistrict ?? (row.subdistrict || station?.subdistrict || "");
  const prefix = /^[A-Z]+/u.exec(row.station_code)?.[0] ?? "";
  const waterbody =
    (isSurfaceWater &&
      (names?.water ||
        placeNames.watersByStationPrefix?.[row.agency]?.[prefix])) ||
    row.waterbody_raw;
  const value =
    row.result_status === "measured" ? readNumber(row.arsenic_ug_l) : null;

  return {
    row,
    value,
    year: /^\d+$/u.test(row.sample_year) ? Number(row.sample_year) : 0,
    evidence: {
      record_id: row.record_id,
      source_id: row.source_id,
      document: source?.filename || row.source_file,
      page: row.source_page || null,
      waterbody: waterbody || null,
      province: province || null,
      district: district || null,
      subdistrict: subdistrict || null,
      station: row.station_code || row.station_key || null,
      site: names?.site ?? null,
      coordinate: readCoordinate(row),
      sample_matrix: row.sample_matrix,
      sampling_period: row.sampling_period || null,
      date_precision: row.date_precision,
      sampling_date_raw: row.sampling_date_raw || null,
      raw: row.arsenic_raw || null,
      original_unit: row.original_unit || null,
      unit,
      value: value?.toNumber() ?? null,
      censor_limit: censorSymbols[row.result_status]
        ? (readNumber(row.censor_limit_ug_l)?.toNumber() ?? null)
        : null,
      result_status: row.result_status,
      screening_class: row.arsenic_screening_class || "insufficient_data",
      reference,
      exceedance_ratio: value?.div(reference).toNumber() ?? null,
      quality_flags: row.quality_flags || null,
    },
    location: {
      province: normalize(province),
      district: normalize(district),
      subdistrict: normalize(subdistrict),
      waterbody: normalize(waterbody).replace(/^แม่น้ำ/u, ""),
      stationNames: [row.station_code, row.station_key, names?.site].map(
        normalize,
      ),
      stationLocations: [
        row.location_raw,
        names?.location_raw ?? (row.location_raw || station?.location_raw),
      ].map(normalize),
    },
  };
}

async function loadMeasurements() {
  const override = process.env.ARSENIC_DATA_DIR;
  const directory =
    override || join(/* turbopackIgnore: true */ process.cwd(), "arsenic_dataset");

  function readDataFile(file: string) {
    // The bundled CSVs are declared in outputFileTracingIncludes.
    const path = join(/* turbopackIgnore: true */ directory, file);
    return readFile(/* turbopackIgnore: true */ path, "utf8");
  }

  async function readCsv(file: string): Promise<CsvRow[]> {
    const content = await readDataFile(file);
    return parse(content, { bom: true, columns: true });
  }

  async function readPlaceNames(): Promise<PlaceNames> {
    if (!override) return defaultPlaceNames;
    try {
      return JSON.parse(await readDataFile("arsenic_place_names.json"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
      throw error;
    }
  }

  const [rows, stations, sources, placeNames] = await Promise.all([
    readCsv("arsenic_dataset.csv"),
    readCsv("station_registry.csv"),
    readCsv("source_inventory.csv"),
    readPlaceNames(),
  ]);
  const stationsByKey = new Map(stations.map((row) => [row.station_key, row]));
  const sourcesById = new Map(sources.map((row) => [row.source_id, row]));
  return rows.map((row) =>
    prepareMeasurement(
      row,
      stationsByKey.get(row.station_key),
      sourcesById.get(row.source_id),
      placeNames,
    ),
  );
}

type Measurement = ReturnType<typeof prepareMeasurement>;
type Evidence = Measurement["evidence"];
let measurements: ReturnType<typeof loadMeasurements> | undefined;

function matchesPlace({ location }: Measurement, place: Place) {
  for (const [field, prefix] of administrativeFields) {
    const name = normalize(place[field]);
    const value = name.startsWith(prefix) ? name.slice(prefix.length) : name;
    if (value && value !== location[field]) return false;
  }
  const waterbody = normalize(place.waterbody);
  if (waterbody && waterbody.replace(/^แม่น้ำ/u, "") !== location.waterbody)
    return false;

  const station = normalize(place.station);
  return (
    !station ||
    location.stationNames.includes(station) ||
    location.stationLocations.some((name) => name.includes(station))
  );
}

function counts(values: string[]) {
  const totals = new Map<string, number>();
  for (const value of values) totals.set(value, (totals.get(value) ?? 0) + 1);
  return Object.fromEntries(totals);
}

function summarize(rows: Measurement[]) {
  let minimum: Decimal | null = null;
  let maximum: Decimal | null = null;
  let sum = new Decimal(0);
  let exactCount = 0;
  const stationsAbove = new Set<string>();
  const years = new Set<number>();

  for (const { row, value, year, evidence } of rows) {
    if (year) years.add(year);
    if (row.station_key && evidence.screening_class === "above_guideline") {
      stationsAbove.add(row.station_key);
    }
    if (value === null) continue;
    if (minimum === null || value.lt(minimum)) minimum = value;
    if (maximum === null || value.gt(maximum)) maximum = value;
    sum = sum.plus(value);
    exactCount++;
  }

  const stats = {
    records: rows.length,
    by_status: counts(rows.map(({ evidence }) => evidence.result_status)),
    by_screening: counts(rows.map(({ evidence }) => evidence.screening_class)),
    stations_above_reference: stationsAbove.size,
    exact_n: exactCount,
    unit,
    minimum: minimum?.toNumber() ?? null,
    maximum: maximum?.toNumber() ?? null,
    mean: exactCount
      ? sum
          .div(exactCount)
          .toDecimalPlaces(3, Decimal.ROUND_HALF_EVEN)
          .toNumber()
      : null,
    years: [...years].sort((a, b) => a - b),
  };
  return { stats, maximum };
}

function periodEnd(period: string) {
  const end = period.slice(period.lastIndexOf("/") + 1);
  const match = /^(\d{4})-(\d{2})$/u.exec(end);
  if (!match) return end;
  const day = new Date(
    Date.UTC(Number(match[1]), Number(match[2]), 0),
  ).getUTCDate();
  return `${end}-${day}`;
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function monthlySummaries(rows: Measurement[]) {
  const months = new Map<number, Measurement[]>();
  for (const measurement of rows) {
    const { year, row } = measurement;
    if (!year || !row.sample_month) continue;
    const key = year * 100 + Number(row.sample_month);
    const bucket = months.get(key);
    if (bucket) bucket.push(measurement);
    else months.set(key, [measurement]);
  }
  return [...months.entries()]
    .sort(([a], [b]) => a - b)
    .map(([key, bucket]) => ({
      year: Math.floor(key / 100),
      month: key % 100,
      ...summarize(bucket).stats,
    }));
}

function groupMeasurements(query: Query, rows: Measurement[], place: Place) {
  const matched = rows.filter((row) => matchesPlace(row, place));
  const { stats: summary, maximum } = summarize(matched);
  let selected = matched;
  if (query.intent === "maximum") {
    selected =
      maximum === null ? [] : matched.filter(({ value }) => value?.eq(maximum));
  } else if (query.intent === "exceedances") {
    selected = matched.filter(
      ({ evidence }) => evidence.screening_class === "above_guideline",
    );
  }

  const limit = 5;
  return {
    location:
      placeFields
        .map((field) => place[field])
        .filter(Boolean)
        .join(" / ") || "ทุกพื้นที่ที่มีข้อมูล",
    summary,
    by_month: query.intent === "trend" ? monthlySummaries(matched) : [],
    total_selected: selected.length,
    next_offset: selected.length > limit ? limit : null,
    records: selected
      .map(({ row, evidence }) => ({
        end: periodEnd(row.sampling_period),
        evidence,
      }))
      .sort(
        (a, b) =>
          compareText(b.end, a.end) ||
          compareText(b.evidence.record_id, a.evidence.record_id),
      )
      .slice(0, limit)
      .map(({ evidence }) => evidence),
  };
}

function formatMeasurement(row: Evidence) {
  if (row.value !== null) return `${row.value} ${unit}`;
  if (row.censor_limit !== null) {
    return `${censorSymbols[row.result_status]}${row.censor_limit} ${unit}`;
  }
  if (row.raw && row.result_status === "unit_unresolved") {
    return `${row.raw} (หน่วยยังยืนยันไม่ได้)`;
  }
  return "—";
}

function render(query: Query, group: ReturnType<typeof groupMeasurements>) {
  const { summary, records } = group;
  let heading = `### ${group.location} · ${matrixLabels[query.matrix]}`;
  if (query.year_from && query.year_from === query.year_to) {
    heading += ` · พ.ศ. ${query.year_from + 543}`;
  }
  const lines = [
    heading,
    "",
    "#### ผลตรวจสารหนู",
    `ข้อมูลตรงเงื่อนไข ${summary.records} รายการ · มีค่าตัวเลข ${summary.exact_n} รายการ`,
  ];
  if (summary.exact_n) {
    lines.push(
      "",
      `**ค่าสูงสุด ${summary.maximum} ${unit}** · ค่าเฉลี่ย ${summary.mean?.toFixed(3)} ${unit} · ค่าต่ำสุด ${summary.minimum} ${unit} (คำนวณเฉพาะค่าที่ตรวจวัดได้เป็นตัวเลข)`,
    );
  }
  const statuses = Object.keys(summary.by_status).sort();
  if (statuses.length) {
    lines.push(
      "",
      statuses
        .map(
          (status) =>
            `${statusLabels[status] ?? status} ${summary.by_status[status]}`,
        )
        .join(" · "),
    );
  }
  if (!group.total_selected) {
    if (query.intent === "maximum")
      lines.push("ไม่มีค่าตรวจวัดเป็นตัวเลขสำหรับจัดอันดับค่าสูงสุด");
    if (query.intent === "exceedances")
      lines.push("ไม่พบรายการที่ยืนยันว่าเกินค่าอ้างอิงในผลที่ตรงเงื่อนไข");
  }
  for (const row of records) {
    lines.push(
      `- ${row.record_id} · ${formatMeasurement(row)} · ${statusLabels[row.result_status] ?? row.result_status}`,
    );
  }
  if (group.by_month.length) {
    lines.push(
      "ค่าเฉลี่ยรายเดือนจากค่าตัวเลขที่รายงาน (µg/L) เปรียบเทียบโดยคำนึงถึงจำนวนและชุดสถานีที่อาจต่างกัน",
    );
    for (const month of group.by_month) {
      const period = `${month.year}-${String(month.month).padStart(2, "0")}`;
      lines.push(
        `- ${period} · ${month.mean?.toFixed(3) ?? "ข้อมูลไม่พอ"} · ค่าตัวเลข ${month.exact_n} จาก ${month.records} รายการ`,
      );
    }
  } else if (query.intent === "trend") {
    lines.push("ไม่มีช่วงเก็บตัวอย่างระดับเดือนสำหรับเทียบรายเดือน");
  }
  lines.push(
    "",
    "#### พื้นที่และช่วงเก็บตัวอย่าง",
    `ปี ค.ศ. ที่มีข้อมูล ${summary.years.join(", ") || "ไม่ทราบ"} · ผลตรวจย้อนหลังตามช่วงที่ระบุในรายงาน`,
  );
  for (const row of records) {
    const position =
      [
        row.waterbody,
        row.province,
        row.district,
        row.subdistrict,
        row.station,
        row.site,
      ]
        .filter(Boolean)
        .join(" / ") || "ไม่ระบุจุด";
    const coord = row.coordinate;
    let location = "ไม่มีพิกัด";
    if (coord) {
      location = `${coord.latitude}, ${coord.longitude}`;
      if (!coord.map_ready) location += " (ยังยืนยัน CRS/datum ไม่ได้ งดปักหมุด)";
    }
    lines.push(
      `- ${row.record_id} · ${position} · ${row.sampling_period || row.sampling_date_raw || "ไม่ระบุช่วงเก็บตัวอย่าง"} · ${location}`,
    );
  }
  lines.push(
    "",
    "#### ผลคัดกรอง",
    `ค่าอ้างอิงชั่วคราวของ WHO สำหรับน้ำดื่ม ${reference} ${unit} · พบสถานีที่มีผลสูงกว่าค่าอ้างอิง ${summary.stations_above_reference} สถานี (นับเฉพาะสถานีที่ระบุรหัสได้)`,
  );
  for (const row of records) {
    const ratio =
      row.exceedance_ratio === null
        ? ""
        : ` · ${row.exceedance_ratio} เท่าของค่าอ้างอิง`;
    lines.push(
      `- ${row.record_id} · ${screeningLabels[row.screening_class] ?? row.screening_class}${ratio}`,
    );
  }
  lines.push(
    "ผลคัดกรองครอบคลุมเฉพาะตัวอย่างและช่วงเวลาที่รายงาน ความเหมาะสมสำหรับการบริโภคต้องอาศัยผลตรวจน้ำที่จุดใช้งานและข้อมูลคุณภาพน้ำด้านอื่น",
  );
  if (!summary.records) lines.push("ไม่พบผลตรวจในชุดข้อมูลตามเงื่อนไขที่ระบุ");
  lines.push(
    "",
    "#### แนวทางเฝ้าระวัง",
    "หากต้องประเมินแหล่งน้ำที่ใช้บริโภค ให้ประสานผู้ดูแลแหล่งน้ำหรือหน่วยงานสาธารณสุขเพื่อตรวจตัวอย่างที่จุดใช้งานและติดตามประกาศพื้นที่",
    "",
    "#### แหล่งข้อมูล",
  );
  for (const row of records) {
    lines.push(
      `- ${row.record_id} / ${row.source_id} / ${row.document} / หน้า ${row.page || "ไม่ระบุ"}`,
    );
  }
  if (!records.length) lines.push("- ไม่มีรายการผลตรวจให้แสดงในหน้าผลลัพธ์นี้");
  if (group.next_offset !== null) {
    lines.push(
      `- แสดง ${records.length} จาก ${group.total_selected} รายการในผลลัพธ์นี้`,
    );
  }
  lines.push(`- [ค่าอ้างอิง WHO](${referenceUrl})`);
  return lines.join("\n");
}

export async function queryArsenicMeasurements(query: Query) {
  measurements ??= loadMeasurements().catch((error: unknown) => {
    measurements = undefined;
    throw error;
  });
  const rows = (await measurements).filter(
    ({ row, year }) =>
      row.sample_matrix === query.matrix &&
      (!query.year_from || year >= query.year_from) &&
      (!query.year_to || (year > 0 && year <= query.year_to)) &&
      (!query.month || row.sample_month === String(query.month)),
  );
  const places = query.places.length ? query.places : [{}];
  const groups = places.map((place) => groupMeasurements(query, rows, place));
  return {
    groups,
    referenceUrl,
    answer: groups.map((group) => render(query, group)).join("\n\n"),
  };
}
