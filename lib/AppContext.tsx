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
  SpendingCategory,
  InvestmentLogEntry,
  SpendingLogEntry,
  NotificationSettings,
  BudgetConfig,
  CustomEntry,
  DCALedgerEntry,
  DCAStreak,
  DEFAULT_ASSET_CLASSES,
  DEFAULT_ALLOCATION,
  DEFAULT_SPENDING,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_BUDGET_CONFIG,
  DEFAULT_DCA_STREAK,
  buildDefaultAllocation,
  getAssetKeyForTicker,
  computeTickerTotalsByAssetKey,
  TICKER_VALID_ASSET_KEYS,
} from "./storage";
import { checkAndHandleExpiredGracePeriods, getScheduleStatus } from "./scheduleStatus";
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
  addTicker: (symbol: string, name: string, exchange?: string, securityType?: SecurityType, initialAllocation?: number) => Promise<string>;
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
  investmentLog: InvestmentLogEntry[];
  addInvestmentLog: (entry: Omit<InvestmentLogEntry, "id">) => Promise<void>;
  logDCAInvestment: (scheduleId: string, actualAmount?: number) => Promise<void>;
  reverseDCAInvestment: (entryId: string) => Promise<void>;
  updateInvestmentLog: (id: string, updates: Partial<InvestmentLogEntry>) => Promise<void>;
  removeInvestmentLog: (id: string) => Promise<void>;
  tickerTotalsByAssetKey: Record<string, number>;
  spendingLog: SpendingLogEntry[];
  addSpendingLog: (entry: Omit<SpendingLogEntry, "id">) => Promise<void>;
  totalHoldings: number;
  notificationSettings: NotificationSettings;
  setNotificationSettings: (n: NotificationSettings) => Promise<void>;
  targetAllocationsEnabled: boolean;
  setTargetAllocationsEnabled: (v: boolean) => Promise<void>;
  customEntries: CustomEntry[];
  addCustomEntry: (assetKey: string, label: string, amount: number) => Promise<void>;
  updateCustomEntry: (id: string, label: string, amount: number) => Promise<void>;
  removeCustomEntry: (id: string) => Promise<void>;
  dcaLedger: DCALedgerEntry[];
  dcaStreak: DCAStreak;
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
  const [investmentLog, setInvestmentLogState] = useState<InvestmentLogEntry[]>([]);
  const [spendingLog, setSpendingLogState] = useState<SpendingLogEntry[]>([]);
  const [notificationSettings, setNotificationSettingsState] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [targetAllocationsEnabled, setTargetAllocationsEnabledState] = useState(true);
  const [customEntries, setCustomEntriesState] = useState<CustomEntry[]>([]);
  const [dcaLedger, setDCALedgerState] = useState<DCALedgerEntry[]>([]);
  const [dcaStreak, setDCAStreakState] = useState<DCAStreak>(DEFAULT_DCA_STREAK);

  useEffect(() => {
    (async () => {
      const [ob, pr, ac, al, ti, ds, sb, bc, il, sl, ns, tae, ce, dl, dstr] = await Promise.all([
        AppStorage.isOnboardingDone(),
        AppStorage.getProfile(),
        AppStorage.getAssetClasses(),
        AppStorage.getAllocation(),
        AppStorage.getTickers(),
        AppStorage.getDCASchedules(),
        AppStorage.getSpendingBudget(),
        AppStorage.getBudgetConfig(),
        AppStorage.getInvestmentLog(),
        AppStorage.getSpendingLog(),
        AppStorage.getNotificationSettings(),
        AppStorage.getTargetAllocationsEnabled(),
        AppStorage.getCustomEntries(),
        AppStorage.getDCALedger(),
        AppStorage.getDCAStreak(),
      ]);

      setTargetAllocationsEnabledState(tae);
      setOnboardingDoneState(ob);

      if (pr) {
        const migrated = { ...pr };
        if ((migrated as any).brokerage && !migrated.brokerages) {
          migrated.brokerages = [(migrated as any).brokerage];
          delete (migrated as any).brokerage;
          await AppStorage.setProfile(migrated);
        }
        if (!migrated.brokerages) migrated.brokerages = [];
        setProfileState(migrated);
      } else {
        setProfileState(pr);
      }

      const classes = ac && ac.length > 0 ? ac : DEFAULT_ASSET_CLASSES;
      setAssetClassesState(classes);

      const mergedAlloc: AssetAllocation = {};
      classes.forEach((c) => { mergedAlloc[c.key] = al[c.key] ?? 0; });
      setAllocationState(mergedAlloc);
      if (JSON.stringify(mergedAlloc) !== JSON.stringify(al)) {
        await AppStorage.setAllocation(mergedAlloc);
      }

      const migratedTickers = ti.map((t: any) => ({
        ...t,
        securityType: t.securityType || t.category || inferSecurityType(t.symbol, t.exchange || ""),
      }));
      if (JSON.stringify(migratedTickers) !== JSON.stringify(ti)) {
        await AppStorage.setTickers(migratedTickers);
      }
      setTickersState(migratedTickers);
      const migratedSchedules = ds.map((s: any) => ({
        ...s,
        frequency: s.frequency === "biweekly" ? "fortnightly" : s.frequency,
      }));
      if (JSON.stringify(migratedSchedules) !== JSON.stringify(ds)) {
        await AppStorage.setDCASchedules(migratedSchedules);
      }
      setDCASchedulesState(migratedSchedules);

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
      setCustomEntriesState(ce || []);
      setDCALedgerState(dl || []);
      setDCAStreakState(dstr || DEFAULT_DCA_STREAK);

      // One-time migration: if no custom entries exist, try to migrate legacy manual holdings
      // for non-ticker asset classes from old storage
      if (!ce || ce.length === 0) {
        const legacyHoldings = await AppStorage.getActualHoldings();
        const migratedEntries: CustomEntry[] = [];
        classes.forEach((cls) => {
          if (!TICKER_VALID_ASSET_KEYS.has(cls.key)) {
            const amount = legacyHoldings[cls.key] || 0;
            if (amount > 0) {
              migratedEntries.push({
                id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}-${cls.key}`,
                assetKey: cls.key,
                label: cls.label,
                amount,
                createdAt: new Date().toISOString(),
              });
            }
          }
        });
        if (migratedEntries.length > 0) {
          setCustomEntriesState(migratedEntries);
          await AppStorage.setCustomEntries(migratedEntries);
        }
      }

      const loadedLedger = dl || [];
      const loadedStreak = dstr || DEFAULT_DCA_STREAK;
      const { updatedSchedules: graceCheckedSchedules, failedScheduleIds, hasChanges: graceChanged } =
        checkAndHandleExpiredGracePeriods(migratedSchedules, loadedLedger);
      if (graceChanged) {
        setDCASchedulesState(graceCheckedSchedules);
        await AppStorage.setDCASchedules(graceCheckedSchedules);
        if (failedScheduleIds.length > 0 && loadedStreak.currentStreak > 0) {
          const resetStreak = { ...loadedStreak, currentStreak: 0 };
          setDCAStreakState(resetStreak);
          await AppStorage.setDCAStreak(resetStreak);
        }
      }

      setLoading(false);
    })();
  }, []);

  // ─── Derived State ────────────────────────────────────────────────────────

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

  // Single Source of Truth: actualHoldings is derived from tickers + customEntries
  const actualHoldings = useMemo<ActualHoldings>(() => {
    const holdings: ActualHoldings = {};
    assetClasses.forEach((c) => { holdings[c.key] = 0; });
    // Ticker-valid classes: aggregate from tickers via security type mapping
    tickers.forEach((t) => {
      const key = getAssetKeyForTicker(t);
      if (key && TICKER_VALID_ASSET_KEYS.has(key) && holdings[key] !== undefined) {
        holdings[key] = (holdings[key] || 0) + t.allocation;
      }
    });
    // Non-ticker classes: aggregate from custom entries
    customEntries.forEach((e) => {
      if (holdings[e.assetKey] !== undefined && !TICKER_VALID_ASSET_KEYS.has(e.assetKey)) {
        holdings[e.assetKey] = (holdings[e.assetKey] || 0) + e.amount;
      }
    });
    return holdings;
  }, [tickers, customEntries, assetClasses]);

  const tickerTotalsByAssetKey = useMemo(() => {
    return computeTickerTotalsByAssetKey(tickers, assetClasses);
  }, [tickers, assetClasses]);

  const totalHoldings = useMemo(() => {
    return Object.values(actualHoldings).reduce((sum, v) => sum + v, 0);
  }, [actualHoldings]);

  // ─── Actions ─────────────────────────────────────────────────────────────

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
  }, [assetClasses, allocation]);

  const removeAssetClass = useCallback(async (key: string) => {
    const updated = assetClasses.filter((c) => c.key !== key);
    setAssetClassesState(updated);
    await AppStorage.setAssetClasses(updated);
    const newAlloc = { ...allocation };
    delete newAlloc[key];
    setAllocationState(newAlloc);
    await AppStorage.setAllocation(newAlloc);
    // Remove custom entries for this class
    const updatedEntries = customEntries.filter((e) => e.assetKey !== key);
    setCustomEntriesState(updatedEntries);
    await AppStorage.setCustomEntries(updatedEntries);
    // Remove tickers that map to this class (if ticker-valid)
    if (TICKER_VALID_ASSET_KEYS.has(key)) {
      const updatedTickers = tickers.filter((t) => getAssetKeyForTicker(t) !== key);
      setTickersState(updatedTickers);
      await AppStorage.setTickers(updatedTickers);
    }
  }, [assetClasses, allocation, customEntries, tickers]);

  const setAllocation = useCallback(async (a: AssetAllocation) => {
    setAllocationState(a);
    await AppStorage.setAllocation(a);
  }, []);

  const addTicker = useCallback(async (symbol: string, name: string, exchange?: string, secType?: SecurityType, initialAllocation?: number): Promise<string> => {
    const existing = tickers.find((t) => t.symbol.toUpperCase() === symbol.toUpperCase());
    if (existing) {
      if (initialAllocation !== undefined && initialAllocation > 0) {
        const updated = tickers.map((t) => t.id === existing.id ? { ...t, allocation: initialAllocation } : t);
        setTickersState(updated);
        await AppStorage.setTickers(updated);
      }
      return existing.id;
    }
    const newTicker: Ticker = {
      id: Crypto.randomUUID(),
      symbol: symbol.toUpperCase(),
      name,
      allocation: initialAllocation || 0,
      securityType: secType || inferSecurityType(symbol, exchange || ""),
      exchange: exchange || undefined,
    };
    const updated = [...tickers, newTicker];
    setTickersState(updated);
    await AppStorage.setTickers(updated);
    return newTicker.id;
  }, [tickers]);

  const removeTicker = useCallback(async (id: string) => {
    const updated = tickers.filter((t) => t.id !== id);
    setTickersState(updated);
    await AppStorage.setTickers(updated);
  }, [tickers]);

  const updateTickerAllocations = useCallback(async (updates: { id: string; allocation: number }[]) => {
    const updated = tickers.map((t) => {
      const u = updates.find((u) => u.id === t.id);
      return u ? { ...t, allocation: u.allocation } : t;
    });
    setTickersState(updated);
    await AppStorage.setTickers(updated);
  }, [tickers]);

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
    const updated = dcaSchedules.map((s) => {
      if (s.id !== id) return s;
      const merged = { ...s, ...updates };
      if (merged.cycleSteps && merged.cycleSteps.length > 0) {
        merged.currentCycleIndex = Math.min(
          merged.currentCycleIndex || 0,
          merged.cycleSteps.length - 1
        );
      } else {
        merged.currentCycleIndex = 0;
      }
      return merged;
    });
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

  const logDCAInvestment = useCallback(async (scheduleId: string, actualAmount?: number) => {
    const schedule = dcaSchedules.find((s) => s.id === scheduleId);
    if (!schedule) return;

    let tickerAmounts: { symbol: string; amount: number }[];
    let logAmount: number;
    let updatedTickers = [...tickers];
    let cycleIndex: number | undefined;

    if (schedule.cycleSteps && schedule.cycleSteps.length > 0) {
      const idx = schedule.currentCycleIndex || 0;
      const step = schedule.cycleSteps[idx];
      const stepAmount = actualAmount !== undefined && actualAmount > 0 ? actualAmount : step.amount;
      tickerAmounts = [{ symbol: step.ticker, amount: stepAmount }];
      logAmount = stepAmount;
      cycleIndex = idx;

      let existingIdx = updatedTickers.findIndex((t) => t.symbol.toUpperCase() === step.ticker.toUpperCase());
      if (existingIdx >= 0) {
        updatedTickers[existingIdx] = {
          ...updatedTickers[existingIdx],
          allocation: updatedTickers[existingIdx].allocation + stepAmount,
        };
      } else {
        updatedTickers.push({
          id: Crypto.randomUUID(),
          symbol: step.ticker.toUpperCase(),
          name: step.label || step.ticker,
          allocation: stepAmount,
          securityType: inferSecurityType(step.ticker, ""),
        });
      }

      const nextIndex = (idx + 1) % schedule.cycleSteps.length;
      const updatedSchedules = dcaSchedules.map((s) =>
        s.id === scheduleId ? { ...s, currentCycleIndex: nextIndex } : s
      );
      setDCASchedulesState(updatedSchedules);
      await AppStorage.setDCASchedules(updatedSchedules);
    } else {
      const effectiveAmount = actualAmount !== undefined && actualAmount > 0 ? actualAmount : schedule.amount;
      const scaleFactor = effectiveAmount / (schedule.amount || 1);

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
          if (existingIdx < 0) existingIdx = updatedTickers.findIndex((t) => t.id === ta.tickerId);
          if (existingIdx >= 0) {
            updatedTickers[existingIdx] = {
              ...updatedTickers[existingIdx],
              allocation: updatedTickers[existingIdx].allocation + scaledAmount,
            };
          } else {
            updatedTickers.push({
              id: Crypto.randomUUID(),
              symbol: ta.symbol.toUpperCase(),
              name: ta.symbol,
              allocation: scaledAmount,
              securityType: inferSecurityType(ta.symbol, ""),
            });
          }
        }
        logAmount = tickerAmounts.reduce((s, t) => s + t.amount, 0) || effectiveAmount;
      } else {
        tickerAmounts = tickers.filter((t) => t.allocation > 0).map((t) => ({ symbol: t.symbol, amount: t.allocation }));
        logAmount = effectiveAmount;
      }
    }

    setTickersState(updatedTickers);
    await AppStorage.setTickers(updatedTickers);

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

    const ledgerEntry: DCALedgerEntry = {
      id: Crypto.randomUUID(),
      date: new Date().toISOString(),
      scheduleId,
      amount: logAmount,
      tickers: tickerAmounts,
      cycleIndex,
    };
    const updatedLedger = [ledgerEntry, ...dcaLedger];
    setDCALedgerState(updatedLedger);
    await AppStorage.setDCALedger(updatedLedger);

    const today = new Date().toISOString().split("T")[0];
    const newStreak: DCAStreak = {
      completedCount: dcaStreak.completedCount + 1,
      currentStreak: dcaStreak.currentStreak + 1,
      longestStreak: Math.max(dcaStreak.longestStreak, dcaStreak.currentStreak + 1),
      lastCompletedDate: today,
    };
    setDCAStreakState(newStreak);
    await AppStorage.setDCAStreak(newStreak);
  }, [tickers, dcaSchedules, investmentLog, dcaLedger, dcaStreak]);

  const recalculateStreak = useCallback(async (remainingLog: InvestmentLogEntry[], remainingLedger: DCALedgerEntry[]) => {
    const completedLogs = remainingLog.filter((e) => e.status === "completed");
    const completedCount = completedLogs.length;

    const sortedDates = completedLogs
      .map((e) => e.date.split("T")[0])
      .filter((d, i, arr) => arr.indexOf(d) === i)
      .sort()
      .reverse();

    let currentStreak = 0;
    if (sortedDates.length > 0) {
      currentStreak = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const prev = new Date(sortedDates[i - 1]);
        const curr = new Date(sortedDates[i]);
        const diffDays = Math.floor((prev.getTime() - curr.getTime()) / 86400000);
        if (diffDays <= 14) {
          currentStreak++;
        } else {
          break;
        }
      }
    }

    let longestStreak = currentStreak;
    let tempStreak = 1;
    for (let i = 1; i < sortedDates.length; i++) {
      const prev = new Date(sortedDates[i - 1]);
      const curr = new Date(sortedDates[i]);
      const diffDays = Math.floor((prev.getTime() - curr.getTime()) / 86400000);
      if (diffDays <= 14) {
        tempStreak++;
      } else {
        tempStreak = 1;
      }
      longestStreak = Math.max(longestStreak, tempStreak);
    }
    longestStreak = Math.max(longestStreak, dcaStreak.longestStreak > completedCount ? completedCount : dcaStreak.longestStreak, currentStreak);

    const updatedStreak: DCAStreak = {
      completedCount,
      currentStreak,
      longestStreak,
      lastCompletedDate: sortedDates[0] || undefined,
    };
    setDCAStreakState(updatedStreak);
    await AppStorage.setDCAStreak(updatedStreak);
  }, [dcaStreak.longestStreak]);

  const reverseDCAInvestment = useCallback(async (entryId: string) => {
    const entry = investmentLog.find((e) => e.id === entryId);
    if (!entry) return;

    let updatedTickers = [...tickers];
    for (const ta of entry.tickers) {
      const idx = updatedTickers.findIndex((t) => t.symbol.toUpperCase() === ta.symbol.toUpperCase());
      if (idx >= 0) {
        const newAlloc = Math.max(0, updatedTickers[idx].allocation - ta.amount);
        updatedTickers[idx] = { ...updatedTickers[idx], allocation: newAlloc };
      }
    }

    setTickersState(updatedTickers);
    await AppStorage.setTickers(updatedTickers);

    const updatedLog = investmentLog.filter((e) => e.id !== entryId);
    setInvestmentLogState(updatedLog);
    await AppStorage.setInvestmentLog(updatedLog);

    const ledgerIdx = dcaLedger.findIndex((le) =>
      le.amount === entry.amount && le.date.split("T")[0] === entry.date.split("T")[0]
    );
    let updatedLedger = dcaLedger;
    if (ledgerIdx >= 0) {
      updatedLedger = [...dcaLedger];
      updatedLedger.splice(ledgerIdx, 1);
      setDCALedgerState(updatedLedger);
      await AppStorage.setDCALedger(updatedLedger);
    }

    await recalculateStreak(updatedLog, updatedLedger);
  }, [tickers, investmentLog, dcaLedger, recalculateStreak]);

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
    const entry = investmentLog.find((e) => e.id === id);
    const updated = investmentLog.filter((e) => e.id !== id);
    setInvestmentLogState(updated);
    await AppStorage.setInvestmentLog(updated);

    if (entry) {
      const ledgerIdx = dcaLedger.findIndex((le) =>
        le.amount === entry.amount && le.date.split("T")[0] === entry.date.split("T")[0]
      );
      let updatedLedger = dcaLedger;
      if (ledgerIdx >= 0) {
        updatedLedger = [...dcaLedger];
        updatedLedger.splice(ledgerIdx, 1);
        setDCALedgerState(updatedLedger);
        await AppStorage.setDCALedger(updatedLedger);
      }
      await recalculateStreak(updated, updatedLedger);
    }
  }, [investmentLog, dcaLedger, recalculateStreak]);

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

  const setTargetAllocationsEnabled = useCallback(async (v: boolean) => {
    setTargetAllocationsEnabledState(v);
    await AppStorage.setTargetAllocationsEnabled(v);
  }, []);

  const addCustomEntry = useCallback(async (assetKey: string, label: string, amount: number) => {
    const newEntry: CustomEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      assetKey,
      label,
      amount,
      createdAt: new Date().toISOString(),
    };
    const updated = [...customEntries, newEntry];
    setCustomEntriesState(updated);
    await AppStorage.setCustomEntries(updated);
  }, [customEntries]);

  const updateCustomEntry = useCallback(async (id: string, label: string, amount: number) => {
    const updated = customEntries.map((e) => e.id === id ? { ...e, label, amount } : e);
    setCustomEntriesState(updated);
    await AppStorage.setCustomEntries(updated);
  }, [customEntries]);

  const removeCustomEntry = useCallback(async (id: string) => {
    const updated = customEntries.filter((e) => e.id !== id);
    setCustomEntriesState(updated);
    await AppStorage.setCustomEntries(updated);
  }, [customEntries]);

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
      investmentLog,
      addInvestmentLog,
      logDCAInvestment,
      reverseDCAInvestment,
      updateInvestmentLog,
      removeInvestmentLog,
      tickerTotalsByAssetKey,
      spendingLog,
      addSpendingLog,
      totalHoldings,
      notificationSettings,
      setNotificationSettings,
      targetAllocationsEnabled,
      setTargetAllocationsEnabled,
      customEntries,
      addCustomEntry,
      updateCustomEntry,
      removeCustomEntry,
      dcaLedger,
      dcaStreak,
    }),
    [
      loading, onboardingDone, setOnboardingDone, profile, setProfile,
      assetClasses, assetLabels, assetColors, addAssetClass, removeAssetClass,
      allocation, setAllocation, tickers, addTicker, removeTicker,
      updateTickerAllocations, dcaSchedules, addDCASchedule, updateDCASchedule,
      removeDCASchedule, spendingBudget, setSpendingBudget, budgetConfig,
      setBudgetConfig, actualHoldings, investmentLog,
      addInvestmentLog, logDCAInvestment, reverseDCAInvestment,
      updateInvestmentLog, removeInvestmentLog,
      tickerTotalsByAssetKey, spendingLog, addSpendingLog,
      totalHoldings, notificationSettings, setNotificationSettings,
      targetAllocationsEnabled, setTargetAllocationsEnabled,
      customEntries, addCustomEntry, updateCustomEntry, removeCustomEntry,
      dcaLedger, dcaStreak,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
