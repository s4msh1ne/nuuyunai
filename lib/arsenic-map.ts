import { getReportLevel, type Report } from "@/lib/arsenic-reports";
import provinceNeighbors from "@/lib/thailand-neighbors.json";

// Shared boundary segments in the GeoThai v2026.10.23 province data.
const neighbors: Readonly<Record<string, readonly string[]>> =
  provinceNeighbors;

export function getMapStrength(report: Report) {
  const level = getReportLevel(report);
  switch (level) {
    case "safe":
      return report.belowLimit ? 0 : (report.value / 0.01) * 100;
    case "threshold":
      return 100;
    case "risk":
      return (Math.log(report.value / 0.01) / Math.log(50)) * 100;
    case "danger":
      return (1 - 0.5 / report.value) * 100;
  }
}

export function getInferredNeighbors(
  visibleReports: ReadonlyMap<string, { peak: Report }>,
) {
  const inferred = new Map<string, { source: string; report: Report }>();
  for (const [source, { peak }] of visibleReports) {
    for (const neighbor of neighbors[source] ?? []) {
      if (visibleReports.has(neighbor)) continue;
      const current = inferred.get(neighbor);
      if (!current || peak.value > current.report.value) {
        inferred.set(neighbor, { source, report: peak });
      }
    }
  }
  return inferred;
}
