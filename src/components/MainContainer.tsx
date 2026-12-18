"use client";

import React from "react";
import { usePathname } from "next/navigation";

/**
 * MainContainer — İlan detay sayfalarında geniş (max-w-7xl), diğer sayfalarda
 * mevcut okuma genişliğini (max-w-4xl) koruyan ana sarmalayıcı.
 */
export function MainContainer({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isWide = pathname?.startsWith("/kamu/ilan");
  const widthClass = isWide ? "max-w-7xl" : "max-w-4xl";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={`flex-1 ${widthClass} w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 focus:outline-none overflow-x-hidden`}
    >
      {children}
    </main>
  );
}
