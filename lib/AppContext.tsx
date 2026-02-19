import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from "react";
import {
  AppStorage,
  UserProfile,
  AssetAllocation,
  ActualHoldings,
  AssetClassDef,
  Ticker,
  SecurityType,
  inferSecurityType,
  DCASchedule,
  DCATickerAllocation,
  SpendingCategory,
  InvestmentLogEntry,
  SpendingLogEntry,
  NotificationSettings,
  BudgetConfig,
  DEFAULT_ASSET_CLASSES,
  DEFAULT_ALLOCATION,
  DEFAULT_HOLDINGS,
  DEFAULT_SPENDING,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_BUDGET_CONFIG,
  buildDefaultAllocation,
  buildDefaultHoldings,
  computeHoldingsFromTickers,
  getAssetKeyForTicker,
  computeTickerTotalsByAssetKey,
  SECURITY_TYPE_ASSET_CLASS_MAP,
  ASSET_CLASSES_WITHOUT_TICKERS,
} from "./storage";
import * as Crypto from "expo-crypto";

interface AppContextValue {
  loading: boolean;
  onboardingDone: boolean;
  setOnboardingDone: (v: boolean) => Promise<void>;
  profile: UserProfile | null;
  setProfile: (p: UserProfile) => Promise<void>;
  assetClasses: AssetClassDef[];
  assetLabels: Record<string, string>;
  assetColors: Record<string, string>;
  addAssetClass: (def: AssetClassDef) => Promise<void>;
  removeAssetClass: (key: string) => Promise<void>;
  allocation: AssetAllocation;
  setAllocation: (a: AssetAllocation) => Promise<void>;
  tickers: Ticker[];
  addTicker: (symbol: string, name: string, exchange?: string, securityType?: SecurityType) => Promise<void>;
  removeTicker: (id: string) => Promise<void>;
  updateTickerAllocations: (updates: { id: string; allocation: number }[]) => Promise<void>;
  dcaSchedules: DCASchedule[];
  addDCASchedule: (s: Omit<DCASchedule, "id" | "createdAt">) => Promise<void>;
  updateDCASchedule: (id: string, updates: Partial<DCASchedule>) => Promise<void>;
  removeDCASchedule: (id: string) => Promise<void>;
  spendingBudget: SpendingCategory[];
  setSpendingBudget: (b: SpendingCategory[]) => Promise<void>;
  budgetConfig: BudgetConfig;
  setBudgetConfig: (c: BudgetConfig) => Promise<void>;
  actualHoldings: ActualHoldings;
  setActualHoldings: (h: ActualHoldings) => Promise<void>;
  investmentLog: InvestmentLogEntry[];
  addInvestmentLog: (entry: Omit<InvestmentLogEntry, "id">) => Promise<void>;
  logDCAInvestment: (scheduleId: string, actualAmount?: number) => Promise<void>;
  reverseDCAInvestment: (entryId: string) => Promise<void>;
  updateInvestmentLog: (id: string, updates: Partial<InvestmentLogEntry>) => Promise<void>;
  removeInvestmentLog: (id: string) => Promise<void>;
  syncTickerHoldings: () => Promise<void>;
  tickerTotalsByAssetKey: Record<string, number>;
  spendingLog: SpendingLogEntry[];
  addSpendingLog: (entry: Omit<SpendingLogEntry, "id">) => Promise<void>;
  totalHoldings: number;
  notificationSettings: NotificationSettings;
  setNotificationSettings: (n: NotificationSettings) => Promise<void>;
  unsyncedHoldingKeys: string[];
  addUnsyncedHoldingKeys: (keys: string[]) => Promise<void>;
  removeUnsyncedHoldingKeys: (keys: string[]) => Promise<void>;
  syncHoldingsForKeys: (keys: string[]) => Promise<void>;
  reconciliationTargets: ReconciliationTarget[];
  setReconciliationTargets: (targets: ReconciliationTarget[]) => void;
  clearReconciliation: () => void;
  targetAllocationsEnabled: boolean;
  setTargetAllocationsEnabled: (v: boolean) => Promise<void>;
  reconciliationTolerance: number;
  setReconciliationTolerance: (v: number) => Promise<void>;
  acknowledgedDiscrepancies: string[];
  acknowledgeDiscrepancy: (keys: string[]) => Promise<void>;
  clearAcknowledgedDiscrepancy: (keys: string[]) => Promise<void>;
}

