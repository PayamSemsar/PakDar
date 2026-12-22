"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { SessionUser } from "./roles";

type AuthValue = {
  user: SessionUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

// نشانه باز بودن پنجره. با بستن پنجره پاک می‌شود، ولی رفرش آن را نگه می‌دارد.
const OPEN_KEY = "pakdar.window-open";

function windowIsOpen(): boolean {
  try {
    return window.sessionStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return true;
  }
}

function markWindowOpen(open: boolean) {
  try {
    if (open) window.sessionStorage.setItem(OPEN_KEY, "1");
    else window.sessionStorage.removeItem(OPEN_KEY);
  } catch {
    /* حافظه نشست در دسترس نیست */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const alreadyOpen = windowIsOpen();
    markWindowOpen(true);
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { user: SessionUser | null }) => {
        // کوکی نشست از اجرای قبلی مانده، ولی این پنجره تازه باز شده است.
        if (d.user && !alreadyOpen) {
          void fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
          setUser(null);
          return;
        }
        setUser(d.user);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = (await res.json().catch(() => ({}))) as { user?: SessionUser; error?: string };
    if (!res.ok || !data.user) throw new Error(data.error || "ورود انجام نشد.");
    markWindowOpen(true);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    markWindowOpen(false);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
