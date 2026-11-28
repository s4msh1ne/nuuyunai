"use client";

import {
  IconArrowUp,
  IconCalendar,
  IconChartPie,
  IconChevronRight,
  IconDroplet,
  IconEmpathize,
  IconFlask,
  IconLayersIntersect,
  IconPlant,
} from "@tabler/icons-react";
import { Fragment } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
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
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "@/components/ui/item";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WaterUseGuide } from "@/components/water-use-guide";
import { formatMeasurementPeriod } from "@/lib/arsenic-measurements";
import {
  type MapParameter,
  type Mine,
  type MineralTrade,
  type RiverStation,
  type SoilRiceStation,
  useMapData,
} from "@/lib/map-data";
import { getMineLabels } from "@/lib/map-layer-labels";
import { cn } from "@/lib/utils";

const arsenicChartConfig = {
  value: { label: "สารหนู", color: "var(--primary)" },
} satisfies ChartConfig;
const tradeChartConfig = {
  import: { label: "นำเข้า", color: "var(--primary)" },
  export: { label: "ส่งออก", color: "var(--color-yellow-500)" },
} satisfies ChartConfig;

const methodColors: Record<Mine["method"], string> = {
  "in-situ": "#c061ff",
  heap: "#ffd23f",
  alluvial: "#8fb3ff",
  unknown: "#8a9a92",
};
const formatTradeValue = (value: number) =>
  `${value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ล้านบาท`;
const formatTradeWeight = (weight: number) =>
  `${(weight / 1000).toLocaleString("th-TH", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ตัน`;

function parameterStatus({ exceed, nd, num, std }: MapParameter) {
  if (exceed) return { label: "เกินเกณฑ์" };
  if (!nd && num === std) {
    return { label: "เท่ากับเกณฑ์", className: "bg-blue-50 text-blue-700" };
  }
  return { label: "ไม่เกินเกณฑ์" };
}

function ParamItems({
  params,
  grouped = false,
}: {
  params: MapParameter[];
  grouped?: boolean;
}) {
  return (
    <ItemGroup
      className={
        grouped
          ? "gap-0 overflow-hidden rounded-2xl border bg-muted/50"
          : undefined
      }
    >
      {params.map((param, index) => {
        const result = param.nd
          ? "ตรวจไม่พบ (ND)"
          : `${param.value} ${param.unit}`;
        const status = parameterStatus(param);
        return (
          <Fragment key={param.name}>
            <Item
              className={grouped ? "rounded-none border-0" : undefined}
              role="listitem"
              size={grouped ? "default" : "sm"}
              variant={grouped ? "default" : "outline"}
            >
              <ItemContent className="min-w-0">
                <ItemTitle>
                  {grouped ? param.name : `${param.name} · ${result}`}
                </ItemTitle>
                <ItemDescription>
                  เกณฑ์ {param.std} {param.unit}
                </ItemDescription>
              </ItemContent>
              <ItemContent className="items-end text-right">
                {grouped && (
                  <ItemTitle className="font-medium text-base tabular-nums">
                    {result}
                  </ItemTitle>
                )}
                <Badge
                  className={status.className}
                  variant={param.exceed ? "destructive" : "secondary"}
                >
                  {status.label}
                </Badge>
              </ItemContent>
            </Item>
            {grouped && index < params.length - 1 && (
              <ItemSeparator aria-hidden="true" className="my-0" />
            )}
          </Fragment>
        );
      })}
    </ItemGroup>
  );
}

