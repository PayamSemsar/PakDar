"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { CollectionKey, DB } from "./types";
import { emptyDB } from "./initial-data";
import { applyOp, applyOps, isValidOp, type DataOp } from "./ops";
import { useAuth } from "./auth";

/** تغییرهای ذخیره‌نشده با شناسه کاربر در حافظه مرورگر نگه داشته می‌شوند. */
const STORAGE_PREFIX = "pakdar.pending.";

export type SyncState = "saved" | "saving" | "offline" | "denied";

type DataContextValue = {
  db: DB;
  ready: boolean;
  sync: SyncState;
  notice: string | null;
  add: <K extends CollectionKey>(key: K, item: DB[K][number]) => void;
  patch: <K extends CollectionKey>(key: K, id: string, changes: Partial<DB[K][number]>) => void;
  remove: (key: CollectionKey, id: string) => void;
  setSettings: (changes: Partial<DB["settings"]>) => void;
  replaceAll: (next: DB) => void;
  refresh: () => void;
};

const DataContext = createContext<DataContextValue | null>(null);

type Remote = { version: number; db: DB };

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = user ? STORAGE_PREFIX + user.id : null;

  const [db, setDb] = useState<DB>(() => emptyDB());
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncState>("saved");
  const [notice, setNotice] = useState<string | null>(null);

  const dbRef = useRef(db);
  const versionRef = useRef(0);
  // تغییرهایی که هنوز روی سرور ثبت نشده‌اند
  const pendingRef = useRef<DataOp[]>([]);
  const sendingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apply = useCallback((next: DB, version?: number) => {
    dbRef.current = next;
    setDb(next);
    if (version !== undefined) versionRef.current = version;
  }, []);

  /** صف تغییرها را در حافظه مرورگر ذخیره یا پاک می‌کند. */
  const persist = useCallback(() => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      if (pendingRef.current.length) {
        window.localStorage.setItem(storageKey, JSON.stringify(pendingRef.current));
      } else {
        window.localStorage.removeItem(storageKey);
      }
    } catch {
      /* حافظه مرورگر پر یا غیرفعال است */
    }
  }, [storageKey]);

  const load = useCallback(
    async (silent = false) => {
      try {
        const res = await fetch("/api/db", { cache: "no-store" });
        if (!res.ok) throw new Error("offline");
        const data = (await res.json()) as Remote;
        // تغییرهای ذخیره‌نشده این کامپیوتر روی داده سرور نگه داشته می‌شوند
        const merged = applyOps(data.db, pendingRef.current);
        apply(merged, data.version);
        setSync(pendingRef.current.length ? "saving" : "saved");
      } catch {
        setSync(pendingRef.current.length ? "offline" : "saved");
      } finally {
        if (!silent) setReady(true);
      }
    },
    [apply]
  );

  const flushRef = useRef<() => void>(() => {});

  const schedule = useCallback((delay = 400) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void flushRef.current();
    }, delay);
  }, []);

  const flush = useCallback(async () => {
    if (sendingRef.current || pendingRef.current.length === 0) return;
    sendingRef.current = true;
    const batch = pendingRef.current.slice();
    try {
      const res = await fetch("/api/db", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ops: batch, version: versionRef.current }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        db?: DB;
        version?: number;
        error?: string;
      };
      if (res.ok) {
        // فقط همان دسته ارسال‌شده حذف می‌شود؛ تغییرهای تازه در صف می‌مانند
        pendingRef.current = pendingRef.current.slice(batch.length);
        persist();
        const base = data.db ?? dbRef.current;
        apply(applyOps(base, pendingRef.current), data.version ?? versionRef.current);
        setSync(pendingRef.current.length ? "saving" : "saved");
        return;
      }
      // ۴۰۳ نقش اجازه ندارد، ۴۰۹ داده تازه‌تر است: دسته کنار گذاشته و پیام نشان داده می‌شود
      pendingRef.current = pendingRef.current.slice(batch.length);
      persist();
      if (data.db) {
        apply(applyOps(data.db, pendingRef.current), data.version);
      } else {
        await load(true);
      }
      if (res.status === 401) {
        setSync("offline");
        setNotice("نشست شما تمام شده است. یک بار خارج و دوباره وارد شوید.");
      } else {
        setSync("denied");
        setNotice(data.error ?? "این تغییر ذخیره نشد.");
      }
    } catch {
      // شبکه قطع است؛ تغییرها در صف می‌مانند و دوباره فرستاده می‌شوند
      setSync("offline");
    } finally {
      sendingRef.current = false;
      if (pendingRef.current.length) schedule(2500);
    }
  }, [apply, load, persist, schedule]);

  useEffect(() => {
    flushRef.current = () => void flush();
  }, [flush]);

  const commit = useCallback(
    (op: DataOp) => {
      apply(applyOp(dbRef.current, op));
      pendingRef.current.push(op);
      persist();
      setSync("saving");
      schedule();
    },
    [apply, persist, schedule]
  );

  // هنگام باز کردن برنامه: تغییرهای ذخیره‌نشده قبلی برگردانده و ارسال می‌شوند
  useEffect(() => {
    let restored: DataOp[] = [];
    if (storageKey && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(storageKey);
        const parsed = raw ? (JSON.parse(raw) as unknown) : null;
        if (Array.isArray(parsed)) restored = parsed.filter(isValidOp);
      } catch {
        restored = [];
      }
    }
    if (restored.length) {
      pendingRef.current = restored;
      apply(applyOps(dbRef.current, restored));
      setSync("saving");
      setNotice("تغییرهای ذخیره‌نشده قبلی پیدا شد و در حال ارسال است.");
    }
    void load().then(() => {
      if (pendingRef.current.length) void flushRef.current();
    });
  }, [storageKey, apply, load]);

  // همگام‌سازی با بقیه کامپیوترها
  useEffect(() => {
    const id = setInterval(() => void load(true), 5000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    const online = () => {
      void load(true);
      void flushRef.current();
    };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 10000);
    return () => clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const add = useCallback(
    <K extends CollectionKey>(key: K, item: DB[K][number]) =>
      commit({
        kind: "add",
        key,
        item: item as unknown as Record<string, unknown> & { id: string },
      }),
    [commit]
  );

  const patch = useCallback(
    <K extends CollectionKey>(key: K, id: string, changes: Partial<DB[K][number]>) =>
      commit({ kind: "patch", key, id, changes: changes as Record<string, unknown> }),
    [commit]
  );

  const remove = useCallback((key: CollectionKey, id: string) => commit({ kind: "remove", key, id }), [commit]);

  const setSettings = useCallback(
    (changes: Partial<DB["settings"]>) =>
      commit({ kind: "settings", changes: changes as Record<string, unknown> }),
    [commit]
  );

  const replaceAll = useCallback((next: DB) => commit({ kind: "replace", db: next }), [commit]);
  const refresh = useCallback(() => void load(), [load]);

  const value = useMemo(
    () => ({ db, ready, sync, notice, add, patch, remove, setSettings, replaceAll, refresh }),
    [db, ready, sync, notice, add, patch, remove, setSettings, replaceAll, refresh]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used inside DataProvider");
  return ctx;
}
