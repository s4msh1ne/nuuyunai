"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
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
  locateProvince(): void;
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
  const navigation = useMemo(
    () => ({
      request,
      location,
      focusProvince(code: string, showDetails?: boolean) {
        setRequest({ code, showDetails });
      },
      locateProvince() {
        function fail(message: string) {
          setLocation({ status: "error", message });
        }

        if (location.status === "loading") return;
        if (!window.isSecureContext) {
          fail("กรุณาเปิดเว็บผ่าน HTTPS เพื่อใช้ตำแหน่ง");
          return;
        }
        if (!navigator.geolocation) {
          fail("เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง");
          return;
        }

        setLocation({ status: "loading" });
        navigator.geolocation.getCurrentPosition(
          async ({ coords }) => {
            try {
              const code = await getProvinceCodeAtLocation(coords);
              if (code) {
                setLocation({ status: "found", code });
                setRequest({ code });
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
      },
    }),
    [location, request],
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
