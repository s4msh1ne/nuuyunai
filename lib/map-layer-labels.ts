import type { Mine } from "@/lib/map-data";

export const mineMethodLabels: Record<Mine["method"], string> = {
  "in-situ": "ฉีดสารเคมีลงดิน",
  heap: "กองแร่ราดสารเคมี",
  alluvial: "ขุดตักริมตลิ่ง",
  unknown: "ไม่ระบุวิธี",
};

export const mineMetalLabels: Record<string, string> = {
  "Rare Earth": "แร่หายาก",
  Gold: "ทองคำ",
  Unidentified: "ไม่ระบุชนิดแร่",
  Jade: "หยก",
  Manganese: "แมงกานีส",
  Tungsten: "ทังสเตน",
};

export const mineCountryLabels: Record<string, string> = {
  Myanmar: "เมียนมา",
  Laos: "ลาว",
  Cambodia: "กัมพูชา",
};

export function getMineLabels(mine: Mine) {
  const country =
    mineCountryLabels[mine.country ?? ""] ?? mine.country ?? "ไม่ระบุประเทศ";
  return {
    method: mineMethodLabels[mine.method],
    metal: mineMetalLabels[mine.metal ?? ""] ?? mine.metal ?? "ไม่ระบุชนิดแร่",
    country,
  };
}

export function getMineAriaLabel(mine: Mine) {
  const { method, metal, country } = getMineLabels(mine);
  return `${method} · ${metal} · ${country}`;
}
