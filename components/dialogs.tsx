"use client";

import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconArrowUpRight,
  IconBell,
  IconBellPlus,
  IconBellRinging,
  IconChartLine,
  IconDroplet,
  IconInfoCircle,
  IconMapPin,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconSquareFilled,
  IconX,
} from "@tabler/icons-react";
import Image from "next/image";
import {
  createContext,
  type Dispatch,
  memo,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Markdown from "react-markdown";
import {
  RiverStationDetails,
  SoilRiceDetails,
} from "@/components/map-layer-details";
import type { PresetId } from "@/components/map-presets";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { ProvinceWaterDetails } from "@/components/province-water-details";
import { RainbowButton } from "@/components/rainbow-button";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace";
import {
  type ArsenicAlert,
  alertLevelLabels,
  alertNotification,
} from "@/lib/arsenic-alert-types";
import type { RiverStation, SoilRiceStation } from "@/lib/map-data";
import provinces from "@/lib/thailand-provinces.json";

type DialogProvince = { code: string; name: string };

export type MapDialogState = { open: boolean } & (
  | { kind: "province"; province: DialogProvince; initialTab?: PresetId }
  | { kind: "river"; station: RiverStation; fromProvince?: DialogProvince }
  | { kind: "soil"; station: SoilRiceStation }
);

export const MapDialog = memo(function MapDialog({
  dialog,
  setDialog,
}: {
  dialog: MapDialogState | null;
  setDialog: Dispatch<SetStateAction<MapDialogState | null>>;
}) {
  if (!dialog) return null;

  let title: string;
  let description: string | undefined;
  let returnProvince: DialogProvince | undefined;
  let content: ReactNode;
  switch (dialog.kind) {
    case "province":
      title = `จังหวัด${dialog.province.name}`;
      content = (
        <ProvinceWaterDetails
          code={dialog.province.code}
          initialTab={dialog.initialTab}
          onOpenRiverStation={(station) =>
            setDialog({
              open: true,
              kind: "river",
              station,
              fromProvince: dialog.province,
            })
          }
          onOpenSoilStation={(station) =>
            setDialog({ open: true, kind: "soil", station })
          }
        />
      );
      break;
    case "river": {
      const { river, provinceCode } = dialog.station;
      const province = provinceCode
        ? provinceNames.get(provinceCode)
        : undefined;
      returnProvince =
        dialog.fromProvince ??
        (province && provinceCode
          ? { code: provinceCode, name: province }
          : undefined);
      title = dialog.station.name;
      description = `${river} ${province ? `จ.${province}` : "ไม่ระบุจังหวัด"}`;
      content = <RiverStationDetails station={dialog.station} />;
      break;
    }
    case "soil":
      title = dialog.station.id;
      content = <SoilRiceDetails station={dialog.station} />;
      break;
  }

  return (
    <ResponsiveDialog
      onOpenChange={(open) =>
        setDialog((current) => current && { ...current, open })
      }
      open={dialog.open}
    >
      <ResponsiveDialogContent className="sm:max-w-xl lg:has-data-province-result-details:max-w-7xl">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle className="font-semibold text-xl">
            {title}
          </ResponsiveDialogTitle>
          {description && (
            <ResponsiveDialogDescription>
              {description}
            </ResponsiveDialogDescription>
          )}
        </ResponsiveDialogHeader>
        <div
          className="no-scrollbar scroll-fade lg:has-data-province-result-details:mask-none -mx-4 max-h-[60vh] min-h-0 overflow-y-auto px-4 py-1 lg:has-data-province-result-details:max-h-none lg:has-data-province-result-details:overflow-visible"
          key={dialog.kind}
        >
          {content}
        </div>
        {dialog.kind === "province" && (
          <DialogFooter className="max-md:shrink-0">
            <FollowProvinceButton code={dialog.province.code} />
          </DialogFooter>
        )}
        {returnProvince && (
          <DialogFooter className="max-md:shrink-0">
            <Button
              onClick={() =>
                setDialog({
                  open: true,
                  kind: "province",
                  province: returnProvince,
                  initialTab: "rivers",
                })
              }
              variant="outline"
            >
              <IconArrowLeft data-icon="inline-start" />
              ย้อนกลับไปรายการแม่น้ำ
            </Button>
          </DialogFooter>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
});

const storageKey = "arsenic-alert-preferences";
const seenKey = "arsenic-alert-seen";
const provinceOptions = provinces
  .map(({ code, name }) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name, "th"));
const provinceNames = new Map(
  provinceOptions.map(({ code, name }) => [code, name]),
);
const emptyPreferences = {
  followed: [] as string[],
  device: false,
  welcomed: false,
};
type AlertPreferences = typeof emptyPreferences;
type Feed = { alerts: ArsenicAlert[]; publicKey: string | null; scope: string };
const testNotification = {
  title: "ทดสอบการแจ้งเตือนสารหนู",
  body: "ตัวอย่างข้อความเมื่อมีผลตรวจใหม่ในจังหวัดที่ติดตาม",
  tag: "arsenic-test",
  icon: "/nuujang-small.png",
};

function readPreferences(): AlertPreferences {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    return {
      followed: Array.isArray(stored?.followed)
        ? [
            ...new Set<string>(
              stored.followed.filter((code: string) => provinceNames.has(code)),
            ),
          ]
        : [],
      device: stored?.device === true,
      welcomed: stored?.welcomed === true,
    };
  } catch {
    return emptyPreferences;
  }
}

function browserPermission() {
  if (
    !window.isSecureContext ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator)
  )
    return "unsupported";
  return Notification.permission;
}

async function registerAlertWorker() {
  await navigator.serviceWorker.register("/arsenic-sw.js", {
    updateViaCache: "none",
  });
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => {
      AbortSignal.timeout(10_000).addEventListener(
        "abort",
        () => reject(new Error("Service worker not ready")),
        { once: true },
      );
    }),
  ]);
}

