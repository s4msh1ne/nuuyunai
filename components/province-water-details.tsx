"use client";

import {
  IconChevronLeft,
  IconChevronRight,
  IconFileDescription,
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatMeasurement,
  formatMeasurementPeriod,
  getLevel,
  levels,
  measurementsByProvince,
  type ProvinceMeasurements,
} from "@/lib/arsenic-measurements";
import { getAreaNews } from "@/lib/arsenic-news";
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

function MeasurementHistory({ data }: { data: ProvinceMeasurements }) {
  const { entries } = data;
  const [station, setStation] = useState("");
  const [page, setPage] = useState(0);
  const stations = [...new Set(entries.map((entry) => entry.station))].sort();
  const stationOptions = [
    { value: "", label: "ทุกสถานี" },
    ...stations.map((code) => ({ value: code, label: code })),
  ];
  const filtered = station
    ? entries.filter((entry) => entry.station === station)
    : entries;
  const from = page * pageSize;
  const pageEntries = filtered.slice(from, from + pageSize);

  return (
    <Accordion>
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
                  เกินเกณฑ์ 10 µg/L ใน {data.aboveStandard} จาก{" "}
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
                {stationOptions.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <ItemGroup>
            {pageEntries.map((entry) => (
              <Item
                key={entry.id}
                variant="outline"
              >
                <ItemContent>
                  <ItemTitle>
                    {entry.station} {entry.river}
                  </ItemTitle>
                  <ItemDescription className="tabular-nums">
                    {formatMeasurementPeriod(entry)}
                    {entry.round > 0 ? ` รอบที่ ${entry.round}` : ""}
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

export function ProvinceWaterDetails({ code }: { code: string }) {
  const data = measurementsByProvince.get(code);
  const peak = data?.peak;
  const level = peak && getLevel(peak.value);
  const aboveStandard = level === "risk" || level === "danger";
  const news = getAreaNews(code);
  const [showAllNews, setShowAllNews] = useState(false);
  const peakRiver =
    peak && peak.river !== peak.district && peak.river !== "ไม่ระบุแหล่งน้ำ"
      ? peak.river
      : undefined;

  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <Card>
          <CardHeader>
            <CardDescription>ผลตรวจสารหนูในน้ำผิวดิน</CardDescription>
            <p className="font-semibold text-3xl tabular-nums">
              {peak
                ? formatMeasurement(peak)
                : data
                  ? "ไม่มีค่าที่วัดเป็นตัวเลข"
                  : "ไม่มีผลตรวจ"}
            </p>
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
                  {aboveStandard ? levels[level].label : "ค่าสารหนูไม่เกินเกณฑ์"}
                </Badge>
              </CardAction>
            )}
          </CardHeader>
          {peak && (
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <Item variant="muted">
                  <ItemContent>
                    <ItemDescription>จุดเก็บตัวอย่าง</ItemDescription>
                    <ItemTitle>
                      {peakRiver ? `${peakRiver} ` : ""}แหล่งเก็บ {peak.station}
                      {peak.district ? ` อ.${peak.district}` : ""}
                    </ItemTitle>
                  </ItemContent>
                </Item>
                <Item variant="muted">
                  <ItemContent>
                    <ItemDescription>ช่วงเก็บตัวอย่าง</ItemDescription>
                    <ItemTitle>{formatMeasurementPeriod(peak)}</ItemTitle>
                  </ItemContent>
                </Item>
              </div>
            </CardContent>
          )}
        </Card>
        <p className="text-muted-foreground text-xs">
          ผลจากชุดข้อมูล arsenic_dataset (น้ำผิวดิน) · ค่าที่รายงานเป็น &lt;
          หรือ ND ไม่ถูกนับเป็นค่าตัวเลข
        </p>
      </section>

      {aboveStandard && <WaterUseGuide value={peak?.value} />}
      {data && <MeasurementHistory data={data} key={code} />}

      {news.length !== 0 && (
        <section className="grid gap-4">
          <h1 className="font-medium text-base">ข่าวและประกาศในพื้นที่</h1>
          <div className="grid gap-3 sm:grid-cols-2">
            {(showAllNews ? news : news.slice(0, 2)).map(
              ({ href, title, source, date, image }) => (
                <Link
                  className="group"
                  href={href}
                  key={href}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Card className="mx-auto w-full pt-0 transition-all group-hover:ring-primary">
                    {image ? (
                      <Image
                        alt={title}
                        className="relative z-20 aspect-video w-full object-cover"
                        height={405}
                        sizes="(min-width: 640px) 270px, calc(100vw - 4rem)"
                        src={image}
                        width={720}
                      />
                    ) : (
                      <div className="grid aspect-video w-full place-items-center bg-muted text-muted-foreground">
                        <IconFileDescription className="size-8" />
                      </div>
                    )}
                    <CardHeader>
                      <Badge className="mb-2" variant="secondary">
                        <IconNews data-icon="inline-start" />
                        {source}
                      </Badge>
                      <CardTitle className="line-clamp-2">{title}</CardTitle>
                      <CardDescription>{date}</CardDescription>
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
    </div>
  );
}
