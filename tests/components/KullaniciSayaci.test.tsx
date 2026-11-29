/**
 * KullaniciSayaci.test.tsx
 * Canlı Kullanıcı / Hesaplama Sayacı Birim Testleri
 */

import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import KullaniciSayaci, { formatSayacDegeri } from "@/components/KullaniciSayaci";
import HesaplamaSayaci from "@/components/HesaplamaSayaci";
import Hero from "@/components/Hero";

describe("formatSayacDegeri", () => {
  it("1000'den küçük sayıları doğrudan dönmeli", () => {
    expect(formatSayacDegeri(950)).toBe("950");
  });

  it("1000 ve üzeri sayıları K formatına çevirmeli", () => {
    expect(formatSayacDegeri(14800)).toBe("14.8K");
    expect(formatSayacDegeri(25000)).toBe("25K");
    expect(formatSayacDegeri(1250)).toBe("1.3K");
  });
});

describe("KullaniciSayaci ve HesaplamaSayaci Bileşenleri", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("başlangıçta '---' animasyonlu durumunu göstermeli ve başarılı API yanıtında formatlı değeri basmalı", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({ toplam: 14800 }),
    } as Response);

    render(<KullaniciSayaci />);

    expect(screen.getByText("---")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("14.8K")).toBeInTheDocument();
    });
  });

  it("API hatası oluştuğunda KullaniciSayaci ve HesaplamaSayaci null dönerek gizlenmeli", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Ağ hatası"));

    const { container: sayacContainer } = render(<KullaniciSayaci />);
    await waitFor(() => {
      expect(sayacContainer.firstChild).toBeNull();
    });

    const { container: kartContainer } = render(<HesaplamaSayaci />);
    await waitFor(() => {
      expect(kartContainer.firstChild).toBeNull();
    });
  });

  it("Hero bileşeninde hesaplama sayısı kartı içinde HesaplamaSayaci render edilmeli", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({ toplam: 14800 }),
    } as Response);

    render(<Hero />);

    expect(screen.getByText(/Hesaplama Sayısı/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("14.8K")).toBeInTheDocument();
    });
  });
});
