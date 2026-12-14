import type { Viewport } from "next";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { AppProvider } from "@/state/provider";
import { Footer, Header, PromoBar } from "@/components/storefront";
import { BottomNav } from "@/components/layout/navigation";

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#7A5B46" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body id="top">
        <AppProvider>
          <a className="skip-link" href="#content">
            رفتن به محتوای اصلی
          </a>
          <PromoBar/>
          <Header/>
          <div className="pb-20 lg:pb-0">
            <main id="content">{children}</main>
            <Footer/>
          </div>
          <BottomNav/>
        </AppProvider>
      </body>
    </html>
  );
}
