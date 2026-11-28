"use client";

import Image from "next/image";
import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { arsenicStandard } from "@/lib/arsenic-measurements";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemTitle,
} from "./ui/item";

const alternateDrinkingWater =
  "ใช้น้ำดื่มที่ได้มาตรฐานสำหรับดื่ม ทำอาหาร ล้างผัก และแปรงฟัน";

export function getWaterUseAdvice(value?: number) {
  if (value === undefined) {
    return {
      title: "เลือกน้ำดื่มที่ได้มาตรฐาน",
      drinking: alternateDrinkingWater,
      householdTitle: "ตรวจประกาศในพื้นที่",
      household: "สอบถามผู้ให้บริการน้ำหรือเทศบาลว่ามีประกาศจำกัดการใช้น้ำหรือไม่",
    };
  }
  if (value <= arsenicStandard) {
    return {
      title: "ใช้แหล่งน้ำดื่มที่ผ่านมาตรฐาน",
      drinking:
        "เลือกน้ำที่ผ่านมาตรฐานน้ำดื่ม เพราะผลตรวจสารหนูอย่างเดียวบอกคุณภาพน้ำด้านอื่นไม่ได้",
      householdTitle: "ตรวจประกาศในพื้นที่",
      household: "ตรวจประกาศในพื้นที่ก่อนใช้น้ำจากแม่น้ำโดยตรง",
    };
  }
  return {
    title: "เปลี่ยนไปใช้น้ำที่ผ่านการตรวจ",
    drinking: "ใช้น้ำที่ผ่านการตรวจยืนยันคุณภาพสำหรับดื่ม ทำอาหาร และล้างผักผลไม้",
    householdTitle: "ติดตามผลตรวจและประกาศในพื้นที่",
    household:
      "สอบถามเทศบาลหรือผู้ให้บริการน้ำเรื่องผลตรวจล่าสุดของระบบที่บ้านใช้ และทำตามประกาศท้องถิ่นก่อนใช้น้ำจากแหล่งที่ตรวจพบ",
  };
}

const publicHealthGuide =
  "https://edumaehongson.prd.go.th/th/content/category/detail/id/35/iid/481203";
const publicHealthNotice = "https://anamai.moph.go.th/th/news-anamai/45351";
const emergencyWaterGuide =
  "https://www.cdc.gov/water-emergency/about/how-to-create-and-store-an-emergency-water-supply.html";
const linkClass = "font-medium text-primary underline underline-offset-4";

function WaterReserve() {
  const [people, setPeople] = useState("4");
  const count = Number(people);
  const valid = Number.isSafeInteger(count) && count > 0 && count <= 999;

  return (
    <div className="grid gap-3 text-muted-foreground">
      <p>
        หากมีประกาศงดใช้น้ำหรือน้ำไม่ไหล เตรียมน้ำปลอดภัยประมาณ 3.8 ลิตรต่อคนต่อวัน สำหรับ 3
        วัน ปริมาณนี้ใช้วางแผนกรณีฉุกเฉินตามจำนวนคน
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="water-reserve-people">จำนวนคน</Label>
          <Input
            className="w-24"
            id="water-reserve-people"
            inputMode="numeric"
            max={999}
            min={1}
            onChange={(event) => setPeople(event.target.value)}
            type="number"
            value={people}
          />
        </div>
        <output
          aria-live="polite"
          className="pb-1 font-semibold text-foreground"
        >
          {valid
            ? `ประมาณ ${Math.ceil(count * 3.8 * 3).toLocaleString("th-TH")} ลิตร / 3 วัน`
            : "ระบุจำนวนเต็ม 1–999 คน"}
        </output>
      </div>
      <p>
        ใช้น้ำขวดปิดผนึกหรือภาชนะเก็บน้ำสำหรับอาหารที่ปิดสนิท เก็บในที่เย็นและพ้นแดด
        เผื่อเพิ่มสำหรับอากาศร้อน ผู้ป่วย หญิงตั้งครรภ์ และสัตว์เลี้ยง
      </p>
      <p>
        สำรองจากแหล่งน้ำที่ยืนยันว่าปลอดภัยเท่านั้น ตรวจวันหมดอายุของน้ำขวด
        และเปลี่ยนน้ำที่บรรจุเองทุก 6 เดือน
      </p>
      <a
        className={linkClass}
        href={emergencyWaterGuide}
        rel="noreferrer"
        target="_blank"
      >
        แนวทางสำรองน้ำจาก CDC
      </a>
    </div>
  );
}

export function WaterUseGuide({ value }: { value?: number }) {
  const advice = getWaterUseAdvice(value);
  const exceedsStandard = value !== undefined && value > arsenicStandard;
  const steps = [
    {
      title: advice.title,
      text: advice.drinking,
      image: "/illustrations/water-checked-source.webp",
    },
    {
      title: advice.householdTitle,
      text: advice.household,
      image: "/illustrations/water-check-results.webp",
    },
  ];
  if (exceedsStandard) {
    steps.splice(1, 0, {
      title: "อย่าพึ่งการต้มน้ำ",
      text: "การต้มน้ำหรือเติมคลอรีนกำจัดสารหนูไม่ได้",
      image: "/illustrations/water-boiling.webp",
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-medium text-base">
        {exceedsStandard ? "เมื่อผลตรวจเกินเกณฑ์ ควรทำอย่างไร" : "ควรทำอะไรบ้าง"}
      </h1>
      <ItemGroup className="gap-0">
        {steps.map(({ title, text, image }) => (
          <Item
            className="flex-nowrap not-first:rounded-t-none not-last:rounded-b-none not-last:border-b-border"
            key={image}
            variant="muted"
          >
            <ItemMedia className="size-20" variant="image">
              <Image alt="" height={256} src={image} unoptimized width={256} />
            </ItemMedia>
            <ItemContent className="min-w-0">
              <ItemTitle className="line-clamp-none text-[15px]">
                {title}
              </ItemTitle>
              <ItemDescription className="line-clamp-none text-[14px]">
                {text}
              </ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </div>
  );
}
