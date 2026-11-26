"use client";

import {
  IconArrowUpRight,
  IconBell,
  IconBellPlus,
  IconBellRinging,
  IconInfoCircle,
  IconMapPin,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useProvinceMapNavigation } from "@/components/province-map-navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type ArsenicAlert,
  alertLevelLabels,
  alertNotification,
} from "@/lib/arsenic-alert-types";
import provinces from "@/lib/thailand-provinces.json";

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
type Preferences = typeof emptyPreferences;
type Feed = { alerts: ArsenicAlert[]; publicKey: string | null; scope: string };

function readPreferences(): Preferences {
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

async function worker() {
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

async function syncPush(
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
  preferences: Preferences;
  update(patch: Partial<Preferences>): void;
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

  function update(patch: Partial<Preferences>) {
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

function useFollows() {
  const context = useContext(FollowContext);
  if (!context) throw new Error("Province tracking requires its provider");
  return context;
}

export function FollowProvinceButton({ code }: { code: string }) {
  const { preferences, toggle } = useFollows();
  const following = preferences.followed.includes(code);
  return (
    <Button
      aria-pressed={following}
      onClick={() => toggle(code)}
      size="sm"
      variant="outline"
    >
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
        <div className="flex flex-wrap items-center gap-2">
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
        <p className="font-medium">ค่าที่รายงาน {alert.amount}</p>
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

export function ArsenicAlerts() {
  const { preferences, update, toggle } = useFollows();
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
    } else if (!readPreferences().welcomed) {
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
    void worker()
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
        if (current) await syncPush(registration, followed, device);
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
          const registration = await worker();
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
  const provinceMatches = provinceOptions
    .filter(({ name }) => name.includes(search.trim()))
    .sort(
      (a, b) =>
        Number(preferences.followed.includes(b.code)) -
        Number(preferences.followed.includes(a.code)),
    );
  const deviceMessage =
    permission === "unsupported"
      ? "อุปกรณ์นี้ยังใช้การแจ้งเตือนผ่านเบราว์เซอร์ไม่ได้ แต่ติดตามจังหวัดในเว็บได้"
      : permission === "denied"
        ? "เบราว์เซอร์ปิดการแจ้งเตือนอยู่ เปลี่ยนได้ที่การตั้งค่าของเว็บไซต์"
        : workerError
          ? "การแจ้งเตือนบนอุปกรณ์ใช้ไม่ได้ ลองเปิดเว็บไซต์ใหม่"
          : pushStatus === "error"
            ? "เชื่อมต่อการแจ้งเตือนบนอุปกรณ์ไม่ได้ ลองเปิดใช้งานอีกครั้ง"
            : device && publicKey && pushStatus === "syncing"
              ? "กำลังบันทึกการแจ้งเตือนบนอุปกรณ์…"
              : publicKey
                ? "รับแจ้งเตือนจากจังหวัดที่ติดตามได้แม้ปิดเว็บ"
                : "รับแจ้งเตือนจากจังหวัดที่ติดตามเมื่อเปิดเว็บ";

  return (
    <Dialog onOpenChange={changeOpen} open={open}>
      <DialogTrigger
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
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[calc(100dvh-1rem)] flex-col gap-4 overflow-hidden sm:max-w-lg"
        showCloseButton={false}
      >
        <DialogHeader className="shrink-0 flex-row items-start justify-between">
          <div className="flex flex-col gap-1.5">
            <DialogTitle>การแจ้งเตือนสารหนู</DialogTitle>
            <DialogDescription>
              ติดตามข่าวและผลตรวจสารหนูตามจังหวัดที่คุณสนใจ
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                aria-label="ปิดการแจ้งเตือน"
                size="icon-sm"
                variant="ghost"
              />
            }
          >
            <IconX />
          </DialogClose>
        </DialogHeader>
        <Tabs
          className="min-h-0 flex-1 gap-3"
          onValueChange={setTab}
          value={tab}
        >
          <TabsList className="w-full shrink-0">
            <TabsTrigger value="provinces">จังหวัดและการอนุญาต</TabsTrigger>
            <TabsTrigger value="alerts">รายการแจ้งเตือน</TabsTrigger>
          </TabsList>
          <TabsContent className="min-h-0" value="provinces">
            <ScrollArea className="h-[min(29rem,calc(100dvh-15rem))] min-h-28">
              <div className="flex flex-col gap-4 pe-2">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={
                        requesting ||
                        (!device &&
                          (permission === "denied" ||
                            permission === "unsupported" ||
                            (!!publicKey && (!registration || workerError))))
                      }
                      onClick={() =>
                        device ? update({ device: false }) : void enableDevice()
                      }
                      size="sm"
                      variant="outline"
                    >
                      {requesting ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <IconBell data-icon="inline-start" />
                      )}
                      {device ? "ปิดแจ้งเตือนบนอุปกรณ์" : "อนุญาตการแจ้งเตือน"}
                    </Button>
                    {device &&
                      pushStatus === "error" &&
                      permission === "granted" &&
                      !workerError && (
                        <Button
                          onClick={() => void enableDevice()}
                          size="sm"
                          variant="secondary"
                        >
                          ลองเชื่อมต่อใหม่
                        </Button>
                      )}
                    <Button
                      disabled={location.status === "loading"}
                      onClick={() => locateProvince()}
                      size="sm"
                      variant="outline"
                    >
                      <IconMapPin data-icon="inline-start" /> อนุญาตตำแหน่ง
                    </Button>
                  </div>
                  <p
                    aria-live="polite"
                    className="text-muted-foreground text-xs"
                  >
                    {deviceMessage}
                  </p>
                  <p
                    aria-live="polite"
                    className="text-muted-foreground text-xs"
                  >
                    {location.status === "error"
                      ? location.message
                      : location.status === "loading"
                        ? "กำลังค้นหาจังหวัด…"
                        : locationName
                          ? `จังหวัดจากตำแหน่งของคุณคือ ${locationName}`
                          : "ใช้ตำแหน่งเพื่อแนะนำจังหวัด คุณเลือกจังหวัดเองได้"}
                  </p>
                  {locationName && location.status === "found" && (
                    <div>
                      <FollowProvinceButton code={location.code} />
                    </div>
                  )}
                </div>
                <Field>
                  <FieldLabel htmlFor="alert-province-search">
                    ค้นหาจังหวัด
                  </FieldLabel>
                  <InputGroup>
                    <InputGroupAddon>
                      <IconSearch />
                    </InputGroupAddon>
                    <InputGroupInput
                      id="alert-province-search"
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="เช่น เชียงราย"
                      value={search}
                    />
                  </InputGroup>
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  {provinceMatches.map(({ code, name }) => (
                    <Field key={code} orientation="horizontal">
                      <Checkbox
                        checked={preferences.followed.includes(code)}
                        id={`alert-province-${code}`}
                        onCheckedChange={() => toggle(code)}
                      />
                      <FieldLabel htmlFor={`alert-province-${code}`}>
                        {name}
                      </FieldLabel>
                    </Field>
                  ))}
                </div>
                {!provinceMatches.length && (
                  <p className="text-muted-foreground text-sm">
                    ไม่พบจังหวัดที่ค้นหา
                  </p>
                )}
              </div>
            </ScrollArea>
          </TabsContent>
          <TabsContent className="min-h-0" value="alerts">
            <ScrollArea className="h-[min(29rem,calc(100dvh-15rem))] min-h-28">
              <div className="flex flex-col gap-3 pe-2">
                {feed?.scope !== followedKey && !feedError && (
                  <output className="flex items-center gap-2">
                    <Spinner /> กำลังโหลดรายการ
                  </output>
                )}
                {feedError && (
                  <Alert variant="destructive">
                    <IconInfoCircle />
                    <AlertDescription>
                      โหลดรายการล่าสุดไม่ได้ ระบบจะลองใหม่อัตโนมัติ
                    </AlertDescription>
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
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <IconBell />
                        </EmptyMedia>
                        <EmptyTitle>
                          {preferences.followed.length
                            ? "ยังไม่มีข่าวหรือผลตรวจ"
                            : "ยังไม่ได้ติดตามจังหวัด"}
                        </EmptyTitle>
                        <EmptyDescription>
                          {preferences.followed.length
                            ? "รายการของจังหวัดที่ติดตามจะแสดงที่นี่เมื่อมีข้อมูล"
                            : "เลือกจังหวัดเพื่อดูข่าวและผลตรวจในพื้นที่"}
                        </EmptyDescription>
                      </EmptyHeader>
                      <Button
                        onClick={() => setTab("provinces")}
                        size="sm"
                        variant="outline"
                      >
                        เลือกจังหวัด
                      </Button>
                    </Empty>
                  )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
        <DialogFooter className="shrink-0">
          <DialogClose
            render={
              <Button
                variant={preferences.followed.length ? "default" : "outline"}
              />
            }
          >
            {preferences.followed.length
              ? `เสร็จสิ้น · ติดตาม ${preferences.followed.length} จังหวัด`
              : "ข้ามไปก่อน"}
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
