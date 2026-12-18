"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export interface VisitState {
  total: number | null;
  available: boolean;
}

declare global {
  interface Window {
    __hakkimnedirVisitState?: VisitState;
  }
}

/**
 * VisitTracker — Her sayfa açılışında, F5 yenilemesinde ve rota değişiminde
 * POST /api/visit çağrısı yapar; React Strict Mode çift tetiklemesini useRef ile önler.
 */
export default function VisitTracker() {
  const pathname = usePathname();
  const lastTrackedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = pathname || "/";
    if (lastTrackedRef.current === key) return;
    lastTrackedRef.current = key;

    fetch("/api/visit", {
      method: "POST",
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : { total: null, available: false }))
      .then((data: { total?: number | null; available?: boolean }) => {
        const state: VisitState = {
          total: typeof data?.total === "number" ? data.total : null,
          available: Boolean(data?.available),
        };
        window.__hakkimnedirVisitState = state;
        window.dispatchEvent(new CustomEvent("hakkimnedir:visit-updated", { detail: state }));
      })
      .catch(() => {
        const state: VisitState = { total: null, available: false };
        window.__hakkimnedirVisitState = state;
        window.dispatchEvent(new CustomEvent("hakkimnedir:visit-updated", { detail: state }));
      });
  }, [pathname]);

  return null;
}
