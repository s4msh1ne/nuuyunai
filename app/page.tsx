"use client";

import {
  type CSSProperties,
  type PointerEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArsenicAlerts,
  FollowProvinceButton,
} from "@/components/arsenic-alerts";
import {
  MineDetails,
  RiverStationDetails,
  SoilRiceDetails,
  TradeDetails,
} from "@/components/map-layer-details";
import {
  MapMarker,
  MarkerIconDefinitions,
  MarkerLegendSwatch,
} from "@/components/map-marker";
import { MapPresets, type PresetId } from "@/components/map-presets";
import { NuuChat } from "@/components/nuu-chat";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { ProvinceWaterDetails } from "@/components/province-water-details";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { WaterUseGuide } from "@/components/water-use-guide";
import { getMapStrength } from "@/lib/arsenic-map";
import {
  getLevel,
  levels,
  measurementsByProvince,
} from "@/lib/arsenic-measurements";
import { useMapData } from "@/lib/map-data";
import { getMineAriaLabel, mineMethodLabels } from "@/lib/map-layer-labels";
import provinceBorders from "@/lib/thailand-province-borders.json";
import mapProvinces from "@/lib/thailand-provinces.json";
import thailandRivers from "@/lib/thailand-rivers.json";
import { cn } from "@/lib/utils";

type Province = (typeof mapProvinces)[number];
type DialogState =
  | { open: boolean; kind: "guide" }
  | { open: boolean; kind: "province"; province: Province; station?: string }
  | { open: boolean; kind: "river"; id: string }
  | { open: boolean; kind: "mine"; index: number }
  | { open: boolean; kind: "soil"; id: string }
  | { open: boolean; kind: "trade"; id: string };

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

const legend = ["safe", "threshold", "risk", "danger"] as const;
const mapLevelColors = {
  safe: "[--map-low:color-mix(in_srgb,var(--primary)_43%,var(--background))] [--map-high:color-mix(in_srgb,var(--primary)_77%,var(--background))]",
  threshold: "[--map-low:#85beca] [--map-high:#85beca]",
  risk: "[--map-color-space:oklab] [--map-low:color-mix(in_oklab,var(--color-yellow-500)_78%,white)] [--map-high:color-mix(in_oklab,var(--color-yellow-500)_88%,black)]",
  danger:
    "[--map-color-space:oklab] [--map-low:color-mix(in_oklab,var(--destructive)_93%,black)] [--map-high:color-mix(in_oklab,var(--destructive)_67%,black)] dark:[--map-low:color-mix(in_oklab,var(--destructive)_80%,black)] dark:[--map-high:color-mix(in_oklab,var(--destructive)_63%,black)]",
};
const legendRow = "flex items-center gap-[6px] text-[13px]";
const legendSwatch =
  "h-2.5 w-[19px] shrink-0 rounded-[3px] border border-[#182d2326]";
const legendGradient =
  "bg-[linear-gradient(90deg_in_var(--map-color-space,srgb),var(--map-low),var(--map-high))]";
const legendNote = "font-normal text-[12px] text-muted-foreground";
const unclassifiedColor =
  "bg-[color-mix(in_srgb,var(--muted-foreground)_18%,var(--background))]";