export interface ReconciliationTarget {
  assetKey: string;
  label: string;
  targetTotal: number;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [onboardingDone, setOnboardingDoneState] = useState(false);
  const [profile, setProfileState] = useState<UserProfile | null>(null);
  const [assetClasses, setAssetClassesState] = useState<AssetClassDef[]>(DEFAULT_ASSET_CLASSES);
  const [allocation, setAllocationState] = useState<AssetAllocation>(DEFAULT_ALLOCATION);
  const [tickers, setTickersState] = useState<Ticker[]>([]);
  const [dcaSchedules, setDCASchedulesState] = useState<DCASchedule[]>([]);
  const [spendingBudget, setSpendingBudgetState] = useState<SpendingCategory[]>(DEFAULT_SPENDING);
  const [budgetConfig, setBudgetConfigState] = useState<BudgetConfig>(DEFAULT_BUDGET_CONFIG);
  const [actualHoldings, setActualHoldingsState] = useState<ActualHoldings>(DEFAULT_HOLDINGS);
  const [investmentLog, setInvestmentLogState] = useState<InvestmentLogEntry[]>([]);
  const [spendingLog, setSpendingLogState] = useState<SpendingLogEntry[]>([]);
  const [notificationSettings, setNotificationSettingsState] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [unsyncedHoldingKeys, setUnsyncedHoldingKeysState] = useState<string[]>([]);
  const [reconciliationTargets, setReconciliationTargets] = useState<ReconciliationTarget[]>([]);
  const [targetAllocationsEnabled, setTargetAllocationsEnabledState] = useState(true);
  const [reconciliationTolerance, setReconciliationToleranceState] = useState(0);
  const [acknowledgedDiscrepancies, setAcknowledgedDiscrepanciesState] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const [ob, pr, ac, al, ti, ds, sb, bc, ah, il, sl, ns, uhk, tae, rtol, adis] = await Promise.all([
        AppStorage.isOnboardingDone(),
        AppStorage.getProfile(),
        AppStorage.getAssetClasses(),
        AppStorage.getAllocation(),
        AppStorage.getTickers(),
        AppStorage.getDCASchedules(),
        AppStorage.getSpendingBudget(),
        AppStorage.getBudgetConfig(),
        AppStorage.getActualHoldings(),
        AppStorage.getInvestmentLog(),
        AppStorage.getSpendingLog(),
        AppStorage.getNotificationSettings(),
        AppStorage.getUnsyncedHoldingKeys(),
        AppStorage.getTargetAllocationsEnabled(),
        AppStorage.getReconciliationTolerance(),
        AppStorage.getAcknowledgedDiscrepancies(),
      ]);
      setUnsyncedHoldingKeysState(uhk || []);
      setTargetAllocationsEnabledState(tae);
      setReconciliationToleranceState(rtol);
      setAcknowledgedDiscrepanciesState(adis || []);
      setOnboardingDoneState(ob);
      if (pr) {
        const migrated = { ...pr };
        if ((migrated as any).brokerage && !migrated.brokerages) {
          migrated.brokerages = [(migrated as any).brokerage];
          delete (migrated as any).brokerage;
          await AppStorage.setProfile(migrated);
        }
        if (!migrated.brokerages) {
          migrated.brokerages = [];
        }
        setProfileState(migrated);
      } else {
        setProfileState(pr);
      }

      const classes = ac && ac.length > 0 ? ac : DEFAULT_ASSET_CLASSES;
      setAssetClassesState(classes);

      const mergedAlloc: AssetAllocation = {};
      classes.forEach((c) => {
        mergedAlloc[c.key] = al[c.key] ?? 0;
      });
      setAllocationState(mergedAlloc);
      if (JSON.stringify(mergedAlloc) !== JSON.stringify(al)) {
        await AppStorage.setAllocation(mergedAlloc);
      }

      const mergedHoldings: ActualHoldings = {};
      classes.forEach((c) => {
        mergedHoldings[c.key] = ah[c.key] ?? 0;
      });
      setActualHoldingsState(mergedHoldings);
      if (JSON.stringify(mergedHoldings) !== JSON.stringify(ah)) {
        await AppStorage.setActualHoldings(mergedHoldings);
      }

