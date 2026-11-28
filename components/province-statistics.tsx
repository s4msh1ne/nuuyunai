"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  type LabelProps,
  Line,
  LineChart,
  Rectangle,
  ReferenceLine,
  Text,
  usePlotArea,
  XAxis,
  YAxis,
} from "recharts";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  arsenicStandard,
  formatMeasurementPeriod,
  getLevel,
  getStationLabel,
  levels,
  type Measurement,
  type ProvinceMeasurements,
} from "@/lib/arsenic-measurements";

const trendChartConfig = {
  value: { label: "สารหนู", color: "var(--primary)" },
} satisfies ChartConfig;
const trendAxisPadding = 24;

const levelChartConfig = {
  count: { label: "จำนวนตัวอย่าง" },
} satisfies ChartConfig;

const levelColors = {
  nd: { bar: "var(--muted-foreground)", text: "var(--background)" },
  safe: { bar: "var(--primary)", text: "var(--primary-foreground)" },
  threshold: { bar: "#85beca", text: "var(--color-neutral-950)" },
  risk: { bar: "var(--color-yellow-500)", text: "var(--color-neutral-950)" },
  danger: { bar: "var(--destructive)", text: "var(--color-neutral-950)" },
} as const;

function formatSignificant(value: number) {
  return String(Number(value.toPrecision(4)));
}

function TrendValueLabel({
  index,
  pointCount,
  value,
  viewBox,
}: LabelProps & { pointCount: number }) {
  const plot = usePlotArea();
  if (
    !plot?.width ||
    index == null ||
    typeof value !== "number" ||
    !viewBox ||
    !("x" in viewBox)
  ) {
    return null;
  }

  // Space labels from the latest point so it stays labeled at every width.
  const pointSpan = Math.max(1, plot.width - 2 * trendAxisPadding);
  const labelStep = Math.max(1, Math.ceil((52 * (pointCount - 1)) / pointSpan));
  if ((pointCount - 1 - index) % labelStep !== 0) return null;

  return (
    <Text
      className="fill-foreground tabular-nums"
      fontSize={12}
      textAnchor="middle"
      verticalAnchor="end"
      x={viewBox.x}
      y={viewBox.y - 10}
    >
      {formatSignificant(value)}
    </Text>
  );
}

