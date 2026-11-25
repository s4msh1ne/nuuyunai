"use client";

import {
  IconCurrentLocation,
  IconDroplet,
  IconSearch,
} from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { Button } from "@/components/ui/button";
import { Item, ItemContent, ItemTitle } from "@/components/ui/item";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  formatMeasurement,
  formatMeasurementPeriod,
  getLevel,
  levels,
  measurementsByProvince,
} from "@/lib/arsenic-measurements";
import { getAreaNews } from "@/lib/arsenic-news";
import mapProvinces from "@/lib/thailand-provinces.json";

const provinceGroups = [
  { id: "danger", label: levels.danger.label },
  { id: "risk", label: levels.risk.label },
  { id: "threshold", label: levels.threshold.label },
  { id: "safe", label: levels.safe.label },
  { id: "unquantified", label: "มีผลตรวจแบบ ND หรือขีดจำกัดการรายงาน" },
  { id: "unknown", label: "ไม่มีผลตรวจน้ำผิวดินในชุดนี้" },
] as const;

const provinces = mapProvinces
  .map(({ code, name }) => {
    const data = measurementsByProvince.get(code);
    const group = data?.peak
      ? getLevel(data.peak.value)
      : data
        ? "unquantified"
        : "unknown";
    return { code, name, group, hasNews: getAreaNews(code).length > 0 };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "th"));

function LocalWaterSummary({
  openDetails,
}: {
  openDetails: (code: string) => void;
}) {
  const { location, locateProvince } = useProvinceMapNavigation();
  const code = location.status === "found" ? location.code : undefined;
  const province = provinces.find((item) => item.code === code);
  const data = code ? measurementsByProvince.get(code) : undefined;
  const peak = data?.peak;
  const loading = location.status === "loading";

  return (
    <Item className="bg-card text-card-foreground" size="sm" variant="outline">
      <ItemContent className="min-w-0 gap-2">
        <ItemTitle>ข้อมูลน้ำในพื้นที่ของคุณ</ItemTitle>
        <div
          aria-live="polite"
          className="text-muted-foreground text-xs leading-relaxed"
        >
          {province ? (
            <>
              <p className="font-semibold text-foreground text-sm">
                {province.name}
              </p>
              {peak ? (
                <p>
                  เคยวัดได้สูงสุด {formatMeasurement(peak)} ·{" "}
                  {formatMeasurementPeriod(peak)}
                </p>
              ) : (
                <p>{data ? "ไม่มีค่าที่วัดเป็นตัวเลขในชุดนี้" : "ไม่มีผลตรวจในชุดข้อมูลนี้"}</p>
              )}
            </>
          ) : (
            <p>
              {location.status === "error"
                ? location.message
                : loading
                  ? "กำลังค้นหาจังหวัดของคุณ…"
                  : "ใช้ตำแหน่งหรือเลือกจังหวัดเพื่อดูผลตรวจและวิธีใช้น้ำ"}
            </p>
          )}
        </div>
        {code ? (
          <Button onClick={() => openDetails(code)} variant="outline">
            ดูผลตรวจและวิธีใช้น้ำ
          </Button>
        ) : (
          <Button disabled={loading} onClick={locateProvince} variant="outline">
            <IconCurrentLocation aria-hidden="true" />
            {location.status === "error" ? "ลองอีกครั้ง" : "ใช้ตำแหน่งของฉัน"}
          </Button>
        )}
      </ItemContent>
    </Item>
  );
}

export default function AppSidebar() {
  const { focusProvince } = useProvinceMapNavigation();
  const { isMobile, setOpenMobile } = useSidebar();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = provinces.filter(({ name }) => name.includes(query));

  function openDetails(code: string) {
    if (isMobile) setOpenMobile(false);
    focusProvince(code, true);
  }

  return (
    <Sidebar variant="floating">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={
                <Link href="/">
                  <IconDroplet className="size-5!" />
                  <span className="font-semibold text-base">NuuYuNai</span>
                </Link>
              }
            />
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarGroup className="py-0">
          <SidebarGroupContent className="relative">
            <SidebarInput
              aria-label="ค้นหาจังหวัด"
              className="pl-8"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหาจังหวัด..."
              type="search"
              value={search}
            />
            <IconSearch
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 select-none opacity-50"
            />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarHeader>
      <SidebarContent className="scroll-fade">
        {!matches.length && (
          <p className="px-4 py-3 text-muted-foreground text-sm">
            ไม่พบจังหวัดที่ค้นหา
          </p>
        )}
        {provinceGroups.map(({ id, label }) => {
          const group = matches.filter((item) => item.group === id);
          if (!group.length) return null;

          return (
            <SidebarGroup key={id}>
              <SidebarGroupLabel>{label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.map(({ code, name, hasNews }) => (
                    <SidebarMenuItem key={code}>
                      <SidebarMenuButton
                        aria-haspopup="dialog"
                        className="h-10 pr-12 font-medium text-base"
                        onClick={() => openDetails(code)}
                      >
                        {name}
                      </SidebarMenuButton>
                      {hasNews && (
                        <SidebarMenuBadge className="h-7 text-muted-foreground">
                          มีข่าว
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
      <SidebarFooter>
        <LocalWaterSummary openDetails={openDetails} />
      </SidebarFooter>
    </Sidebar>
  );
}
