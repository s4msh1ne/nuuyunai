"use client";

import {
  IconDroplet,
  IconPick,
  IconPlant2,
  IconRoad,
  IconShip,
} from "@tabler/icons-react";
import {
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type MarkerIcon = "droplet" | "pick" | "plant" | "road" | "ship";
export type MapPoint = {
  id: string;
  x: number;
  y: number;
  color: string;
  label: string;
  size: number;
  icon?: MarkerIcon;
  onOpen: () => void;
};

export const stationMarkerColors = {
  safe: "#08668d",
  danger: "#bf2840",
  unknown: "#536174",
  port: "#14766f",
};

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
]);

function MapMarker({
  x,
  y,
  pxPerUnit,
  color,
  icon,
  size,
  label,
  onOpen,
  caption,
  expanded,
}: {
  x: number;
  y: number;
  pxPerUnit: number;
  color: string;
  icon?: MarkerIcon;
  size: number;
  label: string;
  onOpen: (trigger: SVGGElement) => void;
  caption?: string;
  expanded?: boolean;
}) {
  const hitRadius = Math.max(size, 28) / 2 / pxPerUnit;
  const radius = size / 2 / pxPerUnit;
  const iconSize = (size * 0.6) / pxPerUnit;
  return (
    // biome-ignore lint/a11y/useSemanticElements: An SVG group provides the marker's accessible hit target.
    <g
      aria-expanded={expanded}
      aria-label={label}
      className="group/marker cursor-pointer outline-none focus:outline-none"
      data-map-marker=""
      onClick={(event) => onOpen(event.currentTarget)}
      onKeyDown={(event: KeyboardEvent<SVGGElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(event.currentTarget);
        }
      }}
      role="button"
      tabIndex={0}
    >
      {expanded === undefined && <title>{label}</title>}
      <circle cx={x} cy={y} fill="transparent" r={hitRadius} />
      <circle
        className="group-focus-visible/marker:stroke-(--ring) group-focus-visible/marker:[stroke-width:2.5]"
        cx={x}
        cy={y}
        fill={color}
        r={radius}
        stroke={
          expanded === undefined
            ? "var(--background)"
            : "var(--muted-foreground)"
        }
        strokeWidth={1.4}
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
      {caption && (
        <text
          className="pointer-events-none"
          dominantBaseline="central"
          fill="var(--foreground)"
          fontSize={12 / pxPerUnit}
          fontWeight={700}
          textAnchor="middle"
          x={x}
          y={y}
        >
          {caption}
        </text>
      )}
    </g>
  );
}

function groupMarkers(markers: MapPoint[], pxPerUnit: number) {
  const cell = Math.max(28, ...markers.map(({ size }) => size)) / pxPerUnit;
  const grid = new Map<string, MapPoint[][]>();
  const groups: MapPoint[][] = [];

  for (const marker of markers) {
    const column = Math.floor(marker.x / cell);
    const row = Math.floor(marker.y / cell);
    let nearest: MapPoint[] | undefined;
    let distance = Infinity;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const group of grid.get(`${column + dx},${row + dy}`) ?? []) {
          const anchor = group[0];
          const gap = Math.hypot(marker.x - anchor.x, marker.y - anchor.y);
          const touchDistance =
            (Math.max(28, marker.size) + Math.max(28, anchor.size)) /
            (2 * pxPerUnit);
          if (gap < touchDistance && gap < distance) {
            nearest = group;
            distance = gap;
          }
        }
      }
    }

    if (nearest) {
      nearest.push(marker);
    } else {
      const group = [marker];
      const key = `${column},${row}`;
      const cellGroups = grid.get(key) ?? [];
      cellGroups.push(group);
      grid.set(key, cellGroups);
      groups.push(group);
    }
  }

  return groups;
}

const markersPerPage = 8;

