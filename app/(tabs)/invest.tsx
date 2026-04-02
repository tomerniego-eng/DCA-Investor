import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  Platform,
  Modal,
  KeyboardAvoidingView,
  Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import {
  DCAFrequency,
  DCATickerAllocation,
  SecurityType,
  Ticker,
  CustomEntry,
  CycleStep,
  TICKER_VALID_ASSET_KEYS,
} from "@/lib/storage";
import { getScheduleStatus } from "@/lib/scheduleStatus";
import { searchTickers, searchTickersForAssetClass, getAssetClassTickerCount, EXCHANGES, getExchangeTickerCount, TickerInfo } from "@/lib/tickers";

const FREQ_OPTIONS: { label: string; value: DCAFrequency }[] = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Fortnightly", value: "fortnightly" },
  { label: "Monthly", value: "monthly" },
  { label: "Quarterly", value: "quarterly" },
  { label: "Bi-yearly", value: "biyearly" },
  { label: "Annually", value: "annually" },
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function InvestScreen() {
  const insets = useSafeAreaInsets();
  const {
    profile,
    tickers,
    addTicker,
    removeTicker,
    updateTickerAllocations,
    dcaSchedules,
    addDCASchedule,
    updateDCASchedule,
    removeDCASchedule,
    investmentLog,
    logDCAInvestment,
    reverseDCAInvestment,
    updateInvestmentLog,
    removeInvestmentLog,
    actualHoldings,
    totalHoldings,
    assetClasses,
    assetLabels,
    assetColors,
    customEntries,
    addCustomEntry,
    updateCustomEntry,
    removeCustomEntry,
    removeAssetClass,
    allocation,
    dcaLedger,
  } = useApp();

  const curr = profile?.currency || "$";

  // ─── Ticker add state ─────────────────────────────────────────────────────
  const [showAddTicker, setShowAddTicker] = useState(false);
  const [addTickerAssetKey, setAddTickerAssetKey] = useState<string | null>(null);
  const [tickerSearch, setTickerSearch] = useState("");
  const [selectedExchange, setSelectedExchange] = useState("ALL");
  const [tickerAllocStr, setTickerAllocStr] = useState<Record<string, string>>({});
  const [focusedTickerId, setFocusedTickerId] = useState<string | null>(null);

  // ─── Pending ticker (amount entry before adding) ──────────────────────────
  const [pendingTicker, setPendingTicker] = useState<TickerInfo | null>(null);
  const [pendingTickerAmount, setPendingTickerAmount] = useState("");

  // ─── Custom entry state ───────────────────────────────────────────────────
  const [showAddCustomEntry, setShowAddCustomEntry] = useState(false);
  const [customEntryAssetKey, setCustomEntryAssetKey] = useState<string | null>(null);
  const [customEntryLabel, setCustomEntryLabel] = useState("");
  const [customEntryAmount, setCustomEntryAmount] = useState("");
  const [editingCustomEntry, setEditingCustomEntry] = useState<CustomEntry | null>(null);

  // ─── DCA schedule state ───────────────────────────────────────────────────
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [schedAmount, setSchedAmount] = useState("");
  const [schedFreq, setSchedFreq] = useState<DCAFrequency>("monthly");
  const [schedDay, setSchedDay] = useState(1);
  const [schedDayOfWeek, setSchedDayOfWeek] = useState(1);
  const [schedTickerAllocs, setSchedTickerAllocs] = useState<DCATickerAllocation[]>([]);
  const [schedTickerSearch, setSchedTickerSearch] = useState("");
  const [schedCycleSteps, setSchedCycleSteps] = useState<CycleStep[]>([]);
  const [schedUseCycle, setSchedUseCycle] = useState(false);
  const [cycleStepTicker, setCycleStepTicker] = useState("");
  const [cycleDropdownOpen, setCycleDropdownOpen] = useState(false);
  const [cycleStepAmount, setCycleStepAmount] = useState("");
  const [cycleStepDay, setCycleStepDay] = useState<number | null>(null);

  // ─── Edit mode ───────────────────────────────────────────────────────────
  const [portfolioEditMode, setPortfolioEditMode] = useState(false);
  const [activityEditMode, setActivityEditMode] = useState(false);

  // ─── Success animation ──────────────────────────────────────────────────
  const [showSuccess, setShowSuccess] = useState(false);
  const successScale = useRef(new Animated.Value(0)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;
  const triggerSuccess = useCallback(() => {
    setShowSuccess(true);
    successScale.setValue(0);
    successOpacity.setValue(1);
    Animated.sequence([
      Animated.spring(successScale, { toValue: 1, useNativeDriver: true, tension: 80, friction: 6 }),
      Animated.delay(800),
      Animated.timing(successOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(() => setShowSuccess(false));
  }, []);

  // ─── Log confirm state ────────────────────────────────────────────────────
  const [logConfirmModal, setLogConfirmModal] = useState<{ scheduleId: string; targetAmount: number } | null>(null);
  const [logActualAmount, setLogActualAmount] = useState("");

  // ─── Web keyboard viewport fix ──────────────────────────────────────────
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const vv = (window as any).visualViewport;
    if (!vv) return;
    const handleResize = () => {
      const diff = window.innerHeight - vv.height;
      setKeyboardOffset(diff > 50 ? diff : 0);
    };
    vv.addEventListener("resize", handleResize);
    return () => vv.removeEventListener("resize", handleResize);
  }, []);

  // Sync ticker input strings when tickers update externally
  useEffect(() => {
    setTickerAllocStr((prev) => {
      const next: Record<string, string> = {};
      for (const t of tickers) {
        if (focusedTickerId === t.id && prev[t.id] !== undefined) {
          next[t.id] = prev[t.id];
        }
      }
      return next;
    });
  }, [tickers]);

  // ─── Computed ─────────────────────────────────────────────────────────────

  const tickersByAssetKey = useMemo(() => {
    const map: Record<string, Ticker[]> = {};
    assetClasses.forEach((ac) => { map[ac.key] = []; });
    tickers.forEach((t) => {
      const st = t.securityType || "stock";
      const keyMap: Record<string, string> = {
        stock: "stocks", etf: "stocks", crypto: "crypto",
        bond: "bonds", commodity: "commodities", reit: "realEstate",
      };
      const key = keyMap[st] || "";
      if (key && map[key]) map[key].push(t);
    });
    return map;
  }, [tickers, assetClasses]);

  const customEntriesByAssetKey = useMemo(() => {
    const map: Record<string, CustomEntry[]> = {};
    assetClasses.forEach((ac) => { map[ac.key] = []; });
    customEntries.forEach((e) => {
      if (map[e.assetKey]) map[e.assetKey].push(e);
    });
    return map;
  }, [customEntries, assetClasses]);

  const filteredTickers = useMemo(() => {
    const results = addTickerAssetKey
      ? searchTickersForAssetClass(addTickerAssetKey, tickerSearch, 50)
      : searchTickers(tickerSearch, selectedExchange, 50);
    return results.filter((t) => !tickers.find((ex) => ex.symbol === t.symbol));
  }, [tickerSearch, selectedExchange, addTickerAssetKey, tickers]);

  const schedBrowseTickers = useMemo(() => {
    const query = schedTickerSearch.trim();
    const results = searchTickers(query || "a", "ALL", query ? 40 : 30);
    return results.map((r) => {
      const existing = tickers.find((t) => t.symbol.toUpperCase() === r.symbol.toUpperCase());
      return existing || {
        id: r.symbol + "_" + r.exchange,
        symbol: r.symbol,
        name: r.name,
        allocation: 0,
        securityType: (r.type || "stock") as SecurityType,
      };
    });
  }, [schedTickerSearch, tickers]);

  const cycleTickerSuggestions = useMemo(() => {
    if (!cycleStepTicker.trim()) return [];
    return searchTickers(cycleStepTicker, "ALL", 6);
  }, [cycleStepTicker]);

  const schedTickerAllocTotal = useMemo(() => {
    const total = parseFloat(schedAmount) || 0;
    let fixedSum = 0;
    let pctSum = 0;
    for (const ta of schedTickerAllocs) {
      if (ta.mode === "fixed") fixedSum += ta.value;
      else pctSum += ta.value;
    }
    return { fixedSum, pctSum, totalAmount: total, exceeds: fixedSum + (total * pctSum / 100) > total && total > 0 };
  }, [schedTickerAllocs, schedAmount]);

  // ─── DCA Schedule actions ─────────────────────────────────────────────────

  const resetSchedForm = () => {
    setSchedAmount("");
    setSchedFreq("monthly");
    setSchedDay(1);
    setSchedDayOfWeek(1);
    setSchedTickerAllocs([]);
    setSchedTickerSearch("");
    setEditingScheduleId(null);
    setSchedCycleSteps([]);
    setSchedUseCycle(false);
    setCycleStepTicker("");
    setCycleStepAmount("");
  };

  const openEditSchedule = (scheduleId: string) => {
    const s = dcaSchedules.find((sc) => sc.id === scheduleId);
    if (!s) return;
    setEditingScheduleId(scheduleId);
    setSchedAmount(s.amount.toString());
    setSchedFreq(s.frequency);
    setSchedDay(s.dayOfMonth);
    setSchedDayOfWeek(s.dayOfWeek);
    setSchedTickerAllocs(s.tickerAllocations ? [...s.tickerAllocations] : []);
    setSchedTickerSearch("");
    setSchedCycleSteps(s.cycleSteps ? [...s.cycleSteps] : []);
    setSchedUseCycle(!!(s.cycleSteps && s.cycleSteps.length > 0));
    setCycleStepTicker("");
    setCycleStepAmount("");
    setShowAddSchedule(true);
  };

  const handleSaveSchedule = async () => {
    if (schedUseCycle && schedCycleSteps.length > 0) {
      const totalCycleAmount = schedCycleSteps.reduce((sum, s) => sum + s.amount, 0);
      const baseData = {
        amount: totalCycleAmount,
        frequency: schedFreq,
        dayOfWeek: schedDayOfWeek,
        dayOfMonth: schedDay,
        cycleSteps: schedCycleSteps,
        tickerAllocations: undefined as DCATickerAllocation[] | undefined,
      };
      if (editingScheduleId) {
        await updateDCASchedule(editingScheduleId, baseData);
      } else {
        await addDCASchedule({
          ...baseData,
          timeHour: 9, timeMinute: 0, active: true,
          currentCycleIndex: 0,
        });
      }
    } else {
      const amount = parseFloat(schedAmount);
      if (!amount || amount <= 0) return;
      if (schedTickerAllocTotal.exceeds) return;
      if (editingScheduleId) {
        await updateDCASchedule(editingScheduleId, {
          amount, frequency: schedFreq, dayOfWeek: schedDayOfWeek, dayOfMonth: schedDay,
          tickerAllocations: schedTickerAllocs.length > 0 ? schedTickerAllocs : undefined,
          cycleSteps: undefined,
        });
      } else {
        await addDCASchedule({
          amount, frequency: schedFreq, dayOfWeek: schedDayOfWeek, dayOfMonth: schedDay,
          timeHour: 9, timeMinute: 0, active: true,
          tickerAllocations: schedTickerAllocs.length > 0 ? schedTickerAllocs : undefined,
        });
      }
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowAddSchedule(false);
    resetSchedForm();
  };

  const handleLogInvestment = (scheduleId: string) => {
    const schedule = dcaSchedules.find((s) => s.id === scheduleId);
    if (!schedule) return;
    if (schedule.cycleSteps && schedule.cycleSteps.length > 0) {
      const idx = Math.min(schedule.currentCycleIndex || 0, schedule.cycleSteps.length - 1);
      const step = schedule.cycleSteps[idx];
      setLogConfirmModal({ scheduleId, targetAmount: step.amount });
      setLogActualAmount(step.amount.toString());
    } else {
      setLogConfirmModal({ scheduleId, targetAmount: schedule.amount });
      setLogActualAmount(schedule.amount.toString());
    }
  };

  const handleConfirmLog = async () => {
    if (!logConfirmModal) return;
    const actualAmount = parseFloat(logActualAmount) || 0;
    if (actualAmount <= 0) return;
    await logDCAInvestment(logConfirmModal.scheduleId, actualAmount);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLogConfirmModal(null);
    setLogActualAmount("");
    triggerSuccess();
  };

  const toggleSchedTicker = (tickerId: string, symbol: string) => {
    setSchedTickerAllocs((prev) => {
      const exists = prev.find((a) => a.tickerId === tickerId);
      if (exists) return prev.filter((a) => a.tickerId !== tickerId);
      return [...prev, { tickerId, symbol, mode: "fixed" as const, value: 0 }];
    });
  };

  const updateSchedTickerValue = (tickerId: string, val: string) => {
    const parsed = parseFloat(val) || 0;
    setSchedTickerAllocs((prev) =>
      prev.map((a) => (a.tickerId === tickerId ? { ...a, value: parsed } : a))
    );
  };

  const toggleSchedTickerMode = (tickerId: string) => {
    setSchedTickerAllocs((prev) =>
      prev.map((a) =>
        a.tickerId === tickerId ? { ...a, mode: a.mode === "fixed" ? "percentage" : "fixed" } : a
      )
    );
  };

  // ─── Custom entry actions ─────────────────────────────────────────────────

  const openAddCustomEntry = (assetKey: string) => {
    setCustomEntryAssetKey(assetKey);
    setCustomEntryLabel("");
    setCustomEntryAmount("");
    setEditingCustomEntry(null);
    setShowAddCustomEntry(true);
  };


  const handleSaveCustomEntry = async () => {
    const amount = parseFloat(customEntryAmount) || 0;
    if (!customEntryLabel.trim() || amount < 0) return;
    if (editingCustomEntry) {
      await updateCustomEntry(editingCustomEntry.id, customEntryLabel.trim(), amount);
    } else if (customEntryAssetKey) {
      await addCustomEntry(customEntryAssetKey, customEntryLabel.trim(), amount);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowAddCustomEntry(false);
    setEditingCustomEntry(null);
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Platform.OS === "web" ? 67 + 16 : insets.top + 16,
            paddingBottom: Platform.OS === "web" ? 84 + 16 : 100,
          },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>Investments</Text>
        <Text style={styles.pageSubnote}>
          To add or remove asset classes, go to <Text style={styles.pageSubnoteLink}>Settings → Target Allocation</Text>.
        </Text>

        {/* ── Portfolio Section ──────────────────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Portfolio</Text>
            <View style={styles.totalBadgeSmall}>
              <Text style={styles.totalBadgeText}>{curr}{totalHoldings.toLocaleString()}</Text>
            </View>
            <Pressable
              style={[styles.editToggle, portfolioEditMode && styles.editToggleActive]}
              onPress={() => setPortfolioEditMode((p) => !p)}
            >
              <Feather name={portfolioEditMode ? "check" : "edit-2"} size={13} color={portfolioEditMode ? Colors.light.white : Colors.light.gray400} />
            </Pressable>
          </View>

          {assetClasses.map((ac) => {
            const isTickerValid = TICKER_VALID_ASSET_KEYS.has(ac.key);
            const classTotal = actualHoldings[ac.key] || 0;
            const classTickers = tickersByAssetKey[ac.key] || [];
            const classEntries = customEntriesByAssetKey[ac.key] || [];
            const isEmpty = isTickerValid ? classTickers.length === 0 : classEntries.length === 0;

            return (
              <View key={ac.key} style={styles.assetClassCard}>
                <View style={styles.assetClassHeader}>
                  <View style={[styles.assetClassDot, { backgroundColor: ac.color }]} />
                  <Text style={styles.assetClassName}>{ac.label}</Text>
                  <Text style={styles.assetClassTotal}>
                    {curr}{classTotal.toLocaleString()}
                  </Text>
                  {portfolioEditMode && (allocation[ac.key] ?? 0) === 0 && (
                    <Pressable
                      style={styles.deleteClassBtn}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        Alert.alert("Remove Asset Class", `Remove "${ac.label}" from your portfolio?`, [
                          { text: "Cancel", style: "cancel" },
                          { text: "Remove", style: "destructive", onPress: () => removeAssetClass(ac.key) },
                        ]);
                      }}
                    >
                      <Text style={styles.deleteText}>Remove</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={styles.addPositionBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      if (isTickerValid) {
                        setAddTickerAssetKey(ac.key);
                        setTickerSearch("");
                        setSelectedExchange("ALL");
                        setShowAddTicker(true);
                      } else {
                        openAddCustomEntry(ac.key);
                      }
                    }}
                  >
                    <Ionicons name="add" size={16} color={Colors.light.tint} />
                  </Pressable>
                </View>

                {isTickerValid ? (
                  classTickers.filter((t) => t.allocation > 0 || t.id === focusedTickerId).length === 0 ? (
                    <Text style={styles.classEmptyText}>No positions — tap + to add a ticker</Text>
                  ) : (
                    classTickers.filter((t) => t.allocation > 0 || t.id === focusedTickerId).map((ticker) => (
                      <View key={ticker.id} style={styles.positionRow}>
                        <View style={styles.positionInfo}>
                          <Text style={styles.tickerSymbol}>{ticker.symbol}</Text>
                          <Text style={styles.tickerName}>{ticker.name}</Text>
                        </View>
                        <View style={styles.positionRight}>
                          <View style={styles.allocInputWrap}>
                            <Text style={styles.allocCurr}>{curr}</Text>
                            <TextInput
                              style={styles.allocInput}
                              value={tickerAllocStr[ticker.id] ?? ticker.allocation.toString()}
                              onFocus={() => {
                                setFocusedTickerId(ticker.id);
                                if (tickerAllocStr[ticker.id] === undefined) {
                                  setTickerAllocStr((prev) => ({ ...prev, [ticker.id]: ticker.allocation.toString() }));
                                }
                              }}
                              onChangeText={(v) => {
                                const cleaned = v.replace(/[^0-9.]/g, "");
                                const parts = cleaned.split(".");
                                const sanitized = parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : cleaned;
                                setTickerAllocStr((prev) => ({ ...prev, [ticker.id]: sanitized }));
                              }}
                              onBlur={() => {
                                setFocusedTickerId(null);
                                const val = parseFloat(tickerAllocStr[ticker.id]) || 0;
                                updateTickerAllocations([{ id: ticker.id, allocation: val }]);
                                setTickerAllocStr((prev) => {
                                  const next = { ...prev };
                                  delete next[ticker.id];
                                  return next;
                                });
                              }}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={Colors.light.gray300}
                              selectTextOnFocus
                            />
                          </View>
                          {portfolioEditMode && (
                            <Pressable
                              style={styles.deleteBtn}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                Alert.alert(
                                  "Delete Ticker",
                                  `Remove ${ticker.symbol} from your portfolio?`,
                                  [
                                    { text: "Cancel", style: "cancel" },
                                    {
                                      text: "Delete",
                                      style: "destructive",
                                      onPress: () => removeTicker(ticker.id),
                                    },
                                  ]
                                );
                              }}
                            >
                              <Text style={styles.deleteText}>Delete</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    ))
                  )
                ) : (
                  classEntries.length === 0 ? (
                    <Text style={styles.classEmptyText}>No positions — tap + to add</Text>
                  ) : (
                    classEntries.map((entry) => (
                      <View key={entry.id} style={styles.positionRow}>
                        <View style={styles.positionInfo}>
                          <Text style={styles.tickerSymbol}>{entry.label}</Text>
                        </View>
                        <View style={styles.positionRight}>
                          <View style={styles.allocInputWrap}>
                            <Text style={styles.allocCurr}>{curr}</Text>
                            <TextInput
                              style={styles.allocInput}
                              defaultValue={entry.amount.toString()}
                              onEndEditing={(e) => {
                                const val = parseFloat(e.nativeEvent.text) || 0;
                                if (val !== entry.amount) {
                                  updateCustomEntry(entry.id, entry.label, val);
                                }
                              }}
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={Colors.light.gray300}
                              selectTextOnFocus
                            />
                          </View>
                          {portfolioEditMode && <Pressable
                            style={styles.deleteBtn}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                              Alert.alert(
                                "Delete Position",
                                `Remove "${entry.label}"?`,
                                [
                                  { text: "Cancel", style: "cancel" },
                                  {
                                    text: "Delete",
                                    style: "destructive",
                                    onPress: () => removeCustomEntry(entry.id),
                                  },
                                ]
                              );
                            }}
                          >
                            <Text style={styles.deleteText}>Delete</Text>
                          </Pressable>}
                        </View>
                      </View>
                    ))
                  )
                )}
              </View>
            );
          })}
        </View>

        {/* ── DCA Schedules ──────────────────────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>DCA Schedules</Text>
            <Pressable
              style={styles.addBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                resetSchedForm();
                setShowAddSchedule(true);
              }}
            >
              <Ionicons name="add" size={18} color={Colors.light.tint} />
            </Pressable>
          </View>

          {dcaSchedules.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="clock" size={32} color={Colors.light.gray300} />
              <Text style={styles.emptyText}>No DCA schedules yet</Text>
            </View>
          ) : (
            dcaSchedules.map((schedule) => {
              const stepStatus = schedule.active ? getScheduleStatus(schedule, dcaLedger) : null;
              const statusColor = stepStatus?.status === "due_today" ? Colors.light.tint
                : stepStatus?.status === "grace_period" ? Colors.light.accent
                : stepStatus?.status === "failed" ? Colors.light.danger
                : null;
              const statusLabel = stepStatus?.status === "due_today" ? "Due Today"
                : stepStatus?.status === "grace_period" ? `${stepStatus.graceRemaining}d left`
                : stepStatus?.status === "failed" ? "Missed"
                : null;
              return (
              <View key={schedule.id} style={[styles.scheduleCard, statusColor && { borderLeftWidth: 3, borderLeftColor: statusColor }]}>
                <View style={styles.scheduleTop}>
                  <View style={styles.scheduleInfo}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={styles.scheduleAmount}>{curr}{schedule.amount.toLocaleString()}</Text>
                      {statusLabel && (
                        <View style={[styles.statusChip, { backgroundColor: statusColor + "1A" }]}>
                          <Text style={[styles.statusChipText, { color: statusColor }]}>{statusLabel}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.scheduleFreq}>
                      {FREQ_OPTIONS.find((f) => f.value === schedule.frequency)?.label}
                      {schedule.frequency === "daily"
                        ? ""
                        : schedule.frequency === "weekly" || schedule.frequency === "fortnightly"
                        ? ` on ${DAY_NAMES[schedule.dayOfWeek]}`
                        : ` on the ${schedule.dayOfMonth}${schedule.dayOfMonth === 1 ? "st" : schedule.dayOfMonth === 2 ? "nd" : schedule.dayOfMonth === 3 ? "rd" : "th"}`}
                    </Text>
                  </View>
                  <View style={styles.scheduleActions}>
                    <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); openEditSchedule(schedule.id); }}>
                      <Feather name="edit-2" size={16} color={Colors.light.textSecondary} />
                    </Pressable>
                    <Pressable
                      style={[styles.toggleBtn, schedule.active && styles.toggleBtnActive]}
                      onPress={() => { updateDCASchedule(schedule.id, { active: !schedule.active }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    >
                      <Text style={[styles.toggleText, schedule.active && styles.toggleTextActive]}>
                        {schedule.active ? "Active" : "Paused"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
                {schedule.cycleSteps && schedule.cycleSteps.length > 0 ? (
                  <View style={styles.schedTickerBadges}>
                    <View style={[styles.schedTickerBadge, { backgroundColor: "rgba(0, 201, 167, 0.15)" }]}>
                      <Ionicons name="repeat" size={12} color={Colors.light.tint} />
                      <Text style={styles.schedTickerBadgeText}>
                        Step {(schedule.currentCycleIndex || 0) + 1}/{schedule.cycleSteps.length}
                      </Text>
                    </View>
                    {schedule.cycleSteps.map((step, i) => (
                      <View key={i} style={[
                        styles.schedTickerBadge,
                        i === (schedule.currentCycleIndex || 0) && { borderWidth: 1, borderColor: Colors.light.tint }
                      ]}>
                        <Text style={styles.schedTickerBadgeText}>
                          {step.ticker} {curr}{step.amount}
                          {step.dayOfWeek !== undefined ? ` · ${DAY_NAMES[step.dayOfWeek].slice(0, 3)}` : ""}
                          {step.dayOfMonth !== undefined ? ` · ${step.dayOfMonth}${step.dayOfMonth === 1 ? "st" : step.dayOfMonth === 2 ? "nd" : step.dayOfMonth === 3 ? "rd" : "th"}` : ""}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : schedule.tickerAllocations && schedule.tickerAllocations.length > 0 ? (
                  <View style={styles.schedTickerBadges}>
                    {schedule.tickerAllocations.map((ta) => (
                      <View key={ta.tickerId} style={styles.schedTickerBadge}>
                        <Text style={styles.schedTickerBadgeText}>
                          {ta.symbol} {ta.mode === "fixed" ? `${curr}${ta.value}` : `${ta.value}%`}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                <View style={styles.scheduleBottom}>
                  <Pressable
                    style={[styles.logBtn, !schedule.active && styles.logBtnDisabled]}
                    onPress={() => { if (schedule.active) handleLogInvestment(schedule.id); }}
                    disabled={!schedule.active}
                  >
                    <Ionicons name="checkmark-circle" size={16} color={schedule.active ? Colors.light.tint : Colors.light.gray300} />
                    <Text style={[styles.logBtnText, !schedule.active && styles.logBtnTextDisabled]}>Log to Activity</Text>
                  </Pressable>
                  {portfolioEditMode && <Pressable
                    style={styles.deleteBtn}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      Alert.alert(
                        "Delete Schedule",
                        `Delete this ${curr}${schedule.amount.toLocaleString()} ${FREQ_OPTIONS.find((f) => f.value === schedule.frequency)?.label || ""} schedule?`,
                        [
                          { text: "Cancel", style: "cancel" },
                          { text: "Delete", style: "destructive", onPress: () => removeDCASchedule(schedule.id) },
                        ]
                      );
                    }}
                  >
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>}
                </View>
              </View>
            );})
          )}
        </View>

        {/* ── Recent Activity ────────────────────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            {investmentLog.length > 0 && (
              <Pressable
                style={[styles.editToggle, activityEditMode && styles.editToggleActive]}
                onPress={() => setActivityEditMode((p) => !p)}
              >
                <Feather name={activityEditMode ? "check" : "edit-2"} size={13} color={activityEditMode ? Colors.light.white : Colors.light.gray400} />
              </Pressable>
            )}
          </View>
          {investmentLog.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="file-text" size={32} color={Colors.light.gray300} />
              <Text style={styles.emptyText}>No investment history yet</Text>
            </View>
          ) : (
            investmentLog.slice(0, 10).map((entry) => (
              <View key={entry.id} style={styles.logEntry}>
                <View style={[styles.logIcon, entry.status === "completed" ? styles.logIconDone : styles.logIconSkip]}>
                  <Ionicons
                    name={entry.status === "completed" ? "checkmark" : entry.status === "skipped" ? "close" : "time"}
                    size={14}
                    color={entry.status === "completed" ? Colors.light.tint : entry.status === "skipped" ? Colors.light.danger : Colors.light.accent}
                  />
                </View>
                <View style={styles.logInfo}>
                  <Text style={styles.logAmount}>{curr}{entry.amount.toLocaleString()}</Text>
                  <Text style={styles.logDate}>{new Date(entry.date).toLocaleDateString()}</Text>
                </View>
                <View style={styles.logTickers}>
                  {entry.tickers.slice(0, 3).map((t, i) => (
                    <Text key={i} style={styles.logTickerText}>{t.symbol}</Text>
                  ))}
                </View>
                {activityEditMode && (
                  <Pressable
                    style={styles.deleteBtn}
                    onPress={() => {
                      Alert.alert(
                        "Remove Investment",
                        "Would you like to reverse this investment and reduce the corresponding ticker amounts?",
                        [
                          { text: "Cancel", style: "cancel" },
                          {
                            text: "Reverse & Remove",
                            style: "destructive",
                            onPress: () => {
                              reverseDCAInvestment(entry.id);
                              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                            },
                          },
                          { text: "Remove Log Only", onPress: () => removeInvestmentLog(entry.id) },
                        ]
                      );
                    }}
                  >
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                )}
                {entry.status === "pending" && (
                  <View style={styles.logActions}>
                    <Pressable onPress={() => { updateInvestmentLog(entry.id, { status: "completed" }); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}>
                      <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />
                    </Pressable>
                    <Pressable onPress={() => { updateInvestmentLog(entry.id, { status: "skipped" }); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
                      <Ionicons name="close-circle" size={22} color={Colors.light.danger} />
                    </Pressable>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {showSuccess && (
        <Animated.View
          pointerEvents="none"
          style={[styles.successOverlay, { opacity: successOpacity }]}
        >
          <Animated.View style={[styles.successCircle, { transform: [{ scale: successScale }] }]}>
            <Ionicons name="checkmark" size={48} color="#fff" />
          </Animated.View>
          <Animated.Text style={[styles.successText, { transform: [{ scale: successScale }] }]}>
            Logged!
          </Animated.Text>
        </Animated.View>
      )}

      {/* ── Add Ticker Modal ────────────────────────────────────────────── */}
      <Modal visible={showAddTicker} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            {pendingTicker ? (
              <>
                <View style={styles.modalHeader}>
                  <Pressable onPress={() => setPendingTicker(null)}>
                    <Ionicons name="arrow-back" size={24} color={Colors.light.text} />
                  </Pressable>
                  <Text style={styles.modalTitle}>{pendingTicker.symbol}</Text>
                  <Pressable onPress={() => { setPendingTicker(null); setShowAddTicker(false); setTickerSearch(""); setAddTickerAssetKey(null); }}>
                    <Feather name="x" size={24} color={Colors.light.text} />
                  </Pressable>
                </View>
                <Text style={styles.pendingTickerName} numberOfLines={1}>{pendingTicker.name}</Text>
                <Text style={styles.fieldLabel}>How much do you currently hold?</Text>
                <View style={styles.amountRow}>
                  <Text style={styles.amountCurr}>{curr}</Text>
                  <TextInput
                    style={styles.amountInput}
                    value={pendingTickerAmount}
                    onChangeText={(v) => setPendingTickerAmount(v.replace(/[^0-9.]/g, ""))}
                    placeholder="0"
                    placeholderTextColor={Colors.light.gray300}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    selectTextOnFocus
                    autoFocus
                  />
                </View>
                <View style={styles.pendingTickerActions}>
                  <Pressable
                    style={styles.pendingSkipBtn}
                    onPress={async () => {
                      await addTicker(pendingTicker.symbol, pendingTicker.name, pendingTicker.exchange !== "CUSTOM" ? pendingTicker.exchange : undefined, undefined, 0);
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      setPendingTicker(null);
                      setShowAddTicker(false);
                      setTickerSearch("");
                      setAddTickerAssetKey(null);
                    }}
                  >
                    <Text style={styles.pendingSkipText}>Skip for now</Text>
                  </Pressable>
                  <Pressable
                    style={styles.pendingAddBtn}
                    onPress={async () => {
                      const amount = parseFloat(pendingTickerAmount) || 0;
                      await addTicker(pendingTicker.symbol, pendingTicker.name, pendingTicker.exchange !== "CUSTOM" ? pendingTicker.exchange : undefined, undefined, amount);
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      setPendingTicker(null);
                      setShowAddTicker(false);
                      setTickerSearch("");
                      setAddTickerAssetKey(null);
                    }}
                  >
                    <Ionicons name="checkmark" size={16} color={Colors.light.tint} />
                    <Text style={styles.pendingAddText}>Add to Portfolio</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    Add {addTickerAssetKey ? (assetLabels[addTickerAssetKey] || "Ticker") : "Ticker"}
                  </Text>
                  <Pressable onPress={() => { setShowAddTicker(false); setTickerSearch(""); setSelectedExchange("ALL"); setAddTickerAssetKey(null); }}>
                    <Feather name="x" size={24} color={Colors.light.text} />
                  </Pressable>
                </View>
                {addTickerAssetKey && TICKER_VALID_ASSET_KEYS.has(addTickerAssetKey) && (
                  <View style={styles.contextBadge}>
                    <Text style={styles.contextBadgeText}>
                      {getAssetClassTickerCount(addTickerAssetKey)} tickers for {assetLabels[addTickerAssetKey]} · or add a custom asset below
                    </Text>
                  </View>
                )}
                <TextInput
                  style={styles.searchInput}
                  value={tickerSearch}
                  onChangeText={setTickerSearch}
                  placeholder="Search by symbol or name..."
                  placeholderTextColor={Colors.light.gray300}
                  autoFocus
                />
                <Pressable
                  style={styles.customAssetBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowAddTicker(false);
                    setTickerSearch("");
                    if (addTickerAssetKey) openAddCustomEntry(addTickerAssetKey);
                  }}
                >
                  <Ionicons name="add-circle" size={18} color={Colors.light.tint} />
                  <Text style={styles.customAssetBtnText}>Add Custom Asset (No Ticker)</Text>
                </Pressable>
                <ScrollView style={styles.tickerList} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {filteredTickers.map((t) => (
                    <Pressable
                      key={t.symbol}
                      style={styles.tickerOption}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setPendingTicker(t);
                        setPendingTickerAmount("");
                      }}
                    >
                      <View style={styles.tickerOptInfo}>
                        <Text style={styles.tickerOptSymbol}>{t.symbol}</Text>
                        <Text style={styles.tickerOptName}>{t.name}</Text>
                      </View>
                      <View style={styles.tickerOptRight}>
                        <Text style={styles.tickerOptExchange}>{t.exchange}</Text>
                        <Ionicons name="add-circle-outline" size={22} color={Colors.light.tint} />
                      </View>
                    </Pressable>
                  ))}
                  {tickerSearch.length > 0 && filteredTickers.length === 0 && (
                    <View style={styles.noResults}>
                      <Feather name="search" size={36} color={Colors.light.gray300} />
                      <Text style={styles.noResultsTitle}>No matches for "{tickerSearch}"</Text>
                      <Text style={styles.noResultsDesc}>Try a different search, or add it as a custom ticker below.</Text>
                    </View>
                  )}
                  {tickerSearch.length > 0 && (
                    <Pressable
                      style={styles.customTickerBtn}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setPendingTicker({ symbol: tickerSearch.toUpperCase(), name: tickerSearch.toUpperCase(), exchange: "CUSTOM" });
                        setPendingTickerAmount("");
                      }}
                    >
                      <Ionicons name="add-circle-outline" size={18} color={Colors.light.tint} />
                      <Text style={styles.customTickerBtnText}>+ Add Custom Ticker "{tickerSearch.toUpperCase()}"</Text>
                    </Pressable>
                  )}
                  {tickerSearch.length === 0 && filteredTickers.length === 0 && addTickerAssetKey && !TICKER_VALID_ASSET_KEYS.has(addTickerAssetKey) && (
                    <View style={styles.noResults}>
                      <Feather name="file-text" size={36} color={Colors.light.gray300} />
                      <Text style={styles.noResultsTitle}>No listed tickers for this class</Text>
                      <Text style={styles.noResultsDesc}>Use "Add Custom Asset" above to add a named position with an amount.</Text>
                    </View>
                  )}
                  {tickerSearch.length === 0 && filteredTickers.length > 0 && (
                    <Text style={styles.browseHint}>
                      {addTickerAssetKey
                        ? `Showing ${filteredTickers.length} of ${getAssetClassTickerCount(addTickerAssetKey)} tickers. Search to find more.`
                        : `Showing ${filteredTickers.length} tickers. Search to find more.`}
                    </Text>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Add / Edit Custom Entry Modal ────────────────────────────────── */}
      <Modal visible={showAddCustomEntry} animationType="fade" transparent>
        <KeyboardAvoidingView
          style={styles.logModalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { setShowAddCustomEntry(false); setEditingCustomEntry(null); }} />
          <View style={[styles.logModalCard, keyboardOffset > 0 && { marginBottom: keyboardOffset }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingCustomEntry ? "Edit Position" : "Add Position"}</Text>
              <Pressable onPress={() => { setShowAddCustomEntry(false); setEditingCustomEntry(null); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <Text style={styles.fieldLabel}>Label</Text>
            <TextInput
              style={styles.searchInput}
              value={customEntryLabel}
              onChangeText={setCustomEntryLabel}
              placeholder="e.g. ING Savings, Investment Property"
              placeholderTextColor={Colors.light.gray300}
              autoFocus={!editingCustomEntry}
              returnKeyType="next"
            />
            <Text style={styles.fieldLabel}>Amount</Text>
            <View style={styles.amountRow}>
              <Text style={styles.amountCurr}>{curr}</Text>
              <TextInput
                style={styles.amountInput}
                value={customEntryAmount}
                onChangeText={(v) => setCustomEntryAmount(v.replace(/[^0-9.]/g, ""))}
                placeholder="0"
                placeholderTextColor={Colors.light.gray300}
                keyboardType="decimal-pad"
                returnKeyType="done"
                selectTextOnFocus
              />
            </View>
            <Pressable
              style={[styles.saveBtn, (!customEntryLabel.trim()) && styles.saveBtnDisabled]}
              disabled={!customEntryLabel.trim()}
              onPress={handleSaveCustomEntry}
            >
              <Text style={styles.saveBtnText}>{editingCustomEntry ? "Save Changes" : "Add Position"}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Add / Edit DCA Schedule Modal ────────────────────────────────── */}
      <Modal visible={showAddSchedule} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingScheduleId ? "Edit Schedule" : "New DCA Schedule"}</Text>
              <Pressable onPress={() => { setShowAddSchedule(false); resetSchedForm(); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Amount per investment</Text>
              <View style={styles.amountRow}>
                <Text style={styles.amountCurr}>{curr}</Text>
                <TextInput
                  style={styles.amountInput}
                  value={schedAmount}
                  onChangeText={setSchedAmount}
                  placeholder="500"
                  placeholderTextColor={Colors.light.gray300}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  selectTextOnFocus
                />
              </View>

              <Text style={styles.fieldLabel}>Frequency</Text>
              <View style={styles.freqRow}>
                {FREQ_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.value}
                    style={[styles.freqChip, schedFreq === opt.value && styles.freqChipActive]}
                    onPress={() => setSchedFreq(opt.value)}
                  >
                    <Text style={[styles.freqChipText, schedFreq === opt.value && styles.freqChipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {(schedFreq === "weekly" || schedFreq === "fortnightly") && (
                <>
                  <Text style={styles.fieldLabel}>Day of Week</Text>
                  <View style={styles.dayRow}>
                    {DAY_NAMES.map((d, i) => (
                      <Pressable
                        key={d}
                        style={[styles.dayChip, schedDayOfWeek === i && styles.dayChipActive]}
                        onPress={() => setSchedDayOfWeek(i)}
                      >
                        <Text style={[styles.dayChipText, schedDayOfWeek === i && styles.dayChipTextActive]}>{d}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {(schedFreq === "monthly" || schedFreq === "quarterly" || schedFreq === "biyearly" || schedFreq === "annually") && (
                <>
                  <Text style={styles.fieldLabel}>Day of Month</Text>
                  <View style={styles.dayMonthGrid}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <Pressable
                        key={d}
                        style={[styles.dayGridChip, schedDay === d && styles.dayGridChipActive]}
                        onPress={() => setSchedDay(d)}
                      >
                        <Text style={[styles.dayGridChipText, schedDay === d && styles.dayGridChipTextActive]}>{d}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              <View style={styles.schedModeRow}>
                <Pressable
                  style={[styles.schedModeChip, !schedUseCycle && styles.schedModeChipActive]}
                  onPress={() => setSchedUseCycle(false)}
                >
                  <Text style={[styles.schedModeChipText, !schedUseCycle && styles.schedModeChipTextActive]}>Standard</Text>
                </Pressable>
                <Pressable
                  style={[styles.schedModeChip, schedUseCycle && styles.schedModeChipActive]}
                  onPress={() => setSchedUseCycle(true)}
                >
                  <Ionicons name="repeat" size={14} color={schedUseCycle ? Colors.light.tintDark : Colors.light.textSecondary} />
                  <Text style={[styles.schedModeChipText, schedUseCycle && styles.schedModeChipTextActive]}>Cycle</Text>
                </Pressable>
              </View>

              {!schedUseCycle ? (
                <>
                  <Text style={styles.fieldLabel}>Ticker Allocations</Text>
                  <View style={styles.schedTickerSearchWrap}>
                    <Feather name="search" size={14} color={Colors.light.gray300} />
                    <TextInput
                      style={styles.schedTickerSearchInput}
                      value={schedTickerSearch}
                      onChangeText={setSchedTickerSearch}
                      placeholder="Search all tickers..."
                      placeholderTextColor={Colors.light.gray300}
                    />
                    {schedTickerSearch.length > 0 && (
                      <Pressable onPress={() => setSchedTickerSearch("")}>
                        <Ionicons name="close-circle" size={16} color={Colors.light.gray300} />
                      </Pressable>
                    )}
                  </View>
                  {schedTickerAllocs.length > 0 && (
                    <View style={styles.schedSelectedBadges}>
                      {schedTickerAllocs.map((ta) => (
                        <View key={ta.tickerId} style={styles.schedSelectedBadge}>
                          <Text style={styles.schedSelectedBadgeText}>{ta.symbol}</Text>
                          <Pressable onPress={() => toggleSchedTicker(ta.tickerId, ta.symbol)}>
                            <Ionicons name="close" size={12} color={Colors.light.tintDark} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  )}
                  <ScrollView style={styles.schedTickerList} contentContainerStyle={styles.schedTickerListContent} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                    {schedBrowseTickers.map((t) => {
                      const alloc = schedTickerAllocs.find((a) => a.tickerId === t.id || a.symbol.toUpperCase() === t.symbol.toUpperCase());
                      const isChecked = !!alloc;
                      return (
                        <View key={t.id} style={styles.schedTickerItem}>
                          <Pressable style={styles.schedTickerCheck} onPress={() => toggleSchedTicker(t.id, t.symbol)}>
                            <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
                              {isChecked && <Ionicons name="checkmark" size={14} color={Colors.light.white} />}
                            </View>
                            <View>
                              <Text style={styles.schedTickerSymbol}>{t.symbol}</Text>
                              <Text style={styles.schedTickerName}>{t.name}</Text>
                            </View>
                          </Pressable>
                          {isChecked && (
                            <View style={styles.schedTickerInputRow}>
                              <Pressable style={styles.modeToggle} onPress={() => toggleSchedTickerMode(t.id)}>
                                <Text style={styles.modeToggleText}>{alloc!.mode === "fixed" ? curr : "%"}</Text>
                              </Pressable>
                              <TextInput
                                style={styles.schedTickerInput}
                                value={alloc!.value === 0 ? "" : alloc!.value.toString()}
                                onChangeText={(v) => updateSchedTickerValue(t.id, v)}
                                keyboardType="decimal-pad"
                                placeholder="0"
                                placeholderTextColor={Colors.light.gray300}
                                selectTextOnFocus
                              />
                              {alloc!.mode === "fixed" && parseFloat(schedAmount) > 0 && alloc!.value > 0 && (
                                <Text style={styles.schedTickerPctHint}>
                                  {((alloc!.value / parseFloat(schedAmount)) * 100).toFixed(1)}%
                                </Text>
                              )}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </ScrollView>

                  {schedTickerAllocTotal.exceeds && (
                    <Text style={styles.schedAllocError}>
                      Allocations exceed total ({curr}{schedTickerAllocTotal.fixedSum.toFixed(0)} fixed + {schedTickerAllocTotal.pctSum}% &gt; {curr}{schedTickerAllocTotal.totalAmount})
                    </Text>
                  )}
                </>
              ) : (
                <>
                  <Text style={styles.fieldLabel}>Cycle Steps</Text>
                  <Text style={styles.cycleHintText}>
                    Each step runs in sequence. After the last step, the cycle repeats from step 1.
                  </Text>
                  {schedCycleSteps.map((step, i) => (
                    <View key={i} style={styles.cycleStepItem}>
                      <View style={styles.cycleStepNumber}>
                        <Text style={styles.cycleStepNumberText}>{i + 1}</Text>
                      </View>
                      <Text style={styles.cycleStepItemTicker}>{step.ticker}</Text>
                      <Text style={styles.cycleStepItemAmount}>{curr}{step.amount.toLocaleString()}</Text>
                      <Pressable onPress={() => {
                        setSchedCycleSteps((prev) => prev.filter((_, idx) => idx !== i));
                      }}>
                        <Ionicons name="close-circle" size={20} color={Colors.light.danger} />
                      </Pressable>
                    </View>
                  ))}
                  <View style={styles.addCycleStepRow}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.cycleTickerSearchWrap}>
                        <Feather name="search" size={13} color={Colors.light.gray300} />
                        <TextInput
                          style={styles.cycleStepTickerInput}
                          value={cycleStepTicker}
                          onChangeText={(v) => {
                            setCycleStepTicker(v.toUpperCase());
                            setCycleDropdownOpen(true);
                          }}
                          placeholder="Search ticker..."
                          placeholderTextColor={Colors.light.gray300}
                          autoCorrect={false}
                          autoCapitalize="characters"
                        />
                        {cycleStepTicker.length > 0 && (
                          <Pressable onPress={() => { setCycleStepTicker(""); setCycleDropdownOpen(false); }}>
                            <Ionicons name="close-circle" size={14} color={Colors.light.gray300} />
                          </Pressable>
                        )}
                      </View>
                      {cycleDropdownOpen && cycleTickerSuggestions.length > 0 && (
                        <View style={styles.cycleTickerDropdown}>
                          {cycleTickerSuggestions.map((s) => (
                            <Pressable
                              key={s.symbol + s.exchange}
                              style={styles.cycleTickerSuggestion}
                              onPress={() => { setCycleStepTicker(s.symbol); setCycleDropdownOpen(false); }}
                            >
                              <Text style={styles.cycleTickerSuggSymbol}>{s.symbol}</Text>
                              <Text style={styles.cycleTickerSuggName} numberOfLines={1}>{s.name}</Text>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                    <View style={styles.cycleStepAmountWrap}>
                      <Text style={styles.amountCurr}>{curr}</Text>
                      <TextInput
                        style={styles.cycleStepAmountInput}
                        value={cycleStepAmount}
                        onChangeText={(v) => setCycleStepAmount(v.replace(/[^0-9.]/g, ""))}
                        placeholder="0"
                        placeholderTextColor={Colors.light.gray300}
                        keyboardType="decimal-pad"
                      />
                    </View>
                    {schedFreq !== "daily" && (
                      <Pressable
                        style={[styles.cycleStepDayBtn, cycleStepDay !== null && styles.cycleStepDayBtnActive]}
                        onPress={() => {
                          if (cycleStepDay !== null) {
                            setCycleStepDay(null);
                          } else {
                            setCycleStepDay(schedFreq === "weekly" || schedFreq === "fortnightly" ? schedDayOfWeek : schedDay);
                          }
                        }}
                      >
                        <Ionicons name="calendar-outline" size={14} color={cycleStepDay !== null ? Colors.light.tint : Colors.light.gray300} />
                      </Pressable>
                    )}
                    <Pressable
                      style={[styles.addCycleStepBtn, (!cycleStepTicker.trim() || !(parseFloat(cycleStepAmount) > 0)) && styles.saveBtnDisabled]}
                      disabled={!cycleStepTicker.trim() || !(parseFloat(cycleStepAmount) > 0)}
                      onPress={() => {
                        const amt = parseFloat(cycleStepAmount) || 0;
                        if (cycleStepTicker.trim() && amt > 0) {
                          const step: CycleStep = { ticker: cycleStepTicker.trim(), amount: amt };
                          if (cycleStepDay !== null) {
                            if (schedFreq === "weekly" || schedFreq === "fortnightly") {
                              step.dayOfWeek = cycleStepDay;
                            } else if (schedFreq !== "daily") {
                              step.dayOfMonth = cycleStepDay;
                            }
                          }
                          setSchedCycleSteps((prev) => [...prev, step]);
                          setCycleStepTicker("");
                          setCycleStepAmount("");
                          setCycleStepDay(null);
                        }
                      }}
                    >
                      <Ionicons name="add" size={20} color={Colors.light.white} />
                    </Pressable>
                  </View>
                  {cycleStepDay !== null && schedFreq !== "daily" && (
                    <View style={styles.cycleStepDayRow}>
                      <Text style={styles.cycleStepDayLabel}>
                        Step day: {(schedFreq === "weekly" || schedFreq === "fortnightly") ? DAY_NAMES[cycleStepDay] : `${cycleStepDay}${cycleStepDay === 1 ? "st" : cycleStepDay === 2 ? "nd" : cycleStepDay === 3 ? "rd" : "th"}`}
                      </Text>
                      <View style={styles.cycleStepDayControls}>
                        <Pressable onPress={() => {
                          if (schedFreq === "weekly" || schedFreq === "fortnightly") {
                            setCycleStepDay((cycleStepDay - 1 + 7) % 7);
                          } else {
                            setCycleStepDay(Math.max(1, cycleStepDay - 1));
                          }
                        }}>
                          <Ionicons name="remove-circle-outline" size={22} color={Colors.light.textSecondary} />
                        </Pressable>
                        <Pressable onPress={() => {
                          if (schedFreq === "weekly" || schedFreq === "fortnightly") {
                            setCycleStepDay((cycleStepDay + 1) % 7);
                          } else {
                            setCycleStepDay(Math.min(28, cycleStepDay + 1));
                          }
                        }}>
                          <Ionicons name="add-circle-outline" size={22} color={Colors.light.textSecondary} />
                        </Pressable>
                      </View>
                    </View>
                  )}
                  {schedCycleSteps.length > 0 && (
                    <Text style={styles.cycleTotalText}>
                      Cycle total: {curr}{schedCycleSteps.reduce((s, step) => s + step.amount, 0).toLocaleString()} over {schedCycleSteps.length} step{schedCycleSteps.length !== 1 ? "s" : ""}
                    </Text>
                  )}
                </>
              )}

              <Pressable
                style={[
                  styles.saveBtn,
                  (schedUseCycle
                    ? schedCycleSteps.length === 0
                    : (!(parseFloat(schedAmount) > 0) || schedTickerAllocTotal.exceeds)
                  ) && styles.saveBtnDisabled
                ]}
                disabled={schedUseCycle
                  ? schedCycleSteps.length === 0
                  : (!(parseFloat(schedAmount) > 0) || schedTickerAllocTotal.exceeds)
                }
                onPress={handleSaveSchedule}
              >
                <Text style={styles.saveBtnText}>{editingScheduleId ? "Update Schedule" : "Create Schedule"}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Log DCA Confirm Modal ─────────────────────────────────────────── */}
      <Modal visible={!!logConfirmModal} animationType="fade" transparent>
        <KeyboardAvoidingView
          style={styles.logModalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => { setLogConfirmModal(null); setLogActualAmount(""); }} />
          <View style={[styles.logModalCard, keyboardOffset > 0 && { marginBottom: keyboardOffset }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Investment</Text>
              <Pressable onPress={() => { setLogConfirmModal(null); setLogActualAmount(""); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            {logConfirmModal && (
              <>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.light.textSecondary, marginBottom: 4 }}>
                  Scheduled: {curr}{logConfirmModal.targetAmount.toLocaleString()}
                </Text>
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.light.text, marginBottom: 12 }}>
                  Enter the actual amount invested:
                </Text>
                <View style={styles.logConfirmInputRow}>
                  <Text style={styles.logConfirmCurr}>{curr}</Text>
                  <TextInput
                    style={styles.logConfirmInput}
                    value={logActualAmount}
                    onChangeText={(v) => setLogActualAmount(v.replace(/[^0-9.]/g, ""))}
                    keyboardType="decimal-pad"
                    placeholder={logConfirmModal.targetAmount.toString()}
                    placeholderTextColor={Colors.light.gray300}
                    selectTextOnFocus
                    autoFocus
                  />
                </View>
                {(() => {
                  const actual = parseFloat(logActualAmount) || 0;
                  const target = logConfirmModal.targetAmount;
                  const diff = actual - target;
                  if (Math.abs(diff) < 0.01) return null;
                  return (
                    <Text style={[styles.logVarianceText, diff > 0 ? styles.logVarianceOver : styles.logVarianceUnder]}>
                      {diff > 0 ? `+${curr}${diff.toFixed(2)} over target` : `-${curr}${Math.abs(diff).toFixed(2)} under target`}
                    </Text>
                  );
                })()}
                <Pressable
                  style={[styles.saveBtn, !(parseFloat(logActualAmount) > 0) && styles.saveBtnDisabled]}
                  disabled={!(parseFloat(logActualAmount) > 0)}
                  onPress={handleConfirmLog}
                >
                  <Text style={styles.saveBtnText}>Confirm Investment</Text>
                </Pressable>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  pageTitle: {
    fontSize: 28,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    marginBottom: 4,
  },
  pageSubnote: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 20,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderLeftWidth: 3,
    borderLeftColor: Colors.light.tint,
  },
  pageSubnoteLink: {
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  section: {
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  totalBadgeSmall: {
    backgroundColor: Colors.light.emeraldMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  totalBadgeText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.light.emeraldMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  // Asset class card
  assetClassCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  assetClassHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  assetClassDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  assetClassName: {
    flex: 1,
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  assetClassTotal: {
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    marginRight: 8,
  },
  addPositionBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.light.emeraldMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteClassBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.light.dangerMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  classEmptyText: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    paddingVertical: 6,
    paddingLeft: 18,
    fontStyle: "italic",
  },
  // Position rows
  positionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.light.gray100,
  },
  positionInfo: {
    flex: 1,
  },
  positionRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tickerSymbol: {
    fontSize: 14,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  tickerName: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
  entryAmount: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  allocInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  allocCurr: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
  },
  allocInput: {
    minWidth: 72,
    maxWidth: 120,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    textAlign: "right",
    paddingHorizontal: 8,
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  // DCA Schedule cards
  scheduleCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  scheduleTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  scheduleInfo: { flex: 1 },
  scheduleAmount: {
    fontSize: 20,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  scheduleFreq: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  scheduleActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.gray100,
  },
  toggleBtnActive: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  toggleText: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
  },
  toggleTextActive: {
    color: Colors.light.tintDark,
  },
  schedTickerBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  schedTickerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: Colors.light.emeraldMuted,
  },
  schedTickerBadgeText: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  scheduleBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: Colors.light.gray100,
    paddingTop: 12,
  },
  logBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.emeraldMuted,
  },
  logBtnText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  logBtnDisabled: {
    backgroundColor: Colors.light.gray100,
    opacity: 0.6,
  },
  logBtnTextDisabled: {
    color: Colors.light.gray300,
  },
  // Log entries
  logEntry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  logIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  logIconDone: { backgroundColor: Colors.light.emeraldMuted },
  logIconSkip: { backgroundColor: Colors.light.dangerMuted },
  logInfo: { flex: 1 },
  logAmount: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  logDate: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  logTickers: {
    flexDirection: "row",
    gap: 4,
  },
  logTickerText: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
    backgroundColor: Colors.light.emeraldMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
  },
  logActions: {
    flexDirection: "row",
    gap: 8,
  },
  customAssetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.emeraldMuted,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: Colors.light.tint,
  },
  customAssetBtnText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 14,
    color: Colors.light.tintDark,
    flex: 1,
  },
  // Center-aligned Log DCA modal
  logModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  logModalCard: {
    backgroundColor: Colors.light.white,
    borderRadius: 20,
    padding: 24,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: Colors.light.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  searchInput: {
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
    marginBottom: 12,
  },
  tickerList: { maxHeight: 400 },
  tickerOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  tickerOptInfo: { flex: 1 },
  tickerOptSymbol: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  tickerOptName: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  tickerOptRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  tickerOptExchange: {
    fontSize: 10,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.gray300,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
  },
  exchangeScroll: {
    marginBottom: 8,
    maxHeight: 36,
  },
  exchangeScrollContent: {
    gap: 6,
    paddingRight: 8,
  },
  exchangeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
  },
  exchangeChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  exchangeChipText: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
  },
  exchangeChipTextActive: { color: Colors.light.tintDark },
  exchangeChipCount: {
    fontSize: 10,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
  },
  exchangeChipCountActive: { color: Colors.light.tint },
  noResults: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 10,
  },
  noResultsTitle: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    textAlign: "center",
    marginTop: 4,
  },
  noResultsDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 18,
  },
  noResultsActions: {
    marginTop: 12,
    gap: 10,
    width: "100%",
  },
  noResultsAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
  },
  noResultsAddText: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  noResultsClearBtn: {
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
  },
  noResultsClearText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  browseHint: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    textAlign: "center",
    paddingVertical: 16,
  },
  // Custom entry + schedule form
  fieldLabel: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 8,
    marginTop: 16,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  amountCurr: {
    fontSize: 20,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
  },
  amountInput: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 16,
    fontSize: 20,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  freqRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  freqChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
  },
  freqChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  freqChipText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  freqChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
  dayRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    minWidth: 40,
    alignItems: "center",
  },
  dayChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  dayChipText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  dayChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
  dayMonthGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  dayGridChip: {
    width: 40,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    alignItems: "center",
    justifyContent: "center",
  },
  dayGridChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  dayGridChipText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  dayGridChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
  schedTickerSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  schedTickerSearchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  schedSelectedBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  schedSelectedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.light.emeraldMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  schedSelectedBadgeText: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  schedTickerList: {
    maxHeight: 220,
  },
  schedTickerListContent: {
    gap: 8,
    paddingBottom: 4,
  },
  schedTickerItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.light.card,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  schedTickerCheck: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.light.gray200,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: Colors.light.tint,
    borderColor: Colors.light.tint,
  },
  schedTickerSymbol: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  schedTickerName: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
  schedTickerInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  modeToggle: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: Colors.light.inputBg,
  },
  modeToggleText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  schedTickerInput: {
    width: 64,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    textAlign: "right",
    paddingHorizontal: 8,
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  schedTickerPctHint: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    color: Colors.light.textSecondary,
    marginLeft: 4,
  },
  schedAllocError: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: Colors.light.danger,
    marginBottom: 8,
    textAlign: "center",
  },
  saveBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  logConfirmInputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.light.inputBg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  logConfirmCurr: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 18,
    color: Colors.light.textSecondary,
    marginRight: 6,
  },
  logConfirmInput: {
    flex: 1,
    fontFamily: "DMSans_600SemiBold",
    fontSize: 22,
    color: Colors.light.text,
  },
  logVarianceText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 8,
  },
  logVarianceOver: { color: Colors.light.accent },
  logVarianceUnder: { color: Colors.light.tint },
  contextBadge: {
    backgroundColor: Colors.light.emeraldMuted,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 10,
    alignSelf: "flex-start",
  },
  contextBadgeText: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tintDark,
  },
  customTickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.light.tint,
    borderStyle: "dashed",
  },
  customTickerBtnText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tint,
  },
  pendingTickerName: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 16,
  },
  pendingTickerActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    gap: 12,
  },
  pendingSkipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  pendingSkipText: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  pendingAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.light.tint,
  },
  pendingAddText: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  schedModeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
    marginTop: 12,
  },
  schedModeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
  },
  schedModeChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  schedModeChipText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  schedModeChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
  cycleHintText: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 12,
    lineHeight: 18,
  },
  cycleStepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: Colors.light.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    marginBottom: 6,
  },
  cycleStepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  cycleStepNumberText: {
    fontSize: 12,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.white,
  },
  cycleStepItemTicker: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  cycleStepItemAmount: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginRight: 4,
  },
  addCycleStepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 8,
  },
  cycleTickerSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 10,
    gap: 6,
  },
  cycleStepTickerInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  cycleTickerDropdown: {
    marginTop: 2,
    backgroundColor: Colors.light.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.border,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  cycleTickerSuggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  cycleTickerSuggSymbol: {
    fontSize: 13,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    width: 56,
  },
  cycleTickerSuggName: {
    flex: 1,
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  cycleStepAmountWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 10,
    flex: 1,
  },
  cycleStepAmountInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    textAlign: "right" as const,
  },
  cycleStepDayBtn: {
    width: 36,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.light.gray100,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.light.gray200,
  },
  cycleStepDayBtnActive: {
    borderColor: Colors.light.tint,
    backgroundColor: Colors.light.emeraldMuted,
  },
  cycleStepDayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginTop: 4,
    backgroundColor: Colors.light.emeraldMuted,
    borderRadius: 10,
    paddingLeft: 12,
    paddingRight: 8,
  },
  cycleStepDayLabel: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tintDark,
  },
  cycleStepDayControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addCycleStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  cycleTotalText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tintDark,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 4,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusChipText: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
  },
  editToggle: {
    marginLeft: "auto",
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.light.inputBg,
    alignItems: "center",
    justifyContent: "center",
  },
  editToggleActive: {
    backgroundColor: Colors.light.tint,
  },
  deleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(255,59,48,0.08)",
  },
  deleteText: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.danger,
  },
  successOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  successCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  successText: {
    fontSize: 20,
    fontFamily: "DMSans_700Bold",
    color: "#fff",
  },
});
