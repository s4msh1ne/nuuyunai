"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getProvinceCodeAtLocation } from "@/lib/province-at-location";

type ProvinceFocusRequest = { code: string; showDetails?: boolean };
type ProvinceLocation =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "found"; code: string };

const ProvinceMapNavigation = createContext<{
  request: ProvinceFocusRequest | null;
  location: ProvinceLocation;
  focusProvince(code: string, showDetails?: boolean): void;
  locateProvince(options?: { focus?: boolean }): void;
} | null>(null);

export function ProvinceMapNavigationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [request, setRequest] = useState<ProvinceFocusRequest | null>(null);
  const [location, setLocation] = useState<ProvinceLocation>({
    status: "idle",
  });
  const loading = useRef(false);
  const locate = useCallback((options: { focus?: boolean }, silent = false) => {
    function fail(message: string) {
      loading.current = false;
      setLocation(silent ? { status: "idle" } : { status: "error", message });
    }

    if (loading.current) return;
    if (!window.isSecureContext) {
      fail("กรุณาเปิดเว็บผ่าน HTTPS เพื่อใช้ตำแหน่ง");
      return;
    }
    if (!navigator.geolocation) {
      fail("เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง");
      return;
    }

    loading.current = true;
    setLocation({ status: "loading" });
    try {
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          try {
            const code = await getProvinceCodeAtLocation(coords);
            loading.current = false;
            if (code) {
              setLocation({ status: "found", code });
              if (options.focus !== false) setRequest({ code });
            } else {
              fail("ไม่พบจังหวัดในประเทศไทยจากตำแหน่งนี้");
            }
          } catch {
            fail("โหลดข้อมูลขอบเขตจังหวัดไม่สำเร็จ กรุณาลองอีกครั้ง");
          }
        },
        (error) => {
          fail(
            error.code === error.PERMISSION_DENIED
              ? "กรุณาอนุญาตให้เว็บไซต์เข้าถึงตำแหน่งในเบราว์เซอร์"
              : "ระบุตำแหน่งไม่ได้ กรุณาลองอีกครั้ง",
          );
        },
        { timeout: 10_000 },
      );
    } catch {
      fail("ระบุตำแหน่งไม่ได้ กรุณาลองอีกครั้ง");
    }
  }, []);
  const locateProvince = useCallback(
    (options: { focus?: boolean } = {}) => locate(options),
    [locate],
  );
  useEffect(() => {
    let mounted = true;
    if (!window.isSecureContext || !navigator.permissions?.query) return;
    void navigator.permissions
      .query({ name: "geolocation" })
      .then((permission) => {
        if (mounted && permission.state === "granted")
          locate({ focus: false }, true);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [locate]);
  const navigation = useMemo(
    () => ({
      request,
      location,
      focusProvince(code: string, showDetails?: boolean) {
        setRequest({ code, showDetails });
      },
      locateProvince,
    }),
    [location, locateProvince, request],
  );

  return (
    <ProvinceMapNavigation.Provider value={navigation}>
      {children}
    </ProvinceMapNavigation.Provider>
  );
}

export function useProvinceMapNavigation() {
  const navigation = useContext(ProvinceMapNavigation);
  if (!navigation)
    throw new Error("Province map navigation requires its provider.");
  return navigation;
}
