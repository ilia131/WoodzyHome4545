"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Provider, useDispatch, useSelector } from "react-redux";
import { initializeAuth, refreshSession } from "@/features/auth/state";
import { restore } from "@/features/cart/state";
import { savedGuestLines } from "@/features/cart/storage";
import { makeStore, type AppDispatch, type RootState } from "./store";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
const cartKey = "woodzy-guest-cart-v1";

function Bootstrap({ admin }: { admin: boolean }) {
  const dispatch = useAppDispatch();
  const cart = useAppSelector(state => state.guestCart);
  useEffect(() => {
    void dispatch(initializeAuth());
  }, [dispatch]);
  useEffect(() => {
    const verify = () => {
      if (document.visibilityState === "visible") void dispatch(refreshSession("visibility"));
    };
    document.addEventListener("visibilitychange", verify);
    return () => document.removeEventListener("visibilitychange", verify);
  }, [dispatch]);
  useEffect(() => {
    if (admin) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(cartKey) ?? "[]");
      dispatch(restore(savedGuestLines(saved).map(line => ({ ...line, key: line.key ?? crypto.randomUUID() }))));
    } catch { dispatch(restore([])); }
  }, [admin, dispatch]);
  useEffect(() => {
    if (admin || !cart.ready) return;
    try { localStorage.setItem(cartKey, JSON.stringify(cart.lines)); } catch {}
  }, [admin, cart]);
  return null;
}

export function AppProvider({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const [{ store, initial }] = useState(() => {
    const store = makeStore();
    return { store, initial: store.getState() };
  });
  return <Provider store={store} serverState={initial}><Bootstrap admin={admin}/>{children}</Provider>;
}
