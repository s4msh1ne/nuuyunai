"use client";

import {
  IconDroplet,
  IconPick,
  IconPlant2,
  IconRoad,
  IconShip,
} from "@tabler/icons-react";
import type { KeyboardEvent } from "react";

export type MarkerIcon = "droplet" | "pick" | "plant" | "road" | "ship";

const markerIcons = {
  droplet: IconDroplet,
  pick: IconPick,
  plant: IconPlant2,
  road: IconRoad,
  ship: IconShip,
};

const lightColors = new Set([
  "#ffd23f",
  "var(--color-yellow-500)",
  "#85beca",
  "#8fb3ff",
  "#8a9a92",
  "var(--muted-foreground)",
]);

export function MapMarker({
  x,
  y,
  pxPerUnit,
  color,
  icon,
  size,
  label,
  onOpen,
  tabIndex = 0,
}: {
  x: number;
  y: number;
  pxPerUnit: number;
  color: string;
  icon?: MarkerIcon;
  size: number;
  label: string;
  onOpen: () => void;
  tabIndex?: number;
}) {
  const hitRadius = Math.max(size, 24) / 2 / pxPerUnit;
  const radius = size / 2 / pxPerUnit;
  const iconSize = (size * 0.6) / pxPerUnit;
  return (
    // biome-ignore lint/a11y/useSemanticElements: An SVG group provides the marker's accessible hit target.
    <g
      aria-label={label}
      onClick={onOpen}
      onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      role="button"
      tabIndex={tabIndex}
    >
      <circle cx={x} cy={y} fill="transparent" r={hitRadius} />
      <circle
        cx={x}
        cy={y}
        fill={color}
        r={radius}
        stroke="var(--background)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      {icon && (
        <use
          height={24}
          href={`#marker-icon-${icon}`}
          style={{ color: lightColors.has(color) ? "#1f2937" : "white" }}
          transform={`translate(${x - iconSize / 2} ${y - iconSize / 2}) scale(${iconSize / 24})`}
          width={24}
        />
      )}
    </g>
  );
}

export function MarkerIconDefinitions() {
  return (
    <>
      {Object.entries(markerIcons).map(([id, Icon]) => (
        <symbol id={`marker-icon-${id}`} key={id} viewBox="0 0 24 24">
          <Icon
            aria-hidden="true"
            color="currentColor"
            size={24}
            strokeWidth={2}
          />
        </symbol>
      ))}
    </>
  );
}

export function MarkerLegendSwatch({
  color,
  icon,
}: {
  color: string;
  icon: MarkerIcon;
}) {
  const Icon = markerIcons[icon];
  return (
    <span
      aria-hidden="true"
      className="flex size-4 shrink-0 items-center justify-center rounded-full border border-[#182d2326]"
      style={{ backgroundColor: color }}
    >
      <Icon
        className="size-[9.6px]"
        color={lightColors.has(color) ? "#1f2937" : "white"}
        strokeWidth={2}
      />
    </span>
  );
}
