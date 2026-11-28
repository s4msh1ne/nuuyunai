import type { Level } from "@/lib/arsenic-measurements";

export const arsenicLevelColors = {
  danger: "var(--destructive)",
  risk: "var(--color-yellow-500)",
  threshold: "var(--primary)",
  safe: "var(--color-emerald-500)",
} satisfies Record<Level, string>;
