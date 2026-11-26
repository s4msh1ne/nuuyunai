"use client";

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
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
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
import {
  type MapParameter,
  type Mine,
  type MineralTrade,
  type RiverStation,
  type SoilRiceStation,
  useMapData,
} from "@/lib/map-data";
import { getMineLabels } from "@/lib/map-layer-labels";
import mapProvinces from "@/lib/thailand-provinces.json";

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

function ParamItems({ params }: { params: MapParameter[] }) {
  return (
    <ItemGroup>
      {params.map((param) => (
        <Item key={param.name} size="sm" variant="outline">
          <ItemContent>
            <ItemTitle>
              {param.name} ·{" "}
              {param.nd ? "ตรวจไม่พบ (ND)" : `${param.value} ${param.unit}`}
            </ItemTitle>
            <ItemDescription>
              เกณฑ์ {param.std} {param.unit}
            </ItemDescription>
          </ItemContent>
          <Badge variant={param.exceed ? "destructive" : "secondary"}>
            {param.exceed ? "เกินเกณฑ์" : "ไม่เกินเกณฑ์"}
          </Badge>
        </Item>
      ))}
    </ItemGroup>
  );
}

function ArsenicChart({ rounds }: { rounds: RiverStation["water"] }) {
  const data = rounds.flatMap((round) => {
    const arsenic = round.params.find((param) => param.name === "สารหนู");
    return arsenic?.num === null || !arsenic
      ? []
      : [{ label: round.label, value: arsenic.num, std: arsenic.std }];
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
    <ChartContainer className="h-52 w-full" config={arsenicChartConfig}>
      <LineChart data={data} margin={{ left: 4, right: 10, top: 10 }}>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="label" tickLine={false} />
        <YAxis
          axisLine={false}
          domain={[0, domainMax]}
          tickLine={false}
          ticks={ticks}
          width={48}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ReferenceLine
          ifOverflow="extendDomain"
          stroke="var(--destructive)"
          strokeDasharray="4 4"
          y={data[0].std}
        />
        <Line dataKey="value" dot stroke="var(--color-value)" type="monotone" />
      </LineChart>
    </ChartContainer>
  );
}

export function RiverStationDetails({ station }: { station: RiverStation }) {
  const province = mapProvinces.find(
    (item) => item.code === station.provinceCode,
  );
  const tabs = [
    ["water", "น้ำ", station.water],
    ["sediment", "ตะกอนดิน", station.sediment],
  ] as const;
  const visibleTabs = tabs.filter(
    ([key]) => key === "water" || station.sediment.length,
  );
  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground">
        {station.river} · จ.{province?.name ?? "ไม่ระบุจังหวัด"}
      </p>
      <Tabs defaultValue="water">
        <TabsList>
          {visibleTabs.map(([key, label]) => (
            <TabsTrigger key={key} value={key}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {visibleTabs.map(([key, , rounds]) => {
          const latest = rounds.at(-1);
          const arsenic = latest?.params.find(
            (param) => param.name === "สารหนู",
          );
          return (
            <TabsContent className="grid gap-4" key={key} value={key}>
              {latest && (
                <>
                  <h2 className="font-medium text-base">
                    ตรวจครั้งที่ {latest.round} · {latest.label}
                  </h2>
                  <ParamItems params={latest.params} />
                </>
              )}
              <ArsenicChart rounds={rounds} />
              {key === "water" && arsenic?.exceed && arsenic.num !== null && (
                <WaterUseGuide value={arsenic.num} />
              )}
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
  return (
    <div className="grid gap-5">
      <p className="text-muted-foreground">
        {station.id} · {station.river} · {station.crop}
      </p>
      <section className="grid gap-3">
        <h2 className="font-medium text-base">ดิน</h2>
        <ParamItems params={station.soil} />
      </section>
      <section className="grid gap-3">
        <h2 className="font-medium text-base">ข้าว ({station.crop})</h2>
        <ParamItems params={station.rice} />
      </section>
      <p className="text-muted-foreground text-xs">
        เกณฑ์ดินเพื่อการเกษตร As 25 · Pb 400 mg/kg (กรมควบคุมมลพิษ) · ข้าว As 0.2 · Pb
        0.2 mg/kg (ประกาศกระทรวงสาธารณสุข 2563)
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
      name: "100–150",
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
      {people && (
        <section className="grid gap-3">
          <h2 className="font-medium text-base">
            สารหนูในปัสสาวะประชาชน (ปีงบ 2569)
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              ["ตรวจแล้ว", people.tested],
              [
                "เกิน 100 µg/L",
                `${people.totalExceed} (${((people.totalExceed / people.tested) * 100).toFixed(1)}%)`,
              ],
              ["สารหนูอนินทรีย์ (เป็นพิษ) เกิน", people.inorganicExceed],
              ["ค่าสูงสุด", `${people.max} µg/L`],
              ["วันที่", people.date],
            ].map(([label, value]) => (
              <Card key={String(label)}>
                <CardHeader className="p-3">
                  <CardDescription>{label}</CardDescription>
                  <CardTitle className="text-base tabular-nums">
                    {value}
                  </CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
          {people.note && (
            <p className="text-muted-foreground text-sm">{people.note}</p>
          )}
          {histogram && (
            <ChartContainer
              className="h-40 w-full"
              config={{ count: { label: "คน", color: "var(--primary)" } }}
            >
              <BarChart data={histogram}>
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="var(--color-count)" />
              </BarChart>
            </ChartContainer>
          )}
        </section>
      )}
      {rivers.length > 0 && (
        <section className="grid gap-3">
          <h2 className="font-medium text-base">จุดตรวจแม่น้ำชายแดน</h2>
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
                  <ItemContent>
                    <ItemTitle>{station.name}</ItemTitle>
                    <ItemDescription>
                      {station.river} · {latest?.label ?? "ไม่มีผลตรวจ"}
                    </ItemDescription>
                  </ItemContent>
                  <Badge
                    variant={arsenic?.exceed ? "destructive" : "secondary"}
                  >
                    {arsenic ? `${arsenic.value} mg/L` : "ไม่มีสารหนู"}
                  </Badge>
                </Item>
              );
            })}
          </ItemGroup>
        </section>
      )}
      {produce.length > 0 && (
        <section className="grid gap-3">
          <h2 className="font-medium text-base">ผลตรวจพืชผัก</h2>
          <p className="text-muted-foreground text-sm">
            เกินมาตรฐานไทย {produceFail} จาก {produce.length} ตัวอย่าง · เกินมาตรฐาน
            EU {euFail}
          </p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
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
          <p className="text-muted-foreground text-xs">
            หน่วย mg/kg · มาตรฐานไทย = ประกาศกระทรวงสาธารณสุข · EU = เกณฑ์สหภาพยุโรป
            (เข้มกว่า)
          </p>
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
    </>
  );
}