async function syncSubscription(
  registration: ServiceWorkerRegistration,
  followed: string[],
  device: boolean,
) {
  const subscription = await registration.pushManager?.getSubscription();
  if (!subscription) {
    if (device) throw new Error("Push subscription unavailable");
    return;
  }
  const response = await fetch("/api/arsenic/alerts", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provinces: device ? followed : [], subscription }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Could not sync subscription");
  if (!device) await subscription.unsubscribe();
}

const FollowContext = createContext<{
  preferences: AlertPreferences;
  update(patch: Partial<AlertPreferences>): void;
  toggle(code: string): void;
} | null>(null);

export function ArsenicAlertsProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(emptyPreferences);
  const current = useRef(emptyPreferences);
  useEffect(() => {
    function load() {
      current.current = readPreferences();
      setPreferences(current.current);
    }
    load();
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) load();
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function update(patch: Partial<AlertPreferences>) {
    const next = { ...current.current, ...patch };
    current.current = next;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Preferences still work for this page when browser storage is blocked.
    }
    setPreferences(next);
  }

  return (
    <FollowContext.Provider
      value={{
        preferences,
        update,
        toggle(code) {
          const { followed } = current.current;
          update({
            followed: followed.includes(code)
              ? followed.filter((item) => item !== code)
              : [...followed, code],
          });
        },
      }}
    >
      {children}
    </FollowContext.Provider>
  );
}

function useAlertPreferences() {
  const context = useContext(FollowContext);
  if (!context) throw new Error("Province tracking requires its provider");
  return context;
}

function FollowProvinceButton({ code }: { code: string }) {
  const { preferences, toggle } = useAlertPreferences();
  const following = preferences.followed.includes(code);
  return (
    <Button aria-pressed={following} onClick={() => toggle(code)}>
      {following ? (
        <IconBellRinging data-icon="inline-start" />
      ) : (
        <IconBellPlus data-icon="inline-start" />
      )}
      {following ? "ติดตามแล้ว" : "ติดตามแจ้งเตือนจังหวัดนี้"}
    </Button>
  );
}

