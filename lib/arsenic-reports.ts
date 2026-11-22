export const levels = {
  safe: { label: "ปลอดภัย", range: "< 0.01" },
  threshold: { label: "เท่ากับเกณฑ์", range: "= 0.01" },
  risk: { label: "เสี่ยง", range: "> 0.01 ถึง 0.5" },
  danger: { label: "อันตราย", range: "> 0.5" },
} as const;

export type Level = keyof typeof levels;

export function getLevel(value: number): Level {
  if (value > 0.5) return "danger";
  if (value > 0.01) return "risk";
  if (value === 0.01) return "threshold";
  return "safe";
}

export type Report = {
  title: string;
  location: string;
  detail: string;
  source: string;
  href: string;
  publishedOn?: string;
  dateLabel?: string;
  value: number;
  range?: string;
  note?: string;
  belowLimit?: boolean;
};

const mekongReport = "https://epo09.pcd.go.th/th/news/detail/193553/";
const nationReport = "https://www.nationthailand.com/news/general/40066680";

export const reports: Partial<Record<string, Report[]>> = {
  "57": [
    {
      title: "ตรวจซ้ำแม่น้ำสายที่บ้านหัวฝาย พบสารหนู 0.017 mg/L",
      location: "แม่น้ำสาย · บ้านหัวฝาย อ.แม่สาย",
      detail:
        "ผลตรวจด้วยชุดคัดกรองภาคสนามในเดือนพฤศจิกายนลดลงจากครั้งก่อน แต่ยังสูงกว่า 0.01 mg/L",
      source: "Thai PBS",
      href: "https://www.thaipbs.th/news/content/572956",
      publishedOn: "2026-11-19",
      value: 0.017,
      note: "ผลคัดกรองเบื้องต้น",
    },
    {
      title: "ผลคัดกรองสารหนูที่บ้านหัวฝายพบ 0.25 mg/L",
      location: "แม่น้ำสาย · บ้านหัวฝาย อ.แม่สาย",
      detail:
        "เจ้าหน้าที่เก็บตัวอย่างวันที่ 6 พ.ย. 2569 หลังพบความขุ่นสูงผิดปกติ และส่งตัวอย่างน้ำสามจุดตรวจยืนยันในห้องปฏิบัติการ",
      source: "Thai PBS",
      href: "https://www.thaipbs.th/news/content/572485",
      publishedOn: "2026-11-10",
      value: 0.25,
      note: "ผลคัดกรองเบื้องต้น",
    },
    {
      title: "ผลตรวจรอบที่ 22 พบสารหนูเกินเกณฑ์ทั้งสามจุดในแม่น้ำสาย",
      location: "แม่น้ำสาย · อ.แม่สาย",
      detail:
        "สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 1 รายงานผลตรวจน้ำผิวดินที่สถานี SA01–SA03",
      source: "THE STANDARD",
      href: "https://thestandard.co/thai-rivers-arsenic-lead/",
      publishedOn: "2026-09-19",
      value: 0.284,
      range: "0.184–0.284",
    },
    {
      title: "พบสารหนูเกินเกณฑ์ที่สะพานมิตรภาพแม่ยาว–ดอยฮาง",
      location: "แม่น้ำกก · อ.เมืองเชียงราย",
      detail:
        "กรมควบคุมมลพิษเก็บตัวอย่างน้ำระหว่าง 27 เม.ย.–1 พ.ค. 2569 จุดตรวจ KK05 พบสารหนู 0.011 mg/L",
      source: "The Nation",
      href: nationReport,
      publishedOn: "2026-05-26",
      value: 0.011,
    },
  ],
  "50": [
    {
      title: "ผลตรวจแม่น้ำกกที่แม่อาย พบสารหนูเกินเกณฑ์สองจุด",
      location: "แม่น้ำกก · อ.แม่อาย",
      detail:
        "ผลตรวจช่วง 27 เม.ย.–1 พ.ค. 2569 พบ 0.011 mg/L ที่สะพานท่าตอน และ 0.012 mg/L ที่สะพานมิตรภาพแม่นาวาง–ท่าตอน",
      source: "The Nation",
      href: nationReport,
      publishedOn: "2026-05-26",
      value: 0.012,
      range: "0.011–0.012",
    },
  ],
  "58": [
    {
      title: "พบสารหนูเกินเกณฑ์ทั้งหกจุดตรวจในแม่น้ำสาละวิน",
      location: "แม่น้ำสาละวิน · อ.แม่สะเรียง ถึง อ.สบเมย",
      detail:
        "กรมควบคุมมลพิษเก็บตัวอย่างวันที่ 23–26 มิ.ย. 2569 จุดที่ตรวจได้สูงสุดอยู่ที่หย่อมบ้านปู่ทา ต.แม่สามแลบ",
      source: "Thai PBS",
      href: "https://www.thaipbs.or.th/news/content/508600",
      publishedOn: "2026-07-22",
      value: 0.048,
      range: "0.039–0.048",
    },
  ],
  "42": [
    {
      title: "ผลตรวจสารหนูในแม่น้ำโขงที่เชียงคานลดลงจากเดือนสิงหาคม",
      location: "แม่น้ำโขง · บ้านคกงิ้ว อ.เชียงคาน",
      detail:
        "รอบเดือนกันยายน 2569 สถานีบ้านคกงิ้วยังตรวจได้ 0.013 mg/L ส่วนรอบเดือนสิงหาคมจุดตรวจในจังหวัดเลยพบค่าสูงสุด 0.045 mg/L",
      source: "มติชน",
      href: "https://www.matichon.co.th/region/news_5982013",
      publishedOn: "2026-11-19",
      value: 0.013,
    },
  ],
  "43": [
    {
      title: "หนองคายตั้งศูนย์เฝ้าระวัง หลังพบสารหนูในแม่น้ำโขง",
      location: "แม่น้ำโขง · อ.สังคม และ อ.โพนพิสัย",
      detail:
        "ผลตรวจน้ำเดือนกันยายน 2569 พบสารหนู 0.011 mg/L ในอำเภอสังคม และ 0.012 mg/L ในอำเภอโพนพิสัย",
      source: "PPTV HD 36",
      href: "https://www.pptvhd36.com/news/สังคม/287459",
      publishedOn: "2026-11-19",
      value: 0.012,
      range: "0.011–0.012",
    },
  ],
  "38": [
    {
      title: "ผลตรวจน้ำโขงเดือนกันยายนพบสารหนูเกินเกณฑ์ในบึงกาฬ",
      location: "แม่น้ำโขง · สถานี NK06 และ NK06-2",
      detail:
        "สคพ. 9 เก็บตัวอย่างวันที่ 14–17 ก.ย. 2569 พบสารหนู 0.012 และ 0.011 mg/L ที่สถานี NK06 และ NK06-2 ตามลำดับ",
      source: "กรมควบคุมมลพิษ",
      href: mekongReport,
      publishedOn: "2026-10-18",
      value: 0.012,
      range: "0.011–0.012",
    },
  ],
  "48": [
    {
      title: "ตรวจน้ำโขงที่นครพนม พบหนึ่งสถานีเกินเกณฑ์",
      location: "แม่น้ำโขง · สถานี NK05-1 และ NK05",
      detail:
        "ผลเก็บตัวอย่างวันที่ 14–17 ก.ย. 2569 พบสารหนู 0.015 mg/L ที่สถานี NK05-1 และต่ำกว่า 0.01 mg/L ที่สถานี NK05",
      source: "กรมควบคุมมลพิษ",
      href: mekongReport,
      publishedOn: "2026-10-18",
      value: 0.015,
    },
    {
      title: "ผลตรวจน้ำโขงรอบเดือนสิงหาคมที่นครพนมต่ำกว่าเกณฑ์",
      location: "แม่น้ำโขง · สถานี NK05",
      detail:
        "สำนักงานสิ่งแวดล้อมและควบคุมมลพิษที่ 9 รายงานผลตรวจน้ำผิวดินในพื้นที่นครพนมช่วง 4–11 ส.ค. 2569",
      source: "กรมควบคุมมลพิษ",
      href: "https://epo09.pcd.go.th/th/news/detail/193552",
      publishedOn: "2026-10-18",
      value: 0.01,
      range: "< 0.01",
      belowLimit: true,
    },
  ],
  "80": [
    {
      title: "บันทึกย้อนหลังพบสารหนูในน้ำผิวดินที่ร่อนพิบูลย์",
      location: "ต.ร่อนพิบูลย์ · อ.ร่อนพิบูลย์",
      detail:
        "งานวิจัยของมหาวิทยาลัยสงขลานครินทร์อ้างผลตรวจปี 2530 ที่พบสารหนู 0.8–1.4 mg/L ในตัวอย่างน้ำผิวดินสี่ตัวอย่าง",
      source: "มหาวิทยาลัยสงขลานครินทร์",
      href: "https://kb.psu.ac.th/server/api/core/bitstreams/97e55a69-13d0-4f7d-83d8-f832f0ecca90/content",
      dateLabel: "ผลตรวจปี 2530",
      value: 1.4,
      range: "0.8–1.4",
      note: "ข้อมูลย้อนหลัง",
    },
    {
      title: "งานวิจัยใช้พืชฟื้นฟูพื้นที่ปนเปื้อนสารหนูในร่อนพิบูลย์",
      location: "พื้นที่เหมืองดีบุกเก่า · อ.ร่อนพิบูลย์",
      detail:
        "กระทรวงศึกษาธิการเผยแพร่ข่าวการศึกษาของมหาวิทยาลัยมหิดลเกี่ยวกับสารหนูที่ปนเปื้อนดินและแหล่งน้ำบริเวณเหมืองเก่า",
      source: "กระทรวงศึกษาธิการ",
      href: "https://www.moe.go.th/นักวิจัยม-มหิดล-ค้นพบ-ด้า/",
      dateLabel: "ข่าวย้อนหลัง",
      value: 0.2,
      range: "≈ 0.2",
      note: "ข้อมูลย้อนหลัง",
    },
  ],
};