// The map bounds set the vertical fit and the center of the overview.
const defaultFullView = { x: 139.356, y: 33.5, width: 360, height: 647 };
const mineFullView = {
  x: Math.min(defaultFullView.x, 46.07 - 10),
  y: Math.min(defaultFullView.y, -260.6 - 10),
  width:
    Math.max(defaultFullView.x + defaultFullView.width, 555.17 + 10) -
    Math.min(defaultFullView.x, 46.07 - 10),
  height:
    Math.max(defaultFullView.y + defaultFullView.height, 475.65 + 10) -
    Math.min(defaultFullView.y, -260.6 - 10),
};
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
          className="fill-(--province-side) stroke-(--province-side) [fill-rule:evenodd] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] motion-reduce:opacity-0!"
          d={appearance.province.path}
          strokeWidth={borderWidth + 2}
        />
        <path
          className="starting:translate-y-0! fill-(--province-side) transition-transform duration-(--province-lift-duration) ease-in-out [fill-rule:evenodd] group-data-[raised=true]/lift:translate-y-(--province-half-lift) group-data-[raised=true]/lift:ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:translate-y-0! motion-reduce:transition-none"
          d={appearance.province.path}
        />
        <g className={liftMotionClass}>
          <path
            className="fill-(--province-fill) stroke-white [fill-rule:evenodd] [stroke-linejoin:round] [vector-effect:non-scaling-stroke] motion-reduce:[stroke-opacity:0]"
            d={appearance.province.path}
            strokeWidth={borderWidth}
          />
          <use
            clipPath={`url(#province-clip-${appearance.province.code})`}
            href="#thailand-rivers"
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
  const { request } = useProvinceMapNavigation();
  const [preset, setPreset] = useState<PresetId>("arsenic");
  const fullView = preset === "mines" ? mineFullView : defaultFullView;
  const fullViewRef = useRef(fullView);
  fullViewRef.current = fullView;
  const [selected, setSelected] = useState<Province | null>(null);
  const [dialog, setDialog] = useState<DialogState>({
    open: false,
    kind: "guide",
  });
  const [view, setView] = useState(initialView);
  const [isDragging, setIsDragging] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const contextData = useMapData(
    "context",
    preset === "rivers" || preset === "mines",
  );
  const riverData = useMapData(
    "river-stations",
    preset === "rivers" || dialog.kind === "river",
  );
  const minesData = useMapData(
    "mines",
    preset === "mines" || dialog.kind === "mine",
  );
  const peopleData = useMapData("people", preset === "people");
  const produceData = useMapData("produce", preset === "food");
  const soilData = useMapData(
    "soil-rice",
    preset === "food" || dialog.kind === "soil",
  );
  const tradeData = useMapData(
    "mineral-trade",
    preset === "trade" || dialog.kind === "trade",
  );
  const districtsData = useMapData("districts", view.zoom >= 2);
  const arsenicStations = useMapData(
    "arsenic-stations",
    preset === "arsenic" && view.zoom >= 2.5,
  );
  const mapSvg = useRef<SVGSVGElement>(null);
  const provinceLift = useRef<ProvinceLiftHandle>(null);
  const focusFrame = useRef<number | null>(null);
  const pendingLift = useRef<{
    appearance: ProvinceAppearance;
    target: SVGPathElement;
    view: typeof initialView;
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
  const markerInView = (x: number, y: number) =>
    x >= view.x - viewWidth * 0.05 &&
    x <= view.x + viewWidth * 1.05 &&
    y >= view.y - viewHeight * 0.05 &&
    y <= view.y + viewHeight * 1.05;

  const cancelProvinceFocus = useCallback(() => {
    if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
    focusFrame.current = null;
    pendingLift.current = null;
  }, []);

  useEffect(() => {
    cancelProvinceFocus();
    provinceLift.current?.clear();
    setSelected(null);
    setDialog({ open: false, kind: "guide" });
    setView({ zoom: 1, x: fullView.x, y: fullView.y });
  }, [cancelProvinceFocus, fullView]);

  useLayoutEffect(() => {
    const lift = pendingLift.current;
    if (!lift || lift.view !== view) return;
    pendingLift.current = null;
    provinceLift.current?.enter(lift.appearance, lift.target, view.zoom, true);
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
        const darkLabel = level !== "danger";
        const colorClass = cn(
          "[--province-focus-fill:color-mix(in_srgb,var(--province-fill)_80%,var(--background))]",
          level
            ? [
                mapLevelColors[level],
                "[--map-color:color-mix(in_var(--map-color-space,srgb),var(--map-high)_var(--map-strength),var(--map-low))]",
                "[--province-fill:var(--map-color)]",
              ]
            : "[--province-fill:color-mix(in_srgb,var(--muted-foreground)_18%,var(--background))]",
        );
        const strength = peak
          ? getMapStrength(peak.value).toFixed(2)
          : level
            ? preset === "people"
              ? "72"
              : level === "risk"
                ? "88"
                : "68"
            : undefined;
        const colorStyle = strength
          ? ({
              "--map-strength": `${strength}%`,
            } as CSSProperties)
          : undefined;
        const labelColorClass = cn(
          darkLabel ? "[--label-ink:black]" : "[--label-ink:white]",
          (!level || level === "safe") && "dark:[--label-ink:white]",
        );
        return {
          province,
          level,
          colorClass,
          colorStyle,
          labelColorClass,
        };
      }),
    [peopleData, preset, produceData],
  );

  useEffect(() => {
    if (!request || request === handledRequest.current) return;
    const svg = mapSvg.current;
    const appearance = provinceLayers.find(
      ({ province }) => province.code === request.code,
    );
    const target = svg?.querySelector<SVGPathElement>(
      `#province-${request.code}`,
    );
    if (!svg || !appearance || !target) return;
    handledRequest.current = request;

    provinceLift.current?.clear();
    setSelected(appearance.province);
    if (request.showDetails)
      setDialog({
        open: true,
        kind: "province",
        province: appearance.province,
      });

    const bounds = target.getBBox();
    const zoom = Math.min(
      24,
      fullView.width / Math.max(1, bounds.width * 1.35),
      fullView.height / Math.max(1, bounds.height * 1.35),
    );
    const destination = clampMap(
      {
        zoom,
        x: bounds.x + bounds.width / 2 - fullView.width / zoom / 2,
        y: bounds.y + bounds.height / 2 - fullView.height / zoom / 2,
      },
      fullView,
    );
    const { x, y, width } = svg.viewBox.baseVal;
    const startZoom = fullView.width / width;
    const startCenterX = x + width / 2;
    const startCenterY = y + fullView.height / startZoom / 2;
    const endCenterX = destination.x + fullView.width / zoom / 2;
    const endCenterY = destination.y + fullView.height / zoom / 2;

    const finish = () => {
      focusFrame.current = null;
      pendingLift.current = { appearance, target, view: destination };
      setView(destination);
    };

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (Math.abs(zoom - startZoom) < 0.001 &&
        Math.hypot(endCenterX - startCenterX, endCenterY - startCenterY) < 0.01)
    ) {
      finish();
      return cancelProvinceFocus;
    }

    const start = performance.now();
    function animate(now: number) {
      const progress = Math.min(1, (now - start) / provinceFocusDuration);
      if (progress >= 1) {
        finish();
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
  }, [cancelProvinceFocus, fullView, provinceLayers, request]);

  const provincePaths = useMemo(
    () =>
      provinceLayers.map((appearance) => {
        const { province, level, colorClass, colorStyle } = appearance;
        const { code, name, path } = province;
        return (
          <g className={colorClass} key={code} style={colorStyle}>
            {/* biome-ignore lint/a11y/useSemanticElements: An SVG path provides the province's clickable shape. */}
            <path
              aria-description={
                level ? levels[level].label : "ไม่มีค่าที่วัดเป็นตัวเลข"
              }
              aria-haspopup="dialog"
              aria-label={name}
              aria-pressed={selected?.code === code}
              className="fill-(--province-fill) stroke-none outline-none transition-colors [fill-rule:evenodd] [pointer-events:visibleFill] focus-visible:fill-(--province-focus-fill) group-data-[dragging=true]/map:cursor-grabbing motion-reduce:transition-none"
              d={path}
              data-level={level}
              data-selected={selected?.code === code}
              id={`province-${code}`}
              onBlur={(event) => {
                const label = getProvinceLabel(event.currentTarget);
                if (label) delete label.dataset.keyboardFocus;
              }}
              onClick={() => {
                if (didDrag.current) return;
                setSelected(province);
                setDialog({ open: true, kind: "province", province });
              }}
              onFocus={(event) => {
                if (!event.currentTarget.matches(":focus-visible")) return;
                const label = getProvinceLabel(event.currentTarget);
                if (label) label.dataset.keyboardFocus = "true";
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelected(province);
                  setDialog({ open: true, kind: "province", province });
                }
              }}
              onPointerEnter={(event) => {
                if (
                  event.pointerType !== "mouse" ||
                  drag.current ||
                  focusFrame.current !== null ||
                  pendingLift.current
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
    [fullView.width, provinceLayers, selected?.code],
  );
  const provinceLabels = useMemo(
    () =>
      provinceLayers.map(
        ({ province, level, colorClass, colorStyle, labelColorClass }) => {
          const {
            code,
            name,
            label: [x, y, fontSize],
          } = province;
          const baseFontSize =
            fontSize > 9 ? 9 + (fontSize - 9) * 0.55 : fontSize;
          return (
            // biome-ignore lint/a11y/noAriaHiddenOnFocusable: The province path already exposes this name.
            <text
              aria-hidden="true"
              className={cn(
                "fill-(--label-ink) font-[500] transition-transform duration-(--province-lift-duration) ease-in-out [--label-surface:var(--province-fill)] [dominant-baseline:central] [text-anchor:middle] data-[lifted=true]:translate-y-(--province-lift) data-[lifted=reset]:transition-none data-[lifted=true]:ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:translate-y-0! motion-reduce:transition-none data-[keyboard-focus=true]:not-data-[lifted=true]:[--label-surface:var(--province-focus-fill)] supports-[color:contrast-color(white)]:[fill:contrast-color(var(--label-surface))]",
                colorClass,
                labelColorClass,
                view.zoom >= 5 && "opacity-30",
                !level &&
                  "data-[keyboard-focus=true]:not-data-[lifted=true]:[--label-ink:var(--no-report-focus-ink)]",
              )}
              clipPath={`url(#province-clip-${code})`}
              fontSize={Math.min(baseFontSize, 28 / pxPerUnit)}
              id={`province-${code}-label`}
              key={code}
              style={colorStyle}
              x={x}
              y={y}
            >
              {name}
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
  const tradeTotals = new Map<string, number>();
  if (tradeData) {
    for (const record of tradeData.records)
      tradeTotals.set(
        record.node,
        (tradeTotals.get(record.node) ?? 0) + record.value,
      );
  }
  const maxTradeTotal = Math.max(0, ...tradeTotals.values());
  const mineMethodCounts = { "in-situ": 0, heap: 0, alluvial: 0, unknown: 0 };
  for (const mine of minesData ?? []) mineMethodCounts[mine.method] += 1;
  const produceFailProvinces = new Set(
    produceData
      ?.filter((sample) => sample.thFail)
      .map((sample) => sample.provinceCode),
  ).size;

  function openProvince(code: string, station?: string) {
    const province = provinces.find((item) => item.code === code);
    if (!province) return;
    setSelected(province);
    setDialog({ open: true, kind: "province", province, station });
  }
  const activeRiver =
    dialog.kind === "river"
      ? riverData?.find((station) => station.id === dialog.id)
      : undefined;
  const activeSoil =
    dialog.kind === "soil"
      ? soilData?.find((station) => station.id === dialog.id)
      : undefined;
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
      className="relative flex min-h-dvh min-w-0 flex-col [--no-report-focus-ink:black] xl:h-[max(630px,100dvh)] dark:[--no-report-focus-ink:white]"
      id="map"
      tabIndex={-1}
    >
      <div className="relative isolate flex min-h-0 flex-1 flex-col">
        <div className="relative min-h-[min(70dvh,46rem)] flex-1 overflow-hidden xl:min-h-0">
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
              <MarkerIconDefinitions />
              <clipPath id="thailand-land">{provinceClipShapes}</clipPath>
              {provinceClipPaths}
              <g
                className="pointer-events-none fill-none stroke-[#67a8d8] [stroke-linecap:round] [stroke-linejoin:round] dark:stroke-[#78bde7]"
                id="thailand-rivers"
                strokeWidth={riverWidth}
              >
                {thailandRivers.rivers.map(({ id, name, path }) => (
                  <path
                    d={path}
                    data-river={name}
                    key={id}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </g>
            </defs>
            {contextData?.countries.map(({ name, path }) => (
              <path
                d={path}
                fill="color-mix(in srgb, var(--muted-foreground) 10%, var(--background))"
                key={name}
                stroke="color-mix(in srgb, var(--muted-foreground) 30%, var(--background))"
                strokeWidth={0.6}
                vectorEffect="non-scaling-stroke"
              />
            ))}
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
                className="pointer-events-none fill-none stroke-white [stroke-linecap:round] [stroke-linejoin:round] [vector-effect:non-scaling-stroke]"
                d={provinceBorders}
                strokeWidth={borderWidth}
              />
              <use
                className="pointer-events-none"
                clipPath="url(#thailand-land)"
                href="#thailand-rivers"
              />
              {contextData?.rivers.map(({ id, path, name }) => (
                <path
                  className="pointer-events-none fill-none stroke-[#67a8d8] dark:stroke-[#78bde7]"
                  d={path}
                  key={id}
                  strokeWidth={1.8}
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{name}</title>
                </path>
              ))}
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
                  fill="var(--muted-foreground)"
                  fontSize={11 / pxPerUnit}
                  key={code}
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
            </g>
            {preset === "rivers" &&
              riverData
                ?.map((station) => {
                  const latest = [...station.water]
                    .reverse()
                    .find((round) =>
                      round.params.some((param) => param.name === "สารหนู"),
                    );
                  const arsenic = latest?.params.find(
                    (param) => param.name === "สารหนู",
                  );
                  return { station, arsenic };
                })
                .filter(({ station }) => markerInView(station.x, station.y))
                .sort(
                  (a, b) =>
                    Number(a.arsenic?.exceed) - Number(b.arsenic?.exceed),
                )
                .map(({ station, arsenic }) => {
                  const status = arsenic
                    ? `${arsenic.value} mg/L`
                    : "ไม่มีผลสารหนู";
                  const color = arsenic
                    ? arsenic.exceed
                      ? "var(--destructive)"
                      : "var(--primary)"
                    : "var(--muted-foreground)";
                  return (
                    <MapMarker
                      color={color}
                      icon="droplet"
                      key={station.id}
                      label={`${station.name} · ${station.river} · ${status}`}
                      onOpen={() => {
                        if (!didDrag.current)
                          setDialog({
                            open: true,
                            kind: "river",
                            id: station.id,
                          });
                      }}
                      pxPerUnit={pxPerUnit}
                      size={20}
                      x={station.x}
                      y={station.y}
                    />
                  );
                })}
            {preset === "mines" &&
              minesData
                ?.map((mine, index) => ({ mine, index }))
                .filter(
                  ({ mine }) => view.zoom < 3 || markerInView(mine.x, mine.y),
                )
                .map(({ mine, index }) => (
                  <MapMarker
                    color={
                      {
                        "in-situ": "#c061ff",
                        heap: "#ffd23f",
                        alluvial: "#8fb3ff",
                        unknown: "#8a9a92",
                      }[mine.method]
                    }
                    icon={view.zoom >= 3 ? "pick" : undefined}
                    key={`${index}-${mine.x}-${mine.y}`}
                    label={getMineAriaLabel(mine)}
                    onOpen={() => {
                      if (!didDrag.current)
                        setDialog({ open: true, kind: "mine", index });
                    }}
                    pxPerUnit={pxPerUnit}
                    size={view.zoom >= 3 ? 18 : 4}
                    tabIndex={-1}
                    x={mine.x}
                    y={mine.y}
                  />
                ))}
            {preset === "food" &&
              soilData
                ?.filter((station) => markerInView(station.x, station.y))
                .sort(
                  (a, b) =>
                    Number(a.riceExceed || a.soilExceed) -
                    Number(b.riceExceed || b.soilExceed),
                )
                .map((station) => (
                  <MapMarker
                    color={
                      station.riceExceed
                        ? "var(--destructive)"
                        : station.soilExceed
                          ? "var(--color-yellow-500)"
                          : "var(--primary)"
                    }
                    icon="plant"
                    key={station.id}
                    label={`${station.id} · ${station.river} · ${station.riceExceed ? "ข้าวเกินเกณฑ์" : station.soilExceed ? "ดินเกินเกณฑ์" : "ไม่เกินเกณฑ์"}`}
                    onOpen={() => {
                      if (!didDrag.current)
                        setDialog({ open: true, kind: "soil", id: station.id });
                    }}
                    pxPerUnit={pxPerUnit}
                    size={20}
                    x={station.x}
                    y={station.y}
                  />
                ))}
            {preset === "trade" &&
              tradeData?.nodes.map((node) => {
                const value = tradeTotals.get(node.id) ?? 0;
                const size = maxTradeTotal
                  ? 20 + 24 * Math.sqrt(value / maxTradeTotal)
                  : 20;
                return (
                  <MapMarker
                    color={
                      node.type === "border"
                        ? "var(--primary)"
                        : "var(--chart-2)"
                    }
                    icon={node.type === "border" ? "road" : "ship"}
                    key={node.id}
                    label={`${node.name} · ${node.type === "border" ? "ด่านชายแดน" : "ท่าเรือหรือสนามบิน"}`}
                    onOpen={() => {
                      if (!didDrag.current)
                        setDialog({ open: true, kind: "trade", id: node.id });
                    }}
                    pxPerUnit={pxPerUnit}
                    size={size}
                    x={node.x}
                    y={node.y}
                  />
                );
              })}
            {preset === "arsenic" &&
              view.zoom >= 2.5 &&
              arsenicStations
                ?.filter((station) => markerInView(station.x, station.y))
                .map((station) => {
                  const values =
                    measurementsByProvince
                      .get(station.provinceCode)
                      ?.entries.filter(
                        (entry) => entry.stationKey === station.stationKey,
                      )
                      .flatMap((entry) =>
                        entry.value === null ? [] : [entry.value],
                      ) ?? [];
                  const peak = values.length ? Math.max(...values) : null;
                  const level = peak === null ? null : getLevel(peak);
                  const fill = level
                    ? {
                        safe: "var(--primary)",
                        threshold: "#85beca",
                        risk: "var(--color-yellow-500)",
                        danger: "var(--destructive)",
                      }[level]
                    : "var(--muted-foreground)";
                  const label = level
                    ? levels[level].label
                    : "ไม่มีค่าที่วัดเป็นตัวเลข";
                  return {
                    station,
                    color: fill,
                    label: `${station.stationKey} · ${label}`,
                    priority: level === "risk" || level === "danger",
                  };
                })
                .sort((a, b) => Number(a.priority) - Number(b.priority))
                .map(({ station, color, label }) => (
                  <MapMarker
                    color={color}
                    icon="droplet"
                    key={station.stationKey}
                    label={label}
                    onOpen={() => {
                      if (!didDrag.current)
                        openProvince(station.provinceCode, station.stationKey);
                    }}
                    pxPerUnit={pxPerUnit}
                    size={20}
                    x={station.x}
                    y={station.y}
                  />
                ))}
          </svg>
          <SidebarTrigger
            aria-label="เปิดรายการจังหวัด"
            className="absolute top-3 left-3 z-1 size-11 rounded-lg bg-background md:hidden dark:bg-background"
            variant="outline"
          />
        </div>
        <div className="absolute top-16 right-3 left-3 z-10 md:top-3 md:right-auto md:left-16 md:max-w-[calc(100%-22rem)]">
          <MapPresets onChange={setPreset} value={preset} />
        </div>
        <div className="absolute top-3 right-3 flex items-center gap-2 sm:top-6 sm:right-6">
          <ArsenicAlerts />
          <NuuChat />
        </div>
        <Item
          className="mx-3 mb-3 w-fit max-w-sm bg-card xl:absolute xl:bottom-3 xl:left-3 xl:m-0"
          variant="outline"
        >
          <ItemContent>
            <ItemTitle>
              {preset === "arsenic"
                ? "สารหนูในน้ำผิวดิน"
                : preset === "rivers"
                  ? "ผลตรวจน้ำแม่น้ำชายแดน"
                  : preset === "mines"
                    ? "เหมืองในประเทศเพื่อนบ้าน"
                    : preset === "people"
                      ? "สารหนูในปัสสาวะประชาชน"
                      : preset === "food"
                        ? "ดิน ข้าว และพืชผัก"
                        : "การนำเข้า-ส่งออกแร่"}
            </ItemTitle>
            <ItemDescription>
              {preset === "arsenic"
                ? "ค่าสูงสุดที่เคยวัดได้ในชุดนี้ (mg/L)"
                : preset === "rivers"
                  ? "สารหนูในน้ำจากการตรวจครั้งล่าสุดของแต่ละจุด (เกณฑ์ 0.01 mg/L)"
                  : preset === "mines"
                    ? "เหมืองต้นน้ำที่อาจปล่อยสารพิษลงแม่น้ำที่ไหลเข้าไทย"
                    : preset === "people"
                      ? "สัดส่วนคนที่ตรวจแล้วมีสารหนูรวมเกิน 100 µg/L (ปีงบ 2569)"
                      : preset === "food"
                        ? "จุดตรวจดินและข้าวริมแม่น้ำกกและสาย และผลตรวจพืชผักรายจังหวัด"
                        : "ด่านและท่าเรือที่มีการค้าแร่ ขนาดวงตามมูลค่ารวมปี 2560–2569"}
            </ItemDescription>
            <ul className="grid gap-1">
              {preset === "arsenic" && (
                <>
                  {legend.map((level) => (
                    <li
                      className={cn(legendRow, mapLevelColors[level])}
                      key={level}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(legendSwatch, legendGradient)}
                      />
                      <span>
                        {levels[level].label}{" "}
                        <span className={legendNote}>
                          {levels[level].range}
                        </span>
                      </span>
                    </li>
                  ))}
                  <li className={legendRow}>
                    <span
                      aria-hidden="true"
                      className={cn(legendSwatch, unclassifiedColor)}
                    />
                    <span>ไม่มีค่าที่วัดเป็นตัวเลข</span>
                  </li>
                </>
              )}
              {preset === "rivers" &&
                (
                  [
                    ["เกินเกณฑ์", "var(--destructive)", "droplet"],
                    ["ไม่เกินเกณฑ์", "var(--primary)", "droplet"],
                    ["ไม่มีผลสารหนู", "var(--muted-foreground)", "droplet"],
                  ] as const
                ).map(([label, color, icon]) => (
                  <li className={legendRow} key={label}>
                    <MarkerLegendSwatch color={color} icon={icon} />
                    <span>{label}</span>
                  </li>
                ))}
              {preset === "mines" &&
                (
                  [
                    ["in-situ", mineMethodLabels["in-situ"], "#c061ff"],
                    ["heap", mineMethodLabels.heap, "#ffd23f"],
                    ["alluvial", mineMethodLabels.alluvial, "#8fb3ff"],
                    ["unknown", mineMethodLabels.unknown, "#8a9a92"],
                  ] as const
                ).map(([method, label, color]) => (
                  <li className={legendRow} key={method}>
                    <MarkerLegendSwatch color={color} icon="pick" />
                    <span>
                      {label}{" "}
                      <span className={legendNote}>
                        {mineMethodCounts?.[method] ?? 0}
                      </span>
                    </span>
                  </li>
                ))}
              {preset === "people" &&
                [
                  [
                    "ต่ำกว่า 5%",
                    cn(legendSwatch, mapLevelColors.safe, legendGradient),
                  ],
                  [
                    "5–10%",
                    cn(legendSwatch, mapLevelColors.risk, legendGradient),
                  ],
                  [
                    "10% ขึ้นไป",
                    cn(legendSwatch, mapLevelColors.danger, legendGradient),
                  ],
                  ["ยังไม่มีผลตรวจ", cn(legendSwatch, unclassifiedColor)],
                ].map(([label, swatchClass]) => (
                  <li className={legendRow} key={label}>
                    <span aria-hidden="true" className={swatchClass} />
                    <span>{label}</span>
                  </li>
                ))}
              {preset === "food" && (
                <>
                  {[
                    ["ข้าวเกินเกณฑ์", "var(--destructive)"],
                    ["ดินเกินเกณฑ์", "var(--color-yellow-500)"],
                    ["ไม่เกินเกณฑ์", "var(--primary)"],
                  ].map(([label, color]) => (
                    <li className={legendRow} key={label}>
                      <MarkerLegendSwatch color={color} icon="plant" />
                      <span>{label}</span>
                    </li>
                  ))}
                  <li className={legendRow}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        legendSwatch,
                        mapLevelColors.risk,
                        legendGradient,
                      )}
                    />
                    <span>
                      จังหวัดที่มีพืชผักเกินมาตรฐานไทย ({produceFailProvinces})
                    </span>
                  </li>
                  <li className={legendRow}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        legendSwatch,
                        mapLevelColors.safe,
                        legendGradient,
                      )}
                    />
                    <span>จังหวัดที่ตรวจพืชผักแล้วไม่เกินมาตรฐาน</span>
                  </li>
                </>
              )}
              {preset === "trade" &&
                (
                  [
                    ["ด่านชายแดน", "var(--primary)", "road"],
                    ["ท่าเรือและสนามบิน", "var(--chart-2)", "ship"],
                  ] as const
                ).map(([label, color, icon]) => (
                  <li className={legendRow} key={label}>
                    <MarkerLegendSwatch color={color} icon={icon} />
                    <span>{label}</span>
                  </li>
                ))}
            </ul>
            <p className={legendNote}>
              {preset === "arsenic"
                ? "ที่มา: กรมควบคุมมลพิษ"
                : preset === "rivers"
                  ? "ที่มา: กรมควบคุมมลพิษ"
                  : preset === "mines"
                    ? "ที่มา: Stimson Center · ภาพดาวเทียม Planet Labs"
                    : preset === "people"
                      ? "ที่มา: กรมควบคุมโรค"
                      : preset === "food"
                        ? "ที่มา: กรมชลประทาน (ดินและข้าว)"
                        : "ที่มา: กรมศุลกากร · ปี 2569 มีข้อมูลถึง ส.ค."}
              {preset !== "arsenic" && " · รวบรวมโดยอนุกรรมาธิการมลพิษทางน้ำข้ามแดน"}
            </p>
            {view.zoom <
              (preset === "arsenic" ? 2.5 : preset === "mines" ? 3 : 5) && (
              <p className={legendNote}>
                {preset === "arsenic"
                  ? "ซูมเข้าเพื่อดูอำเภอและจุดตรวจน้ำ"
                  : preset === "mines"
                    ? "ซูมเข้าเพื่อดูรายละเอียดเหมือง"
                    : "ซูมเข้าเพื่อดูชื่ออำเภอ"}
              </p>
            )}
          </ItemContent>
        </Item>
      </div>

      <Dialog
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        open={dialog.open}
      >
        <DialogContent
          className={cn(
            dialog.kind === "river" || dialog.kind === "trade"
              ? "sm:max-w-2xl"
              : "sm:max-w-xl",
            dialog.kind === "province" &&
              "top-0 left-0 h-dvh w-screen max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] gap-4 rounded-none p-4 sm:max-w-none sm:p-6",
          )}
        >
          <DialogHeader>
            <DialogTitle className="font-semibold text-xl">
              {dialog.kind === "province"
                ? `จังหวัด ${dialog.province.name}`
                : dialog.kind === "river"
                  ? activeRiver?.name
                  : dialog.kind === "mine"
                    ? "ข้อมูลเหมืองต้นน้ำ"
                    : dialog.kind === "soil"
                      ? dialog.id
                      : dialog.kind === "trade"
                        ? tradeData?.nodes.find((node) => node.id === dialog.id)
                            ?.name
                        : "วิธีใช้น้ำอย่างปลอดภัย"}
            </DialogTitle>
            <DialogDescription>
              {dialog.kind === "province"
                ? "ข้อมูลคุณภาพน้ำและคำแนะนำในพื้นที่"
                : dialog.kind === "guide"
                  ? "สำหรับกรณีสงสัยว่ามีสารหนูในแหล่งน้ำ"
                  : "ข้อมูลจากชุดข้อมูลอนุกรรมาธิการมลพิษทางน้ำข้ามแดน"}
            </DialogDescription>
            {dialog.kind === "province" && (
              <div className="pt-2">
                <FollowProvinceButton code={dialog.province.code} />
              </div>
            )}
          </DialogHeader>
          {dialog.kind === "province" ? (
            <div className="no-scrollbar scroll-fade min-h-0 overflow-y-auto">
              <div className="mx-auto w-full max-w-5xl px-4 py-1">
                <ProvinceWaterDetails
                  code={dialog.province.code}
                  key={`${dialog.province.code}-${dialog.station ?? ""}`}
                  onOpenRiverStation={(station) =>
                    setDialog({ open: true, kind: "river", id: station.id })
                  }
                  onOpenSoilStation={(station) =>
                    setDialog({ open: true, kind: "soil", id: station.id })
                  }
                  station={dialog.station}
                />
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "no-scrollbar scroll-fade -mx-4 overflow-y-auto px-4 py-1",
                dialog.kind === "river" || dialog.kind === "trade"
                  ? "max-h-[70vh]"
                  : "max-h-[50vh]",
              )}
            >
              {dialog.kind === "river" && activeRiver && (
                <RiverStationDetails station={activeRiver} />
              )}
              {dialog.kind === "mine" && minesData && (
                <MineDetails mine={minesData[dialog.index]} />
              )}
              {dialog.kind === "soil" && activeSoil && (
                <SoilRiceDetails station={activeSoil} />
              )}
              {dialog.kind === "trade" && tradeData && (
                <TradeDetails data={tradeData} id={dialog.id} />
              )}
              {dialog.kind === "guide" && <WaterUseGuide />}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