export function MapMarkerLayer({
  markers,
  pxPerUnit,
  viewport,
  dragging,
  canSelect,
}: {
  markers: MapPoint[];
  pxPerUnit: number;
  viewport: { x: number; y: number; width: number; height: number };
  dragging: boolean;
  canSelect: () => boolean;
}) {
  const groups = useMemo(
    () => groupMarkers(markers, pxPerUnit),
    [markers, pxPerUnit],
  );
  const [expanded, setExpanded] = useState<{ id: string; page: number }>();
  const expandedGroup = dragging
    ? undefined
    : groups.find((group) => group.length > 1 && group[0].id === expanded?.id);
  const hasExpandedGroup = expandedGroup !== undefined;
  const expandedElement = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!hasExpandedGroup) return;
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !expandedElement.current?.contains(event.target)
      ) {
        setExpanded(undefined);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [hasExpandedGroup]);

  function openGroup(id: string) {
    setExpanded((current) => (current?.id === id ? current : { id, page: 0 }));
  }

  function renderGroup(group: MapPoint[]) {
    const anchor = group[0];
    if (group.length === 1) {
      return (
        <MapMarker
          key={anchor.id}
          {...anchor}
          pxPerUnit={pxPerUnit}
          onOpen={() => {
            if (canSelect()) anchor.onOpen();
          }}
        />
      );
    }

    const open = group === expandedGroup;
    const pageCount = Math.ceil(group.length / markersPerPage);
    const page = open ? Math.min(expanded?.page ?? 0, pageCount - 1) : 0;
    const caption =
      open && pageCount > 1 ? `${page + 1}/${pageCount}` : `+${group.length}`;
    const visible = open
      ? group.slice(page * markersPerPage, (page + 1) * markersPerPage)
      : [];
    const size = Math.max(26, ...visible.map((marker) => marker.size));
    const radius =
      Math.max(
        36,
        size / (2 * Math.sin(Math.PI / Math.max(2, visible.length))) + 7,
      ) / pxPerUnit;
    const padding = radius + (size / 2 + 8) / pxPerUnit;
    const clamp = (value: number, start: number, span: number) =>
      padding * 2 > span
        ? start + span / 2
        : Math.min(start + span - padding, Math.max(start + padding, value));
    const centerX = open
      ? clamp(anchor.x, viewport.x, viewport.width)
      : anchor.x;
    const centerY = open
      ? clamp(anchor.y, viewport.y, viewport.height)
      : anchor.y;
    const positions = visible.map((marker, index) => {
      const angle = (index / visible.length) * Math.PI * 2 - Math.PI / 2;
      return {
        marker,
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });

    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: A group keeps its interactive SVG markers open as the pointer travels between them.
      <g
        data-marker-cluster={group.length}
        key={anchor.id}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.stopPropagation();
          setExpanded(undefined);
          const trigger =
            event.currentTarget.querySelector<SVGGElement>("[aria-expanded]");
          requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
        }}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse" && !dragging) openGroup(anchor.id);
        }}
        onPointerLeave={(event) => {
          if (
            event.pointerType === "mouse" &&
            !event.currentTarget.contains(document.activeElement)
          ) {
            setExpanded((current) =>
              current?.id === anchor.id ? undefined : current,
            );
          }
        }}
        ref={open ? expandedElement : undefined}
      >
        {open && (
          <>
            <rect
              fill="transparent"
              height={
                Math.max(anchor.y + 14 / pxPerUnit, centerY + padding) -
                Math.min(anchor.y - 14 / pxPerUnit, centerY - padding)
              }
              width={
                Math.max(anchor.x + 14 / pxPerUnit, centerX + padding) -
                Math.min(anchor.x - 14 / pxPerUnit, centerX - padding)
              }
              x={Math.min(anchor.x - 14 / pxPerUnit, centerX - padding)}
              y={Math.min(anchor.y - 14 / pxPerUnit, centerY - padding)}
            />
            {positions.map(({ marker, x, y }) => (
              <line
                className="pointer-events-none stroke-foreground/45"
                key={marker.id}
                strokeWidth={1.25}
                vectorEffect="non-scaling-stroke"
                x1={marker.x}
                x2={x}
                y1={marker.y}
                y2={y}
              />
            ))}
          </>
        )}
        <MapMarker
          caption={caption}
          color="var(--card)"
          expanded={open}
          label={
            open && pageCount > 1
              ? `แสดงจุดชุดถัดไป (${page + 1}/${pageCount})`
              : `จุดที่อยู่ใกล้กัน ${group.length} จุด`
          }
          onOpen={(trigger) => {
            if (!canSelect()) return;
            if (open && pageCount > 1) {
              setExpanded({ id: anchor.id, page: (page + 1) % pageCount });
            } else if (!open) {
              openGroup(anchor.id);
              if (document.activeElement === trigger) {
                requestAnimationFrame(() =>
                  trigger.focus({ preventScroll: true }),
                );
              }
            }
          }}
          pxPerUnit={pxPerUnit}
          size={Math.max(28, 14 + 5 * caption.length)}
          x={centerX}
          y={centerY}
        />
        {positions.map(({ marker, x, y }) => (
          <MapMarker
            key={marker.id}
            {...marker}
            pxPerUnit={pxPerUnit}
            x={x}
            y={y}
            onOpen={() => {
              if (canSelect()) marker.onOpen();
            }}
          />
        ))}
      </g>
    );
  }

  const orderedGroups = expandedGroup
    ? [...groups.filter((group) => group !== expandedGroup), expandedGroup]
    : groups;
  return orderedGroups.map(renderGroup);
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
