"use client";

import Image from "next/image";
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
  return {
    title: "เปลี่ยนไปใช้น้ำที่ผ่านการตรวจ",
    drinking: "ใช้น้ำที่ผ่านการตรวจยืนยันคุณภาพสำหรับดื่ม ทำอาหาร และล้างผักผลไม้",
    householdTitle: "ติดตามผลตรวจและประกาศในพื้นที่",
    household:
      "สอบถามเทศบาลหรือผู้ให้บริการน้ำเรื่องผลตรวจล่าสุดของระบบที่บ้านใช้ และทำตามประกาศท้องถิ่นก่อนใช้น้ำจากแหล่งที่ตรวจพบ",
  };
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