function AlertCard({
  alert,
  onNavigate,
}: {
  alert: ArsenicAlert;
  onNavigate(): void;
}) {
  const { focusProvince } = useProvinceMapNavigation();
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge
            variant={alert.level === "danger" ? "destructive" : "secondary"}
          >
            {alertLevelLabels[alert.level]}
          </Badge>
          {alert.date && <CardDescription>{alert.date}</CardDescription>}
        </div>
        <CardTitle>{alert.title}</CardTitle>
        <CardDescription>{alert.location}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="font-medium tabular-nums">{alert.amount}</p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">วิธีรับมือ</strong> {alert.advice}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              focusProvince(alert.provinceCode);
              onNavigate();
            }}
            size="sm"
            variant="outline"
          >
            <IconMapPin data-icon="inline-start" /> ดูบนแผนที่
          </Button>
          {alert.href && (
            <Button
              nativeButton={false}
              render={(props) => (
                <a
                  {...props}
                  href={alert.href}
                  rel="noreferrer"
                  target="_blank"
                >
                  {alert.source}
                  <IconArrowUpRight data-icon="inline-end" />
                </a>
              )}
              size="sm"
              variant="ghost"
            />
          )}
        </div>
        {!alert.href && (
          <p className="break-words text-muted-foreground text-xs">
            {alert.source}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function AlertsDialog() {
  const { preferences, update, toggle } = useAlertPreferences();
  const { location, locateProvince } = useProvinceMapNavigation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("provinces");
  const [search, setSearch] = useState("");
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [feed, setFeed] = useState<Feed>();
  const [feedError, setFeedError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >();
  const [pushStatus, setPushStatus] = useState<
    "idle" | "syncing" | "active" | "error"
  >("idle");
  const [requesting, setRequesting] = useState(false);
  const [testStatus, setTestStatus] = useState<
    "idle" | "sending" | "sent" | "preview"
  >("idle");
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [workerError, setWorkerError] = useState(false);
  const syncQueue = useRef(Promise.resolve());

  useEffect(() => {
    function onFocus() {
      setPermission(browserPermission());
    }
    onFocus();
    const id = new URLSearchParams(window.location.search).get("arsenicAlert");
    if (id) {
      setHighlighted(id);
      setTab("alerts");
      setOpen(true);
    }
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const { followed, device } = preferences;
  const followedKey = followed.join(",");
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ provinces: followedKey });
    if (highlighted) params.set("alert", highlighted);
    async function load() {
      try {
        const response = await fetch(`/api/arsenic/alerts?${params}`, {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(15_000),
          ]),
        });
        if (!response.ok) throw new Error("Could not load alerts");
        const result: Omit<Feed, "scope"> = await response.json();
        if (!controller.signal.aborted) {
          setFeed({ ...result, scope: followedKey });
          setFeedError(false);
        }
      } catch {
        if (!controller.signal.aborted) setFeedError(true);
      }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [followedKey, highlighted]);

  const publicKey = feed?.publicKey;
  useEffect(() => {
    if (!publicKey || browserPermission() === "unsupported") return;
    let current = true;
    void registerAlertWorker()
      .then((result) => {
        if (current) {
          setRegistration(result);
          setWorkerError(!result.pushManager);
        }
      })
      .catch(() => {
        if (current) setWorkerError(true);
      });
    return () => {
      current = false;
    };
  }, [publicKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Refresh requests a manual retry.
  useEffect(() => {
    if (!publicKey || !registration || permission !== "granted") return;
    // Serialize server updates and use the newest preferences when each write starts.
    let current = true;
    setPushStatus("syncing");
    syncQueue.current = syncQueue.current.then(async () => {
      if (!current) return;
      const save = async () => {
        if (current) await syncSubscription(registration, followed, device);
      };
      try {
        if (navigator.locks) await navigator.locks.request(storageKey, save);
        else await save();
        if (current) setPushStatus("active");
      } catch {
        if (current) setPushStatus("error");
      }
    });
    return () => {
      current = false;
    };
  }, [publicKey, registration, permission, device, followed, refresh]);

  useEffect(() => {
    if (
      !feed ||
      feed.scope !== followedKey ||
      feed.publicKey ||
      permission !== "granted"
    )
      return;
    // Baseline existing items when a province is followed and avoid duplicate
    // notifications when several tabs poll the feed together.
    let current = true;
    async function notify() {
      if (!feed || !current) return;
      try {
        const previous: Record<string, string[]> = JSON.parse(
          localStorage.getItem(seenKey) ?? "{}",
        );
        const seen: Record<string, string[]> = {};
        const fresh: ArsenicAlert[] = [];
        for (const code of followed) {
          const alerts = feed.alerts.filter(
            (item) => item.provinceCode === code,
          );
          seen[code] = alerts.map(({ id }) => id);
          if (device && previous[code]) {
            fresh.push(
              ...alerts.filter(({ id }) => !previous[code].includes(id)),
            );
          }
        }
        if (fresh.length) {
          const registration = await registerAlertWorker();
          for (const alert of fresh) {
            const { title, body, tag, url } = alertNotification(alert);
            await registration.showNotification(title, {
              body,
              tag,
              data: { url },
              icon: "/nuujang-small.png",
            });
          }
        }
        localStorage.setItem(seenKey, JSON.stringify(seen));
      } catch {
        if (current) setPushStatus("error");
      }
    }
    if (navigator.locks) void navigator.locks.request(seenKey, notify);
    else void notify();
    return () => {
      current = false;
    };
  }, [feed, permission, followedKey, followed, device]);

  async function enableDevice() {
    setRequesting(true);
    try {
      // Subscribe directly from the click for Safari's user-activation requirement.
      if (publicKey && registration) {
        await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: publicKey,
        });
      }
      const result =
        browserPermission() === "default"
          ? await Notification.requestPermission()
          : browserPermission();
      setPermission(result);
      if (result === "granted") {
        update({ device: true, welcomed: true });
        setRefresh((value) => value + 1);
      }
    } catch {
      setPermission(browserPermission());
      setPushStatus("error");
    } finally {
      setRequesting(false);
    }
  }

  async function sendTestNotification() {
    setTestStatus("sending");
    try {
      const current = browserPermission();
      const result =
        current === "default"
          ? await Notification.requestPermission()
          : current;
      setPermission(result);
      if (result !== "granted") {
        setTestStatus("preview");
        return;
      }

      const worker = registration ?? (await registerAlertWorker());
      const { title, ...options } = testNotification;
      await worker.showNotification(title, options);
      setTestStatus("sent");
    } catch {
      setTestStatus("preview");
    }
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) return;
    update({ welcomed: true });
    if (highlighted) {
      const url = new URL(window.location.href);
      url.searchParams.delete("arsenicAlert");
      window.history.replaceState(window.history.state, "", url);
      setHighlighted(null);
    }
  }

  const selectedAlert = feed?.alerts.find(({ id }) => id === highlighted);
  const visibleAlerts = (feed?.alerts ?? [])
    .filter(
      ({ provinceCode, id }) =>
        preferences.followed.includes(provinceCode) && id !== highlighted,
    )
    .slice(0, 30);
  const locationName =
    location.status === "found" && provinceNames.get(location.code);
  const provinceMatches = provinceOptions.filter(({ name }) =>
    name.includes(search.trim()),
  );
  const deviceMessage =
    permission === "unsupported"
      ? "เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนบนอุปกรณ์"
      : permission === "denied"
        ? "เปิดสิทธิ์แจ้งเตือนได้จากการตั้งค่าเว็บไซต์ในเบราว์เซอร์"
        : workerError
          ? "เปิดใช้งานไม่ได้ ลองโหลดหน้าเว็บใหม่"
          : pushStatus === "error"
            ? "เชื่อมต่อการแจ้งเตือนไม่สำเร็จ"
            : device && publicKey && pushStatus === "syncing"
              ? "กำลังบันทึกการตั้งค่า…"
              : publicKey
                ? "รับการแจ้งเตือนได้แม้ปิดเว็บ"
                : "รับการแจ้งเตือนขณะเปิดเว็บ";

  return (
    <ResponsiveDialog onOpenChange={changeOpen} open={open}>
      <ResponsiveDialogTrigger
        onClick={() =>
          setTab(
            preferences.welcomed && preferences.followed.length
              ? "alerts"
              : "provinces",
          )
        }
        render={
          <Button aria-label="การแจ้งเตือนสารหนู" size="icon" variant="outline" />
        }
      >
        {preferences.followed.length ? <IconBellRinging /> : <IconBell />}
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent
        className="flex max-h-[calc(100dvh-1rem)] flex-col gap-4 overflow-hidden sm:max-w-lg"
        showCloseButton={false}
      >
        <ResponsiveDialogHeader className="shrink-0 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-col gap-1.5">
            <ResponsiveDialogTitle>การแจ้งเตือนสารหนู</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              ข่าวและผลตรวจล่าสุดจากจังหวัดที่ติดตาม
            </ResponsiveDialogDescription>
          </div>
          <ResponsiveDialogClose
            render={
              <Button
                aria-label="ปิดการแจ้งเตือน"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <IconX />
          </ResponsiveDialogClose>
        </ResponsiveDialogHeader>
        <Tabs
          className="min-h-0 flex-1 gap-3"
          onValueChange={setTab}
          value={tab}
        >
          <TabsList aria-label="การแจ้งเตือนสารหนู" className="w-full shrink-0">
            <TabsTrigger value="alerts">รายการ</TabsTrigger>
            <TabsTrigger value="provinces">จังหวัด</TabsTrigger>
            <TabsTrigger value="device">อุปกรณ์</TabsTrigger>
          </TabsList>
          <TabsContent
            className="min-h-0 max-md:overflow-y-auto"
            value="provinces"
          >
            <div className="flex flex-col gap-3">
              <Field>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <FieldLabel htmlFor="alert-province-search">
                    ค้นหาจังหวัด
                  </FieldLabel>
                  <span aria-live="polite" className="text-muted-foreground">
                    ติดตาม {followed.length} จังหวัด
                  </span>
                </div>
                <InputGroup>
                  <InputGroupAddon>
                    <IconSearch />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="alert-province-search"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="เช่น เชียงราย"
                    type="search"
                    value={search}
                  />
                </InputGroup>
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {location.status === "found" && locationName ? (
                  <>
                    <p className="text-muted-foreground">
                      ตำแหน่งของคุณ · {locationName}
                    </p>
                    <FollowProvinceButton code={location.code} />
                  </>
                ) : (
                  <Button
                    disabled={location.status === "loading"}
                    onClick={() => locateProvince({ focus: false })}
                    size="sm"
                    variant="ghost"
                  >
                    {location.status === "loading" ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <IconMapPin data-icon="inline-start" />
                    )}
                    {location.status === "loading"
                      ? "กำลังค้นหาตำแหน่ง…"
                      : "ใช้ตำแหน่งของฉัน"}
                  </Button>
                )}
                {location.status === "error" && (
                  <output className="text-muted-foreground">
                    {location.message}
                  </output>
                )}
              </div>
              {provinceMatches.length ? (
                <ScrollArea className="h-[clamp(8rem,calc(100dvh-20rem),21rem)]">
                  <FieldGroup className="grid grid-cols-2 gap-x-3 gap-y-1 p-1 pe-3">
                    {provinceMatches.map(({ code, name }) => (
                      <Field key={code} orientation="horizontal">
                        <Checkbox
                          checked={followed.includes(code)}
                          id={`alert-province-${code}`}
                          onCheckedChange={() => toggle(code)}
                        />
                        <FieldLabel
                          className="min-h-9 py-1"
                          htmlFor={`alert-province-${code}`}
                        >
                          {name}
                        </FieldLabel>
                      </Field>
                    ))}
                  </FieldGroup>
                </ScrollArea>
              ) : (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyDescription>ไม่พบจังหวัดที่ค้นหา</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </div>
          </TabsContent>
          <TabsContent className="min-h-0 overflow-y-auto p-1" value="device">
            <FieldGroup className="gap-4">
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="arsenic-alert-device">
                    แจ้งเตือนบนอุปกรณ์
                  </FieldLabel>
                  <FieldDescription
                    aria-live="polite"
                    id="arsenic-alert-device-description"
                  >
                    {deviceMessage}
                  </FieldDescription>
                </FieldContent>
                <Switch
                  aria-describedby="arsenic-alert-device-description"
                  checked={device}
                  disabled={
                    requesting ||
                    testStatus === "sending" ||
                    (!device &&
                      (permission === "denied" ||
                        permission === "unsupported" ||
                        (!!publicKey && (!registration || workerError))))
                  }
                  id="arsenic-alert-device"
                  onCheckedChange={(checked) =>
                    checked ? void enableDevice() : update({ device: false })
                  }
                />
              </Field>
              {device &&
                pushStatus === "error" &&
                permission === "granted" &&
                !workerError && (
                  <Button
                    className="self-start"
                    disabled={requesting || testStatus === "sending"}
                    onClick={() => void enableDevice()}
                    size="sm"
                    variant="outline"
                  >
                    ลองเชื่อมต่อใหม่
                  </Button>
                )}
              <Button
                className="self-start"
                disabled={requesting || testStatus === "sending"}
                onClick={() => void sendTestNotification()}
                variant="outline"
              >
                {testStatus === "sending" ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <IconBell data-icon="inline-start" />
                )}
                ส่งแจ้งเตือนทดสอบ
              </Button>
              {testStatus === "sent" && (
                <output className="text-muted-foreground">
                  ส่งแจ้งเตือนทดสอบแล้ว
                </output>
              )}
              {testStatus === "preview" && (
                <Alert role="status">
                  <IconBell />
                  <AlertTitle>ตัวอย่างแจ้งเตือนในเว็บ</AlertTitle>
                  <AlertDescription>{testNotification.body}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </TabsContent>
          <TabsContent className="min-h-0" value="alerts">
            <ScrollArea className="h-[clamp(9rem,calc(100dvh-13rem),25rem)]">
              <div className="flex flex-col gap-3 pe-2">
                {feed?.scope !== followedKey && !feedError && (
                  <output className="flex items-center gap-2">
                    <Spinner /> กำลังโหลดรายการ
                  </output>
                )}
                {feedError && (
                  <Alert variant="destructive">
                    <IconInfoCircle />
                    <AlertDescription>โหลดรายการล่าสุดไม่ได้</AlertDescription>
                  </Alert>
                )}
                {selectedAlert && (
                  <AlertCard
                    alert={selectedAlert}
                    onNavigate={() => changeOpen(false)}
                  />
                )}
                {visibleAlerts.map((alert) => (
                  <AlertCard
                    alert={alert}
                    key={alert.id}
                    onNavigate={() => changeOpen(false)}
                  />
                ))}
                {feed?.scope === followedKey &&
                  !selectedAlert &&
                  !visibleAlerts.length && (
                    <Empty className="border">
                      <EmptyHeader>
                        <EmptyDescription>
                          {followed.length
                            ? "ยังไม่มีข่าวหรือผลตรวจใหม่"
                            : "ยังไม่ได้ติดตามจังหวัด"}
                        </EmptyDescription>
                      </EmptyHeader>
                      {!followed.length && (
                        <EmptyContent>
                          <Button
                            onClick={() => setTab("provinces")}
                            size="sm"
                            variant="outline"
                          >
                            เลือกจังหวัด
                          </Button>
                        </EmptyContent>
                      )}
                    </Empty>
                  )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

const maxQuestionLength = 1000;
const mascotIcon = "/nuujang-small.png";
const suggestions = [
  { text: "ผลตรวจสารหนูในน้ำผิวดิน เชียงราย", icon: IconMapPin },
  { text: "ปี 2568 เชียงใหม่ตรวจเจอสารหนูสูงสุดเท่าไร?", icon: IconChartLine },
  { text: "น้ำประปาที่ระนองเคยตรวจเจอสารหนูไหม?", icon: IconDroplet },
  { text: "ควรรับมือยังไง?", icon: IconShieldCheck },
];

type Reply =
  | { status: "pending" | "stopped" }
  | { status: "error"; text: string }
  | { status: "complete"; text: string; query?: unknown };

type Turn = { id: number; question: string; reply: Reply };

function NuuAvatar() {
  return (
    <Avatar aria-hidden="true" size="lg">
      <AvatarImage alt="" className="object-contain p-1" src={mascotIcon} />
      <AvatarFallback>
        <IconDroplet className="size-4" />
      </AvatarFallback>
    </Avatar>
  );
}

function ChatWelcome({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <Empty className="gap-6 px-0 py-3 sm:py-6">
      <EmptyHeader className="max-w-md">
        <EmptyMedia className="mb-0 size-20 sm:size-24">
          <Image
            alt=""
            className="h-auto w-full"
            height={1316}
            src="/nuujang-smile.png"
            width={1195}
          />
        </EmptyMedia>
        <div className="flex flex-col gap-1.5">
          <EmptyTitle className="text-xl sm:text-2xl">
            อยากให้หนูจังช่วยเรื่องอะไรคะ?
          </EmptyTitle>
          <EmptyDescription>
            ค้นผลตรวจสารหนูย้อนหลังตามพื้นที่ หรือถามวิธีรับมือเมื่อสงสัยว่าน้ำปนเปื้อน
          </EmptyDescription>
        </div>
      </EmptyHeader>
      <EmptyContent className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map(({ text, icon: Icon }) => (
          <Button
            className="h-auto min-h-12 w-full justify-start gap-2.5 whitespace-normal py-2 text-left"
            key={text}
            onClick={() => onAsk(text)}
            type="button"
            variant="outline"
          >
            <Icon data-icon="inline-start" />
            <span className="flex-1">{text}</span>
            <IconArrowRight data-icon="inline-end" />
          </Button>
        ))}
      </EmptyContent>
    </Empty>
  );
}

function ReplyContent({
  reply,
  onRetry,
}: {
  reply: Reply;
  onRetry?: () => void;
}) {
  if (reply.status === "complete") {
    return (
      <Bubble className="max-w-full" variant="muted">
        <BubbleContent className="wrap-anywhere flex min-w-0 flex-col gap-2.5 px-3.5 py-3 leading-7 [&_a]:underline [&_a]:underline-offset-4 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_ol]:list-decimal [&_ol]:ps-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:ps-5">
          <Markdown
            components={{
              a: ({ href, children }) =>
                href ? (
                  <a href={href} rel="noreferrer" target="_blank">
                    {children}
                    <IconArrowUpRight
                      aria-hidden="true"
                      className="ms-0.5 inline size-3.5"
                    />
                  </a>
                ) : (
                  children
                ),
            }}
            skipHtml
          >
            {reply.text}
          </Markdown>
        </BubbleContent>
      </Bubble>
    );
  }

  if (reply.status === "pending") {
    return (
      <Trace>
        <TraceLine role="status" status="running">
          <TraceIcon>
            <Spinner
              aria-hidden="true"
              className="motion-reduce:animate-none"
            />
          </TraceIcon>
          <TraceTitle>กำลังเตรียมคำตอบ</TraceTitle>
        </TraceLine>
      </Trace>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Bubble
        className="max-w-full"
        variant={reply.status === "error" ? "destructive" : "muted"}
      >
        <BubbleContent>
          {reply.status === "error" ? reply.text : "หยุดค้นหาแล้ว"}
        </BubbleContent>
      </Bubble>
      {onRetry && (
        <Button onClick={onRetry} size="sm" type="button" variant="outline">
          <IconRefresh data-icon="inline-start" />
          ลองอีกครั้ง
        </Button>
      )}
    </div>
  );
}

export function ChatDialog() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const chatTitle = useRef<HTMLHeadingElement>(null);
  const activeRequest = useRef<{
    controller: AbortController;
    id: number;
  } | null>(null);
  const nextId = useRef(0);
  const latest = turns.at(-1);
  const pending = latest?.reply.status === "pending";

  useEffect(() => () => activeRequest.current?.controller.abort(), []);

  function focusChat() {
    (closeButton.current ?? chatTitle.current)?.focus({ preventScroll: true });
  }

  function stop() {
    const request = activeRequest.current;
    if (!request) return;
    activeRequest.current = null;
    request.controller.abort();
    setTurns((current) =>
      current.map((turn) =>
        turn.id === request.id
          ? { ...turn, reply: { status: "stopped" } }
          : turn,
      ),
    );
  }

  async function ask(text: string, retry?: Turn) {
    const question = text.trim();
    if (
      !question ||
      question.length > maxQuestionLength ||
      activeRequest.current
    )
      return;

    const controller = new AbortController();
    const id = retry?.id ?? nextId.current++;
    activeRequest.current = { controller, id };
    const earlierTurns = retry ? turns.filter((turn) => turn.id < id) : turns;
    const previousReply = earlierTurns.findLast(
      ({ reply }) => reply.status === "complete" && reply.query !== undefined,
    )?.reply;
    const previousQuery =
      previousReply?.status === "complete" ? previousReply.query : undefined;
    const lastReply = earlierTurns.findLast(
      ({ reply }) => reply.status === "complete",
    )?.reply;
    const lastAnswerQuery =
      lastReply?.status === "complete" ? lastReply.query : undefined;
    const history = earlierTurns
      .filter(({ reply }) => reply.status === "complete")
      .slice(-6)
      .flatMap(({ question, reply }) =>
        reply.status === "complete"
          ? [{ question, answer: reply.text.slice(0, 2000) }]
          : [],
      );
    const turn: Turn = { id, question, reply: { status: "pending" } };
    setTurns((current) =>
      retry
        ? current.map((item) => (item.id === id ? turn : item))
        : [...current, turn],
    );
    if (!retry) setDraft("");

    let reply: Reply;
    try {
      const response = await fetch("/api/arsenic/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          previousQuery,
          lastAnswerQuery,
          history,
        }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(135_000),
        ]),
      });
      const result: { answer_th?: unknown; query?: unknown } =
        await response.json();
      if (typeof result.answer_th !== "string" || !result.answer_th.trim()) {
        throw new Error("Missing chat answer");
      }
      reply = response.ok
        ? {
            status: "complete",
            text: result.answer_th,
            query: result.query,
          }
        : { status: "error", text: result.answer_th };
    } catch {
      reply = { status: "error", text: "ติดต่อบริการค้นผลตรวจไม่ได้ กรุณาลองอีกครั้ง" };
    }

    if (
      activeRequest.current?.controller !== controller ||
      controller.signal.aborted
    )
      return;
    activeRequest.current = null;
    setTurns((current) =>
      current.map((item) => (item.id === id ? { ...item, reply } : item)),
    );
  }

  return (
    <ResponsiveDialog onOpenChange={setOpen} open={open}>
      <ResponsiveDialogTrigger
        render={
          <RainbowButton aria-label="คุยกับหนูจัง AI" type="button" />
        }
      >
        <Image alt="" height={16} src={mascotIcon} width={16} />
        คุยกับหนูจัง AI
      </ResponsiveDialogTrigger>

      <ResponsiveDialogContent
        className="flex h-[min(46rem,calc(100dvh-3rem))] flex-col gap-0 overflow-hidden rounded-3xl p-0 motion-reduce:animate-none sm:max-w-176"
        drawerBodyClassName="gap-0 p-0"
        drawerClassName="h-[min(46rem,calc(100dvh-2rem))]"
        initialFocus={closeButton}
        showCloseButton={false}
      >
        <ResponsiveDialogHeader className="shrink-0 gap-3 border-b px-4 py-3.5 max-md:items-center md:flex-row md:items-center md:px-6 md:text-left">
          <NuuAvatar />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <ResponsiveDialogTitle ref={chatTitle} tabIndex={-1}>
              คุยกับหนูจัง AI
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="text-xs">
              ผลตรวจสารหนูและวิธีรับมือ
            </ResponsiveDialogDescription>
          </div>
          {latest && (
            <Button
              aria-label="เริ่มบทสนทนาใหม่"
              disabled={pending}
              onClick={() => {
                setTurns([]);
                setDraft("");
                focusChat();
              }}
              size="icon"
              type="button"
              variant="ghost"
            >
              <IconPlus />
            </Button>
          )}
          <ResponsiveDialogClose
            render={
              <Button
                aria-label="ปิดแชต"
                ref={closeButton}
                size="icon"
                variant="ghost"
              />
            }
          >
            <IconX />
          </ResponsiveDialogClose>
        </ResponsiveDialogHeader>

        <MessageScrollerProvider
          autoScroll
          defaultScrollPosition={latest ? "end" : "start"}
        >
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport aria-label="เลื่อนดูบทสนทนา">
              <MessageScrollerContent
                aria-label="ข้อความในแชต"
                aria-relevant="additions text"
                className="gap-5 px-4 py-5 sm:px-6"
              >
                {turns.length === 0 && (
                  <MessageScrollerItem className="my-auto" messageId="welcome">
                    <ChatWelcome
                      onAsk={(question) => {
                        focusChat();
                        void ask(question);
                      }}
                    />
                  </MessageScrollerItem>
                )}
                {turns.flatMap((turn) => [
                  <MessageScrollerItem
                    key={`question-${turn.id}`}
                    messageId={`question-${turn.id}`}
                    scrollAnchor
                  >
                    <Message align="end">
                      <MessageContent>
                        <MessageHeader className="sr-only">คุณ</MessageHeader>
                        <Bubble align="end">
                          <BubbleContent className="wrap-anywhere whitespace-pre-wrap">
                            {turn.question}
                          </BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>,
                  <MessageScrollerItem
                    key={`reply-${turn.id}`}
                    messageId={`reply-${turn.id}`}
                  >
                    <Message className="items-start">
                      <MessageAvatar className="hidden self-start sm:block">
                        <NuuAvatar />
                      </MessageAvatar>
                      <MessageContent className="gap-1.5">
                        <MessageHeader>หนูจัง</MessageHeader>
                        <ReplyContent
                          onRetry={
                            turn.id === latest?.id
                              ? () => {
                                  focusChat();
                                  void ask(turn.question, turn);
                                }
                              : undefined
                          }
                          reply={turn.reply}
                        />
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>,
                ])}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton aria-label="เลื่อนไปท้ายบทสนทนา">
              <IconArrowDown />
            </MessageScrollerButton>
          </MessageScroller>
        </MessageScrollerProvider>

        <DialogFooter className="shrink-0 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-md:pb-[max(env(safe-area-inset-bottom),calc(0.75rem+var(--drawer-keyboard-inset,0px)))] sm:block sm:px-6">
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <Field>
              <InputGroup>
                <InputGroupTextarea
                  aria-label="คำถามถึงหนูจัง"
                  className="max-h-28 min-h-12 px-3 py-3"
                  maxLength={maxQuestionLength}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key !== "Enter" ||
                      event.shiftKey ||
                      event.nativeEvent.isComposing ||
                      event.keyCode === 229
                    )
                      return;
                    event.preventDefault();
                    if (!pending) event.currentTarget.form?.requestSubmit();
                  }}
                  placeholder="ถามเรื่องผลตรวจหรือวิธีรับมือ…"
                  ref={input}
                  rows={1}
                  value={draft}
                />
                <InputGroupAddon
                  align="inline-end"
                  className="self-end px-2.5 py-2"
                >
                  {pending ? (
                    <InputGroupButton
                      aria-label="หยุดค้นหา"
                      onClick={() => {
                        stop();
                        input.current?.focus();
                      }}
                      size="icon-sm"
                      type="button"
                      variant="secondary"
                    >
                      <IconSquareFilled />
                    </InputGroupButton>
                  ) : (
                    <InputGroupButton
                      aria-label="ส่งคำถาม"
                      disabled={!draft.trim()}
                      size="icon-sm"
                      type="submit"
                      variant="default"
                    >
                      <IconArrowUp />
                    </InputGroupButton>
                  )}
                </InputGroupAddon>
              </InputGroup>
            </Field>
            <p className="flex items-start gap-1.5 text-muted-foreground text-xs leading-relaxed">
              <IconInfoCircle
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
              />
              ผลตรวจย้อนหลังใช้รับรองความปลอดภัยของน้ำในปัจจุบันไม่ได้
            </p>
          </form>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
