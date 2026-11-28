"use client";

import {
  IconAlertTriangle,
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconDroplet,
  IconFlask,
  IconMapPin,
  IconPhoto,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "next/link";
import {
  type CSSProperties,
  Fragment,
  useDeferredValue,
  useId,
  useState,
} from "react";
import { type PresetId, useMapPreset } from "@/components/map-presets";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { arsenicLevelColors } from "@/lib/arsenic-map";
import {
  arsenicStandard,
  formatMeasurement,
  formatMeasurementPeriod,
  getLevel,
  getStationLabel,
  levels,
  type Measurement,
  measurementsByProvince,
  type ProvinceMeasurements,
  summarizeMeasurements,
} from "@/lib/arsenic-measurements";
import { getAreaNews } from "@/lib/arsenic-news";
import type { RiverStation, SoilRiceStation } from "@/lib/map-data";
import { cn } from "@/lib/utils";
import { ProvinceLayerSections } from "./map-layer-details";
import { ProvinceStatistics } from "./province-statistics";
import { Field, FieldGroup, FieldLabel } from "./ui/field";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
} from "./ui/item";
import { WaterUseGuide } from "./water-use-guide";

const pageSize = 10;

function SamplingPoint({ entry }: { entry: Measurement }) {
  const { site, river, station, district } = entry;
  const name = site || river || station;
  const details = [
    (site || river) && station && `สถานี ${station}`,
    site && river && river !== site && `ณ ${river}`,
    district && `อ.${district}`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <ItemTitle>{name}</ItemTitle>
      {details && <ItemDescription>{details}</ItemDescription>}
    </>
  );
}

