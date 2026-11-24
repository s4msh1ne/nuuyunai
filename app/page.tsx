"use client";

import {
  IconDroplet,
  IconMinus,
  IconPlus,
  IconRestore,
  IconSparkles2Filled,
  IconSparklesFilled,
} from "@tabler/icons-react";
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
import { LocateProvinceButton } from "@/components/locate-province-button";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { ProvinceWaterDetails } from "@/components/province-water-details";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  formatMeasurement,
  formatMeasurementPeriod,
  getLevel,
  levels,
  type Measurement,
  measurementsByProvince,
  observations,
} from "@/lib/arsenic-measurements";
import provinceBorders from "@/lib/thailand-province-borders.json";
import mapProvinces from "@/lib/thailand-provinces.json";
import thailandRivers from "@/lib/thailand-rivers.json";
import { cn } from "@/lib/utils";

type Province = (typeof mapProvinces)[number];

const provinces = [...mapProvinces].sort((a, b) =>
  a.name.localeCompare(b.name, "th"),
);
const provinceByCode = new Map<string, Province>(
  mapProvinces.map((province) => [province.code, province]),
);

// The province outlines use a simple projected coordinate system. These
// coefficients were fitted against the GeoJSON province bounds so station
// coordinates from the dataset land on the matching province.
const toMapPoint = (longitude: number, latitude: number) => ({
  x: 38.9861969 * longitude - 0.00228633644 * latitude - 3637.13922,
  y: 0.0165977747 * longitude - 43.0008181 * latitude + 915.963516,
});

type StationPoint = Measurement & { x: number; y: number };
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
const fullView = { x: 139.356, y: 33.5, width: 360, height: 647 };
const initialView = { zoom: 1, x: fullView.x, y: fullView.y };
const maxZoom = 128;
const zoomStep = 1.5;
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

