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
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from "@/components/responsive-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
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
      <ResponsiveDialogContent className="group/map-dialog has-[[data-surface-water-tab][data-active]]:h-[calc(100dvh-3rem)] has-[[data-surface-water-tab][data-active]]:grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-xl lg:has-data-province-result-details:max-w-7xl">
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
          className="no-scrollbar scroll-fade lg:has-data-province-result-details:mask-none -mx-4 max-h-[60vh] min-h-0 overflow-y-auto px-4 py-1 group-has-[[data-surface-water-tab][data-active]]/map-dialog:max-h-none lg:has-data-province-result-details:max-h-none lg:has-data-province-result-details:overflow-visible"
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
};
type AlertPreferences = typeof emptyPreferences;
type Feed = { alerts: ArsenicAlert[]; publicKey: string | null; scope: string };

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

function usesPushKey(subscription: PushSubscription, publicKey: string) {
  const key = subscription.options?.applicationServerKey;
  if (!key) return true;
  const encoded = btoa(String.fromCharCode(...new Uint8Array(key)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return encoded === publicKey.replace(/=+$/, "");
}

async function syncSubscription(
  registration: ServiceWorkerRegistration,
  publicKey: string,
  followed: string[],
  device: boolean,
  isCurrent: () => boolean,
) {
  const subscription = await registration.pushManager?.getSubscription();
  if (!isCurrent()) return;
  if (!subscription) return device ? "subscribe-error" : "idle";
  if (device && !usesPushKey(subscription, publicKey)) return "subscribe-error";
  const response = await fetch("/api/arsenic/alerts", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provinces: device ? followed : [], subscription }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Could not sync subscription");
  if (!device && isCurrent()) await subscription.unsubscribe();
  return device ? "active" : "idle";
}

async function subscribeToPush(manager: PushManager, publicKey: string) {
  const options = { userVisibleOnly: true, applicationServerKey: publicKey };
  try {
    await manager.subscribe(options);
  } catch (error) {
    // Browsers reject a new application server key while the old subscription exists.
    if (!(error instanceof DOMException) || error.name !== "InvalidStateError")
      throw error;
    const previous = await manager.getSubscription();
    if (!previous || usesPushKey(previous, publicKey)) throw error;
    if (!(await previous.unsubscribe())) throw error;
    await manager.subscribe(options);
  }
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
  const [tab, setTab] = useState("settings");
  const [search, setSearch] = useState("");
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [feed, setFeed] = useState<Feed>();
  const [feedError, setFeedError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >();
  const [pushStatus, setPushStatus] = useState<
    "idle" | "syncing" | "active" | "subscribe-error" | "sync-error"
  >("idle");
  const [requesting, setRequesting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    message: string;
    error?: true;
  }>();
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
    if (!publicKey || !registration || permission !== "granted" || requesting)
      return;
    // Serialize server updates and use the newest preferences when each write starts.
    let current = true;
    if (device) setPushStatus("syncing");
    syncQueue.current = syncQueue.current.then(async () => {
      if (!current) return;
      const save = async () => {
        if (!current) return;
        const status = await syncSubscription(
          registration,
          publicKey,
          followed,
          device,
          () => current,
        );
        if (current && status)
          setPushStatus((previous) =>
            !device && previous === "subscribe-error" ? previous : status,
          );
      };
      try {
        if (navigator.locks) await navigator.locks.request(storageKey, save);
        else await save();
      } catch {
        if (current) setPushStatus("sync-error");
      }
    });
    return () => {
      current = false;
    };
  }, [
    publicKey,
    registration,
    permission,
    device,
    followed,
    refresh,
    requesting,
  ]);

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
        if (current) setPushStatus("subscribe-error");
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
        await subscribeToPush(registration.pushManager, publicKey);
      }
      const result =
        browserPermission() === "default"
          ? await Notification.requestPermission()
          : browserPermission();
      setPermission(result);
      if (result === "granted") {
        update({ device: true });
        setRefresh((value) => value + 1);
      }
    } catch {
      setPermission(browserPermission());
      setPushStatus("subscribe-error");
    } finally {
      setRequesting(false);
    }
  }

  async function sendTestNotification() {
    if (!registration) return;
    setTesting(true);
    setTestResult(undefined);
    try {
      const subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        setPushStatus("subscribe-error");
        setTestResult({ message: "เชื่อมต่ออุปกรณ์ใหม่แล้วลองอีกครั้ง", error: true });
        return;
      }
      const response = await fetch("/api/arsenic/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
        signal: AbortSignal.timeout(12_000),
      });
      if (response.ok) {
        setTestResult({ message: "ส่งแล้ว ตรวจที่ศูนย์การแจ้งเตือนของอุปกรณ์" });
        return;
      }
      if (response.status === 403 || response.status === 410) {
        if (response.status === 410) await subscription.unsubscribe();
        setPushStatus("subscribe-error");
        setTestResult({ message: "เชื่อมต่ออุปกรณ์ใหม่แล้วลองอีกครั้ง", error: true });
        return;
      }
      if (response.status === 404) {
        setTestResult({
          message: "ยังไม่มีข่าวหรือผลตรวจในจังหวัดที่ติดตาม",
          error: true,
        });
        return;
      }
      if (response.status === 429) {
        setTestResult({ message: "รอ 30 วินาทีแล้วทดสอบอีกครั้ง", error: true });
        return;
      }
      throw new Error("Could not send a test push");
    } catch {
      setTestResult({ message: "ส่งทดสอบไม่สำเร็จ กรุณาลองอีกครั้ง", error: true });
    } finally {
      setTesting(false);
    }
  }

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) return;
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
  const pushActive =
    !!publicKey &&
    device &&
    permission === "granted" &&
    pushStatus === "active" &&
    !workerError;
  const deviceMessage =
    permission === "unsupported"
      ? "เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนบนอุปกรณ์"
      : permission === "denied"
        ? "เปิดสิทธิ์แจ้งเตือนได้จากการตั้งค่าเว็บไซต์ในเบราว์เซอร์"
        : workerError
          ? "เปิดใช้งานไม่ได้ ลองโหลดหน้าเว็บใหม่"
          : requesting ||
              (publicKey && (!registration || pushStatus === "syncing"))
            ? "กำลังเชื่อมต่ออุปกรณ์…"
            : pushStatus === "subscribe-error"
              ? "เบราว์เซอร์สมัครรับแจ้งเตือนไม่สำเร็จ ลองเชื่อมต่ออีกครั้ง"
              : pushStatus === "sync-error"
                ? "บันทึกการตั้งค่าบนเซิร์ฟเวอร์ไม่สำเร็จ"
                : !publicKey
                  ? "เปิดรับแจ้งเตือนได้ขณะเปิดเว็บ"
                  : pushActive
                    ? "เปิดแล้ว · รับแจ้งเตือนแม้ปิดเว็บ"
                    : "เปิดเพื่อรับแจ้งเตือนแม้ปิดเว็บ";

  return (
    <ResponsiveDialog onOpenChange={changeOpen} open={open}>
      <ResponsiveDialogTrigger
        onClick={() => setTab(followed.length ? "alerts" : "settings")}
        render={
          <Button aria-label="การแจ้งเตือนสารหนู" size="icon" variant="outline" />
        }
      >
        {preferences.followed.length ? <IconBellRinging /> : <IconBell />}
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent
        className="flex h-[min(38rem,calc(100dvh-2rem))] flex-col gap-4 overflow-hidden sm:max-w-lg"
        drawerBodyClassName="overflow-hidden"
        drawerClassName="[--drawer-content-height:min(38rem,80dvh)]"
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
            <TabsTrigger value="alerts">รายการล่าสุด</TabsTrigger>
            <TabsTrigger value="settings">ตั้งค่า</TabsTrigger>
          </TabsList>
          <TabsContent className="min-h-0" value="settings">
            <ScrollArea className="-mx-3 h-full">
              <div className="flex flex-col gap-5 px-3 py-1.5">
                <Card size="sm">
                  <CardContent className="flex flex-col gap-3">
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
                          testing ||
                          !permission ||
                          (!device &&
                            (permission === "denied" ||
                              permission === "unsupported" ||
                              (!!publicKey && (!registration || workerError))))
                        }
                        id="arsenic-alert-device"
                        onCheckedChange={(checked) => {
                          setTestResult(undefined);
                          if (checked) void enableDevice();
                          else update({ device: false });
                        }}
                      />
                    </Field>
                    {publicKey &&
                      (pushStatus === "subscribe-error" ||
                        pushStatus === "sync-error") &&
                      permission !== "denied" &&
                      permission !== "unsupported" &&
                      !workerError && (
                        <Button
                          className="self-start"
                          disabled={requesting || testing}
                          onClick={() => {
                            if (pushStatus === "sync-error")
                              setRefresh((value) => value + 1);
                            else void enableDevice();
                          }}
                          size="sm"
                          variant="outline"
                        >
                          <IconRefresh data-icon="inline-start" />
                          เชื่อมต่อใหม่
                        </Button>
                      )}
                    <div className="flex flex-col gap-1.5">
                      <Button
                        className="self-start"
                        disabled={
                          !pushActive ||
                          !followed.length ||
                          requesting ||
                          testing
                        }
                        onClick={() => void sendTestNotification()}
                        size="sm"
                        variant="outline"
                      >
                        {testing ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <IconBell data-icon="inline-start" />
                        )}
                        {testing ? "กำลังส่ง…" : "ส่งแจ้งเตือนทดสอบ"}
                      </Button>
                      <p className="text-muted-foreground text-xs">
                        {followed.length
                          ? "ใช้ข่าวหรือผลตรวจล่าสุดจากจังหวัดที่ติดตาม"
                          : "เลือกจังหวัดด้านล่างเพื่อส่งทดสอบ"}
                      </p>
                      {testResult && (
                        <Alert
                          role="status"
                          variant={testResult.error ? "destructive" : "default"}
                        >
                          <AlertDescription>
                            {testResult.message}
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  </CardContent>
                </Card>
                <section
                  aria-labelledby="alert-provinces-title"
                  className="flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-medium" id="alert-provinces-title">
                      จังหวัดที่ติดตาม
                    </h3>
                    <Badge aria-live="polite" variant="secondary">
                      {followed.length} จังหวัด
                    </Badge>
                  </div>
                  <Field>
                    <FieldLabel
                      className="sr-only"
                      htmlFor="alert-province-search"
                    >
                      ค้นหาจังหวัด
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupAddon>
                        <IconSearch />
                      </InputGroupAddon>
                      <InputGroupInput
                        id="alert-province-search"
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="ค้นหาจังหวัด"
                        type="search"
                        value={search}
                      />
                    </InputGroup>
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    {location.status === "found" && locationName ? (
                      <>
                        <p className="text-muted-foreground">{locationName}</p>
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
                    <FieldGroup className="grid grid-cols-2 gap-x-3 gap-y-0">
                      {provinceMatches.map(({ code, name }) => (
                        <Field key={code} orientation="horizontal">
                          <Checkbox
                            checked={followed.includes(code)}
                            id={`alert-province-${code}`}
                            onCheckedChange={() => toggle(code)}
                          />
                          <FieldLabel
                            className="min-h-10 py-1"
                            htmlFor={`alert-province-${code}`}
                          >
                            {name}
                          </FieldLabel>
                        </Field>
                      ))}
                    </FieldGroup>
                  ) : (
                    <Empty className="border">
                      <EmptyHeader>
                        <EmptyDescription>ไม่พบจังหวัดที่ค้นหา</EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  )}
                </section>
              </div>
            </ScrollArea>
          </TabsContent>
          <TabsContent className="min-h-0" value="alerts">
            <ScrollArea className="-mx-3 h-full">
              <div className="flex flex-col gap-3 px-3 py-1.5">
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
                            onClick={() => setTab("settings")}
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
const mascotIcon = "/nuujang-icon.png";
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
    </Avatar>
  );
}