export function getReportLevel(report: Report): Level {
  return report.belowLimit ? "safe" : getLevel(report.value);
}

export const reportPeriods = {
  all: "ทั้งหมด",
  year: "ปีนี้",
  month: "เดือนนี้",
  week: "อาทิตย์นี้",
} as const;

export type ReportPeriod = keyof typeof reportPeriods;

const bangkokDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const publicationDate = new Intl.DateTimeFormat("th-TH", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function getReportDateLabel(report: Report) {
  return report.publishedOn
    ? publicationDate.format(new Date(report.publishedOn))
    : report.dateLabel;
}

function getPeriodBounds(period: Exclude<ReportPeriod, "all">, now: Date) {
  const parts = Object.fromEntries(
    bangkokDate.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  const today = `${parts.year}-${parts.month}-${parts.day}`;
  if (period === "year") return { start: `${parts.year}-01-01`, today };
  if (period === "month")
    return { start: `${parts.year}-${parts.month}-01`, today };

  const monday = new Date(today);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return { start: monday.toISOString().slice(0, 10), today };
}

export function getReportsByPeriod(period: ReportPeriod, now?: Date) {
  const bounds =
    period === "all" ? undefined : getPeriodBounds(period, now ?? new Date());
  const results = new Map<string, { entries: Report[]; peak: Report }>();

  for (const [code, provinceReports] of Object.entries(reports)) {
    const entries = provinceReports?.filter(
      ({ publishedOn }) =>
        !bounds ||
        (publishedOn &&
          publishedOn >= bounds.start &&
          publishedOn <= bounds.today),
    );
    if (!entries?.length) continue;

    const peak = entries.reduce((highest, item) =>
      item.value > highest.value ? item : highest,
    );
    results.set(code, { entries, peak });
  }

  return results;
}
