import "@fontsource-variable/vazirmatn";
import "@/app/globals.css";
import { AppProvider } from "@/state/provider";
import type { ReactNode } from "react";

export const metadata = { title: "مدیریت وودزی هوم", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fa" dir="rtl"><body><AppProvider admin>
    <header className="bg-walnut-brand text-light-on-primary"><div className="container py-3 font-title text-title-md">مدیریت وودزی هوم</div></header>
    <main id="content">{children}</main>
  </AppProvider></body></html>;
}