function ChatWelcome({ onAsk }: { onAsk: (question: string) => void }) {
  return (
    <Empty className="p-0">
      <EmptyHeader>
        <EmptyMedia className="size-32 sm:size-42">
          <Image
            alt=""
            className="h-auto w-full"
            height={1316}
            src="/nuujang-cute.png"
            width={1195}
          />
        </EmptyMedia>
        <div className="flex flex-col gap-1.5">
          <EmptyTitle className="text-xl sm:text-2xl">
            วันนี้ให้หนูจังช่วยคุณอย่างไรดีคะ?
          </EmptyTitle>
        </div>
      </EmptyHeader>
      <EmptyContent className="grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map(({ text, icon: Icon }) => (
          <Button
            className="h-auto min-h-12 w-full justify-start gap-2.5 whitespace-normal py-3 text-left"
            key={text}
            onClick={() => onAsk(text)}
            size="lg"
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
          <RainbowButton aria-label="คุยกับหนูจัง AI" size="sm" type="button" />
        }
      >
        <Image alt="" height={16} src={mascotIcon} width={16} />
        <span className="max-md:hidden">คุยกับหนูจัง</span> AI
      </ResponsiveDialogTrigger>

      <ResponsiveDialogContent
        className="max-h-[calc(100dvh-3rem)] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-2xl"
        drawerBodyClassName="gap-0 px-0 pb-0"
        drawerClassName="h-[min(46rem,calc(100dvh-2rem))]"
      >
        <ResponsiveDialogHeader className="shrink-0">
          <ResponsiveDialogTitle ref={chatTitle} tabIndex={-1}>
            คุยกับหนูจัง AI
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription>
            ผู้ช่วยตอบคําถามเกี่ยวกับสารหนูและวิธีรับมือ
          </ResponsiveDialogDescription>
          {/* {latest && (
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
              แชทใหม่
            </Button>
          )} */}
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
                      <MessageContent>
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

        <ResponsiveDialogFooter className="w-full shrink-0 sm:justify-center">
          <form
            className="grid w-full gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <Field>
              <InputGroup>
                <InputGroupTextarea
                  className="field-sizing-content flex max-h-28 min-h-12 w-full resize-none rounded-md bg-transparent px-3 py-2.5 text-base outline-none transition-[color,box-shadow] md:text-sm"
                  maxLength={maxQuestionLength}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key !== "Enter" ||
                      event.shiftKey ||
                      event.nativeEvent.isComposing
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
                <InputGroupAddon align="block-end">
                  {pending ? (
                    <InputGroupButton
                      aria-label="หยุดค้นหา"
                      className="ml-auto"
                      onClick={() => {
                        stop();
                        input.current?.focus();
                      }}
                      size="icon-sm"
                      type="button"
                      variant="default"
                    >
                      <IconSquareFilled />
                    </InputGroupButton>
                  ) : (
                    <InputGroupButton
                      aria-label="ส่งคำถาม"
                      className="ml-auto"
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
            <p className="mt-2 text-center text-muted-foreground text-xs">
              หนูจังไม่สามารถพยากรณ์ล่วงหน้า และอาจเกิดข้อผิดพลาดได้
            </p>
          </form>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
