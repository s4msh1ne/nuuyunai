import type { Metadata } from "next";
import { Figtree, Geist_Mono, IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";
import { IconInnerShadowTop } from "@tabler/icons-react";
import Link from "next/link";
import AppSidebar from "@/components/app-sidebar";
import { ProvinceMapNavigationProvider } from "@/components/province-map-navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar";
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
  title: "แผนที่สารหนูในแหล่งน้ำ | HERENUU",
  description: "สำรวจข่าวและผลตรวจสารหนูในแหล่งน้ำจากแผนที่ประเทศไทยทั้ง 77 จังหวัด",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      className={cn(fontMono.variable, figtree.variable, ibm.variable)}
      lang="th"
    >
      <body className="flex min-h-full flex-col">
        <SidebarProvider
          style={
            {
              "--sidebar-width": "calc(var(--spacing) * 72)",
              "--header-height": "calc(var(--spacing) * 12)",
            } as React.CSSProperties
          }
        >
          <ProvinceMapNavigationProvider>
            <AppSidebar />
            <SidebarInset>{children}</SidebarInset>
          </ProvinceMapNavigationProvider>
        </SidebarProvider>
      </body>
    </html>
  );
}
