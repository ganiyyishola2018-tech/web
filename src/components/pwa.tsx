"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./icon";

const subscribe = (f: () => void) => { addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; };
export function Pwa() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  useEffect(() => { if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return online ? null : <p role="status" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-plate px-4 py-2 text-sm font-medium text-white"><Icon name="wifi-off" size={16} />You are offline. Changes will not be saved until you reconnect.</p>;
}