export function ProvinceStatistics({ data }: { data: ProvinceMeasurements }) {
  const { entries } = data;
  const quantifiedEntries = entries.filter(
    (entry): entry is Measurement & { value: number } => entry.value !== null,
  );

  const stations = new Map<string, { label: string; entries: Measurement[] }>();
  for (const entry of entries) {
    let station = stations.get(entry.stationKey);
    if (!station) {
      station = { label: getStationLabel(entry), entries: [] };
      stations.set(entry.stationKey, station);
    }
    station.entries.push(entry);
  }

  const stationRows = Array.from(
    stations,
    ([stationKey, { label, entries: stationEntries }]) => {
      const values = stationEntries.flatMap((entry) =>
        entry.value === null ? [] : [entry.value],
      );
      return {
        stationKey,
        label,
        count: stationEntries.length,
        max: values.length ? Math.max(...values) : null,
        mean: values.length
          ? values.reduce((sum, value) => sum + value, 0) / values.length
          : null,
        aboveStandard: values.filter((value) => value > arsenicStandard).length,
      };
    },
  ).sort((a, b) => {
    if (a.max === null) return b.max === null ? 0 : 1;
    if (b.max === null) return -1;
    return b.max - a.max;
  });

  const monthlyPeak = new Map<string, number>();
  for (const entry of quantifiedEntries) {
    const month = entry.period.split("/").at(-1)?.slice(0, 7);
    if (!month) continue;
    monthlyPeak.set(
      month,
      Math.max(monthlyPeak.get(month) ?? -Infinity, entry.value),
    );
  }
  const trendData = Array.from(monthlyPeak, ([month, value]) => ({
    month,
    value,
  })).sort((a, b) => a.month.localeCompare(b.month));

  const levelData: {
    key: keyof typeof levelColors;
    label: string;
    count: number;
    fill: string;
  }[] = [
    {
      key: "nd",
      label: "ตรวจไม่พบ/ต่ำกว่าขีดจำกัด",
      count: entries.filter((entry) => entry.value === null).length,
      fill: levelColors.nd.bar,
    },
    ...(["safe", "threshold", "risk", "danger"] as const).map((level) => ({
      key: level,
      label: levels[level].label,
      count: quantifiedEntries.filter(
        (entry) => getLevel(entry.value) === level,
      ).length,
      fill: levelColors[level].bar,
    })),
  ];

  return (
    <div className="grid gap-5">
      {trendData.length > 0 && (
        <section className="grid gap-3">
          <div className="grid gap-1">
            <h2 className="font-medium text-base">แนวโน้มผลตรวจตามช่วงเวลา</h2>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-muted-foreground text-sm">
              <span>ค่าสูงสุดรายเดือน (mg/L)</span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-4 border-destructive border-t border-dashed"
                />
                เกณฑ์ {arsenicStandard} mg/L
              </span>
            </div>
          </div>
          <ChartContainer
            className="aspect-auto h-64 w-full"
            config={trendChartConfig}
          >
            <LineChart accessibilityLayer data={trendData}>
              <CartesianGrid vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="month"
                minTickGap={24}
                padding={{ left: trendAxisPadding, right: trendAxisPadding }}
                tickFormatter={(month) =>
                  formatMeasurementPeriod({
                    period: String(month),
                    round: null,
                  })
                }
                tickLine={false}
                tickMargin={8}
              />
              <YAxis
                domain={[0, (max: number) => Math.max(max, arsenicStandard)]}
                hide
                padding={{ top: 24 }}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelFormatter={(month) =>
                      formatMeasurementPeriod({
                        period: String(month),
                        round: null,
                      })
                    }
                    valueFormatter={(value) => `${value} mg/L`}
                  />
                }
                cursor={false}
              />
              <ReferenceLine
                stroke="var(--destructive)"
                strokeDasharray="5 5"
                y={arsenicStandard}
              />
              <Line
                activeDot={{ r: 6 }}
                dataKey="value"
                dot={{ fill: "var(--color-value)", r: 3 }}
                isAnimationActive={false}
                stroke="var(--color-value)"
                strokeWidth={2}
                type="monotone"
              >
                <LabelList
                  content={<TrendValueLabel pointCount={trendData.length} />}
                  dataKey="value"
                />
              </Line>
            </LineChart>
          </ChartContainer>
        </section>
      )}

      <section className="grid gap-3">
        <h2 className="font-medium text-base">ระดับผลตรวจ</h2>
        <ChartContainer
          className="aspect-auto h-64 w-full"
          config={levelChartConfig}
        >
          <BarChart
            accessibilityLayer
            data={levelData}
            layout="vertical"
            margin={{
              right: 16,
            }}
          >
            <CartesianGrid horizontal={false} />
            <XAxis dataKey="count" hide type="number" />
            <YAxis
              axisLine={false}
              dataKey="label"
              hide
              tickFormatter={(value) => value.slice(0, 3)}
              tickLine={false}
              tickMargin={10}
              type="category"
            />
            <ChartTooltip
              content={<ChartTooltipContent indicator="line" />}
              cursor={false}
            />

            <Bar
              dataKey="count"
              isAnimationActive={false}
              maxBarSize={26}
              radius={4}
              shape={<Rectangle />}
            >
              <LabelList
                content={({ index, value, viewBox }) => {
                  const level = levelData[index ?? -1];
                  if (!level || !viewBox || !("width" in viewBox)) return <g />;

                  const { x = 0, y = 0, width = 0, height = 0 } = viewBox;
                  const fitsInside = width >= (level.key === "nd" ? 168 : 112);

                  return (
                    <Text
                      fill={
                        fitsInside
                          ? levelColors[level.key].text
                          : "var(--foreground)"
                      }
                      fontSize={12}
                      verticalAnchor={fitsInside ? "middle" : "end"}
                      x={x + (fitsInside ? 8 : 0)}
                      y={y + (fitsInside ? height / 2 : -3)}
                    >
                      {value}
                    </Text>
                  );
                }}
                dataKey="label"
              />
              <LabelList
                dataKey="count"
                fill="var(--foreground)"
                fontSize={12}
                offset={8}
                position="right"
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      </section>

      <section className="grid gap-3">
        <h2 className="font-medium text-base">สรุปผลตรวจแยกตามสถานี</h2>
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-muted">
              <TableRow>
                <TableHead>สถานี</TableHead>
                <TableHead className="text-right">จำนวนตัวอย่าง</TableHead>
                <TableHead className="text-right">ค่าสูงสุด</TableHead>
                <TableHead className="text-right">ค่าเฉลี่ย</TableHead>
                <TableHead className="text-right">เกินเกณฑ์</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stationRows.map((station) => (
                <TableRow key={station.stationKey}>
                  <TableCell>{station.label}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {station.count}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {station.max === null ? (
                      <span className="text-muted-foreground">–</span>
                    ) : (
                      `${station.max} mg/L`
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {station.mean === null ? (
                      <span className="text-muted-foreground">–</span>
                    ) : (
                      `${formatSignificant(station.mean)} mg/L`
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {station.aboveStandard}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
