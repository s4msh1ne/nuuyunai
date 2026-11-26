"use client";

import {
  IconChevronLeft,
  IconChevronRight,
  IconNews,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatMeasurement,
  formatMeasurementPeriod,
  getLevel,
  getStationLabel,
  levels,
  type Measurement,
  measurementsByProvince,
  type ProvinceMeasurements,
} from "@/lib/arsenic-measurements";
import { getAreaNews } from "@/lib/arsenic-news";
import type { RiverStation, SoilRiceStation } from "@/lib/map-data";
import { cn } from "@/lib/utils";
import { ProvinceLayerSections } from "./map-layer-details";
import { ProvinceStatistics } from "./province-statistics";
import { Field, FieldContent, FieldDescription, FieldLabel } from "./ui/field";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "./ui/item";
import { WaterUseGuide } from "./water-use-guide";

const pageSize = 10;

function SamplingPoint({ entry }: { entry: Measurement }) {
  const { site, river, station, district } = entry;
  const name = site || river || station;
  const details = [
    (site || river) && station,
    site && river !== site && river,
    district && `อ.${district}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <ItemTitle className="line-clamp-none">{name}</ItemTitle>
      {details && <ItemDescription>{details}</ItemDescription>}
    </>
  );
}

function MeasurementHistory({
  data,
  initialStation,
}: {
  data: ProvinceMeasurements;
  initialStation?: string;
}) {
  const { entries } = data;
  const [station, setStation] = useState(initialStation ?? "");
  const [page, setPage] = useState(0);
  const stations = new Map<string, string>();
  for (const entry of entries) {
    if (!stations.has(entry.stationKey)) {
      stations.set(entry.stationKey, getStationLabel(entry));
    }
  }
  const stationOptions = [
    { value: "", label: "ทุกสถานี" },
    ...Array.from(stations, ([value, label]) => ({ value, label })).sort(
      (a, b) => a.label.localeCompare(b.label, "th", { numeric: true }),
    ),
  ];
  const filtered = station
    ? entries.filter((entry) => entry.stationKey === station)
    : entries;
  const from = page * pageSize;
  const pageEntries = filtered.slice(from, from + pageSize);

  return (
    <Accordion defaultValue={initialStation ? ["history"] : []}>
      <AccordionItem value="history">
        <AccordionTrigger className="hover:no-underline">
          ดูผลตรวจแบบละเอียด ({entries.length})
        </AccordionTrigger>
        <AccordionContent className="space-y-4">
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="station">สถานี</FieldLabel>
              {data.peak && (
                <FieldDescription>
                  เกินเกณฑ์ 0.01 mg/L ใน {data.aboveStandard} จาก{" "}
                  {data.quantifiedCount} ค่าที่วัดเป็นตัวเลข
                </FieldDescription>
              )}
            </FieldContent>

            <Select
              id="station"
              items={stationOptions}
              onValueChange={(value) => {
                setStation(value ?? "");
                setPage(0);
              }}
              value={station}
            >
              <SelectTrigger className="min-w-30">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {stationOptions.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <p className="text-muted-foreground text-xs">
            ND หมายถึงตรวจไม่พบ เครื่องหมาย &lt; หรือ ≤ ระบุขีดจำกัดที่รายงาน
          </p>

          <ItemGroup>
            {pageEntries.map((entry) => (
              <Item key={entry.id} variant="outline">
                <ItemContent className="min-w-0">
                  <SamplingPoint entry={entry} />
                  <ItemDescription className="tabular-nums">
                    {formatMeasurementPeriod(entry)}
                    {entry.dateInconsistent && " (เดือนในเอกสารไม่ตรงกัน)"}
                  </ItemDescription>
                </ItemContent>
                <ItemContent>
                  <ItemTitle className="tabular-nums">
                    {formatMeasurement(entry)}
                  </ItemTitle>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>

          {filtered.length > pageSize && (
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
                {from + 1}–{from + pageEntries.length} / {filtered.length}
              </p>
              <Button
                aria-label="ผลตรวจหน้าถัดไป"
                disabled={from + pageSize >= filtered.length}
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
    </Accordion>
  );
}

export function ProvinceWaterDetails({
  code,
  station,
  onOpenRiverStation,
  onOpenSoilStation,
}: {
  code: string;
  station?: string;
  onOpenRiverStation: (station: RiverStation) => void;
  onOpenSoilStation: (station: SoilRiceStation) => void;
}) {
  const data = measurementsByProvince.get(code);
  const peak = data?.peak;
  const level = peak && getLevel(peak.value);
  const aboveStandard = level === "risk" || level === "danger";
  const news = getAreaNews(code);
  const [showAllNews, setShowAllNews] = useState(false);

  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <Card>
          <CardHeader>
            <CardDescription>
              {peak ? "ค่าสารหนูสูงสุดที่เคยวัดได้ในน้ำผิวดิน" : "ผลตรวจสารหนูในน้ำผิวดิน"}
            </CardDescription>
            <CardTitle
              className={
                peak ? "font-semibold text-3xl tabular-nums" : "text-lg"
              }
            >
              {peak
                ? formatMeasurement(peak)
                : data
                  ? "มีผลตรวจแบบ ND หรือขีดจำกัดการรายงาน"
                  : "ไม่มีผลตรวจในชุดข้อมูลนี้"}
            </CardTitle>
            {level && (
              <CardAction>
                <Badge
                  className={
                    level === "risk"
                      ? "bg-yellow-50 text-yellow-700"
                      : undefined
                  }
                  variant={level === "danger" ? "destructive" : "secondary"}
                >
                  {levels[level].label}
                </Badge>
              </CardAction>
            )}
          </CardHeader>
          {peak && (
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                <Item variant="muted">
                  <ItemContent>
                    <ItemDescription>จุดเก็บตัวอย่าง</ItemDescription>
                    <SamplingPoint entry={peak} />
                  </ItemContent>
                </Item>
                <Item variant="muted">
                  <ItemContent>
                    <ItemDescription>ช่วงเก็บตัวอย่าง</ItemDescription>
                    <ItemTitle>{formatMeasurementPeriod(peak)}</ItemTitle>
                    {peak.dateInconsistent && (
                      <ItemDescription>เดือนในเอกสารไม่ตรงกัน</ItemDescription>
                    )}
                  </ItemContent>
                </Item>
              </div>
            </CardContent>
          )}
        </Card>
      </section>

      {data && <ProvinceStatistics data={data} />}
      {aboveStandard && <WaterUseGuide value={peak?.value} />}
      {data && (
        <MeasurementHistory
          data={data}
          initialStation={station}
          key={`${code}-${station ?? ""}`}
        />
      )}
      <ProvinceLayerSections
        code={code}
        onOpenRiverStation={onOpenRiverStation}
        onOpenSoilStation={onOpenSoilStation}
      />

      {news.length !== 0 && (
        <section className="grid gap-4">
          <h2 className="font-medium text-base">ข่าวและรายงานในพื้นที่</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(showAllNews ? news : news.slice(0, 2)).map(
              ({ href, title, source, date, image, kind }) => (
                <Link
                  className="group"
                  href={href}
                  key={href}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Card
                    className={cn(
                      "h-full transition-all group-hover:ring-primary",
                      image && "pt-0",
                    )}
                  >
                    {image && (
                      <Image
                        alt=""
                        className="relative z-20 aspect-video w-full object-cover"
                        height={405}
                        sizes="(min-width: 640px) 270px, calc(100vw - 4rem)"
                        src={image}
                        width={720}
                      />
                    )}
                    <CardHeader>
                      <Badge className="mb-2" variant="secondary">
                        <IconNews data-icon="inline-start" />
                        {kind === "monitoring" ? "คุณภาพน้ำทั่วไป" : source}
                      </Badge>
                      <CardTitle>{title}</CardTitle>
                      <CardDescription>
                        {[kind === "monitoring" ? source : undefined, date]
                          .filter(Boolean)
                          .join(" · ")}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ),
            )}
          </div>

          {news.length > 2 && (
            <Button
              className="w-full"
              onClick={() => setShowAllNews(!showAllNews)}
              variant="ghost"
            >
              {showAllNews ? "แสดงข่าวน้อยลง" : `ดูข่าวเพิ่มเติม (${news.length})`}
            </Button>
          )}
        </section>
      )}
      {!peak && (
        <p className="text-muted-foreground text-sm">
          ตรวจสอบสถานีและรายงานคุณภาพน้ำเพิ่มเติมได้ที่{" "}
          <Link
            className="font-medium underline underline-offset-4"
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
}
