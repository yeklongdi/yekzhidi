"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client-api";

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  status: string;
  companyName: string;
  contactName: string;
  phone: string;
  priceTier: string;
  habitTags: string;
  preferredBrands: string;
  habitNotes: string;
}

export interface SiteConfig {
  companyName: string;
  whatsappNumber: string;
  priceVisibility: string;
  allowSelfRegister: boolean;
  canSeePrice: boolean;
}

export interface ProductItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  subCategory: string;
  brand: string;
  standard: string;
  material: string;
  sizeSpec: string;
  finish: string;
  roughInSpec: string;
  requiredAccessories: string;
  packing: string;
  unitPriceRm: number | null;
  priceUnit: string;
  stockStatus: string;
  description: string;
  imagePath: string | null;
  priceVisible?: boolean;
}

export interface CartItem {
  productId?: string;
  sku: string;
  name: string;
  sizeSpec: string;
  packing: string;
  unitPriceRm: number | null;
  quantity: number;
}

interface AppShellContextValue {
  user: AuthUser | null;
  siteConfig: SiteConfig | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  drawerTab: "QUOTE" | "QUESTION";
  setDrawerTab: (tab: "QUOTE" | "QUESTION") => void;
  questionDraft: { topic: string; detail: string } | null;
  setQuestionDraft: (draft: { topic: string; detail: string } | null) => void;
  openHumanQuestionDrawer: (draft?: { topic: string; detail: string }) => void;
  cartToast: string | null;
  dismissCartToast: () => void;
  addToCart: (p: ProductItem, qty?: number) => void;
  updateCartQty: (sku: string, qty: number) => void;
  removeFromCart: (sku: string) => void;
  clearCart: () => void;
}

const AppShellContext = createContext<AppShellContextValue | undefined>(undefined);

const CART_STORAGE_KEY = "nagapipe_quote_cart_v1";

export function AppShellProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"QUOTE" | "QUESTION">("QUOTE");
  const [questionDraft, setQuestionDraft] = useState<{
    topic: string;
    detail: string;
  } | null>(null);
  const [cartToast, setCartToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiFetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setSiteConfig(data.siteConfig ?? null);
      }
    } catch {
      // ignore
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore
    }
  }, [refreshAuth]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const logout = useCallback(async () => {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    await refreshAuth();
  }, [refreshAuth]);

  const dismissCartToast = useCallback(() => {
    setCartToast(null);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const addToCart = useCallback((p: ProductItem, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.sku === p.sku);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return next;
      }
      return [
        ...prev,
        {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          sizeSpec: p.sizeSpec,
          packing: p.packing,
          unitPriceRm: p.priceVisible ? p.unitPriceRm : null,
          quantity: qty,
        },
      ];
    });
    setCartToast(`已加入询价清单：${p.sku}`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setCartToast(null), 2600);
  }, []);

  const updateCartQty = useCallback((sku: string, qty: number) => {
    setCart((prev) =>
      qty <= 0
        ? prev.filter((i) => i.sku !== sku)
        : prev.map((i) => (i.sku === sku ? { ...i, quantity: qty } : i)),
    );
  }, []);

  const removeFromCart = useCallback((sku: string) => {
    setCart((prev) => prev.filter((i) => i.sku !== sku));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const openHumanQuestionDrawer = useCallback(
    (draft?: { topic: string; detail: string }) => {
      if (draft) setQuestionDraft(draft);
      setDrawerTab("QUESTION");
      setCartOpen(true);
    },
    [],
  );

  return (
    <AppShellContext.Provider
      value={{
        user,
        siteConfig,
        authLoading,
        refreshAuth,
        logout,
        cart,
        cartOpen,
        setCartOpen,
        drawerTab,
        setDrawerTab,
        questionDraft,
        setQuestionDraft,
        openHumanQuestionDrawer,
        cartToast,
        dismissCartToast,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </AppShellContext.Provider>
  );
}

export function useAppShell() {
  const ctx = useContext(AppShellContext);
  if (!ctx) throw new Error("useAppShell must be used inside AppShellProvider");
  return ctx;
}
