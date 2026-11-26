"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  formatMeasurement,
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

const levelChartConfig = {
  count: { label: "จำนวนตัวอย่าง" },
} satisfies ChartConfig;

const levelColors = {
  nd: "var(--muted-foreground)",
  safe: "var(--primary)",
  threshold: "#85beca",
  risk: "var(--color-yellow-500)",
  danger: "var(--destructive)",
} as const;

function formatSignificant(value: number) {
  return String(Number(value.toPrecision(4)));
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

  const firstPeriods = entries
    .map((entry) => entry.period.split("/")[0])
    .filter(Boolean)
    .sort();
  const lastPeriods = entries
    .map((entry) => entry.period.split("/").at(-1) ?? "")
    .filter(Boolean)
    .sort();
  const minPeriod = firstPeriods[0];
  const maxPeriod = lastPeriods.at(-1);
  const dateRange =
    minPeriod && maxPeriod
      ? formatMeasurementPeriod({
          period:
            minPeriod === maxPeriod ? minPeriod : `${minPeriod}/${maxPeriod}`,
          round: null,
        })
      : "–";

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
  }[] = [
    {
      key: "nd",
      label: "ตรวจไม่พบ/ต่ำกว่าขีดจำกัด",
      count: entries.filter((entry) => entry.value === null).length,
    },
    ...(["safe", "threshold", "risk", "danger"] as const).map((level) => ({
      key: level,
      label: levels[level].label,
      count: quantifiedEntries.filter(
        (entry) => getLevel(entry.value) === level,
      ).length,
    })),
  ];

  const summary = [
    { label: "จำนวนตัวอย่าง", value: String(entries.length) },
    { label: "จำนวนสถานี", value: String(stations.size) },
    {
      label: "เกินเกณฑ์ 0.01 mg/L",
      value: data.quantifiedCount
        ? `${((data.aboveStandard / data.quantifiedCount) * 100).toFixed(1)}%`
        : "–",
      description: `${data.aboveStandard} จาก ${data.quantifiedCount} ค่าที่วัดเป็นตัวเลข`,
    },
    {
      label: "ค่าสูงสุด",
      value: data.peak ? formatMeasurement(data.peak) : "–",
    },
    { label: "ช่วงเวลาที่มีข้อมูล", value: dateRange },
  ];

  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <h2 className="font-medium text-base">สถิติผลตรวจ</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {summary.map(({ label, value, description }) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className="text-lg tabular-nums">{value}</CardTitle>
                {description && (
                  <CardDescription className="text-xs">
                    {description}
                  </CardDescription>
                )}
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {quantifiedEntries.length > 0 && (
        <section className="grid gap-3">
          <h2 className="font-medium text-base">แนวโน้มผลตรวจตามช่วงเวลา</h2>
          <ChartContainer
            className="aspect-auto h-64 w-full"
            config={trendChartConfig}
          >
            <LineChart
              accessibilityLayer
              data={trendData}
              margin={{ left: 12, right: 16, top: 12 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="month"
                minTickGap={24}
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
                axisLine={false}
                tickFormatter={(value) => `${value} mg/L`}
                tickLine={false}
                tickMargin={8}
                width={64}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value) => `${value} mg/L`}
                    labelFormatter={(month) =>
                      formatMeasurementPeriod({
                        period: String(month),
                        round: null,
                      })
                    }
                  />
                }
                cursor={false}
              />
              <ReferenceLine
                label={{
                  value: "เกณฑ์ 0.01 mg/L",
                  position: "insideTopRight",
                }}
                stroke="var(--destructive)"
                strokeDasharray="5 5"
                y={arsenicStandard}
              />
              <Line
                activeDot={{ r: 5 }}
                dataKey="value"
                dot={{ r: 3 }}
                stroke="var(--color-value)"
                strokeWidth={2}
                type="monotone"
              />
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
            margin={{ left: 0, right: 24 }}
          >
            <XAxis hide type="number" />
            <YAxis
              axisLine={false}
              dataKey="label"
              interval={0}
              tickLine={false}
              type="category"
              width={190}
            />
            <ChartTooltip content={<ChartTooltipContent />} cursor={false} />
            <Bar dataKey="count" maxBarSize={30} radius={4}>
              {levelData.map(({ key }) => (
                <Cell fill={levelColors[key]} key={key} />
              ))}
              <LabelList
                dataKey="count"
                fill="var(--foreground)"
                position="right"
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      </section>

      <section className="grid gap-3">
        <h2 className="font-medium text-base">สรุปผลตรวจแยกตามสถานี</h2>
        <Table>
          <TableHeader>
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
                  {station.max === null ? "–" : `${station.max} mg/L`}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {station.mean === null
                    ? "–"
                    : `${formatSignificant(station.mean)} mg/L`}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {station.aboveStandard}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>
    </div>
  );
}