      const migratedTickers = ti.map((t: any) => ({
        ...t,
        securityType: t.securityType || t.category || inferSecurityType(t.symbol, t.exchange || ""),
      }));
      if (JSON.stringify(migratedTickers) !== JSON.stringify(ti)) {
        await AppStorage.setTickers(migratedTickers);
      }
      setTickersState(migratedTickers);
      setDCASchedulesState(ds);

      const migratedBudget = sb.map((c: any) => ({
        ...c,
        type: c.type || "non-discretionary",
      }));
      setSpendingBudgetState(migratedBudget);

      const migratedNotif: any = { ...DEFAULT_NOTIFICATION_SETTINGS, ...ns };
      if (migratedNotif.reminderHoursBefore !== undefined && migratedNotif.reminderValue === undefined) {
        const hrs = migratedNotif.reminderHoursBefore;
        if (hrs >= 168) { migratedNotif.reminderValue = Math.round(hrs / 168); migratedNotif.reminderUnit = "weeks"; }
        else if (hrs >= 24) { migratedNotif.reminderValue = Math.round(hrs / 24); migratedNotif.reminderUnit = "days"; }
        else if (hrs >= 1) { migratedNotif.reminderValue = hrs; migratedNotif.reminderUnit = "hours"; }
        else { migratedNotif.reminderValue = Math.round(hrs * 60); migratedNotif.reminderUnit = "minutes"; }
        delete migratedNotif.reminderHoursBefore;
        await AppStorage.setNotificationSettings(migratedNotif);
      }
      setNotificationSettingsState(migratedNotif);

