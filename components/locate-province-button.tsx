"use client";

import { IconCurrentLocation } from "@tabler/icons-react";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { Button } from "@/components/ui/button";
import provinces from "@/lib/thailand-provinces.json";

export function LocateProvinceButton() {
  const { focusProvince, location, locateProvince } =
    useProvinceMapNavigation();
  let status = "";
  if (location.status === "found") {
    status = provinces.find(({ code }) => code === location.code)?.name ?? "";
  } else if (location.status === "loading") {
    status = "กำลังค้นหาจังหวัดของคุณ…";
  } else if (location.status === "error") {
    status = location.message;
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {location.status === "found" && status ? (
        <Button
          aria-haspopup="dialog"
          className="rounded-lg bg-background dark:bg-background"
          onClick={() => focusProvince(location.code, true)}
          variant="outline"
        >
          ดูผลตรวจที่{status}
        </Button>
      ) : (
        <output aria-live="polite">
          {status && (
            <span className="block max-w-64 rounded-lg border bg-card px-3 py-2 text-sm">
              {status}
            </span>
          )}
        </output>
      )}
      <Button
        className="h-[42px] rounded-lg bg-background shadow-[0_2px_7px_#1c35500e] dark:bg-background"
        disabled={location.status === "loading"}
        onClick={() => locateProvince()}
        variant="outline"
      >
        <IconCurrentLocation aria-hidden="true" />
        ตำแหน่งของฉัน
      </Button>
    </div>
  );
}
