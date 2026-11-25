import { arsenicStandard, getLevel } from "@/lib/arsenic-measurements";

export function getMapStrength(value: number) {
  switch (getLevel(value)) {
    case "safe":
      return (value / arsenicStandard) * 100;
    case "threshold":
      return 100;
    case "risk":
      return (Math.log(value / arsenicStandard) / Math.log(50)) * 100;
    case "danger":
      return (1 - (arsenicStandard * 50) / value) * 100;
  }
}