function clampMap(view: typeof initialView, padding = 0) {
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
  const [selected, setSelected] = useState<Province | null>(null);
  const [dialog, setDialog] = useState<{ open: boolean; province?: Province }>({
    open: false,
  });
  const [view, setView] = useState(initialView);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredStation, setHoveredStation] = useState<{
    point: StationPoint;
    x: number;
    y: number;
  } | null>(null);
  const dialogScrollRef = useRef<HTMLDivElement>(null);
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

  const cancelProvinceFocus = useCallback(() => {
    if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
    focusFrame.current = null;
    pendingLift.current = null;
  }, []);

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
          return clampMap({
            zoom,
            x: view.x + fullView.width * anchor.x * difference,
            y: view.y + fullView.height * anchor.y * difference,
          });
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
        const peak = measurementsByProvince.get(province.code)?.peak;
        const level = peak ? getLevel(peak.value) : undefined;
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
        const colorStyle = peak
          ? ({
              "--map-strength": `${getMapStrength(peak.value).toFixed(2)}%`,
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
    [],
  );

  const stationPoints = useMemo(() => {
    const byStation = new Map<string, StationPoint>();
    for (const entry of observations) {
      const { latitude, longitude } = entry;
      if (latitude === null || longitude === null) continue;
      const key =
        entry.stationKey || `${entry.station}:${latitude}:${longitude}`;
      const current = byStation.get(key);
      const isBetter =
        !current ||
        (entry.value !== null &&
          (current.value === null || entry.value > current.value)) ||
        (entry.value === null &&
          current.value === null &&
          entry.date > current.date);
      if (!isBetter) continue;
      byStation.set(key, {
        ...entry,
        ...toMapPoint(longitude, latitude),
      });
    }
    return [...byStation.values()].sort(
      (a, b) => (a.value ?? -1) - (b.value ?? -1),
    );
  }, []);

  useEffect(() => {
    if (!request) return;
    const svg = mapSvg.current;
    const appearance = provinceLayers.find(
      ({ province }) => province.code === request.code,
    );
    const target = svg?.querySelector<SVGPathElement>(
      `#province-${request.code}`,
    );
    if (!svg || !appearance || !target) return;

    provinceLift.current?.clear();
    setSelected(appearance.province);
    if (request.showDetails)
      setDialog({ open: true, province: appearance.province });

    const bounds = target.getBBox();
    const zoom = Math.min(
      24,
      fullView.width / Math.max(1, bounds.width * 1.35),
      fullView.height / Math.max(1, bounds.height * 1.35),
    );
    const destination = clampMap({
      zoom,
      x: bounds.x + bounds.width / 2 - fullView.width / zoom / 2,
      y: bounds.y + bounds.height / 2 - fullView.height / zoom / 2,
    });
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
        clampMap({
          zoom: nextZoom,
          x:
            startCenterX +
            (endCenterX - startCenterX) * eased -
            fullView.width / nextZoom / 2,
          y:
            startCenterY +
            (endCenterY - startCenterY) * eased -
            fullView.height / nextZoom / 2,
        }),
      );
      focusFrame.current = requestAnimationFrame(animate);
    }

    focusFrame.current = requestAnimationFrame(animate);
    return cancelProvinceFocus;
  }, [cancelProvinceFocus, provinceLayers, request]);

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
                setDialog({ open: true, province });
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
                  setDialog({ open: true, province });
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
    [provinceLayers, selected?.code],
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
          return (
            // biome-ignore lint/a11y/noAriaHiddenOnFocusable: The province path already exposes this name.
            <text
              aria-hidden="true"
              className={cn(
                "fill-(--label-ink) font-[500] transition-transform duration-(--province-lift-duration) ease-in-out [--label-surface:var(--province-fill)] [dominant-baseline:central] [text-anchor:middle] data-[lifted=true]:translate-y-(--province-lift) data-[lifted=reset]:transition-none data-[lifted=true]:ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:translate-y-0! motion-reduce:transition-none data-[keyboard-focus=true]:not-data-[lifted=true]:[--label-surface:var(--province-focus-fill)] supports-[color:contrast-color(white)]:[fill:contrast-color(var(--label-surface))]",
                colorClass,
                labelColorClass,
                !level &&
                  "data-[keyboard-focus=true]:not-data-[lifted=true]:[--label-ink:var(--no-report-focus-ink)]",
              )}
              clipPath={`url(#province-clip-${code})`}
              fontSize={fontSize > 9 ? 9 + (fontSize - 9) * 0.55 : fontSize}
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
    [provinceLayers],
  );
  const stationMarkers = useMemo(
    () =>
      stationPoints.map((point) => {
        const province = point.provinceCode
          ? provinceByCode.get(point.provinceCode)
          : undefined;
        const level = point.value === null ? undefined : getLevel(point.value);
        const colorClass = level
          ? cn(
              mapLevelColors[level],
              "[--map-color:color-mix(in_var(--map-color-space,srgb),var(--map-high)_var(--map-strength),var(--map-low))]",
              "fill-(--province-fill) stroke-white [--province-fill:var(--map-color)]",
            )
          : "fill-muted-foreground/25 stroke-muted-foreground/60";
        const colorStyle =
          point.value === null
            ? undefined
            : ({
                "--map-strength": `${getMapStrength(point.value).toFixed(2)}%`,
              } as CSSProperties);
        return (
          <g key={point.id}>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: SVG station markers are a mouse shortcut; the province paths remain keyboard accessible. */}
            <circle
              className={cn("[vector-effect:non-scaling-stroke]", colorClass)}
              cx={point.x}
              cy={point.y}
              data-station={point.stationKey || point.id}
              onClick={(event) => {
                if (!province) return;
                event.stopPropagation();
                setSelected(province);
                setDialog({ open: true, province });
              }}
              onPointerDown={(event) => {
                if (!province) return;
                didDrag.current = false;
                event.stopPropagation();
              }}
              onPointerEnter={(event) => {
                if (event.pointerType !== "mouse") return;
                setHoveredStation({
                  point,
                  x: event.clientX,
                  y: event.clientY,
                });
              }}
              onPointerLeave={() => setHoveredStation(null)}
              onPointerMove={(event) => {
                if (event.pointerType !== "mouse") return;
                setHoveredStation((current) =>
                  current?.point.id === point.id
                    ? { ...current, x: event.clientX, y: event.clientY }
                    : current,
                );
              }}
              r={2 / view.zoom}
              strokeWidth={1}
              style={colorStyle}
            />
          </g>
        );
      }),
    [stationPoints, view.zoom],
  );
  const viewWidth = fullView.width / view.zoom;
  const viewHeight = fullView.height / view.zoom;
  const borderWidth = Math.min(5, 0.7 + Math.log2(view.zoom) * 0.9);
  const riverWidth = Math.min(1.15, 0.65 + Math.log2(view.zoom) * 0.12);
  const atInitialView =
    view.zoom === 1 && view.x === initialView.x && view.y === initialView.y;

  function changeZoom(factor: number) {
    cancelProvinceFocus();
    provinceLift.current?.clear();
    setView((current) => {
      const zoom = Math.max(1, Math.min(maxZoom, current.zoom * factor));
      const firstZoom = current.zoom === 1 && selected;
      const centerX = firstZoom
        ? firstZoom.label[0]
        : current.x + fullView.width / current.zoom / 2;
      const centerY = firstZoom
        ? firstZoom.label[1]
        : current.y + fullView.height / current.zoom / 2;
      return clampMap({
        zoom,
        x: centerX - fullView.width / zoom / 2,
        y: centerY - fullView.height / zoom / 2,
      });
    });
  }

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
    const overviewPadding = start.startView.zoom === 1 ? 0.12 : 0;
    setView(
      clampMap(
        {
          ...start.startView,
          x: start.startView.x - dx / start.scale,
          y: start.startView.y - dy / start.scale,
        },
        overviewPadding,
      ),
    );
  }

  function stopPan(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setIsDragging(false);
  }

  const hoveredPlace = hoveredStation
    ? [
        hoveredStation.point.district
          ? `อ.${hoveredStation.point.district}`
          : "",
        hoveredStation.point.river !== hoveredStation.point.district &&
        hoveredStation.point.river !== "ไม่ระบุแหล่งน้ำ"
          ? hoveredStation.point.river
          : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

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
            <g className="transition-opacity duration-200 ease-in-out group-has-data-[raised=true]/map:opacity-55 motion-reduce:transition-none">
              {provincePaths}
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
            </g>
            <ProvinceLift borderWidth={borderWidth} ref={provinceLift} />
            <g aria-label="จุดสถานีตรวจวัดสารหนู">{stationMarkers}</g>
            <g
              className="pointer-events-none"
              style={
                {
                  "--province-lift-duration": `${liftDuration}ms`,
                } as CSSProperties
              }
            >
              {provinceLabels}
            </g>
          </svg>
          {hoveredStation && (
            <div
              className="pointer-events-none fixed z-50 max-w-64 rounded-md border bg-popover px-2.5 py-1.5 text-popover-foreground text-xs shadow-md"
              style={{
                left: hoveredStation.x + 12,
                top: hoveredStation.y + 12,
              }}
            >
              <p className="font-medium">{hoveredStation.point.station}</p>
              <p className="tabular-nums">
                {formatMeasurement(hoveredStation.point)} ·{" "}
                {formatMeasurementPeriod(hoveredStation.point)}
              </p>
              <p className="text-muted-foreground">
                {hoveredPlace}
              </p>
              {hoveredStation.point.provinceCode && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  คลิกเพื่อดูรายละเอียดจังหวัด
                </p>
              )}
            </div>
          )}
          <SidebarTrigger
            aria-label="เปิดรายการจังหวัด"
            className="absolute top-3 left-3 z-1 size-11 rounded-lg bg-background md:hidden dark:bg-background"
            variant="outline"
          />
        </div>
        <div className="flex flex-col gap-2 p-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end xl:contents">
          <Item
            className="bg-card xl:absolute xl:bottom-2 xl:left-3 xl:w-56"
            variant="outline"
          >
            <ItemContent>
              <ItemTitle>สารหนูในน้ำผิวดิน</ItemTitle>
              <ItemDescription>
                ค่าสูงสุดที่วัดได้ในชุดข้อมูล arsenic_dataset (µg/L)
              </ItemDescription>
            </ItemContent>
            <ItemContent>
              <ul className="grid gap-1">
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
                      <span className={legendNote}>{levels[level].range}</span>
                    </span>
                  </li>
                ))}
                <li className={legendRow}>
                  <span
                    aria-hidden="true"
                    className={cn(legendSwatch, unclassifiedColor)}
                  />
                  <span>ไม่มีค่าที่วัดเป็นตัวเลขในชุดนี้</span>
                </li>
                <li className={legendRow}>
                  <span
                    aria-hidden="true"
                    className="flex h-2.5 w-[19px] shrink-0 items-center justify-center"
                  >
                    <span className="size-2 rounded-full border border-white bg-primary" />
                  </span>
                  <span className={legendNote}>
                    จุดกลม = สถานีที่มีพิกัดในชุดข้อมูล
                  </span>
                </li>
              </ul>
            </ItemContent>
            <ItemContent className="w-full">
              <ItemDescription className="text-[11px]">
                ผลตรวจน้ำผิวดินจากชุดข้อมูล arsenic_dataset (36 รายงาน) ·
                แนวแม่น้ำจาก{" "}
                <a className="underline" href={thailandRivers.sources.marine}>
                  กรมเจ้าท่า
                </a>{" "}
                และ{" "}
                <a className="underline" href={thailandRivers.sources.osm}>
                  © OpenStreetMap
                </a>
              </ItemDescription>
            </ItemContent>
          </Item>

          <div className="self-end xl:absolute xl:right-6 xl:bottom-2">
            <Button size="lg">
              <IconSparklesFilled /> คุยกับหนู AI
            </Button>
          </div>
        </div>
      </div>

      <Dialog
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        open={dialog.open}
      >
        <DialogContent className="sm:max-w-xl" initialFocus={dialogScrollRef}>
          <DialogHeader>
            <DialogTitle className="font-semibold text-xl">
              {dialog.province
                ? `จังหวัด ${dialog.province.name}`
                : "วิธีใช้น้ำอย่างปลอดภัย"}
            </DialogTitle>
            <DialogDescription>
              {dialog.province
                ? "ข้อมูลคุณภาพน้ำและคำแนะนำในพื้นที่"
                : "สำหรับกรณีสงสัยว่ามีสารหนูในแหล่งน้ำ"}
            </DialogDescription>
          </DialogHeader>
          <div
            className="no-scrollbar scroll-fade -mx-4 max-h-[50vh] overflow-y-auto px-4 py-1 outline-none"
            key={dialog.province?.code ?? "guide"}
            ref={dialogScrollRef}
            tabIndex={-1}
          >
            {dialog.province ? (
              <ProvinceWaterDetails
                code={dialog.province.code}
                key={dialog.province.code}
              />
            ) : (
              <WaterUseGuide />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
