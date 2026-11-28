"use client";

import {
  IconCurrentLocation,
  IconLayoutSidebarLeftCollapse,
  IconSearch,
} from "@tabler/icons-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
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
import { arsenicLevelColors } from "@/lib/arsenic-map";
import {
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
  { id: "unquantified", label: "ไม่มีค่าที่วัดเป็นตัวเลข" },
] as const;
type ProvinceGroupId = (typeof provinceGroups)[number]["id"];

const provinces = mapProvinces
  .map(({ code, name }) => {
    const peak = measurementsByProvince.get(code)?.peak;
    const group: ProvinceGroupId = peak ? getLevel(peak.value) : "unquantified";
    return { code, name, group, newsCount: getAreaNews(code).length };
  })
  .sort((a, b) => a.name.localeCompare(b.name, "th"));

function ProvinceRow({
  province,
  onOpen,
}: {
  province: (typeof provinces)[number];
  onOpen: (code: string) => void;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        className="h-10 font-medium text-base"
        onClick={() => onOpen(province.code)}
      >
        {province.group !== "unquantified" && (
          <span
            className="relative mr-1 size-1.5 shrink-0"
            style={{ color: arsenicLevelColors[province.group] }}
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-current motion-reduce:animate-none" />
            <span className="absolute inset-0 rounded-full bg-current" />
          </span>
        )}

        {province.name}
      </SidebarMenuButton>

      {province.newsCount > 0 && (
        <SidebarMenuBadge className="h-7 text-muted-foreground">
          {province.newsCount}
        </SidebarMenuBadge>
      )}
    </SidebarMenuItem>
  );
}

export default function AppSidebar() {
  const { focusProvince, location, locateProvince } =
    useProvinceMapNavigation();
  const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matches = provinces.filter(({ name }) => name.includes(query));
  const yourProvince =
    location.status === "found"
      ? provinces.find(({ code }) => code === location.code)
      : undefined;

  function openDetails(code: string) {
    if (isMobile) setOpenMobile(false);
    focusProvince(code, true);
  }

  return (
    <Sidebar collapsible="offcanvas" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem className="flex">
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={
                <Link className="font-semibold text-base" href="/">
                  <Image
                    alt=""
                    className="size-5"
                    height={20}
                    src="/nuujang-icon.png"
                    width={20}
                  />
                  NuuYuNai
                </Link>
              }
            />
            <Button
              aria-label="ปิดรายการจังหวัด"
              onClick={toggleSidebar}
              size="icon"
              variant="ghost"
            >
              <IconLayoutSidebarLeftCollapse />
            </Button>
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
        {yourProvince ? (
          <SidebarGroup>
            <SidebarGroupLabel>จังหวัดของคุณ</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <ProvinceRow onOpen={openDetails} province={yourProvince} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    disabled={location.status === "loading"}
                    onClick={() => locateProvince({ focus: false })}
                  >
                    <IconCurrentLocation
                      aria-hidden="true"
                      data-icon="inline-start"
                    />
                    {location.status === "loading"
                      ? "กำลังค้นหาจังหวัด…"
                      : "อนุญาตให้เข้าถึงตำแหน่ง"}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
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
                  {group.map((province) => (
                    <ProvinceRow
                      key={province.code}
                      onOpen={openDetails}
                      province={province}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
    </Sidebar>
  );
}
