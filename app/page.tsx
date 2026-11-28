"use client";

import { IconChevronDown } from "@tabler/icons-react";
import {
  type CSSProperties,
  type PointerEvent,
  type Ref,
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MapDialog, type MapDialogState } from "@/components/dialogs";
import { type PresetId, useMapPreset } from "@/components/map-presets";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { arsenicLevelColors } from "@/lib/arsenic-map";
import {
  getLevel,
  levels,
  measurementsByProvince,
} from "@/lib/arsenic-measurements";
import { useMapData } from "@/lib/map-data";
import provinceBorders from "@/lib/thailand-province-borders.json";
import mapProvinces from "@/lib/thailand-provinces.json";
import thailandRivers from "@/lib/thailand-rivers.json";
import { cn } from "@/lib/utils";

type Province = (typeof mapProvinces)[number];
const provinces = [...mapProvinces].sort((a, b) =>
  a.name.localeCompare(b.name, "th"),
);
const provinceClipShapes = provinces.map(({ code }) => (
  <use clipRule="evenodd" href={`#province-${code}`} key={code} />
));
const provinceClipPaths = provinces.map(({ code }) => (
  <clipPath id={`province-clip-${code}`} key={code}>
    <use clipRule="evenodd" href={`#province-${code}`} />
  </clipPath>
));

const mapLevelColors = {
  safe: "[--map-low:color-mix(in_srgb,var(--primary)_43%,var(--background))] [--map-high:color-mix(in_srgb,var(--primary)_77%,var(--background))]",
  risk: "[--map-color-space:oklab] [--map-low:color-mix(in_oklab,var(--color-yellow-500)_78%,white)] [--map-high:color-mix(in_oklab,var(--color-yellow-500)_88%,black)]",
  danger:
    "[--map-color-space:oklab] [--map-low:color-mix(in_oklab,var(--destructive)_93%,black)] [--map-high:color-mix(in_oklab,var(--destructive)_67%,black)] dark:[--map-low:color-mix(in_oklab,var(--destructive)_80%,black)] dark:[--map-high:color-mix(in_oklab,var(--destructive)_63%,black)]",
};
const unclassifiedColor =
  "[--province-fill:color-mix(in_srgb,var(--muted-foreground)_18%,var(--background))]";
const riverCoverageColor =
  "[--province-fill:color-mix(in_srgb,var(--primary)_30%,var(--background))]";
const legendGradient =
  "bg-[linear-gradient(90deg_in_var(--map-color-space,srgb),var(--map-low),var(--map-high))]";
const mapLegend: Record<
  PresetId,
  {
    description: string;
    entries: {
      label: string;
      swatch?: string;
      color?: string;
      range?: string;
    }[];
  }
> = {
  arsenic: {
    description: "ค่าสารหนูสูงสุดที่วัดได้ในน้ำผิวดิน (mg/L)",
    entries: [
      ...(["safe", "threshold", "risk", "danger"] as const).map((level) => ({
        ...levels[level],
        color: arsenicLevelColors[level],
      })),
      { label: "ไม่มีค่าที่วัดเป็นตัวเลข", swatch: unclassifiedColor },
    ],
  },
  rivers: {
    description: "ตัวเลขคือจำนวนจุดตรวจในแต่ละจังหวัด",
    entries: [
      { label: "มีจุดตรวจแม่น้ำชายแดน", swatch: riverCoverageColor },
      { label: "ไม่มีจุดตรวจในชุดข้อมูล", swatch: unclassifiedColor },
    ],
  },
  people: {
    description: "สัดส่วนผู้ตรวจที่มีสารหนูรวมเกิน 100 µg/L",
    entries: [
      { label: "ต่ำกว่า 5%", swatch: cn(mapLevelColors.safe, legendGradient) },
      {
        label: "5% ถึงต่ำกว่า 10%",
        swatch: cn(mapLevelColors.risk, legendGradient),
      },
      { label: "10% ขึ้นไป", swatch: cn(mapLevelColors.danger, legendGradient) },
      { label: "ไม่มีผลตรวจในชุดข้อมูล", swatch: unclassifiedColor },
    ],
  },
  food: {
    description: "ผลตรวจพืชผักรายจังหวัด",
    entries: [
      {
        label: "พบพืชผักเกินมาตรฐานไทย",
        swatch: cn(mapLevelColors.risk, legendGradient),
      },
      {
        label: "ผลตรวจพืชผักไม่เกินมาตรฐานไทย",
        swatch: cn(mapLevelColors.safe, legendGradient),
      },
      { label: "ไม่มีผลตรวจพืชผักในชุดข้อมูล", swatch: unclassifiedColor },
    ],
  },
};
// The map bounds set the vertical fit and the center of the overview.
const defaultFullView = { x: 139.356, y: 33.5, width: 360, height: 647 };
const riverFullView = { ...defaultFullView, y: -54, height: 756 };
const initialView = { zoom: 1, x: defaultFullView.x, y: defaultFullView.y };
type MapView = typeof initialView;
const maxZoom = 128;
const provinceFocusDuration = 540;
const liftDuration = 220;
const liftMotionClass =
  "starting:translate-y-0! transition-transform duration-(--province-lift-duration) ease-in-out group-data-[raised=true]/lift:translate-y-(--province-lift) group-data-[raised=true]/lift:ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:translate-y-0! motion-reduce:transition-none";

