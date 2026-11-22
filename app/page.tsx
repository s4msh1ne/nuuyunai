"use client";

import {
  IconArrowLeft,
  IconCalendar,
  IconChevronRight,
  IconDroplet,
  IconExternalLink,
  IconInfoCircle,
  IconMap2,
  IconMapPin,
  IconMinus,
  IconPlus,
  IconRestore,
  IconSearch,
} from "@tabler/icons-react";
import {
  type CSSProperties,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Card, CardContent } from "@/components/ui/card";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getInferredNeighbors, getMapStrength } from "@/lib/arsenic-map";
import {
  getReportDateLabel,
  getReportLevel,
  getReportsByPeriod,
  type Level,
  levels,
  type Report,
  type ReportPeriod,
  reportPeriods,
} from "@/lib/arsenic-reports";
import mapProvinces from "@/lib/thailand-provinces.json";

type Province = (typeof mapProvinces)[number];

const provinces = [...mapProvinces].sort((a, b) =>
  a.name.localeCompare(b.name, "th"),
);
const provincesByCode = new Map(
  provinces.map((province) => [province.code, province]),
);
const periodOptions = Object.keys(reportPeriods) as ReportPeriod[];
const legend = ["safe", "threshold", "risk", "danger"] as const;
const inferenceLabel = "คาดคะเนเท่านั้น";
const labels = [
  { code: "58", x: 117, y: 95, edge: 127, anchor: "end" },
  { code: "50", x: 132, y: 148, edge: 142, anchor: "end" },
  { code: "57", x: 283, y: 55, edge: 275, anchor: "start" },
  { code: "42", x: 330, y: 145, edge: 334, anchor: "end" },
  { code: "43", x: 357, y: 104, edge: 366, anchor: "end" },
  { code: "38", x: 434, y: 113, edge: 426, anchor: "start" },
  { code: "48", x: 461, y: 178, edge: 452, anchor: "start" },
  { code: "80", x: 356, y: 560, edge: 348, anchor: "start" },
] as const;
const reportLabelCodes = new Set<string>(labels.map(({ code }) => code));
const fullView = { x: 44, y: 19, width: 532, height: 675 };
const initialView = { zoom: 1, x: fullView.x, y: fullView.y };
const maxZoom = 4;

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

function Status({ level }: { level: Level }) {
  return (
    <Badge className="level-badge" data-level={level}>
      <span className="level-dot" aria-hidden="true" />
      {levels[level].label}
    </Badge>
  );
}

