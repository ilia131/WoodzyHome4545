import type { ReactNode } from "react";
import { Icon } from "@/shared/ui/icon";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return <div className="auth-screen max-w-[1360px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg sm:py-section">
    <section className="max-w-md mx-auto w-full bg-light-surface-container-lowest border border-warm-taupe rounded-md p-gutter-md sm:p-gutter-xl flex flex-col gap-gutter-md">
      <div className="flex items-center gap-gutter-sm">
        <span className="w-11 h-11 rounded-full bg-sand-cream text-walnut-brand flex items-center justify-center shrink-0"><Icon name="person" className="text-title-lg"/></span>
        <div><h1 className="font-headline text-headline-sm sm:text-headline-md">{title}</h1>{subtitle && <p className="font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>}</div>
      </div>
      {children}
    </section>
  </div>;
}
