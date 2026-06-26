"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  listenForUser,
  readCloudState,
  signInSimulator,
  signOutSimulator,
  signUpSimulator,
  writeCloudState,
  firebaseConfigured,
} from "@/lib/firebase-client";
import { applyFeePreset, cancelOrder, defaultState, submitOrder } from "@/lib/portfolio";
import {
  downloadBackup,
  importSimulatorState,
  readLocalSimulatorState,
  writeLocalSimulatorState,
} from "@/lib/simulator-storage";
import type { OrderType, Quote, SimulatorSettings, SimulatorState, TradeSide } from "@/lib/types";

type SaveStatus = "loading" | "saved" | "syncing" | "failed" | "local-only";

export function useSimulator() {
  const [state, setState] = useState<SimulatorState>(defaultState);
  const [ready, setReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [user, setUser] = useState<{ uid: string; email: string | null } | null>(null);
  const saveTimer = useRef<number | null>(null);
  const lastCloudUser = useRef<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      setState(readLocalSimulatorState());
      setReady(true);
      setSaveStatus(firebaseConfigured() ? "saved" : "local-only");
    });
  }, []);

  useEffect(() => {
    return listenForUser((nextUser) => {
      setUser(nextUser ? { uid: nextUser.uid, email: nextUser.email } : null);
      if (!nextUser) lastCloudUser.current = null;
    });
  }, []);

  useEffect(() => {
    if (!ready || !user || lastCloudUser.current === user.uid) return;
    lastCloudUser.current = user.uid;
    setSaveStatus("syncing");
    readCloudState(user.uid)
      .then((cloudState) => {
        setState((localState) => {
          if (!cloudState) return localState;
          const localTime = Date.parse(localState.updatedAt ?? "");
          const cloudTime = Date.parse(cloudState.updatedAt ?? "");
          return cloudTime > localTime ? cloudState : localState;
        });
      })
      .then(() => setSaveStatus("saved"))
      .catch((error: Error) => {
        setSaveError(error.message);
        setSaveStatus("failed");
      });
  }, [ready, user]);

  useEffect(() => {
    if (!ready) return;
    writeLocalSimulatorState(state);
    queueMicrotask(() => {
      setSaveError(null);
      setSaveStatus(user ? "syncing" : firebaseConfigured() ? "saved" : "local-only");
    });

    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    if (!user) return;

    saveTimer.current = window.setTimeout(() => {
      writeCloudState(user.uid, state)
        .then(() => setSaveStatus("saved"))
        .catch((error: Error) => {
          setSaveError(error.message);
          setSaveStatus("failed");
        });
    }, 600);

    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [ready, state, user]);

  const placeOrder = useCallback(
    (input: {
      symbol: string;
      companyName: string;
      side: TradeSide;
      orderType: OrderType;
      quantity: number;
      quote: Quote;
      limitPrice?: number;
      stopPrice?: number;
      takeProfitPrice?: number;
    }) => {
      setState((current) => submitOrder(current, input));
    },
    [],
  );

  const buySell = useCallback(
    (input: { symbol: string; companyName: string; side: TradeSide; quantity: number; marketPrice: number; quote?: Quote }) => {
      setState((current) =>
        submitOrder(current, {
          ...input,
          orderType: "market",
          quote: input.quote ?? {
            symbol: input.symbol,
            price: input.marketPrice,
            change: 0,
            percentChange: 0,
            high: input.marketPrice,
            low: input.marketPrice,
            open: input.marketPrice,
            previousClose: input.marketPrice,
            source: "demo",
            tradeable: true,
          },
        }),
      );
    },
    [],
  );

  const addToWatchlist = useCallback((symbol: string) => {
    setState((current) => {
      const normalized = symbol.toUpperCase();
      if (current.watchlist.includes(normalized)) return current;
      return { ...current, watchlist: [...current.watchlist, normalized].sort(), updatedAt: new Date().toISOString() };
    });
  }, []);

  const removeFromWatchlist = useCallback((symbol: string) => {
    setState((current) => ({
      ...current,
      watchlist: current.watchlist.filter((item) => item !== symbol.toUpperCase()),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const updateSettings = useCallback((settings: Partial<SimulatorSettings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...settings, feePreset: settings.feePreset ?? "custom" }, updatedAt: new Date().toISOString() }));
  }, []);

  const setFeePreset = useCallback((preset: SimulatorSettings["feePreset"]) => {
    setState((current) => ({ ...current, settings: applyFeePreset(current.settings, preset), updatedAt: new Date().toISOString() }));
  }, []);

  const resetAccount = useCallback((startingBalance?: number) => {
    setState((current) => {
      const balance = startingBalance ?? current.settings.startingBalance;
      return {
        ...defaultState,
        cash: balance,
        settings: { ...current.settings, startingBalance: balance },
        watchlist: current.watchlist,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const clearWatchlist = useCallback(() => {
    setState((current) => ({ ...current, watchlist: [], updatedAt: new Date().toISOString() }));
  }, []);

  const clearHistory = useCallback(() => {
    setState((current) => ({ ...current, trades: [], orders: current.orders ?? [], updatedAt: new Date().toISOString() }));
  }, []);

  const cancelPendingOrder = useCallback((orderId: string) => {
    setState((current) => cancelOrder(current, orderId));
  }, []);

  const exportBackup = useCallback(() => downloadBackup(state), [state]);

  const importBackup = useCallback((json: string) => {
    setState(importSimulatorState(json));
  }, []);

  const signIn = useCallback((email: string, password: string) => signInSimulator(email, password), []);
  const signUp = useCallback((email: string, password: string) => signUpSimulator(email, password), []);
  const signOut = useCallback(() => signOutSimulator(), []);

  const ownedSymbols = useMemo(() => state.holdings.map((holding) => holding.symbol), [state.holdings]);

  return {
    state,
    ready,
    ownedSymbols,
    saveStatus,
    saveError,
    user,
    firebaseEnabled: firebaseConfigured(),
    buySell,
    placeOrder,
    cancelPendingOrder,
    addToWatchlist,
    removeFromWatchlist,
    updateSettings,
    setFeePreset,
    resetAccount,
    clearWatchlist,
    clearHistory,
    exportBackup,
    importBackup,
    signIn,
    signUp,
    signOut,
  };
}