function MeasurementHistory({ data }: { data: ProvinceMeasurements }) {
  const { entries } = data;
  const [page, setPage] = useState(0);
  const from = page * pageSize;
  const pageEntries = entries.slice(from, from + pageSize);

  return (
    <AccordionItem value="history">
      <AccordionTrigger className="hover:no-underline">
        ผลตรวจรายตัวอย่าง ({entries.length})
      </AccordionTrigger>
      <AccordionContent className="space-y-4">
        <p className="text-muted-foreground">
          ND หมายถึงตรวจไม่พบ เครื่องหมาย &lt; หรือ ≤ ระบุขีดจำกัดที่รายงาน
        </p>

        <Item className="overflow-hidden bg-muted/50 p-0" variant="outline">
          <ItemGroup className="gap-0">
            {pageEntries.map((entry, index) => (
              <Fragment key={entry.id}>
                <Item className="rounded-none border-0" role="listitem">
                  <ItemContent className="min-w-0">
                    <SamplingPoint entry={entry} />
                    <ItemDescription className="tabular-nums">
                      {formatMeasurementPeriod(entry)}
                    </ItemDescription>
                  </ItemContent>
                  <ItemContent>
                    <ItemTitle className="font-medium text-base tabular-nums">
                      {formatMeasurement(entry)}
                    </ItemTitle>
                  </ItemContent>
                </Item>
                {index < pageEntries.length - 1 && (
                  <ItemSeparator aria-hidden="true" className="my-0" />
                )}
              </Fragment>
            ))}
          </ItemGroup>
        </Item>

        {entries.length > pageSize && (
          <div className="flex items-center justify-between gap-2">
            <Button
              aria-label="ผลตรวจก่อนหน้า"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
              size="icon"
              variant="outline"
            >
              <IconChevronLeft />
            </Button>
            <p className="m-0! text-muted-foreground text-sm tabular-nums">
              {from + 1}–{from + pageEntries.length} / {entries.length}
            </p>
            <Button
              aria-label="ผลตรวจหน้าถัดไป"
              disabled={from + pageSize >= entries.length}
              onClick={() => setPage(page + 1)}
              size="icon"
              variant="outline"
            >
              <IconChevronRight />
            </Button>
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

export function ProvinceWaterDetails({
  code,
  initialTab,
  onOpenRiverStation,
  onOpenSoilStation,
}: {
  code: string;
  initialTab?: PresetId;
  onOpenRiverStation: (station: RiverStation) => void;
  onOpenSoilStation: (station: SoilRiceStation) => void;
}) {
  const { preset } = useMapPreset();
  const provinceData = measurementsByProvince.get(code);
  const stationSelectId = useId();
  const showStatistics = useDeferredValue(true, false);
  const [selectedStation, setSelectedStation] = useState("");
  const stations = new Map<string, string>();
  for (const entry of provinceData?.entries ?? []) {
    if (!stations.has(entry.stationKey)) {
      stations.set(entry.stationKey, getStationLabel(entry));
    }
  }
  const stationOptions = [
    { value: "", label: "ทุกสถานีในจังหวัด" },
    ...Array.from(stations, ([value, label]) => ({ value, label })).sort(
      (a, b) => a.label.localeCompare(b.label, "th", { numeric: true }),
    ),
  ];
  const activeStation = stations.has(selectedStation) ? selectedStation : "";
  const data =
    activeStation && provinceData
      ? summarizeMeasurements(
          provinceData.entries.filter(
            (entry) => entry.stationKey === activeStation,
          ),
        )
      : provinceData;
  const peak = data?.peak;
  const level = peak && getLevel(peak.value);
  const aboveStandard = level === "risk" || level === "danger";
  const news = getAreaNews(code);
  const relatedContent = (news.length > 0 || !peak) && (
    <div className="@container flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-medium text-base">ข่าวและรายงานในพื้นที่</h1>
        <Badge variant="outline">{news.length} รายงาน</Badge>
      </div>
      {news.length !== 0 && (
        <ItemGroup className="grid @md:grid-cols-2 @min-[34rem]:grid-cols-3 grid-cols-1 gap-3">
          {news.map(({ href, title, source, date, image, kind }) => (
            <Item
              className="min-w-0 @md:flex-col flex-nowrap items-start gap-3 p-3"
              key={href}
              render={
                <Link href={href} rel="noopener noreferrer" target="_blank" />
              }
              variant="outline"
            >
              <ItemHeader className="@md:aspect-video size-18 @md:h-auto @md:w-full shrink-0 basis-auto overflow-hidden rounded-lg bg-muted">
                {image ? (
                  <Image
                    alt=""
                    className="size-full object-cover"
                    height={500}
                    sizes="(max-width: 479px) 72px, 224px"
                    src={image}
                    width={500}
                  />
                ) : (
                  <div className="grid size-full place-items-center">
                    <IconPhoto
                      aria-hidden="true"
                      className="text-muted-foreground"
                    />
                  </div>
                )}
              </ItemHeader>
              <ItemContent className="@md:w-full min-w-0">
                <ItemTitle className="w-full">
                  <span className="wrap-anywhere @md:line-clamp-2 line-clamp-3">
                    {title}
                  </span>
                </ItemTitle>
                <ItemDescription className="wrap-anywhere">
                  {[kind === "monitoring" ? source : undefined, date]
                    .filter(Boolean)
                    .join(" · ")}
                </ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      )}
      {!peak && (
        <p className="text-muted-foreground text-sm">
          ตรวจสอบสถานีและรายงานคุณภาพน้ำเพิ่มเติมได้ที่{" "}
          <Link
            className="underline underline-offset-4"
            href="https://iwis.pcd.go.th/dashboard"
            rel="noopener noreferrer"
            target="_blank"
          >
            ระบบข้อมูลคุณภาพน้ำของกรมควบคุมมลพิษ
          </Link>
        </p>
      )}
    </div>
  );

  return (
    <Tabs
      className="group/province-results gap-4 lg:has-data-province-result-details:grid lg:has-data-province-result-details:h-full lg:has-data-province-result-details:grid-cols-[min(var(--container-xl,36rem),calc(100%-21.5rem))_minmax(0,1fr)] lg:has-data-province-result-details:grid-rows-[auto_minmax(0,1fr)] lg:has-data-province-result-details:gap-x-6"
      defaultValue={initialTab ?? preset}
    >
      <TabsList className="grid w-full grid-cols-2 gap-1 group-data-horizontal/tabs:h-auto sm:grid-cols-4 sm:*:px-3 lg:group-has-data-province-result-details/province-results:z-10 lg:group-has-data-province-result-details/province-results:col-start-1 lg:group-has-data-province-result-details/province-results:row-start-1">
        <TabsTrigger
          className="min-h-8"
          data-surface-water-tab=""
          value="arsenic"
        >
          น้ำผิวดิน
        </TabsTrigger>
        <TabsTrigger className="min-h-8" value="rivers">
          แม่น้ำชายแดน
        </TabsTrigger>
        <TabsTrigger className="min-h-8" value="people">
          ผลตรวจในคน
        </TabsTrigger>
        <TabsTrigger className="min-h-8" value="food">
          ข้าวและพืชผัก
        </TabsTrigger>
      </TabsList>
      <TabsContent
        className={cn(
          "grid min-w-0 gap-4",
          data &&
            "lg:col-span-full lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:grid-cols-subgrid lg:grid-rows-subgrid lg:gap-x-6",
        )}
        value="arsenic"
      >
        <div
          className={cn(
            "grid min-w-0 auto-rows-max gap-4",
            data &&
              "lg:scroll-fade lg:scrollbar-none lg:col-start-1 lg:row-start-2 lg:min-h-0 lg:content-start lg:overflow-y-auto lg:py-1",
          )}
        >
          {stations.size > 0 && (
            <FieldGroup>
              <Field orientation="responsive">
                <FieldLabel className="text-base" htmlFor={stationSelectId}>
                  เลือกสถานีตรวจน้ำ
                </FieldLabel>
                <Select
                  items={stationOptions}
                  onValueChange={(value) => setSelectedStation(value ?? "")}
                  value={activeStation}
                >
                  <SelectTrigger id={stationSelectId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="w-max min-w-0 max-w-(--available-width)">
                    <SelectGroup>
                      {stationOptions.map(({ value, label }) => (
                        <SelectItem
                          className="[&>span:first-child]:min-w-0 [&>span:first-child]:whitespace-normal"
                          key={value}
                          value={value}
                        >
                          {label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          )}

          <div className="overflow-hidden rounded-2xl">
            {!peak ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyDescription>
                    {data ? "ไม่มีผลตรวจที่ระบุค่าเป็นตัวเลข" : "ยังไม่มีผลตรวจในชุดข้อมูลนี้"}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Item
                className={cn(
                  "rounded-none border-0",
                  level &&
                    "bg-radial-[at_100%_0%] from-(--level-color)/10 to-50% to-muted/50",
                )}
                style={
                  level
                    ? ({
                        "--level-color": arsenicLevelColors[level],
                      } as CSSProperties)
                    : undefined
                }
                variant="muted"
              >
                <ItemMedia variant="icon">
                  <IconDroplet />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemDescription>
                    {activeStation
                      ? "ค่าสารหนูสูงสุดที่เคยตรวจพบที่สถานีนี้"
                      : "ค่าสารหนูสูงสุดที่เคยตรวจพบในน้ำผิวดิน"}
                  </ItemDescription>
                  <ItemTitle className="line-clamp-none font-semibold text-3xl tabular-nums">
                    {formatMeasurement(peak)}
                  </ItemTitle>
                </ItemContent>
                {level && (
                  <ItemActions className="shrink-0 self-start">
                    <Badge
                      className={
                        level === "safe" || level === "risk"
                          ? "text-neutral-950"
                          : "text-white"
                      }
                      style={{ backgroundColor: arsenicLevelColors[level] }}
                      variant="secondary"
                    >
                      {levels[level].label}
                    </Badge>
                  </ItemActions>
                )}
              </Item>
            )}

            <div className="grid sm:grid-cols-2">
              {peak && (
                <>
                  <Item
                    className="items-start rounded-none border-0 border-border border-t sm:border-e"
                    variant="muted"
                  >
                    <ItemMedia variant="icon">
                      <IconMapPin />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemDescription>จุดที่พบค่าสูงสุด</ItemDescription>
                      <SamplingPoint entry={peak} />
                    </ItemContent>
                  </Item>
                  <Item
                    className="items-start rounded-none border-0 border-border border-t"
                    variant="muted"
                  >
                    <ItemMedia variant="icon">
                      <IconCalendar />
                    </ItemMedia>
                    <ItemContent>
                      <ItemDescription>ช่วงเก็บตัวอย่าง</ItemDescription>
                      <ItemTitle>{formatMeasurementPeriod(peak)}</ItemTitle>
                    </ItemContent>
                  </Item>
                </>
              )}
              {data && (
                <>
                  <Item
                    className="items-start rounded-none border-0 border-border border-t sm:border-e"
                    variant="muted"
                  >
                    <ItemMedia variant="icon">
                      <IconFlask aria-hidden="true" />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemDescription>จำนวนตัวอย่าง</ItemDescription>
                      <ItemTitle className="tabular-nums">
                        {data.entries.length} ตัวอย่าง
                      </ItemTitle>
                      {!activeStation && stations.size > 1 && (
                        <ItemDescription>
                          จาก {stations.size} สถานี
                        </ItemDescription>
                      )}
                    </ItemContent>
                  </Item>
                  <Item
                    className="items-start rounded-none border-0 border-border border-t"
                    variant="muted"
                  >
                    <ItemMedia variant="icon">
                      <IconAlertTriangle aria-hidden="true" />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <ItemDescription>
                        เกินเกณฑ์ {arsenicStandard} mg/L
                      </ItemDescription>
                      <ItemTitle className="line-clamp-none tabular-nums">
                        {data.quantifiedCount
                          ? `${data.aboveStandard} จาก ${data.quantifiedCount} ผล`
                          : "ไม่มีผลที่ระบุค่าเป็นตัวเลข"}
                      </ItemTitle>
                      {data.quantifiedCount > 0 && (
                        <ItemDescription className="line-clamp-none">
                          นับเฉพาะผลที่ระบุค่าเป็นตัวเลข
                        </ItemDescription>
                      )}
                    </ItemContent>
                  </Item>
                </>
              )}
            </div>
          </div>

          {aboveStandard && <WaterUseGuide value={peak?.value} />}
          {data && relatedContent && (
            <div className="hidden lg:block">{relatedContent}</div>
          )}
        </div>

        {data && (
          <section
            className="lg:scroll-fade lg:scrollbar-none min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:py-1 lg:ps-5 lg:pe-1"
            data-province-result-details=""
          >
            <div className="grid min-w-0 gap-4">
              {showStatistics ? (
                <ProvinceStatistics data={data} />
              ) : (
                <Skeleton aria-hidden="true" className="h-64" />
              )}
              <Accordion
                defaultValue={activeStation ? ["history"] : []}
                key={`${code}-${activeStation}`}
              >
                <MeasurementHistory data={data} />
              </Accordion>
            </div>
          </section>
        )}

        {relatedContent && (
          <div className={cn(data && "lg:hidden")}>{relatedContent}</div>
        )}
      </TabsContent>
      <ProvinceLayerSections
        code={code}
        onOpenRiverStation={onOpenRiverStation}
        onOpenSoilStation={onOpenSoilStation}
      />
    </Tabs>
  );
}
