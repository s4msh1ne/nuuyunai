import type { Metadata } from "next";
import { Figtree, Geist_Mono, IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";
import AppSidebar from "@/components/app-sidebar";
import { ArsenicAlertsProvider } from "@/components/dialogs";
import { MapPresetProvider } from "@/components/map-presets";
import { ProvinceMapNavigationProvider } from "@/components/province-map-navigation";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const ibm = IBM_Plex_Sans_Thai({
  weight: ["100", "200", "300", "400", "500", "600", "700"],
  subsets: ["thai"],
  variable: "--font-ibm",
});
const figtree = Figtree({ subsets: ["latin"], variable: "--font-sans" });
const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "NuuYuNai",
  description: "สำรวจข่าวและผลตรวจสารหนูในแหล่งน้ำจากแผนที่ประเทศไทยทั้ง 77 จังหวัด",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      className={cn(
        "overscroll-none",
        fontMono.variable,
        figtree.variable,
        ibm.variable,
      )}
      lang="th"
    >
      <body className="flex h-dvh flex-col overflow-hidden max-md:relative">
        <SidebarProvider
          className="min-h-0 flex-1"
          style={
            {
              "--sidebar-width": "calc(var(--spacing) * 72)",
              "--header-height": "calc(var(--spacing) * 12)",
            } as React.CSSProperties
          }
        >
          <ProvinceMapNavigationProvider>
            <ArsenicAlertsProvider>
              <AppSidebar />
              <SidebarInset className="min-h-0 min-w-0 overflow-hidden">
                <MapPresetProvider>
                  <SiteHeader />
                  {children}
                </MapPresetProvider>
              </SidebarInset>
            </ArsenicAlertsProvider>
          </ProvinceMapNavigationProvider>
        </SidebarProvider>
      </body>
    </html>
  );
}
