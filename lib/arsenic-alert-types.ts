export type ArsenicAlert = {
  id: string;
  provinceCode: string;
  title: string;
  level: "danger" | "normal" | "safe" | "unknown";
  amount: string;
  location: string;
  date?: string;
  advice: string;
  source: string;
  href?: string;
};

export const alertLevelLabels = {
  danger: "อันตราย",
  normal: "ปกติ · เท่ากับเกณฑ์",
  safe: "ปลอดภัยตามเกณฑ์สารหนู",
  unknown: "ยังประเมินระดับไม่ได้",
};

export function alertNotification(alert: ArsenicAlert) {
  return {
    title: `สารหนู · ${alertLevelLabels[alert.level]}`,
    body: `${alert.title}\n${alert.amount} · ${alert.location}${alert.date ? ` · ${alert.date}` : ""}\nวิธีรับมือ: ${alert.advice}`,
    tag: alert.id,
    url: `/?arsenicAlert=${alert.id}`,
  };
}