function getProvinceLabel(path: SVGPathElement) {
  return path.ownerSVGElement?.querySelector<SVGTextElement>(
    `#${path.id}-label`,
  );
}

type ProvinceAppearance = {
  province: Province;
  colorClass: string;
  colorStyle?: CSSProperties;
};

type LiftedProvince = {
  appearance: ProvinceAppearance;
  target: SVGPathElement;
  label?: SVGTextElement | null;
  offset: number;
  raised: boolean;
};

type ProvinceLiftHandle = {
  enter(
    appearance: ProvinceAppearance,
    target: SVGPathElement,
    zoom: number,
    highlightWhenReducedMotion?: boolean,
  ): void;
  leave(target: SVGPathElement): void;
  clear(): void;
};

function ProvinceLift({
  borderWidth,
  ref,
}: {
  borderWidth: number;
  ref: Ref<ProvinceLiftHandle>;
}) {
  const [layers, setLayers] = useState<LiftedProvince[]>([]);
  const current = useRef<LiftedProvince[]>([]);
  const settleTimer = useRef<number | undefined>(undefined);

  useImperativeHandle(ref, () => {
    function update(next: LiftedProvince[]) {
      current.current = next;
      setLayers(next);
      window.clearTimeout(settleTimer.current);
      if (next.some((layer) => !layer.raised)) {
        settleTimer.current = window.setTimeout(
          () => update(current.current.filter((layer) => layer.raised)),
          liftDuration + 30,
        );
      }
    }

    return {
      enter(appearance, target, zoom, highlightWhenReducedMotion = false) {
        const scale = target.getScreenCTM()?.a;
        if (
          !scale ||
          (!highlightWhenReducedMotion &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        )
          return;
        const lift = Math.min(16, 8 + 1.6 * Math.log2(zoom));
        const offset = -lift / scale;
        const previous = current.current
          .filter((layer) => layer.target !== target)
          .at(-1);
        const label = getProvinceLabel(target);
        update([
          ...(previous ? [{ ...previous, raised: false }] : []),
          { appearance, target, label, offset, raised: true },
        ]);
      },
      leave(target) {
        const departing = current.current.find(
          (layer) => layer.target === target && layer.raised,
        );
        if (!departing) return;
        update(
          current.current.map((layer) =>
            layer === departing ? { ...layer, raised: false } : layer,
          ),
        );
      },
      clear() {
        if (!current.current.length) return;
        for (const layer of current.current) {
          if (layer.label) layer.label.dataset.lifted = "reset";
        }
        update([]);
      },
    };
  }, []);

  useLayoutEffect(() => {
    for (const { label, offset, raised } of layers) {
      if (!label) continue;
      label.style.setProperty("--province-lift", `${offset}px`);
      label.dataset.lifted = String(raised);
    }
  }, [layers]);

  useEffect(
    () => () => {
      window.clearTimeout(settleTimer.current);
      for (const layer of current.current) {
        if (layer.label) layer.label.dataset.lifted = "reset";
      }
    },
    [],
  );

  return layers.map(({ appearance, raised, offset }) => (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: The visual layer never receives pointer or keyboard input.
    <g
      aria-hidden="true"
      className={cn(
        "group/lift pointer-events-none [--province-side:color-mix(in_oklab,var(--province-fill)_64%,black)]",
        appearance.colorClass,
      )}
      data-lifted-province={appearance.province.code}
      data-raised={raised}
      key={appearance.province.code}
      style={
        {
          ...appearance.colorStyle,
          "--province-lift": `${offset}px`,
          "--province-half-lift": `${offset / 2}px`,
          "--province-lift-duration": `${liftDuration}ms`,
        } as CSSProperties
      }
    >
      <g
        className="opacity-0 starting:opacity-0! transition-opacity duration-(--province-lift-duration) ease-in-out group-data-[raised=true]/lift:opacity-100 motion-reduce:transition-none"
        data-slot="lift-surface"
      >
        <path
          className="fill-(--province-side) [fill-rule:evenodd] motion-reduce:opacity-0!"
          d={appearance.province.path}
        />
        <path
          className="starting:translate-y-0! fill-(--province-side) transition-transform duration-(--province-lift-duration) ease-in-out [fill-rule:evenodd] group-data-[raised=true]/lift:translate-y-(--province-half-lift) group-data-[raised=true]/lift:ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:opacity-0! motion-reduce:transition-none"
          d={appearance.province.path}
        />
        <g className={liftMotionClass}>
          <path
            className="fill-(--province-fill) stroke-(--map-province-border) [fill-rule:evenodd] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] motion-reduce:[stroke-opacity:0]"
            d={appearance.province.path}
            strokeWidth={borderWidth}
          />
          <use
            clipPath={`url(#province-clip-${appearance.province.code})`}
            href="#thailand-rivers"
          />
          <use
            clipPath={`url(#province-clip-${appearance.province.code})`}
            href="#border-rivers"
          />
        </g>
      </g>
    </g>
  ));
}

function clampMap(
  view: MapView,
  fullView: typeof defaultFullView,
  padding = 0.05,
) {
  const marginX = fullView.width * padding;
  const marginY = fullView.height * padding;
  return {
    ...view,
    x: Math.max(
      fullView.x - marginX,
      Math.min(
        view.x,
        fullView.x + fullView.width * (1 - 1 / view.zoom) + marginX,
      ),
    ),
    y: Math.max(
      fullView.y - marginY,
      Math.min(
        view.y,
        fullView.y + fullView.height * (1 - 1 / view.zoom) + marginY,
      ),
    ),
  };
}

export default function Home() {
  const { focusProvince, request } = useProvinceMapNavigation();
  const { preset } = useMapPreset();
  const showBorderRivers = preset === "rivers";
  const fullView = showBorderRivers ? riverFullView : defaultFullView;
  const fullViewRef = useRef(fullView);
  fullViewRef.current = fullView;
  const [selected, setSelected] = useState<Province | null>(null);
  const [dialog, setDialog] = useState<MapDialogState | null>(null);
  const [view, setView] = useState(initialView);
  const [isDragging, setIsDragging] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const contextData = useMapData("context", showBorderRivers);
  const riverStations = useMapData("river-stations", showBorderRivers);
  const riverStationCounts = useMemo(() => {
    if (!riverStations) return undefined;
    const counts = new Map<string, number>();
    for (const { provinceCode } of riverStations) {
      if (provinceCode) {
        counts.set(provinceCode, (counts.get(provinceCode) ?? 0) + 1);
      }
    }
    return counts;
  }, [riverStations]);
  const localRiverPaths = useMemo(() => {
    const regionalNames = new Set(contextData?.rivers.map(({ name }) => name));
    return thailandRivers.rivers
      .filter(({ name }) => !regionalNames.has(name))
      .map(({ id, name, path }) => (
        <path
          d={path}
          data-river={name}
          key={id}
          vectorEffect="non-scaling-stroke"
        />
      ));
  }, [contextData]);
  const peopleData = useMapData("people", preset === "people");
  const produceData = useMapData("produce", preset === "food");
  const districtsData = useMapData("districts", view.zoom >= 2);
  const mapSvg = useRef<SVGSVGElement>(null);
  const provinceLift = useRef<ProvinceLiftHandle>(null);
  const focusFrame = useRef<number | null>(null);
  const pendingFocus = useRef<{
    appearance: ProvinceAppearance;
    target: SVGPathElement;
    view: MapView;
    lift: boolean;
    showDetails: boolean;
  } | null>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    scale: number;
    startView: typeof initialView;
  } | null>(null);
  const didDrag = useRef(false);
  const handledRequest = useRef<typeof request>(null);
  const viewWidth = fullView.width / view.zoom;
  const viewHeight = fullView.height / view.zoom;
  const pxPerUnit =
    mapSize.width && mapSize.height
      ? Math.min(mapSize.width / viewWidth, mapSize.height / viewHeight)
      : 1;

  const cancelProvinceFocus = useCallback(() => {
    if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
    focusFrame.current = null;
    pendingFocus.current = null;
  }, []);

  useEffect(() => {
    cancelProvinceFocus();
    provinceLift.current?.clear();
    setSelected(null);
    setDialog(null);
    setView({ zoom: 1, x: fullView.x, y: fullView.y });
  }, [cancelProvinceFocus, fullView]);

  useLayoutEffect(() => {
    const focus = pendingFocus.current;
    if (!focus || focus.view !== view) return;
    pendingFocus.current = null;
    if (focus.lift) {
      provinceLift.current?.enter(
        focus.appearance,
        focus.target,
        view.zoom,
        true,
      );
    }
    if (focus.showDetails) {
      // Let the map paint its destination before the modal covers it.
      focusFrame.current = requestAnimationFrame(() => {
        focusFrame.current = requestAnimationFrame(() => {
          focusFrame.current = null;
          setDialog({
            open: true,
            kind: "province",
            province: focus.appearance.province,
          });
        });
      });
    }
  }, [view]);

  useEffect(() => {
    const svg = mapSvg.current;
    if (!svg) return;

    const listeners = new AbortController();
    const options = { passive: false, signal: listeners.signal };
    const pendingZoom: { factor: number; clientX: number; clientY: number }[] =
      [];
    let zoomFrame: number | null = null;
    let gestureScale: number | null = null;

    const applyZoom = () => {
      zoomFrame = null;
      const changes = pendingZoom.splice(0);
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const inverse = matrix.inverse();
      const box = svg.viewBox.baseVal;
      const anchors = changes.map(({ factor, clientX, clientY }) => {
        const point = new DOMPoint(clientX, clientY).matrixTransform(inverse);
        return {
          factor,
          x: Math.max(0, Math.min(1, (point.x - box.x) / box.width)),
          y: Math.max(0, Math.min(1, (point.y - box.y) / box.height)),
        };
      });

      provinceLift.current?.clear();
      setView((current) =>
        anchors.reduce((view, anchor) => {
          const zoom = Math.max(
            1,
            Math.min(maxZoom, view.zoom * anchor.factor),
          );
          if (zoom === view.zoom) return view;
          const difference = 1 / view.zoom - 1 / zoom;
          return clampMap(
            {
              zoom,
              x: view.x + fullViewRef.current.width * anchor.x * difference,
              y: view.y + fullViewRef.current.height * anchor.y * difference,
            },
            fullViewRef.current,
          );
        }, current),
      );
    };

    function zoomAt(factor: number, clientX: number, clientY: number) {
      if (factor === 1) return;
      cancelProvinceFocus();
      pendingZoom.push({ factor, clientX, clientY });
      if (zoomFrame === null) zoomFrame = requestAnimationFrame(applyZoom);
    }

    svg.addEventListener(
      "wheel",
      (event) => {
        if (!event.deltaY) return;
        event.preventDefault();
        if (gestureScale !== null) return;

        const mode = event.deltaMode;
        const pixelScale = mode === 1 ? 16 : mode === 2 ? svg.clientHeight : 1;
        const delta = Math.max(-100, Math.min(100, event.deltaY * pixelScale));
        const sensitivity = event.ctrlKey || event.metaKey ? 0.012 : 0.003;
        zoomAt(Math.exp(-delta * sensitivity), event.clientX, event.clientY);
      },
      options,
    );

    // Safari also reports pinch gestures through GestureEvent.
    svg.addEventListener(
      "gesturestart",
      (event) => {
        event.preventDefault();
        gestureScale = 1;
      },
      options,
    );
    svg.addEventListener(
      "gesturechange",
      (event) => {
        if (gestureScale === null) return;
        const { scale, clientX, clientY } = event as Event & {
          scale: number;
          clientX: number;
          clientY: number;
        };
        if (!Number.isFinite(scale) || scale <= 0) return;
        event.preventDefault();
        zoomAt(scale / gestureScale, clientX, clientY);
        gestureScale = scale;
      },
      options,
    );
    svg.addEventListener(
      "gestureend",
      (event) => {
        if (gestureScale === null) return;
        event.preventDefault();
        gestureScale = null;
      },
      options,
    );

    return () => {
      listeners.abort();
      if (zoomFrame !== null) cancelAnimationFrame(zoomFrame);
    };
  }, [cancelProvinceFocus]);

  const provinceLayers = useMemo(
    () =>
      provinces.map((province) => {
        const data = measurementsByProvince.get(province.code);
        const peak = preset === "arsenic" ? data?.peak : undefined;
        const stats = peopleData?.[province.code];
        const riverStationCount = riverStationCounts
          ? (riverStationCounts.get(province.code) ?? 0)
          : undefined;
        const food = produceData?.filter(
          (sample) => sample.provinceCode === province.code,
        );
        let level = peak ? getLevel(peak.value) : undefined;
        if (preset === "people" && stats) {
          const ratio = stats.totalExceed / stats.tested;
          level = ratio < 0.05 ? "safe" : ratio < 0.1 ? "risk" : "danger";
        }
        if (preset === "food" && food?.length)
          level = food.some((sample) => sample.thFail) ? "risk" : "safe";
        const darkLabel = level !== "danger" && level !== "threshold";
        const colorClass = cn(
          "[--province-focus-fill:color-mix(in_srgb,var(--province-fill)_80%,var(--background))]",
          riverStationCount
            ? riverCoverageColor
            : peak
              ? undefined
              : level && level !== "threshold"
                ? [
                    mapLevelColors[level],
                    "[--map-color:color-mix(in_var(--map-color-space,srgb),var(--map-high)_var(--map-strength),var(--map-low))]",
                    "[--province-fill:var(--map-color)]",
                  ]
                : unclassifiedColor,
        );
        const colorStyle:
          | (CSSProperties & {
              "--province-fill"?: string;
              "--map-strength"?: string;
            })
          | undefined = level
          ? peak
            ? { "--province-fill": arsenicLevelColors[level] }
            : {
                "--map-strength":
                  preset === "people"
                    ? "72%"
                    : level === "risk"
                      ? "88%"
                      : "68%",
              }
          : undefined;
        const labelColorClass = cn(
          darkLabel ? "[--label-ink:black]" : "[--label-ink:white]",
          (!level || level === "safe") && "dark:[--label-ink:white]",
        );
        return {
          province,
          level,
          riverStationCount,
          colorClass,
          colorStyle,
          labelColorClass,
        };
      }),
    [peopleData, preset, produceData, riverStationCounts],
  );

  const getProvinceAppearance = useEffectEvent((code: string) =>
    provinceLayers.find(({ province }) => province.code === code),
  );

  useEffect(() => {
    if (!request || request === handledRequest.current) return;
    const svg = mapSvg.current;
    const appearance = getProvinceAppearance(request.code);
    const target = svg?.querySelector<SVGPathElement>(
      `#province-${request.code}`,
    );
    if (!svg || !appearance || !target) return;
    handledRequest.current = request;

    const selectProvince = () => {
      provinceLift.current?.clear();
      setSelected(appearance.province);
      const bounds = target.getBBox();
      const zoom = Math.min(
        24,
        fullView.width / Math.max(1, bounds.width * 1.35),
        fullView.height / Math.max(1, bounds.height * 1.35),
      );
      return clampMap(
        {
          zoom,
          x: bounds.x + bounds.width / 2 - fullView.width / zoom / 2,
          y: bounds.y + bounds.height / 2 - fullView.height / zoom / 2,
        },
        fullView,
      );
    };

    const finish = (destination: MapView) => {
      focusFrame.current = null;
      pendingFocus.current = {
        appearance,
        target,
        view: destination,
        lift: preset !== "rivers",
        showDetails: request.showDetails === true,
      };
      setView(destination);
    };

    const destination = selectProvince();
    const { zoom } = destination;
    const { x, y, width } = svg.viewBox.baseVal;
    const startZoom = fullView.width / width;
    const startCenterX = x + width / 2;
    const startCenterY = y + fullView.height / startZoom / 2;
    const endCenterX = destination.x + fullView.width / zoom / 2;
    const endCenterY = destination.y + fullView.height / zoom / 2;

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (Math.abs(zoom - startZoom) < 0.001 &&
        Math.hypot(endCenterX - startCenterX, endCenterY - startCenterY) < 0.01)
    ) {
      finish(destination);
      return cancelProvinceFocus;
    }

    const start = performance.now();
    function animate(now: number) {
      const progress = Math.min(1, (now - start) / provinceFocusDuration);
      if (progress >= 1) {
        finish(destination);
        return;
      }
      const eased = progress * progress * (3 - 2 * progress);
      const nextZoom = startZoom * (zoom / startZoom) ** eased;
      setView(
        clampMap(
          {
            zoom: nextZoom,
            x:
              startCenterX +
              (endCenterX - startCenterX) * eased -
              fullView.width / nextZoom / 2,
            y:
              startCenterY +
              (endCenterY - startCenterY) * eased -
              fullView.height / nextZoom / 2,
          },
          fullView,
        ),
      );
      focusFrame.current = requestAnimationFrame(animate);
    }

    focusFrame.current = requestAnimationFrame(animate);
    return cancelProvinceFocus;
  }, [cancelProvinceFocus, fullView, preset, request]);

  const provincePaths = useMemo(
    () =>
      provinceLayers.map((appearance) => {
        const { province, level, riverStationCount, colorClass, colorStyle } =
          appearance;
        const { code, name, path } = province;
        return (
          <g className={colorClass} key={code} style={colorStyle}>
            {/* biome-ignore lint/a11y/useSemanticElements: An SVG path provides the province's clickable shape. */}
            <path
              aria-description={
                showBorderRivers
                  ? riverStationCount === undefined
                    ? undefined
                    : riverStationCount
                      ? `มีผลตรวจแม่น้ำชายแดน ${riverStationCount} จุด`
                      : "ไม่มีผลตรวจแม่น้ำชายแดน"
                  : level
                    ? levels[level].label
                    : "ไม่มีค่าที่วัดเป็นตัวเลข"
              }
              aria-haspopup="dialog"
              aria-label={name}
              aria-pressed={selected?.code === code}
              className={cn(
                "fill-(--province-fill) stroke-none outline-none transition-colors [fill-rule:evenodd] [pointer-events:visibleFill] focus-visible:fill-(--province-focus-fill) group-data-[dragging=true]/map:cursor-grabbing motion-reduce:transition-none",
                showBorderRivers &&
                  "data-[selected=true]:fill-(--province-focus-fill)",
              )}
              d={path}
              data-level={level}
              data-selected={selected?.code === code}
              id={`province-${code}`}
              onBlur={(event) => {
                const label = getProvinceLabel(event.currentTarget);
                if (label) delete label.dataset.keyboardFocus;
              }}
              onClick={() => {
                if (!didDrag.current) focusProvince(code, true);
              }}
              onFocus={(event) => {
                if (!event.currentTarget.matches(":focus-visible")) return;
                const label = getProvinceLabel(event.currentTarget);
                if (label) label.dataset.keyboardFocus = "true";
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  focusProvince(code, true);
                }
              }}
              onPointerEnter={(event) => {
                if (
                  event.pointerType !== "mouse" ||
                  drag.current ||
                  focusFrame.current !== null ||
                  pendingFocus.current
                )
                  return;
                const width = mapSvg.current?.viewBox.baseVal.width;
                if (width)
                  provinceLift.current?.enter(
                    appearance,
                    event.currentTarget,
                    fullView.width / width,
                  );
              }}
              onPointerLeave={(event) =>
                provinceLift.current?.leave(event.currentTarget)
              }
              role="button"
              tabIndex={0}
            />
          </g>
        );
      }),
    [
      focusProvince,
      fullView.width,
      provinceLayers,
      selected?.code,
      showBorderRivers,
    ],
  );
  const provinceLabels = useMemo(
    () =>
      provinceLayers.map(
        ({
          province,
          level,
          riverStationCount,
          colorClass,
          colorStyle,
          labelColorClass,
        }) => {
          const {
            code,
            name,
            label: [x, y, fontSize],
          } = province;
          const baseFontSize =
            fontSize > 9 ? 9 + (fontSize - 9) * 0.55 : fontSize;
          const labelFontSize = Math.min(baseFontSize, 28 / pxPerUnit);
          const showProvinceName =
            !riverStationCount || labelFontSize * pxPerUnit >= 7;
          return (
            // biome-ignore lint/a11y/noAriaHiddenOnFocusable: The province path already exposes this name.
            <text
              aria-hidden="true"
              className={cn(
                "fill-(--label-ink) font-[500] transition-transform duration-(--province-lift-duration) ease-in-out [--label-surface:var(--province-fill)] [dominant-baseline:central] [text-anchor:middle] data-[lifted=true]:translate-y-(--province-lift) data-[lifted=reset]:transition-none data-[lifted=true]:ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:translate-y-0! motion-reduce:transition-none data-[keyboard-focus=true]:not-data-[lifted=true]:[--label-surface:var(--province-focus-fill)] supports-[color:contrast-color(white)]:[fill:contrast-color(var(--label-surface))]",
                colorClass,
                labelColorClass,
                view.zoom >= 5 && !riverStationCount && "opacity-30",
                riverStationCount &&
                  "stroke-background [paint-order:stroke] [stroke-linejoin:round]",
                !level &&
                  "data-[keyboard-focus=true]:not-data-[lifted=true]:[--label-ink:var(--no-report-focus-ink)]",
              )}
              clipPath={
                riverStationCount ? undefined : `url(#province-clip-${code})`
              }
              fontSize={
                riverStationCount
                  ? Math.max(labelFontSize, 10 / pxPerUnit)
                  : labelFontSize
              }
              id={`province-${code}-label`}
              key={code}
              strokeWidth={riverStationCount ? 2 / pxPerUnit : undefined}
              style={colorStyle}
              x={x}
              y={y}
            >
              {showProvinceName && name}
              {!!riverStationCount && (
                <tspan
                  className="font-bold tabular-nums"
                  fontSize={Math.max(labelFontSize, 12 / pxPerUnit)}
                >
                  {showProvinceName
                    ? ` ${riverStationCount}`
                    : riverStationCount}
                </tspan>
              )}
            </text>
          );
        },
      ),
    [provinceLayers, pxPerUnit, view.zoom],
  );
  const districtLabels =
    view.zoom >= 5
      ? (districtsData?.districts ?? []).filter(
          ({ label: [x, y], size: [width] }) =>
            width * pxPerUnit >= 56 &&
            x >= view.x &&
            x <= view.x + viewWidth &&
            y >= view.y &&
            y <= view.y + viewHeight,
        )
      : [];
  const borderWidth = Math.min(5, 0.7 + Math.log2(view.zoom) * 0.9);
  const riverWidth = Math.min(1.15, 0.65 + Math.log2(view.zoom) * 0.12);
  useEffect(() => {
    const svg = mapSvg.current;
    if (!svg) return;
    const observer = new ResizeObserver(() =>
      setMapSize({ width: svg.clientWidth, height: svg.clientHeight }),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  function startPan(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    cancelProvinceFocus();
    didDrag.current = false;
    const scale = event.currentTarget.getScreenCTM()?.a;
    if (!scale || (event.pointerType === "touch" && view.zoom === 1)) return;

    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scale,
      startView: view,
    };
  }

  function pan(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!didDrag.current) {
      if (Math.hypot(dx, dy) < 6) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      didDrag.current = true;
      setIsDragging(true);
      provinceLift.current?.clear();
    }
    const overviewPadding = start.startView.zoom === 1 ? 0.12 : 0.05;
    setView(
      clampMap(
        {
          ...start.startView,
          x: start.startView.x - dx / start.scale,
          y: start.startView.y - dy / start.scale,
        },
        fullView,
        overviewPadding,
      ),
    );
  }

  function stopPan(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setIsDragging(false);
  }

  return (
    <section
      className="relative flex min-h-0 min-w-0 flex-1 flex-col [--map-province-border:white] [--no-report-focus-ink:black] dark:[--no-report-focus-ink:white]"
      id="map"
      tabIndex={-1}
    >
      <div className="relative isolate flex min-h-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1 overflow-hidden">
          {/* biome-ignore lint/a11y/useSemanticElements: The SVG groups the interactive province paths. */}
          <svg
            aria-label="แผนที่เลือกจังหวัดในประเทศไทย"
            className="group/map absolute inset-0 size-full cursor-grab touch-pan-y select-none data-[dragging=true]:cursor-grabbing data-[zoomed=true]:touch-none"
            data-dragging={isDragging}
            data-zoomed={view.zoom > 1}
            onLostPointerCapture={stopPan}
            onPointerCancel={stopPan}
            onPointerDown={startPan}
            onPointerLeave={(event) => {
              if (!didDrag.current) stopPan(event);
            }}
            onPointerMove={pan}
            onPointerUp={stopPan}
            preserveAspectRatio="xMidYMid meet"
            ref={mapSvg}
            role="group"
            viewBox={[view.x, view.y, viewWidth, viewHeight].join(" ")}
          >
            <defs>
              <clipPath id="thailand-land">{provinceClipShapes}</clipPath>
              {provinceClipPaths}
              {contextData && (
                <clipPath id="context-thailand-land">
                  <path clipRule="evenodd" d={contextData.thailandLand} />
                </clipPath>
              )}
              <g
                className="pointer-events-none fill-none stroke-[#67a8d8] [stroke-linecap:round] [stroke-linejoin:round] dark:stroke-[#78bde7]"
                id="thailand-rivers"
                strokeOpacity={showBorderRivers ? 0.65 : undefined}
                strokeWidth={showBorderRivers ? riverWidth * 0.75 : riverWidth}
              >
                {localRiverPaths}
              </g>
              <g
                className="pointer-events-none fill-none stroke-[#3f8db7] [stroke-linecap:round] [stroke-linejoin:round] dark:stroke-[#78bde7]"
                id="border-rivers"
                strokeWidth={Math.min(2, riverWidth + 0.7)}
              >
                {contextData?.rivers.map(({ id, path, name }) => (
                  <path
                    d={path}
                    data-river={name}
                    key={id}
                    vectorEffect="non-scaling-stroke"
                  >
                    <title>{name}</title>
                  </path>
                ))}
              </g>
            </defs>
            {contextData && (
              <g className="pointer-events-none [--context-land:color-mix(in_srgb,var(--muted-foreground)_9%,var(--background))]">
                {contextData.countries.map(({ name, path }) => (
                  <path
                    d={path}
                    fill="var(--context-land)"
                    fillRule="evenodd"
                    key={name}
                    stroke="var(--context-land)"
                    strokeWidth={0.6}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {/* Fill gaps between the datasets along the land border. */}
                <path
                  clipPath="url(#context-thailand-land)"
                  d={contextData.thailandBorder}
                  fill="none"
                  stroke="var(--context-land)"
                  strokeWidth={5}
                />
                <path
                  className="fill-none stroke-(--neighbor-border)/60 [--neighbor-border:color-mix(in_srgb,var(--muted-foreground)_42%,var(--background))] [stroke-linecap:round] [stroke-linejoin:round]"
                  d={contextData.neighborBorders}
                  strokeWidth={0.65}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            )}
            <g className="transition-opacity duration-200 ease-in-out group-has-data-[raised=true]/map:opacity-55 motion-reduce:transition-none">
              {provincePaths}
              {view.zoom >= 3 &&
                districtsData?.borders.map(({ provinceCode, path }) => (
                  <path
                    clipPath={`url(#province-clip-${provinceCode})`}
                    d={path}
                    fill="none"
                    key={provinceCode}
                    stroke="color-mix(in srgb, var(--background) 65%, white)"
                    strokeWidth={0.75}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              {/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: This path draws shared borders without an interactive role. */}
              <path
                aria-hidden="true"
                className="pointer-events-none fill-none stroke-(--map-province-border) [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
                d={provinceBorders}
                strokeWidth={borderWidth}
              />
              <use
                className="pointer-events-none"
                clipPath="url(#thailand-land)"
                href="#thailand-rivers"
              />
              <use className="pointer-events-none" href="#border-rivers" />
            </g>
            <ProvinceLift borderWidth={borderWidth} ref={provinceLift} />
            <g
              className="pointer-events-none"
              style={
                {
                  "--province-lift-duration": `${liftDuration}ms`,
                } as CSSProperties
              }
            >
              {contextData?.countries.map(({ name, label: [x, y] }) => (
                <text
                  fill="var(--muted-foreground)"
                  fontSize={12 / pxPerUnit}
                  key={name}
                  paintOrder="stroke"
                  stroke="var(--background)"
                  strokeWidth={3 / pxPerUnit}
                  textAnchor="middle"
                  x={x}
                  y={y}
                >
                  {name}
                </text>
              ))}
              {provinceLabels}
              {districtLabels.map(({ code, label: [x, y], name }) => (
                <text
                  fill="var(--foreground)"
                  fontSize={14 / pxPerUnit}
                  fontWeight={600}
                  key={code}
                  paintOrder="stroke"
                  stroke="var(--background)"
                  strokeLinejoin="round"
                  strokeWidth={2.5 / pxPerUnit}
                  textAnchor="middle"
                  x={x}
                  y={y}
                >
                  {name}
                </text>
              ))}
            </g>
          </svg>
          <MapLegend preset={preset} />
          <SidebarTrigger
            aria-label="เปิดรายการจังหวัด"
            className="absolute top-3 left-3 z-1 size-11 rounded-lg bg-background md:hidden dark:bg-background"
            variant="outline"
          />
        </div>
      </div>

      <MapDialog dialog={dialog} setDialog={setDialog} />
    </section>
  );
}

function MapLegend({ preset }: { preset: PresetId }) {
  const { description, entries } = mapLegend[preset];

  return (
    <Collapsible
      className="absolute bottom-3 left-3 w-fit max-w-[calc(100%-1.5rem)] rounded-2xl border bg-background shadow-sm"
      defaultOpen
    >
      <CollapsibleTrigger
        render={<Button className="w-full justify-between" variant="ghost" />}
      >
        เกณฑ์สีแผนที่
        <IconChevronDown
          aria-hidden="true"
          className="transition-transform group-aria-expanded/button:rotate-180 motion-reduce:transition-none"
          data-icon="inline-end"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-3 pt-2 pb-3 text-xs">
        <p className="text-muted-foreground">{description}</p>
        <ul className="mt-2 grid gap-1">
          {entries.map(({ label, swatch, color, range }) => (
            <li className="flex items-center gap-2" key={label}>
              <span
                aria-hidden="true"
                className={cn(
                  "h-2.5 w-4 shrink-0 rounded-sm border border-foreground/15 bg-(--province-fill)",
                  swatch,
                )}
                style={{ backgroundColor: color }}
              />
              <span>
                {label}{" "}
                {range && (
                  <span className="text-muted-foreground">{range}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
