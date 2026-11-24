"use client";

import {
  IconBath,
  IconChevronDown,
  IconGlassFull,
  IconHandStop,
  IconPhone,
} from "@tabler/icons-react";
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
  if (value <= 0.035) {
    return {
      title: "เปลี่ยนน้ำสำหรับดื่มและทำอาหาร",
      drinking: alternateDrinkingWater,
      householdTitle: "เช็กก่อนอาบน้ำหรือซักผ้า",
      household: "อาบน้ำหรือซักผ้าได้เมื่อประกาศท้องถิ่นอนุญาต ดูแลเด็กเล็กไม่ให้กลืนน้ำ",
    };
  }
  if (value < 0.1) {
    return {
      title: "แยกน้ำดื่มออกจากน้ำใช้",
      drinking: alternateDrinkingWater,
      householdTitle: "ระวังน้ำเข้าปากตอนอาบ",
      household:
        "ซักผ้าได้ตามประกาศในพื้นที่ หากต้องอาบน้ำ ให้ระวังน้ำเข้าปากและใช้น้ำสะอาดกับเด็กเล็ก",
    };
  }
  if (value < 0.5) {
    return {
      title: "เปลี่ยนแหล่งน้ำดื่ม",
      drinking: alternateDrinkingWater,
      householdTitle: "งดใช้น้ำแหล่งนี้รดผัก",
      household: "งดใช้น้ำแหล่งนี้รดผักที่กิน และเช็กประกาศท้องถิ่นก่อนอาบน้ำหรือซักผ้า",
    };
  }
  return {
    title: "หยุดใช้น้ำจากแหล่งที่ตรวจพบ",
    drinking: "งดใช้น้ำแหล่งนี้ทุกกิจกรรม รวมถึงดื่ม ทำอาหาร และอาบน้ำ",
    householdTitle: "ขอน้ำทดแทน",
    household: "ติดต่อเทศบาลหรือผู้ให้บริการน้ำเพื่อสอบถามจุดรับน้ำที่ปลอดภัย",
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
  const critical = value !== undefined && value >= 0.5;
  const steps = [
    {
      title: advice.title,
      text: advice.drinking,
      Icon: critical ? IconHandStop : IconGlassFull,
    },
    {
      title: advice.householdTitle,
      text: advice.household,
      Icon: critical || value === undefined ? IconPhone : IconBath,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>ควรทําอะไรบ้าง</CardTitle>
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {steps.map(({ title, text, Icon }) => (
            <Item key={title} variant="muted">
              <ItemMedia>
                <Icon className="text-primary" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  {title}
                </ItemTitle>
                <ItemDescription>{text}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
      {/* <Accordion>
            <AccordionItem value="reserve">
              <AccordionTrigger>ควรสำรองน้ำเท่าไหร่</AccordionTrigger>
              <AccordionContent>
                <WaterReserve />
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="help">
              <AccordionTrigger>ขอน้ำ แจ้งปัญหา หรือขอคำปรึกษา</AccordionTrigger>
              <AccordionContent>
                <ul className="grid gap-2 text-muted-foreground">
                  <li>จุดแจกน้ำหรือประปาหมู่บ้าน ติดต่อเทศบาลหรือ อบต.</li>
                  <li>
                    ตรวจสอบน้ำประปาในเขต กปภ. โทร{" "}
                    <a className={linkClass} href="tel:1662">
                      1662
                    </a>
                  </li>
                  <li>
                    แจ้งเหตุปนเปื้อนต่อกรมควบคุมมลพิษ โทร{" "}
                    <a className={linkClass} href="tel:1650">
                      1650
                    </a>
                  </li>
                  <li>หากมีอาการผิดปกติหลังใช้น้ำ ให้พบแพทย์และแจ้งแหล่งน้ำที่ใช้</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <p>การต้มและเติมคลอรีนกำจัดสารหนูไม่ได้</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <a
              className={linkClass}
              href={publicHealthGuide}
              rel="noreferrer"
              target="_blank"
            >
              ประกาศคำแนะนำการใช้น้ำ
            </a>
            <a
              className={linkClass}
              href={publicHealthNotice}
              rel="noreferrer"
              target="_blank"
            >
              คำแนะนำจากกรมอนามัย
            </a>
          </div> */}
    </Card>
  );
}