function ArsenicChart({ rounds }: { rounds: RiverStation["water"] }) {
  const data = rounds.flatMap((round) => {
    const arsenic = round.params.find((param) => param.name === "สารหนู");
    return arsenic?.num === null || !arsenic
      ? []
      : [
          {
            label: round.label,
            value: arsenic.num,
            std: arsenic.std,
            unit: arsenic.unit,
          },
        ];
  });
  if (!data.length) return null;
  const maxValue = Math.max(...data.map(({ value }) => value), data[0].std);
  const roughStep = maxValue / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalizedStep = roughStep / magnitude;
  const step =
    magnitude *
    (normalizedStep <= 1
      ? 1
      : normalizedStep <= 2
        ? 2
        : normalizedStep <= 2.5
          ? 2.5
          : normalizedStep <= 5
            ? 5
            : 10);
  const domainMax = Math.ceil(maxValue / step) * step;
  const ticks = Array.from(
    { length: Math.round(domainMax / step) + 1 },
    (_, index) => Number((index * step).toPrecision(12)),
  );
  return (
    <section className="grid min-w-0 gap-4">
      <h2 className="font-medium text-base">กราฟผลตรวจสารหนูย้อนหลัง</h2>
      <ChartContainer
        className="aspect-auto h-52 w-full"
        config={arsenicChartConfig}
      >
        <LineChart
          accessibilityLayer
          data={data}
          margin={{ left: 4, right: 10, top: 10 }}
        >
          <CartesianGrid vertical={false} />
          <XAxis axisLine={false} dataKey="label" tickLine={false} />
          <YAxis
            axisLine={false}
            domain={[0, domainMax]}
            tickLine={false}
            ticks={ticks}
            width={48}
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
                valueFormatter={(value) => `${value} ${data[0].unit}`}
              />
            }
          />
          <ReferenceLine
            ifOverflow="extendDomain"
            stroke="var(--destructive)"
            strokeDasharray="4 4"
            y={data[0].std}
          />
          <Line
            dataKey="value"
            dot
            isAnimationActive={false}
            stroke="var(--color-value)"
            type="monotone"
          />
        </LineChart>
      </ChartContainer>
    </section>
  );
}

