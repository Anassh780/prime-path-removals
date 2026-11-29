"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { BookingBubble } from "@/components/layout/booking-bubble";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin") ?? false;

  if (isAdmin) {
    return (
      <main id="main" tabIndex={-1} className="min-h-screen focus:outline-none">
        {children}
      </main>
    );
  }

  return (
    <>
      <SiteHeader />

      <main id="main" tabIndex={-1} className="min-h-[60vh] focus:outline-none">
        {children}
      </main>

      <SiteFooter />

      <BookingBubble />
    </>
  );
}
