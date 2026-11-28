import type { Level } from "@/lib/arsenic-measurements";

export const arsenicLevelColors = {
  danger: "var(--map-level-danger)",
  risk: "var(--map-level-risk)",
  threshold: "var(--map-level-threshold)",
  safe: "var(--map-level-safe)",
} satisfies Record<Level, string>;