      setBudgetConfigState(bc || DEFAULT_BUDGET_CONFIG);
      setInvestmentLogState(il);
      setSpendingLogState(sl);
      setLoading(false);
    })();
  }, []);

  const assetLabels = useMemo(() => {
    const m: Record<string, string> = {};
    assetClasses.forEach((c) => { m[c.key] = c.label; });
    return m;
  }, [assetClasses]);

  const assetColors = useMemo(() => {
    const m: Record<string, string> = {};
    assetClasses.forEach((c) => { m[c.key] = c.color; });
    return m;
  }, [assetClasses]);

  const setOnboardingDone = useCallback(async (v: boolean) => {
    setOnboardingDoneState(v);
    await AppStorage.setOnboardingDone(v);
  }, []);

  const setProfile = useCallback(async (p: UserProfile) => {
    setProfileState(p);
    await AppStorage.setProfile(p);
  }, []);

  const addAssetClass = useCallback(async (def: AssetClassDef) => {
    const updated = [...assetClasses, def];
    setAssetClassesState(updated);
    await AppStorage.setAssetClasses(updated);
    const newAlloc = { ...allocation, [def.key]: 0 };
    setAllocationState(newAlloc);
    await AppStorage.setAllocation(newAlloc);
    const newHold = { ...actualHoldings, [def.key]: 0 };
    setActualHoldingsState(newHold);
    await AppStorage.setActualHoldings(newHold);
  }, [assetClasses, allocation, actualHoldings]);

  const removeAssetClass = useCallback(async (key: string) => {
    const updated = assetClasses.filter((c) => c.key !== key);
    setAssetClassesState(updated);
    await AppStorage.setAssetClasses(updated);
    const newAlloc = { ...allocation };
    delete newAlloc[key];
    setAllocationState(newAlloc);
    await AppStorage.setAllocation(newAlloc);
    const newHold = { ...actualHoldings };
    delete newHold[key];
    setActualHoldingsState(newHold);
    await AppStorage.setActualHoldings(newHold);
  }, [assetClasses, allocation, actualHoldings]);

  const setAllocation = useCallback(async (a: AssetAllocation) => {
    setAllocationState(a);
    await AppStorage.setAllocation(a);
  }, []);

  const addTicker = useCallback(async (symbol: string, name: string, exchange?: string, secType?: SecurityType) => {
    const existing = tickers.find((t) => t.symbol.toUpperCase() === symbol.toUpperCase());
    if (existing) return;
    const newTicker: Ticker = {
      id: Crypto.randomUUID(),
      symbol: symbol.toUpperCase(),
      name,
      allocation: 0,
      securityType: secType || inferSecurityType(symbol, exchange || ""),
      exchange: exchange || undefined,
    };
    const updated = [...tickers, newTicker];
    setTickersState(updated);
    await AppStorage.setTickers(updated);
  }, [tickers]);

  const addUnsyncedHoldingKeys = useCallback(async (keys: string[]) => {
    setUnsyncedHoldingKeysState((prev) => {
      const updated = Array.from(new Set([...prev, ...keys]));
      AppStorage.setUnsyncedHoldingKeys(updated);
      return updated;
    });
  }, []);

  const removeUnsyncedHoldingKeys = useCallback(async (keys: string[]) => {
    const keySet = new Set(keys);
    setUnsyncedHoldingKeysState((prev) => {
      const updated = prev.filter((k) => !keySet.has(k));
      AppStorage.setUnsyncedHoldingKeys(updated);
      return updated;
    });
  }, []);

  const syncHoldingsForKeys = useCallback(async (keys: string[]) => {
    const totals = computeTickerTotalsByAssetKey(tickers, assetClasses);
    setActualHoldingsState((prev) => {
      const newHoldings = { ...prev };
      let changed = false;
      keys.forEach((key) => {
        const total = totals[key] || 0;
        if (Math.abs((newHoldings[key] || 0) - total) >= 0.01) {
          newHoldings[key] = total;
          changed = true;
        }
      });
      if (changed) {
        AppStorage.setActualHoldings(newHoldings);
        return newHoldings;
      }
      return prev;
    });
    const keySet = new Set(keys);
    setUnsyncedHoldingKeysState((prev) => {
      const updated = prev.filter((k) => !keySet.has(k));
      AppStorage.setUnsyncedHoldingKeys(updated);
      return updated;
    });
  }, [tickers, assetClasses]);

  const syncHoldingsFromTickers = useCallback(async (tickerList: Ticker[]) => {
    const newTotals = computeTickerTotalsByAssetKey(tickerList, assetClasses);
    setActualHoldingsState((prev) => {
      const newHoldings = { ...prev };
      let changed = false;
      const allTickerAssetKeys = new Set(
        tickerList.map((t) => getAssetKeyForTicker(t)).filter(Boolean)
      );
      allTickerAssetKeys.forEach((key) => {
        if (unsyncedHoldingKeys.includes(key)) return;
        const total = newTotals[key] || 0;
        if (Math.abs((newHoldings[key] || 0) - total) >= 0.01) {
          newHoldings[key] = total;
          changed = true;
        }
      });
      if (changed) {
        AppStorage.setActualHoldings(newHoldings);
        return newHoldings;
      }
      return prev;
    });
  }, [assetClasses, unsyncedHoldingKeys]);

  const removeTicker = useCallback(async (id: string) => {
    const removedTicker = tickers.find((t) => t.id === id);
    const updated = tickers.filter((t) => t.id !== id);
    setTickersState(updated);
    await AppStorage.setTickers(updated);
    if (removedTicker && removedTicker.allocation > 0 && reconciliationTargets.length === 0) {
      const assetKey = getAssetKeyForTicker(removedTicker);
      if (assetKey) {
        setActualHoldingsState((prev) => {
          const newHoldings = { ...prev };
          newHoldings[assetKey] = Math.max(0, (newHoldings[assetKey] || 0) - removedTicker.allocation);
          AppStorage.setActualHoldings(newHoldings);
          return newHoldings;
        });
      }
    }
  }, [tickers, reconciliationTargets]);

  const updateTickerAllocations = useCallback(async (updates: { id: string; allocation: number }[]) => {
    const holdingDeltas: Record<string, number> = {};
    for (const u of updates) {
      const oldTicker = tickers.find((t) => t.id === u.id);
      if (oldTicker) {
        const delta = u.allocation - oldTicker.allocation;
        if (Math.abs(delta) >= 0.01) {
          const assetKey = getAssetKeyForTicker(oldTicker);
          if (assetKey) holdingDeltas[assetKey] = (holdingDeltas[assetKey] || 0) + delta;
        }
      }
    }
    const updated = tickers.map((t) => {
      const u = updates.find((u) => u.id === t.id);
      return u ? { ...t, allocation: u.allocation } : t;
    });
    setTickersState(updated);
    await AppStorage.setTickers(updated);
    if (Object.keys(holdingDeltas).length > 0 && reconciliationTargets.length === 0) {
      setActualHoldingsState((prev) => {
        const newHoldings = { ...prev };
        Object.entries(holdingDeltas).forEach(([key, delta]) => {
          newHoldings[key] = Math.max(0, (newHoldings[key] || 0) + delta);
        });
        AppStorage.setActualHoldings(newHoldings);
        return newHoldings;
      });
    }
  }, [tickers, reconciliationTargets]);

  const addDCASchedule = useCallback(async (s: Omit<DCASchedule, "id" | "createdAt">) => {
    const newSchedule: DCASchedule = {
      ...s,
      id: Crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };
    const updated = [...dcaSchedules, newSchedule];
    setDCASchedulesState(updated);
    await AppStorage.setDCASchedules(updated);
  }, [dcaSchedules]);

  const updateDCASchedule = useCallback(async (id: string, updates: Partial<DCASchedule>) => {
    const updated = dcaSchedules.map((s) => (s.id === id ? { ...s, ...updates } : s));
    setDCASchedulesState(updated);
    await AppStorage.setDCASchedules(updated);
  }, [dcaSchedules]);

  const removeDCASchedule = useCallback(async (id: string) => {
    const updated = dcaSchedules.filter((s) => s.id !== id);
    setDCASchedulesState(updated);
    await AppStorage.setDCASchedules(updated);
  }, [dcaSchedules]);

  const setSpendingBudget = useCallback(async (b: SpendingCategory[]) => {
    setSpendingBudgetState(b);
    await AppStorage.setSpendingBudget(b);
  }, []);

  const setBudgetConfig = useCallback(async (c: BudgetConfig) => {
    setBudgetConfigState(c);
    await AppStorage.setBudgetConfig(c);
  }, []);

  const setActualHoldings = useCallback(async (h: ActualHoldings) => {
    setActualHoldingsState(h);
    await AppStorage.setActualHoldings(h);
  }, []);

  const syncTickerHoldings = useCallback(async (tickerList?: Ticker[]) => {
    const currentTickers = tickerList || tickers;
    const newHoldings = computeHoldingsFromTickers(currentTickers, actualHoldings, assetClasses);
    if (JSON.stringify(newHoldings) !== JSON.stringify(actualHoldings)) {
      setActualHoldingsState(newHoldings);
      await AppStorage.setActualHoldings(newHoldings);
    }
  }, [tickers, actualHoldings, assetClasses]);

  const logDCAInvestment = useCallback(async (scheduleId: string, actualAmount?: number) => {
    const schedule = dcaSchedules.find((s) => s.id === scheduleId);
    if (!schedule) return;

    const effectiveAmount = actualAmount !== undefined && actualAmount > 0 ? actualAmount : schedule.amount;
    const scaleFactor = effectiveAmount / (schedule.amount || 1);

    let tickerAmounts: { symbol: string; amount: number }[];
    let logAmount: number;
    let updatedTickers = [...tickers];
    const holdingDeltas: Record<string, number> = {};

    if (schedule.tickerAllocations && schedule.tickerAllocations.length > 0) {
      tickerAmounts = [];
      for (const ta of schedule.tickerAllocations) {
        let baseAmount = ta.value;
        if (ta.mode === "percentage") {
          baseAmount = schedule.amount * (ta.value / 100);
        }
        const scaledAmount = baseAmount * scaleFactor;
        tickerAmounts.push({ symbol: ta.symbol, amount: scaledAmount });

        let existingIdx = updatedTickers.findIndex((t) => t.symbol.toUpperCase() === ta.symbol.toUpperCase());
        if (existingIdx < 0) {
          existingIdx = updatedTickers.findIndex((t) => t.id === ta.tickerId);
        }
        if (existingIdx >= 0) {
          updatedTickers[existingIdx] = {
            ...updatedTickers[existingIdx],
            allocation: updatedTickers[existingIdx].allocation + scaledAmount,
          };
          const assetKey = getAssetKeyForTicker(updatedTickers[existingIdx]);
          if (assetKey) holdingDeltas[assetKey] = (holdingDeltas[assetKey] || 0) + scaledAmount;
        } else {
          const newTicker: Ticker = {
            id: Crypto.randomUUID(),
            symbol: ta.symbol.toUpperCase(),
            name: ta.symbol,
            allocation: scaledAmount,
            securityType: inferSecurityType(ta.symbol, ""),
          };
          updatedTickers.push(newTicker);
          const assetKey = getAssetKeyForTicker(newTicker);
          if (assetKey) holdingDeltas[assetKey] = (holdingDeltas[assetKey] || 0) + scaledAmount;
        }
      }
      logAmount = tickerAmounts.reduce((s, t) => s + t.amount, 0) || effectiveAmount;
    } else {
      tickerAmounts = tickers
        .filter((t) => t.allocation > 0)
        .map((t) => ({ symbol: t.symbol, amount: t.allocation }));
      logAmount = effectiveAmount;
    }

    setTickersState(updatedTickers);
    await AppStorage.setTickers(updatedTickers);

    if (Object.keys(holdingDeltas).length > 0 && reconciliationTargets.length === 0) {
      const newHoldings = { ...actualHoldings };
      const classKeys = assetClasses.map((c) => c.key);
      Object.entries(holdingDeltas).forEach(([key, delta]) => {
        if (classKeys.includes(key)) {
          newHoldings[key] = (newHoldings[key] || 0) + delta;
        }
      });
      setActualHoldingsState(newHoldings);
      await AppStorage.setActualHoldings(newHoldings);
    }

    const newEntry: InvestmentLogEntry = {
      id: Crypto.randomUUID(),
      date: new Date().toISOString(),
      amount: logAmount,
      tickers: tickerAmounts,
      status: "completed",
    };
    const updatedLog = [newEntry, ...investmentLog];
    setInvestmentLogState(updatedLog);
    await AppStorage.setInvestmentLog(updatedLog);
  }, [tickers, dcaSchedules, investmentLog, actualHoldings, assetClasses, reconciliationTargets]);

  const reverseDCAInvestment = useCallback(async (entryId: string) => {
    const entry = investmentLog.find((e) => e.id === entryId);
    if (!entry) return;

    let updatedTickers = [...tickers];
    const holdingDeltas: Record<string, number> = {};

    for (const ta of entry.tickers) {
      const idx = updatedTickers.findIndex((t) => t.symbol.toUpperCase() === ta.symbol.toUpperCase());
      if (idx >= 0) {
        const newAlloc = Math.max(0, updatedTickers[idx].allocation - ta.amount);
        const assetKey = getAssetKeyForTicker(updatedTickers[idx]);
        if (assetKey) holdingDeltas[assetKey] = (holdingDeltas[assetKey] || 0) - ta.amount;
        updatedTickers[idx] = { ...updatedTickers[idx], allocation: newAlloc };
      }
    }

    setTickersState(updatedTickers);
    await AppStorage.setTickers(updatedTickers);

    const newHoldings = { ...actualHoldings };
    const classKeys = assetClasses.map((c) => c.key);
    Object.entries(holdingDeltas).forEach(([key, delta]) => {
      if (classKeys.includes(key)) {
        newHoldings[key] = Math.max(0, (newHoldings[key] || 0) + delta);
      }
    });
    setActualHoldingsState(newHoldings);
    await AppStorage.setActualHoldings(newHoldings);

    const updatedLog = investmentLog.filter((e) => e.id !== entryId);
    setInvestmentLogState(updatedLog);
    await AppStorage.setInvestmentLog(updatedLog);
  }, [tickers, investmentLog, actualHoldings, assetClasses]);

  const addInvestmentLog = useCallback(async (entry: Omit<InvestmentLogEntry, "id">) => {
    const newEntry: InvestmentLogEntry = { ...entry, id: Crypto.randomUUID() };
    const updated = [newEntry, ...investmentLog];
    setInvestmentLogState(updated);
    await AppStorage.setInvestmentLog(updated);
  }, [investmentLog]);

  const updateInvestmentLog = useCallback(async (id: string, updates: Partial<InvestmentLogEntry>) => {
    const updated = investmentLog.map((e) => (e.id === id ? { ...e, ...updates } : e));
    setInvestmentLogState(updated);
    await AppStorage.setInvestmentLog(updated);
  }, [investmentLog]);

  const removeInvestmentLog = useCallback(async (id: string) => {
    const updated = investmentLog.filter((e) => e.id !== id);
    setInvestmentLogState(updated);
    await AppStorage.setInvestmentLog(updated);
  }, [investmentLog]);

  const addSpendingLog = useCallback(async (entry: Omit<SpendingLogEntry, "id">) => {
    const newEntry: SpendingLogEntry = { ...entry, id: Crypto.randomUUID() };
    const updated = [newEntry, ...spendingLog];
    setSpendingLogState(updated);
    await AppStorage.setSpendingLog(updated);
  }, [spendingLog]);

  const setNotificationSettings = useCallback(async (n: NotificationSettings) => {
    setNotificationSettingsState(n);
    await AppStorage.setNotificationSettings(n);
  }, []);

  const clearReconciliation = useCallback(() => {
    setReconciliationTargets([]);
  }, []);

  const setTargetAllocationsEnabled = useCallback(async (v: boolean) => {
    setTargetAllocationsEnabledState(v);
    await AppStorage.setTargetAllocationsEnabled(v);
  }, []);

  const setReconciliationTolerance = useCallback(async (v: number) => {
    setReconciliationToleranceState(v);
    await AppStorage.setReconciliationTolerance(v);
  }, []);

  const acknowledgeDiscrepancy = useCallback(async (keys: string[]) => {
    setAcknowledgedDiscrepanciesState((prev) => {
      const updated = Array.from(new Set([...prev, ...keys]));
      AppStorage.setAcknowledgedDiscrepancies(updated);
      return updated;
    });
  }, []);

  const clearAcknowledgedDiscrepancy = useCallback(async (keys: string[]) => {
    const keySet = new Set(keys);
    setAcknowledgedDiscrepanciesState((prev) => {
      const updated = prev.filter((k) => !keySet.has(k));
      AppStorage.setAcknowledgedDiscrepancies(updated);
      return updated;
    });
  }, []);

  const totalHoldings = useMemo(() => {
    return Object.values(actualHoldings).reduce((sum, v) => sum + v, 0);
  }, [actualHoldings]);

  const tickerTotalsByAssetKey = useMemo(() => {
    return computeTickerTotalsByAssetKey(tickers, assetClasses);
  }, [tickers, assetClasses]);

  const value = useMemo(
    () => ({
      loading,
      onboardingDone,
      setOnboardingDone,
      profile,
      setProfile,
      assetClasses,
      assetLabels,
      assetColors,
      addAssetClass,
      removeAssetClass,
      allocation,
      setAllocation,
      tickers,
      addTicker,
      removeTicker,
      updateTickerAllocations,
      dcaSchedules,
      addDCASchedule,
      updateDCASchedule,
      removeDCASchedule,
      spendingBudget,
      setSpendingBudget,
      budgetConfig,
      setBudgetConfig,
      actualHoldings,
      setActualHoldings,
      investmentLog,
      addInvestmentLog,
      logDCAInvestment,
      reverseDCAInvestment,
      updateInvestmentLog,
      removeInvestmentLog,
      syncTickerHoldings,
      tickerTotalsByAssetKey,
      spendingLog,
      addSpendingLog,
      totalHoldings,
      notificationSettings,
      setNotificationSettings,
      unsyncedHoldingKeys,
      addUnsyncedHoldingKeys,
      removeUnsyncedHoldingKeys,
      syncHoldingsForKeys,
      reconciliationTargets,
      setReconciliationTargets,
      clearReconciliation,
      targetAllocationsEnabled,
      setTargetAllocationsEnabled,
      reconciliationTolerance,
      setReconciliationTolerance,
      acknowledgedDiscrepancies,
      acknowledgeDiscrepancy,
      clearAcknowledgedDiscrepancy,
    }),
    [
      loading, onboardingDone, setOnboardingDone, profile, setProfile,
      assetClasses, assetLabels, assetColors, addAssetClass, removeAssetClass,
      allocation, setAllocation, tickers, addTicker, removeTicker,
      updateTickerAllocations, dcaSchedules, addDCASchedule, updateDCASchedule,
      removeDCASchedule, spendingBudget, setSpendingBudget, budgetConfig,
      setBudgetConfig, actualHoldings, setActualHoldings, investmentLog,
      addInvestmentLog, logDCAInvestment, reverseDCAInvestment,
      updateInvestmentLog, removeInvestmentLog,
      syncTickerHoldings, tickerTotalsByAssetKey, spendingLog, addSpendingLog,
      totalHoldings, notificationSettings, setNotificationSettings,
      unsyncedHoldingKeys, addUnsyncedHoldingKeys, removeUnsyncedHoldingKeys,
      syncHoldingsForKeys, reconciliationTargets, setReconciliationTargets,
      clearReconciliation, targetAllocationsEnabled, setTargetAllocationsEnabled,
      reconciliationTolerance, setReconciliationTolerance,
      acknowledgedDiscrepancies, acknowledgeDiscrepancy, clearAcknowledgedDiscrepancy,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
