"use client";

import {
  IconArrowsExchange,
  IconDroplet,
  IconLeaf,
  IconPick,
  IconRipple,
  IconUser,
} from "@tabler/icons-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

export const presets = [
  { id: "arsenic", label: "สารหนูในน้ำ", icon: IconDroplet },
  { id: "rivers", label: "แม่น้ำชายแดน", icon: IconRipple },
  { id: "mines", label: "เหมืองต้นน้ำ", icon: IconPick },
  { id: "people", label: "สารหนูในร่างกาย", icon: IconUser },
  { id: "food", label: "ข้าวและพืชผัก", icon: IconLeaf },
  { id: "trade", label: "การค้าแร่", icon: IconArrowsExchange },
] as const;

export type PresetId = (typeof presets)[number]["id"];

export function MapPresets({
  value,
  onChange,
}: {
  value: PresetId;
  onChange: (value: PresetId) => void;
}) {
  return (
    <div className="no-scrollbar max-w-full overflow-x-auto md:overflow-visible">
      <ToggleGroup
        aria-label="เลือกชั้นข้อมูลแผนที่"
        className="rounded-full bg-card/95 p-1 shadow-md backdrop-blur"
        onValueChange={(next) => {
          if (next.length) onChange(next[0] as PresetId);
        }}
        value={[value]}
        variant="outline"
      >
        {presets.map(({ id, label, icon: Icon }) => (
          <ToggleGroupItem
            aria-label={label}
            className={cn(
              "h-9 gap-1.5 rounded-full px-3 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground sm:text-sm",
            )}
            key={id}
            value={id}
          >
            <Icon className="size-4" />
            <span className="whitespace-nowrap">{label}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