export function RiverStationDetails({ station }: { station: RiverStation }) {
  const tabs = [
    ["water", "น้ำ", station.water],
    ["sediment", "ตะกอนดิน", station.sediment],
  ] as const;
  const visibleTabs = tabs.filter(
    ([key]) => key === "water" || station.sediment.length,
  );
  return (
    <div className="grid gap-4">
      <Tabs className="gap-4" defaultValue="water">
        {visibleTabs.length > 1 && (
          <TabsList aria-label="ประเภทตัวอย่าง" className="w-full">
            {visibleTabs.map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        )}
        {visibleTabs.map(([key, , rounds]) => {
          const latest = rounds.at(-1);
          const arsenic = latest?.params.find(
            (param) => param.name === "สารหนู",
          );
          const status =
            arsenic && !arsenic.nd ? parameterStatus(arsenic) : null;
          return (
            <TabsContent className="grid gap-4" key={key} value={key}>
              {!arsenic ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyDescription>ไม่มีผลตรวจสารหนูในรอบนี้</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Item
                  className={cn(
                    "items-start border-0",
                    status && "bg-radial-[at_100%_0%] to-50% to-transparent",
                    status &&
                      (arsenic?.exceed
                        ? "from-yellow-500/10"
                        : "from-primary/8"),
                  )}
                  variant="muted"
                >
                  <ItemMedia variant="icon">
                    {key === "water" ? (
                      <IconDroplet aria-hidden="true" />
                    ) : (
                      <IconLayersIntersect aria-hidden="true" />
                    )}
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemDescription>
                      {latest
                        ? `ผลตรวจสารหนูล่าสุด รอบที่ ${latest.round} · ${latest.label}`
                        : "ผลตรวจสารหนูล่าสุด"}
                    </ItemDescription>
                    <ItemTitle
                      className={cn(
                        "line-clamp-none font-semibold",
                        !arsenic.nd ? "text-3xl tabular-nums" : "text-base",
                      )}
                    >
                      {arsenic.nd
                        ? "ตรวจไม่พบ"
                        : `${arsenic.value} ${arsenic.unit}`}
                    </ItemTitle>
                    <ItemDescription>
                      เกณฑ์ {arsenic.std} {arsenic.unit}
                    </ItemDescription>
                  </ItemContent>
                  {status && (
                    <ItemActions className="shrink-0 self-start">
                      <Badge
                        className={
                          arsenic?.exceed
                            ? "bg-yellow-50 text-yellow-700"
                            : status.className
                        }
                        variant="secondary"
                      >
                        {status.label}
                      </Badge>
                    </ItemActions>
                  )}
                </Item>
              )}
              {key === "water" && arsenic?.exceed && arsenic.num !== null && (
                <WaterUseGuide value={arsenic.num} />
              )}
              {latest && (
                <section className="grid min-w-0 gap-4">
                  <h2 className="font-medium text-base">
                    ผลตรวจทั้งหมดในรอบล่าสุด
                  </h2>
                  <ParamItems grouped params={latest.params} />
                </section>
              )}
              <ArsenicChart rounds={rounds} />
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

export function MineDetails({ mine }: { mine: Mine }) {
  const labels = getMineLabels(mine);
  const year =
    typeof mine.year === "number"
      ? `พ.ศ. ${mine.year + 543}`
      : mine.year === "2015 or Older"
        ? "พ.ศ. 2558 หรือก่อนหน้า"
        : String(mine.year ?? "ไม่ระบุ");
  return (
    <div className="grid gap-4">
      <Item variant="outline">
        <span
          aria-hidden="true"
          className="size-3 rounded-full"
          style={{ background: methodColors[mine.method] }}
        />
        <ItemContent>
          <ItemTitle>{labels.method}</ItemTitle>
          <ItemDescription>{labels.metal}</ItemDescription>
        </ItemContent>
      </Item>
      <p className="text-muted-foreground text-sm">
        {[year, labels.country, mine.state].filter(Boolean).join(" · ")}
      </p>
      <p className="text-muted-foreground text-sm">
        {(mine.basin || mine.subBasin) &&
          `ลุ่มน้ำ ${[mine.basin, mine.subBasin].filter(Boolean).join(" · ")}`}
      </p>
      <p className="text-muted-foreground text-xs">
        ที่มา: Stimson Center · ภาพดาวเทียม Planet Labs
      </p>
    </div>
  );
}

export function SoilRiceDetails({ station }: { station: SoilRiceStation }) {
  const samples = [
    { label: "ดิน", params: station.soil, exceeds: station.soilExceed },
    { label: "ข้าว", params: station.rice, exceeds: station.riceExceed },
  ];
  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground">
        {station.river} · {station.crop}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {samples.map(({ label, params, exceeds }) => {
          if (!params.length) {
            return (
              <Empty className="border p-4" key={label}>
                <EmptyHeader>
                  <EmptyDescription>ไม่มีผลตรวจ{label}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            );
          }

          const substances = params
            .filter((param) => param.exceed)
            .map((param) => param.name);

          return (
            <Card className="bg-muted/40 shadow-none" key={label} size="sm">
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className={exceeds ? "text-destructive" : undefined}>
                  {exceeds ? "พบค่าเกินเกณฑ์" : "ไม่พบค่าเกินเกณฑ์"}
                </CardTitle>
                {substances.length > 0 && (
                  <CardDescription>{substances.join(", ")}</CardDescription>
                )}
              </CardHeader>
            </Card>
          );
        })}
      </div>
      <Accordion>
        {samples
          .filter(({ params }) => params.length > 0)
          .map(({ label, params }) => (
            <AccordionItem key={label} value={label}>
              <AccordionTrigger>รายละเอียดผลตรวจ{label}</AccordionTrigger>
              <AccordionContent>
                <ParamItems params={params} />
              </AccordionContent>
            </AccordionItem>
          ))}
      </Accordion>
      <p className="text-muted-foreground text-xs">
        เกณฑ์ดินเพื่อการเกษตรอ้างอิงกรมควบคุมมลพิษ ส่วนเกณฑ์ข้าวอ้างอิงประกาศกระทรวงสาธารณสุข
        ปี 2563
      </p>
    </div>
  );
}

export function TradeDetails({ id, data }: { id: string; data: MineralTrade }) {
  const node = data.nodes.find((item) => item.id === id);
  const records = data.records.filter((row) => row.node === id);
  const total = (direction: "import" | "export") =>
    records
      .filter((row) => row.direction === direction)
      .reduce(
        (sum, row) => ({
          value: sum.value + row.value,
          weight: sum.weight + row.weight,
        }),
        { value: 0, weight: 0 },
      );
  const imports = total("import");
  const exports = total("export");
  const summaries = [
    { label: "นำเข้า", ...imports },
    { label: "ส่งออก", ...exports },
  ];
  const yearly = Array.from(new Set(records.map((row) => row.year)))
    .sort()
    .map((year) => ({
      year,
      import: records
        .filter((row) => row.year === year && row.direction === "import")
        .reduce((sum, row) => sum + row.value, 0),
      export: records
        .filter((row) => row.year === year && row.direction === "export")
        .reduce((sum, row) => sum + row.value, 0),
    }));
  const minerals = new Map<string, { value: number; weight: number }>();
  const countries = new Map<string, number>();
  for (const row of records) {
    const current = minerals.get(row.mineral) ?? { value: 0, weight: 0 };
    current.value += row.value;
    current.weight += row.weight;
    minerals.set(row.mineral, current);
    countries.set(row.country, (countries.get(row.country) ?? 0) + row.value);
  }
  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground">
        {node?.type === "border" ? "ด่านชายแดน" : "ท่าเรือหรือสนามบิน"}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {summaries.map(({ label, value, weight }) => (
          <Card key={label}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <CardTitle className="text-xl tabular-nums">
                {formatTradeValue(value)}
              </CardTitle>
              <CardDescription>{formatTradeWeight(weight)}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
      <ChartContainer className="h-56 w-full" config={tradeChartConfig}>
        <BarChart data={yearly}>
          <CartesianGrid vertical={false} />
          <XAxis axisLine={false} dataKey="year" tickLine={false} />
          <YAxis
            axisLine={false}
            label={{
              value: "ล้านบาท",
              angle: -90,
              position: "insideLeft",
              style: { fill: "var(--muted-foreground)", textAnchor: "middle" },
            }}
            tickFormatter={(value) => Number(value).toLocaleString("th-TH")}
            tickLine={false}
            width={52}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value, name, item) => (
                  <>
                    <span>
                      พ.ศ. {item.payload.year} ·{" "}
                      {name === "import" ? "นำเข้า" : "ส่งออก"}
                    </span>
                    <span>{formatTradeValue(Number(value))}</span>
                  </>
                )}
                hideLabel
              />
            }
          />
          <Bar
            dataKey="import"
            fill="var(--color-import)"
            radius={3}
            stackId="trade"
          />
          <Bar
            dataKey="export"
            fill="var(--color-export)"
            radius={3}
            stackId="trade"
          />
        </BarChart>
      </ChartContainer>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>แร่</TableHead>
              <TableHead>มูลค่า (ล้านบาท)</TableHead>
              <TableHead>น้ำหนัก (ตัน)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from(minerals, ([name, values]) => (
              <TableRow key={name}>
                <TableCell>{name}</TableCell>
                <TableCell>{formatTradeValue(values.value)}</TableCell>
                <TableCell>{formatTradeWeight(values.weight)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-muted-foreground text-sm">
        ประเทศคู่ค้าหลัก:{" "}
        {Array.from(countries)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([country]) => country)
          .join(" · ")}
      </p>
      <p className="text-muted-foreground text-xs">ปี 2569 เฉพาะ ม.ค.–ส.ค.</p>
    </div>
  );
}

export function ProvinceLayerSections({
  code,
  onOpenRiverStation,
  onOpenSoilStation,
}: {
  code: string;
  onOpenRiverStation: (station: RiverStation) => void;
  onOpenSoilStation: (station: SoilRiceStation) => void;
}) {
  const people = useMapData("people")?.[code];
  const rivers =
    useMapData("river-stations")?.filter(
      (station) => station.provinceCode === code,
    ) ?? [];
  const produce =
    useMapData("produce")?.filter((sample) => sample.provinceCode === code) ??
    [];
  const soil =
    useMapData("soil-rice")?.filter(
      (station) => station.provinceCode === code,
    ) ?? [];
  const histogram = people && [
    {
      name: "100–<150",
      count: people.values.filter((value) => value >= 100 && value < 150)
        .length,
    },
    {
      name: "150–250",
      count: people.values.filter((value) => value >= 150 && value <= 250)
        .length,
    },
    {
      name: ">250",
      count: people.values.filter((value) => value > 250).length,
    },
  ];
  const produceFail = produce.filter((row) => row.thFail).length;
  const euFail = produce.filter((row) => row.euFail).length;
  return (
    <>
      <TabsContent className="min-w-0" value="people">
        {people ? (
          <section className="grid gap-4">
            <h1 className="font-medium text-base">
              ผลตรวจสารหนูในปัสสาวะ (ปีงบ 2569)
            </h1>
            <div className="overflow-hidden rounded-2xl bg-muted/50">
              <Item className="rounded-none border-0 bg-radial-[at_100%_0%] from-primary/8 to-60% to-transparent">
                <ItemMedia variant="icon">
                  <IconEmpathize aria-hidden="true" />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemDescription>สารหนูรวมเกินเกณฑ์ 100 µg/L</ItemDescription>
                  <ItemTitle className="line-clamp-none font-semibold text-3xl tabular-nums">
                    {people.totalExceed} จาก {people.tested} คน
                  </ItemTitle>
                  {people.note && (
                    <ItemDescription className="line-clamp-none">
                      {people.note}
                    </ItemDescription>
                  )}
                </ItemContent>
              </Item>

              <div className="grid sm:grid-cols-2">
                {[
                  { label: "วันที่ตรวจ", value: people.date, icon: IconCalendar },
                  {
                    label: "สัดส่วนเกินเกณฑ์",
                    value: `${((people.totalExceed / people.tested) * 100).toFixed(1)}%`,
                    icon: IconChartPie,
                  },
                  {
                    label: "สารหนูอนินทรีย์เกินเกณฑ์",
                    value: `${people.inorganicExceed} คน`,
                    icon: IconFlask,
                  },
                  {
                    label: "ค่าสูงสุด",
                    value: `${people.max} µg/L`,
                    icon: IconArrowUp,
                  },
                ].map(({ label, value, icon: Icon }) => (
                  <Item
                    className="items-start rounded-none border-0 border-border border-t sm:odd:border-e"
                    key={label}
                  >
                    <ItemMedia variant="icon">
                      <Icon aria-hidden="true" />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemDescription>{label}</ItemDescription>
                      <ItemTitle className="line-clamp-none tabular-nums">
                        {value}
                      </ItemTitle>
                    </ItemContent>
                  </Item>
                ))}
              </div>
            </div>

            {histogram && (
              <>
                <div>
                  <h1 className="font-medium text-base">
                    จำนวนคนตามช่วงความเข้มข้น
                  </h1>
                  <p className="text-muted-foreground text-sm">
                    {" "}
                    ผลตรวจสารหนูตั้งแต่ 100 µg/L ในชุดข้อมูล
                  </p>
                </div>

                <ChartContainer
                  className="aspect-auto h-52 w-full sm:h-60"
                  config={{
                    count: { label: "คน", color: "var(--primary)" },
                  }}
                >
                  <BarChart accessibilityLayer data={histogram}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      axisLine={false}
                      dataKey="name"
                      tickLine={false}
                      tickMargin={10}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      width={28}
                    />
                    <ChartTooltip
                      content={<ChartTooltipContent hideLabel />}
                      cursor={false}
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--color-count)"
                      isAnimationActive={false}
                      maxBarSize={80}
                      radius={8}
                    />
                  </BarChart>
                </ChartContainer>
              </>
            )}
          </section>
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyDescription>ยังไม่มีผลตรวจในคนสำหรับจังหวัดนี้</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </TabsContent>
      <TabsContent className="min-w-0" value="rivers">
        {rivers.length > 0 ? (
          <section className="grid gap-4">
            <h1 className="font-medium text-base">จุดตรวจแม่น้ำชายแดน</h1>
            <ItemGroup>
              {rivers.map((station) => {
                const latest = [...station.water]
                  .reverse()
                  .find((round) =>
                    round.params.some((param) => param.name === "สารหนู"),
                  );
                const arsenic = latest?.params.find(
                  (param) => param.name === "สารหนู",
                );
                return (
                  <Item
                    className="transition-colors hover:bg-muted"
                    key={station.id}
                    onClick={() => onOpenRiverStation(station)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onOpenRiverStation(station);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    variant="outline"
                  >
                    <ItemContent className="min-w-0">
                      <ItemTitle className="wrap-anywhere line-clamp-1">
                        {station.name}
                      </ItemTitle>
                      <ItemDescription>
                        {station.river} · {latest?.label ?? "ไม่มีผลตรวจ"}
                      </ItemDescription>
                    </ItemContent>
                    <Badge
                      variant={arsenic?.exceed ? "destructive" : "secondary"}
                    >
                      {arsenic
                        ? `${arsenic.value} ${arsenic.unit}`
                        : "ไม่มีผลตรวจสารหนู"}
                    </Badge>
                    <ItemActions>
                      <IconChevronRight className="size-4" />
                    </ItemActions>
                  </Item>
                );
              })}
            </ItemGroup>
          </section>
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyDescription>
                ยังไม่มีผลตรวจแม่น้ำชายแดนสำหรับจังหวัดนี้
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </TabsContent>
      <TabsContent className="grid min-w-0 gap-4" value="food">
        {produce.length === 0 && soil.length === 0 && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyDescription>
                ยังไม่มีผลตรวจข้าวหรือพืชผักสำหรับจังหวัดนี้
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {produce.length > 0 && (
          <section className="grid gap-4">
            <Item variant="muted">
              <ItemMedia variant="icon">
                <IconPlant />
              </ItemMedia>
              <ItemContent>
                <ItemDescription>พืชผักที่ตรวจพบค่าเกินมาตรฐานไทย</ItemDescription>
                <ItemTitle className="font-semibold text-3xl tabular-nums">
                  {produceFail} จาก {produce.length} ตัวอย่าง
                </ItemTitle>
                <ItemDescription>
                  เกินมาตรฐานสหภาพยุโรป {euFail} ตัวอย่าง
                </ItemDescription>
              </ItemContent>
            </Item>

            <div>
              <h1 className="font-medium text-base">ผลตรวจพืชผักรายตัวอย่าง</h1>
              <p className="text-muted-foreground text-sm">
                หน่วย: mg/kg · อ้างอิงมาตรฐานกระทรวงสาธารณสุขและสหภาพยุโรป (EU)
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-muted">
                  <TableRow>
                    <TableHead>ตัวอย่าง</TableHead>
                    <TableHead>อำเภอ</TableHead>
                    <TableHead>วันที่</TableHead>
                    {(["As", "Cd", "Pb", "Hg"] as const).map((key) => (
                      <TableHead key={key}>{key}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {produce.map((row, index) => (
                    <TableRow key={`${row.sample}-${index}`}>
                      <TableCell>{row.sample}</TableCell>
                      <TableCell>{row.district}</TableCell>
                      <TableCell>{row.date}</TableCell>
                      {(["As", "Cd", "Pb", "Hg"] as const).map((key) => (
                        <TableCell
                          className={
                            row.thExceed[key] || row.euExceed[key]
                              ? "text-destructive"
                              : ""
                          }
                          key={key}
                        >
                          {row.values[key]}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        )}
        {soil.length > 0 && (
          <section className="grid gap-3">
            <h2 className="font-medium text-base">ดินและข้าว</h2>
            <ItemGroup>
              {soil.map((station) => (
                <Item
                  key={station.id}
                  onClick={() => onOpenSoilStation(station)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpenSoilStation(station);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  variant="outline"
                >
                  <ItemContent>
                    <ItemTitle>
                      {station.id} · {station.river}
                    </ItemTitle>
                    <ItemDescription>{station.crop}</ItemDescription>
                  </ItemContent>
                  {station.riceExceed && (
                    <Badge variant="destructive">ข้าวเกินเกณฑ์</Badge>
                  )}
                  {station.soilExceed && (
                    <Badge className="bg-yellow-100 text-yellow-900">
                      ดินเกินเกณฑ์
                    </Badge>
                  )}
                </Item>
              ))}
            </ItemGroup>
          </section>
        )}
      </TabsContent>
    </>
  );
}