function ReportCard({ report }: { report: Report }) {
  return (
    <article className="report-card">
      <div className="report-meta">
        <span>{report.source}</span>
        <span aria-hidden="true">·</span>
        <span>{getReportDateLabel(report)}</span>
      </div>
      <h3>{report.title}</h3>
      <p className="report-location">
        <IconMapPin size={15} aria-hidden="true" />
        {report.location}
      </p>
      <p className="report-detail">{report.detail}</p>
      <div className="report-actions">
        <div className="report-reading">
          <Status level={getReportLevel(report)} />
          <span>{report.range ?? report.value} mg/L</span>
          {report.note && <small>{report.note}</small>}
        </div>
        <a
          aria-label={`อ่านต้นฉบับ ${report.title}`}
          href={report.href}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({
            variant: "ghost",
            className: "source-link",
          })}
        >
          อ่านต้นฉบับ <IconExternalLink aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export default function Home() {
  const [selected, setSelected] = useState<Province | null>(null);
  const [period, setPeriod] = useState<ReportPeriod>("all");
  const [showInferences, setShowInferences] = useState(true);
  const [view, setView] = useState(initialView);
  const [hovered, setHovered] = useState<Province | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const resultsPanel = useRef<HTMLElement>(null);
  const mapSvg = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    scale: number;
    startView: typeof initialView;
  } | null>(null);
  const didDrag = useRef(false);

  useEffect(() => {
    const svg = mapSvg.current;
    if (!svg) return;

    const listeners = new AbortController();
    const options = { passive: false, signal: listeners.signal };
    let gestureScale: number | null = null;

    function zoomAt(factor: number, clientX: number, clientY: number) {
      if (!svg || factor === 1) return;
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(clientX, clientY).matrixTransform(
        matrix.inverse(),
      );
      const box = svg.viewBox.baseVal;
      const anchorX = Math.max(0, Math.min(1, (point.x - box.x) / box.width));
      const anchorY = Math.max(0, Math.min(1, (point.y - box.y) / box.height));

      setHovered(null);
      setView((current) => {
        const zoom = Math.max(1, Math.min(maxZoom, current.zoom * factor));
        const difference = 1 / current.zoom - 1 / zoom;
        return clampMap({
          zoom,
          x: current.x + fullView.width * anchorX * difference,
          y: current.y + fullView.height * anchorY * difference,
        });
      });
    }

    svg.addEventListener(
      "wheel",
      (event) => {
        if (gestureScale !== null) {
          event.preventDefault();
          return;
        }
        const mode = event.deltaMode;
        const pixelScale = mode === 1 ? 16 : 1;
        const dx = event.deltaX * (mode === 2 ? svg.clientWidth : pixelScale);
        const dy = event.deltaY * (mode === 2 ? svg.clientHeight : pixelScale);
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          const delta = Math.max(-100, Math.min(100, dy));
          zoomAt(Math.exp(-delta * 0.012), event.clientX, event.clientY);
          return;
        }

        if (svg.viewBox.baseVal.width >= fullView.width || (!dx && !dy)) return;
        const scale = svg.getScreenCTM()?.a;
        if (!scale) return;
        event.preventDefault();
        setHovered(null);
        setView((current) =>
          clampMap({
            ...current,
            x: current.x + dx / scale,
            y: current.y + dy / scale,
          }),
        );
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

    return () => listeners.abort();
  }, []);

  const visibleReports = getReportsByPeriod(period);
  const inferredReports = showInferences
    ? getInferredNeighbors(visibleReports)
    : undefined;
  const selection = selected ? visibleReports.get(selected.code) : undefined;
  const inferredSelection = selected
    ? inferredReports?.get(selected.code)
    : undefined;
  const inferredFrom =
    inferredSelection && provincesByCode.get(inferredSelection.source);
  const hasDetails = Boolean(selection || inferredSelection);
  const viewWidth = fullView.width / view.zoom;
  const viewHeight = fullView.height / view.zoom;
  const atInitialView =
    view.zoom === 1 && view.x === initialView.x && view.y === initialView.y;
  const provinceGroups = [
    {
      label: "มีรายงานในช่วงที่เลือก",
      items: provinces.filter(({ code }) => visibleReports.has(code)),
    },
    {
      label: "จังหวัดอื่น",
      items: provinces.filter(({ code }) => !visibleReports.has(code)),
    },
  ];

  function selectProvince(
    province: Province | null,
    origin: "map" | "sidebar",
  ) {
    setSelected(province);
    if (!province) return;

    if (origin === "sidebar") {
      setView((current) =>
        clampMap({
          ...current,
          x: province.label[0] - fullView.width / current.zoom / 2,
          y: province.label[1] - fullView.height / current.zoom / 2,
        }),
      );
    }

    if (
      (visibleReports.has(province.code) ||
        inferredReports?.has(province.code)) &&
      window.matchMedia("(max-width: 860px)").matches
    ) {
      requestAnimationFrame(() => {
        const motion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        resultsPanel.current?.scrollIntoView({
          behavior: motion ? "instant" : "smooth",
          block: "start",
        });
      });
    }
  }

  function changeZoom(change: number) {
    setView((current) => {
      const zoom = Math.max(1, Math.min(maxZoom, current.zoom + change));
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
      setHovered(null);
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

  return (
    <div className="water-site">
      <header className="site-header">
        <a className="site-brand" href="#top">
          <span className="brand-icon">
            {/* <IconDroplet size={20} stroke={1.8} aria-hidden="true" />
             */}
             🐀
          </span>
          <span>NUUYUNAI</span>
        </a>
        <a
          href="#criteria"
          className={buttonVariants({
            variant: "ghost",
            className: "criteria-link",
          })}
        >
          <IconInfoCircle aria-hidden="true" /> เกณฑ์การแสดงผล
        </a>
      </header>

      <main className="atlas-layout" id="top">
        <aside className="atlas-sidebar" aria-label="ค้นหาและดูข้อมูลรายจังหวัด">
          <header className="sidebar-intro">
            <h1>
              แผนที่สารหนู
              <br />
              ในแหล่งน้ำ
            </h1>
            <p>เลือกจังหวัดบนแผนที่เพื่อดูข่าวและผลตรวจในพื้นที่</p>
            <Combobox
              items={provinces}
              value={selected}
              itemToStringLabel={(province: Province) => province.name}
              itemToStringValue={(province: Province) => province.code}
              isItemEqualToValue={(a, b) => a.code === b.code}
              filter={(province, query) =>
                (province.name + " " + province.english)
                  .toLowerCase()
                  .includes(query.trim().toLowerCase())
              }
              onValueChange={(province) => selectProvince(province, "sidebar")}
            >
              <ComboboxInput
                className="province-search"
                aria-label="ค้นหาจังหวัด"
                placeholder="ค้นหาจังหวัด"
                showClear
              >
                <InputGroupAddon align="inline-start">
                  <IconSearch aria-hidden="true" />
                </InputGroupAddon>
              </ComboboxInput>
              <ComboboxContent className="province-options">
                <ComboboxEmpty>ไม่พบชื่อจังหวัด</ComboboxEmpty>
                <ComboboxList>
                  {(province: Province) => (
                    <ComboboxItem key={province.code} value={province}>
                      {province.name}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </header>

          <section
            className="sidebar-results"
            ref={resultsPanel}
            aria-label="ข้อมูลรายจังหวัด"
          >
            <div role="status" className="sr-only">
              {selected &&
                selection &&
                `${selected.name} ${selection.entries.length} รายการ`}
              {selected &&
                inferredSelection &&
                `${selected.name} ${inferenceLabel}`}
            </div>
            <div className="sidebar-results-bar">
              {hasDetails ? (
                <Button
                  variant="ghost"
                  className="sidebar-back"
                  onClick={() => setSelected(null)}
                >
                  <IconArrowLeft aria-hidden="true" /> ทุกจังหวัด
                </Button>
              ) : (
                <>
                  <h2>จังหวัด</h2>
                  <span>{provinces.length} จังหวัด</span>
                </>
              )}
              <a
                href="#map"
                className={buttonVariants({
                  variant: "ghost",
                  className: "back-to-map",
                })}
              >
                <IconMap2 aria-hidden="true" /> กลับไปที่แผนที่
              </a>
            </div>

            <ScrollArea
              className="sidebar-scroll"
              data-details={hasDetails}
              key={hasDetails ? selected?.code : "directory"}
            >
              {selected && selection ? (
                <div className="report-feed">
                  <header className="province-summary">
                    <div className="summary-heading">
                      <h2>{selected.name}</h2>
                      <span>{selection.entries.length} รายการ</span>
                    </div>
                    <div className="summary-reading">
                      <div>
                        <p>ค่าสูงสุดในช่วงที่เลือก</p>
                        <strong>
                          {selection.peak.belowLimit
                            ? selection.peak.range
                            : selection.peak.value}{" "}
                          <small>mg/L</small>
                        </strong>
                        {selection.peak.note && (
                          <span className="summary-note">
                            {selection.peak.note}
                          </span>
                        )}
                      </div>
                      <Status level={getReportLevel(selection.peak)} />
                    </div>
                  </header>
                  {selection.entries.map((report) => (
                    <ReportCard key={report.href} report={report} />
                  ))}
                </div>
              ) : selected && inferredSelection && inferredFrom ? (
                <Alert className="inference-note" role="note">
                  <IconInfoCircle aria-hidden="true" />
                  <AlertTitle>
                    {selected.name} · {inferenceLabel}
                  </AlertTitle>
                  <AlertDescription>
                    สีอ้างอิงจากรายงานในจังหวัด{inferredFrom.name}ที่มีเขตติดต่อกัน (
                    {getReportDateLabel(inferredSelection.report)})
                    การยืนยันคุณภาพน้ำในพื้นที่ต้องอาศัยผลตรวจจากจังหวัด{selected.name}
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="province-directory">
                  {provinceGroups.map(
                    ({ label, items }) =>
                      items.length > 0 && (
                        <section
                          key={label}
                          className="directory-group"
                          aria-label={label}
                        >
                          <h3>{label}</h3>
                          {items.map((province) => {
                            const entries = visibleReports.get(province.code);
                            const inference = inferredReports?.get(
                              province.code,
                            );
                            return (
                              <Button
                                key={province.code}
                                variant="ghost"
                                className="province-row"
                                aria-label={"เลือก " + province.name}
                                aria-pressed={selected?.code === province.code}
                                onClick={() =>
                                  selectProvince(province, "sidebar")
                                }
                              >
                                <span>{province.name}</span>
                                <span className="province-row-meta">
                                  {entries ? (
                                    <>
                                      <span
                                        className="directory-dot"
                                        data-level={getReportLevel(
                                          entries.peak,
                                        )}
                                        aria-hidden="true"
                                      />
                                      {entries.entries.length} รายการ
                                    </>
                                  ) : inference ? (
                                    "คาดคะเน"
                                  ) : null}
                                  <IconChevronRight aria-hidden="true" />
                                </span>
                              </Button>
                            );
                          })}
                        </section>
                      ),
                  )}
                </div>
              )}
            </ScrollArea>
            <div className="sidebar-footnote">
              <IconCalendar size={15} aria-hidden="true" /> ข้อมูลถึง 22 พ.ย. 2569
            </div>
          </section>
        </aside>

        <section
          className="atlas-map"
          id="map"
          tabIndex={-1}
          aria-label="แผนที่ประเทศไทย"
        >
          <div className="map-toolbar">
            <span className="map-gesture-hint">
              คลิกลากหรือเลื่อนสองนิ้ว · จีบนิ้วเพื่อซูม
            </span>
            <div className="period-bar">
              <span id="period-label">ช่วงเวลาเผยแพร่</span>
              <ToggleGroup
                aria-labelledby="period-label"
                className="period-picker"
                value={[period]}
                onValueChange={([value]) => {
                  const nextPeriod = periodOptions.find(
                    (option) => option === value,
                  );
                  if (nextPeriod) setPeriod(nextPeriod);
                }}
              >
                {periodOptions.map((option) => (
                  <ToggleGroupItem key={option} value={option}>
                    {reportPeriods[option]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="inference-toggle">
              <Label htmlFor="show-inferences">แสดงการคาดคะเน</Label>
              <Switch
                id="show-inferences"
                checked={showInferences}
                onCheckedChange={setShowInferences}
                aria-describedby="map-color-guide"
              />
            </div>
          </div>

          <div className="map-canvas">
            {hovered && (
              <div className="map-hover" aria-hidden="true">
                {hovered.name}
                {inferredReports?.has(hovered.code) && " · " + inferenceLabel}
              </div>
            )}
            <svg
              ref={mapSvg}
              className="province-map"
              data-zoomed={view.zoom > 1}
              data-dragging={isDragging}
              viewBox={[view.x, view.y, viewWidth, viewHeight].join(" ")}
              role="group"
              aria-label="แผนที่เลือกจังหวัดในประเทศไทย"
              onPointerDown={startPan}
              onPointerMove={pan}
              onPointerUp={stopPan}
              onPointerCancel={stopPan}
              onPointerLeave={(event) => {
                if (!didDrag.current) stopPan(event);
              }}
              onLostPointerCapture={stopPan}
            >
              <defs>
                <pattern
                  id="inference-hatch"
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <path
                    d="M 0 0 V 6"
                    stroke="var(--map-label)"
                    strokeOpacity=".36"
                    strokeWidth="1.35"
                  />
                </pattern>
              </defs>
              <g className="geo-captions" aria-hidden="true">
                <text x="99" y="226">
                  เมียนมา
                </text>
                <text x="447" y="77">
                  ลาว
                </text>
                <text x="468" y="320">
                  กัมพูชา
                </text>
                <text x="330" y="476">
                  อ่าวไทย
                </text>
                <text x="107" y="475">
                  ทะเลอันดามัน
                </text>
                <text x="427" y="618">
                  มาเลเซีย
                </text>
              </g>
              {provinces.map((province) => {
                const { code, name, path } = province;
                const inference = inferredReports?.get(code);
                const report =
                  visibleReports.get(code)?.peak ?? inference?.report;
                return (
                  <g key={code}>
                    <path
                      className="province-shape"
                      d={path}
                      data-level={report ? getReportLevel(report) : undefined}
                      data-inferred={inference ? true : undefined}
                      data-selected={selected?.code === code}
                      style={
                        report
                          ? ({
                              "--map-strength": getMapStrength(report) + "%",
                            } as CSSProperties)
                          : undefined
                      }
                      aria-label={name}
                      aria-description={inference ? inferenceLabel : undefined}
                      aria-pressed={selected?.code === code}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!didDrag.current) selectProvince(province, "map");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectProvince(province, "sidebar");
                        }
                      }}
                      onPointerEnter={(event) => {
                        if (event.pointerType === "mouse" && !drag.current)
                          setHovered(province);
                      }}
                      onPointerLeave={() => setHovered(null)}
                    />
                    {inference && (
                      <path
                        className="inference-hatch"
                        d={path}
                        aria-hidden="true"
                      />
                    )}
                  </g>
                );
              })}
              <g className="province-labels" aria-hidden="true">
                {provinces.map(({ code, name, label: [x, y, clearance] }) => {
                  if (reportLabelCodes.has(code) && visibleReports.has(code))
                    return null;
                  const fontSize = Math.max(5.5, 9.5 / view.zoom);
                  if (
                    name.replace(/\p{M}/gu, "").length * fontSize * 0.2 >
                    clearance
                  )
                    return null;
                  return (
                    <text
                      key={code}
                      x={x}
                      y={y}
                      fontSize={fontSize}
                      data-hovered={hovered?.code === code}
                    >
                      {name}
                    </text>
                  );
                })}
              </g>
              <g className="geo-labels" aria-hidden="true">
                {labels.map(({ code, x, y, edge, anchor }) => {
                  const province = provincesByCode.get(code);
                  if (!province || !visibleReports.has(code)) return null;
                  const [cx, cy] = province.label;
                  return (
                    <g key={code} data-selected={selected?.code === code}>
                      <line x1={cx} y1={cy} x2={edge} y2={y - 4} />
                      <circle cx={cx} cy={cy} r={2.6} />
                      <text x={x} y={y} textAnchor={anchor}>
                        {province.name}
                        {code === "80" && (
                          <tspan className="historical-label" x={x} dy="15">
                            ผลตรวจปี 2530
                          </tspan>
                        )}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
            <ButtonGroup className="map-tools" aria-label="ปรับมุมมองแผนที่">
              <Button
                variant="outline"
                size="icon-lg"
                onClick={() => changeZoom(-0.5)}
                disabled={view.zoom <= 1}
                aria-label="ย่อแผนที่"
              >
                <IconMinus />
              </Button>
              <Button
                variant="outline"
                size="icon-lg"
                onClick={() => setView(initialView)}
                disabled={atInitialView}
                aria-label="คืนมุมมองเริ่มต้น"
              >
                <IconRestore />
              </Button>
              <Button
                variant="outline"
                size="icon-lg"
                onClick={() => changeZoom(0.5)}
                disabled={view.zoom >= maxZoom}
                aria-label="ขยายแผนที่"
              >
                <IconPlus />
              </Button>
            </ButtonGroup>
            <div className="map-credit">
              <a
                href="https://github.com/GeoThai/boundaries/tree/v2026.10.23"
                target="_blank"
                rel="noreferrer"
              >
                GeoThai · OCHA COD-AB · Royal Thai Survey Department
              </a>
            </div>
          </div>

          <Card className="map-legend" id="criteria" tabIndex={-1}>
            <CardContent className="legend-content">
              <h2 className="legend-heading">
                ระดับสารหนู <span>mg/L</span>
              </h2>
              <div className="legend-items">
                {legend.map((level) => (
                  <div key={level} data-level={level}>
                    <span className="legend-swatch" aria-hidden="true" />
                    <span>
                      {levels[level].label} <b>{levels[level].range}</b>
                    </span>
                  </div>
                ))}
                <div>
                  <span className="legend-swatch" aria-hidden="true" />
                  <span>ไม่มีรายงานในช่วงที่เลือก</span>
                </div>
                {showInferences && (
                  <div>
                    <span
                      className="legend-swatch legend-inference"
                      aria-hidden="true"
                    />
                    <span>{inferenceLabel}</span>
                  </div>
                )}
              </div>
              <p id="map-color-guide">
                สีเข้มขึ้นตามค่าที่รายงาน ลายเฉียงอ้างอิงจากจังหวัดที่มีเขตติดต่อกันโดยตรง
              </p>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="site-footer">
        <p>
          ผลตรวจใช้กับตัวอย่างน้ำ ณ จุดและเวลาที่ระบุ
          การดื่มหรือใช้น้ำให้ยึดคำแนะนำของหน่วยงานในพื้นที่
        </p>
        <span>
          ขอบเขตจังหวัดปรับเป็นภาพเวกเตอร์ ·{" "}
          <a
            href="https://creativecommons.org/licenses/by/3.0/igo/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY 3.0 IGO
          </a>
          {" · "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            ชื่อจังหวัด CC BY 4.0
          </a>
        </span>
      </footer>
    </div>
  );
}
