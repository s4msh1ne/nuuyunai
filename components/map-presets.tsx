"use client";

import Image from "next/image";
import { createContext, type ReactNode, useContext, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const presets = [
  { id: "arsenic", label: "สารหนูในน้ำ" },
  { id: "rivers", label: "แม่น้ำชายแดน" },
  { id: "people", label: "สารหนูในร่างกาย" },
  { id: "food", label: "ข้าวและพืชผัก" },
] as const;

export type PresetId = (typeof presets)[number]["id"];

const MapPresetContext = createContext<{
  preset: PresetId;
  setPreset: (preset: PresetId) => void;
} | null>(null);

export function MapPresetProvider({ children }: { children: ReactNode }) {
  const [preset, setPreset] = useState<PresetId>("arsenic");
  return (
    <MapPresetContext.Provider value={{ preset, setPreset }}>
      {children}
    </MapPresetContext.Provider>
  );
}

export function useMapPreset() {
  const context = useContext(MapPresetContext);
  if (!context) throw new Error("Map presets require MapPresetProvider.");
  return context;
}

export function MapPresets() {
  const { preset, setPreset } = useMapPreset();

  return (
    <div className="no-scrollbar scroll-fade-x min-w-0 overflow-x-auto px-1 py-1">
      <ToggleGroup
        aria-label="เลือกชั้นข้อมูลแผนที่"
        onValueChange={(next) => {
          const selected = presets.find(({ id }) => id === next[0]);
          if (selected) setPreset(selected.id);
        }}
        size="lg"
        value={[preset]}
      >
        {presets.map(({ id, label }) => (
          <ToggleGroupItem
            aria-label={label}
            className="gap-1.5 px-4 data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground"
            key={id}
            value={id}
          >
            <Image
              alt=""
              data-icon="inline-start"
              height={16}
              src={`/preset-icons/${id}.webp`}
              unoptimized
              width={16}
            />
            <span className="whitespace-nowrap">{label}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
