import React, { useState, useMemo, useEffect, useRef } from "react";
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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { DCAFrequency, InvestmentLogEntry, DCATickerAllocation, SECURITY_TYPE_LABELS, SecurityType, Ticker, getAssetKeyForTicker, computeTickerTotalsByAssetKey } from "@/lib/storage";
import { searchTickers, EXCHANGES, getExchangeTickerCount } from "@/lib/tickers";

const FREQ_OPTIONS: { label: string; value: DCAFrequency }[] = [
  { label: "Weekly", value: "weekly" },
  { label: "Bi-weekly", value: "biweekly" },
  { label: "Monthly", value: "monthly" },
  { label: "Quarterly", value: "quarterly" },
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const SECURITY_TYPE_ORDER: SecurityType[] = ["stock", "etf", "crypto", "bond", "commodity", "reit", "other"];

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
    addInvestmentLog,
    logDCAInvestment,
    reverseDCAInvestment,
    updateInvestmentLog,
    removeInvestmentLog,
    unsyncedHoldingKeys,
    syncHoldingsForKeys,
    removeUnsyncedHoldingKeys,
    actualHoldings,
    assetLabels,
    assetColors,
    assetClasses,
    reconciliationTargets,
    clearReconciliation,
    setActualHoldings,
    acknowledgeDiscrepancy,
    acknowledgedDiscrepancies,
    reconciliationTolerance,
  } = useApp();

  const [showAddTicker, setShowAddTicker] = useState(false);
  const [tickerSearch, setTickerSearch] = useState("");
  const [selectedExchange, setSelectedExchange] = useState("ALL");
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [schedAmount, setSchedAmount] = useState("");
  const [schedFreq, setSchedFreq] = useState<DCAFrequency>("monthly");
  const [schedDay, setSchedDay] = useState(1);
  const [schedDayOfWeek, setSchedDayOfWeek] = useState(1);
  const [schedTickerAllocs, setSchedTickerAllocs] = useState<DCATickerAllocation[]>([]);
  const [schedTickerSearch, setSchedTickerSearch] = useState("");

  const [tickerAllocStr, setTickerAllocStr] = useState<Record<string, string>>({});
  const [focusedTickerId, setFocusedTickerId] = useState<string | null>(null);
  const [holdingSyncPrompt, setHoldingSyncPrompt] = useState<{
    keys: string[];
    details: { assetKey: string; label: string; holdingVal: number; tickerTotal: number }[];
  } | null>(null);
  const [tickerDeleteConfirm, setTickerDeleteConfirm] = useState<{ ticker: Ticker } | null>(null);
  const [logConfirmModal, setLogConfirmModal] = useState<{ scheduleId: string; targetAmount: number } | null>(null);
  const [logActualAmount, setLogActualAmount] = useState("");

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

  useEffect(() => {
    if (unsyncedHoldingKeys.length === 0) return;
    const totals = computeTickerTotalsByAssetKey(tickers, assetClasses);
    const affectedKeys: string[] = [];
    const details: { assetKey: string; label: string; holdingVal: number; tickerTotal: number }[] = [];
    for (const key of unsyncedHoldingKeys) {
      if (acknowledgedDiscrepancies.includes(key)) continue;
      const tickerTotal = totals[key] || 0;
      if (tickerTotal > 0) {
        const holdingVal = actualHoldings[key] || 0;
        if (Math.abs(holdingVal - tickerTotal) >= 0.02) {
          affectedKeys.push(key);
          details.push({
            assetKey: key,
            label: assetLabels[key] || key,
            holdingVal,
            tickerTotal,
          });
        }
      }
    }
    if (affectedKeys.length > 0 && !holdingSyncPrompt) {
      setHoldingSyncPrompt({ keys: affectedKeys, details });
    }
  }, [tickers, unsyncedHoldingKeys, actualHoldings, assetLabels, assetClasses, acknowledgedDiscrepancies]);

  const tickerTotal = useMemo(() => tickers.reduce((s, t) => s + t.allocation, 0), [tickers]);

  const reconciliationInfo = useMemo(() => {
    if (reconciliationTargets.length === 0) return null;
    const totals = computeTickerTotalsByAssetKey(tickers, assetClasses);
    const items = reconciliationTargets.map((rt) => {
      const currentAllocated = totals[rt.assetKey] || 0;
      const remaining = rt.targetTotal - currentAllocated;
      return { ...rt, currentAllocated, remaining };
    });
    const effectiveTolerance = reconciliationTolerance === 0 ? 0.02 : reconciliationTolerance;
    const allBalanced = items.every((i) => Math.abs(i.remaining) <= effectiveTolerance);
    return { items, allBalanced, effectiveTolerance };
  }, [reconciliationTargets, tickers, assetClasses, reconciliationTolerance]);

  const filteredTickers = useMemo(() => {
    const results = searchTickers(tickerSearch, selectedExchange, 50);
    return results.filter((t) => !tickers.find((ex) => ex.symbol === t.symbol));
  }, [tickerSearch, selectedExchange, tickers]);

  const schedBrowseTickers = useMemo(() => {
    if (!schedTickerSearch.trim()) {
      return tickers;
    }
    const results = searchTickers(schedTickerSearch, "ALL", 30);
    return results.map((r) => {
      const existing = tickers.find((t) => t.symbol === r.symbol);
      return existing || {
        id: r.symbol + "_" + r.exchange,
        symbol: r.symbol,
        name: r.name,
        allocation: 0,
        securityType: (r.type || "stock") as SecurityType,
      };
    });
  }, [schedTickerSearch, tickers]);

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

  const groupedTickers = useMemo(() => {
    const groups: Partial<Record<SecurityType, typeof tickers>> = {};
    tickers.forEach((t) => {
      const type = t.securityType || "other";
      if (!groups[type]) groups[type] = [];
      groups[type]!.push(t);
    });
    return groups;
  }, [tickers]);

  const curr = profile?.currency || "$";

  const resetSchedForm = () => {
    setSchedAmount("");
    setSchedFreq("monthly");
    setSchedDay(1);
    setSchedDayOfWeek(1);
    setSchedTickerAllocs([]);
    setSchedTickerSearch("");
    setEditingScheduleId(null);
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
    setShowAddSchedule(true);
  };

  const handleSaveSchedule = async () => {
    const amount = parseFloat(schedAmount);
    if (!amount || amount <= 0) return;
    if (schedTickerAllocTotal.exceeds) return;

    for (const ta of schedTickerAllocs) {
      const existsInPortfolio = tickers.find(
        (t) => t.symbol.toUpperCase() === ta.symbol.toUpperCase()
      );
      if (!existsInPortfolio) {
        await addTicker(ta.symbol.toUpperCase(), ta.symbol, undefined);
      }
    }

    if (editingScheduleId) {
      await updateDCASchedule(editingScheduleId, {
        amount,
        frequency: schedFreq,
        dayOfWeek: schedDayOfWeek,
        dayOfMonth: schedDay,
        tickerAllocations: schedTickerAllocs.length > 0 ? schedTickerAllocs : undefined,
      });
    } else {
      await addDCASchedule({
        amount,
        frequency: schedFreq,
        dayOfWeek: schedDayOfWeek,
        dayOfMonth: schedDay,
        timeHour: 9,
        timeMinute: 0,
        active: true,
        tickerAllocations: schedTickerAllocs.length > 0 ? schedTickerAllocs : undefined,
      });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowAddSchedule(false);
    resetSchedForm();
  };

  const handleLogInvestment = (scheduleId: string) => {
    const schedule = dcaSchedules.find((s) => s.id === scheduleId);
    if (!schedule) return;
    setLogConfirmModal({ scheduleId, targetAmount: schedule.amount });
    setLogActualAmount(schedule.amount.toString());
  };

  const handleConfirmLog = async () => {
    if (!logConfirmModal) return;
    const actualAmount = parseFloat(logActualAmount) || 0;
    if (actualAmount <= 0) return;
    await logDCAInvestment(logConfirmModal.scheduleId, actualAmount);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLogConfirmModal(null);
    setLogActualAmount("");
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
        a.tickerId === tickerId
          ? { ...a, mode: a.mode === "fixed" ? "percentage" : "fixed" }
          : a
      )
    );
  };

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

        {reconciliationInfo && (
          <View style={styles.reconcileBanner}>
            <View style={styles.reconcileHeader}>
              <Feather name="refresh-cw" size={16} color={Colors.light.accent} />
              <Text style={styles.reconcileTitle}>Allocate Balances</Text>
              <Pressable onPress={() => { clearReconciliation(); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}>
                <Feather name="x" size={18} color={Colors.light.gray400} />
              </Pressable>
            </View>
            <Text style={styles.reconcileSubtitle}>
              Update your individual investments below to match your new total target.
            </Text>
            {reconciliationInfo.items.map((item) => (
              <View key={item.assetKey} style={styles.reconcileRow}>
                <Text style={styles.reconcileLabel}>{item.label}</Text>
                <View style={styles.reconcileNums}>
                  <Text style={styles.reconcileNumLabel}>Target: <Text style={styles.reconcileNumVal}>{curr}{item.targetTotal.toLocaleString()}</Text></Text>
                  <Text style={styles.reconcileNumLabel}>Allocated: <Text style={styles.reconcileNumVal}>{curr}{item.currentAllocated.toLocaleString()}</Text></Text>
                  <Text style={[styles.reconcileRemaining, Math.abs(item.remaining) <= reconciliationInfo.effectiveTolerance ? styles.reconcileBalanced : item.remaining > 0 ? styles.reconcileUnder : styles.reconcileOver]}>
                    {Math.abs(item.remaining) <= reconciliationInfo.effectiveTolerance ? "Balanced" : item.remaining > 0 ? `+${curr}${item.remaining.toLocaleString()} remaining` : `-${curr}${Math.abs(item.remaining).toLocaleString()} over`}
                  </Text>
                </View>
              </View>
            ))}
            {reconciliationInfo.allBalanced ? (
              <Pressable
                style={styles.reconcileSyncBtn}
                onPress={async () => {
                  const newHoldings = { ...actualHoldings };
                  for (const item of reconciliationInfo.items) {
                    newHoldings[item.assetKey] = item.currentAllocated;
                  }
                  await setActualHoldings(newHoldings);
                  clearReconciliation();
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }}
              >
                <Feather name="check" size={16} color={Colors.light.white} />
                <Text style={styles.reconcileSyncBtnText}>Save & Sync</Text>
              </Pressable>
            ) : (
              <View style={styles.reconcilePendingWrap}>
                <Text style={styles.reconcilePendingText}>Adjust tickers below to balance, then save.</Text>
                <Pressable
                  style={styles.reconcileAcceptBtn}
                  onPress={async () => {
                    const keys = reconciliationInfo.items.map((i) => i.assetKey);
                    await acknowledgeDiscrepancy(keys);
                    clearReconciliation();
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                >
                  <Feather name="check" size={14} color={Colors.light.textSecondary} />
                  <Text style={styles.reconcileAcceptBtnText}>Accept Discrepancy</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {acknowledgedDiscrepancies.length > 0 && !reconciliationInfo && (
          <View style={styles.discrepancyInfoBanner}>
            <Feather name="info" size={14} color={Colors.light.accent} />
            <Text style={styles.discrepancyInfoText}>
              Note: Investment aggregates are not perfectly aligned with Holding settings. Dashboard headline stats are currently based on your Holding settings.
            </Text>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Tickers</Text>
            <Pressable
              style={styles.addBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowAddTicker(true);
              }}
            >
              <Ionicons name="add" size={18} color={Colors.light.tint} />
            </Pressable>
          </View>

          {tickers.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="bar-chart-2" size={32} color={Colors.light.gray300} />
              <Text style={styles.emptyText}>Add tickers to start your DCA plan</Text>
            </View>
          ) : (
            <>
              <View style={[styles.totalBadge, tickerTotal > 0 ? styles.totalOk : styles.totalWarn]}>
                <Text style={[styles.totalText, tickerTotal > 0 ? styles.totalTextOk : styles.totalTextWarn]}>
                  Total: {curr}{tickerTotal.toLocaleString()}
                </Text>
              </View>
              {SECURITY_TYPE_ORDER.filter((type) => groupedTickers[type] && groupedTickers[type]!.length > 0).map((type) => {
                const group = groupedTickers[type]!;
                const groupTotal = group.reduce((s, t) => s + t.allocation, 0);
                const pct = tickerTotal > 0 ? ((groupTotal / tickerTotal) * 100).toFixed(1) : "0.0";
                return (
                  <View key={type} style={styles.groupSection}>
                    <View style={styles.groupHeader}>
                      <Text style={styles.groupLabel}>{SECURITY_TYPE_LABELS[type]}</Text>
                      {tickerTotal > 0 && (
                        <Text style={styles.groupPct}>{pct}%</Text>
                      )}
                    </View>
                    {group.map((ticker) => {
                      const tickerPctOfGroup = group.length > 1 && groupTotal > 0
                        ? (ticker.allocation / groupTotal * 100).toFixed(1)
                        : null;
                      return (
                      <View key={ticker.id} style={styles.tickerRow}>
                        <View style={styles.tickerInfo}>
                          <Text style={styles.tickerSymbol}>{ticker.symbol}</Text>
                          <Text style={styles.tickerName}>{ticker.name}</Text>
                          {tickerPctOfGroup !== null && (
                            <Text style={styles.tickerPctLabel}>{tickerPctOfGroup}%</Text>
                          )}
                        </View>
                        <View style={styles.tickerActions}>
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
                                const sanitized = parts.length > 2
                                  ? parts[0] + "." + parts.slice(1).join("")
                                  : cleaned;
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
                          <Pressable
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                              setTickerDeleteConfirm({ ticker });
                            }}
                          >
                            <Feather name="x" size={18} color={Colors.light.danger} />
                          </Pressable>
                        </View>
                      </View>
                      );
                    })}
                  </View>
                );
              })}
            </>
          )}
        </View>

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
            dcaSchedules.map((schedule) => (
              <View key={schedule.id} style={styles.scheduleCard}>
                <View style={styles.scheduleTop}>
                  <View style={styles.scheduleInfo}>
                    <Text style={styles.scheduleAmount}>{curr}{schedule.amount.toLocaleString()}</Text>
                    <Text style={styles.scheduleFreq}>
                      {FREQ_OPTIONS.find((f) => f.value === schedule.frequency)?.label}
                      {schedule.frequency === "weekly" || schedule.frequency === "biweekly"
                        ? ` on ${DAY_NAMES[schedule.dayOfWeek]}`
                        : ` on the ${schedule.dayOfMonth}${schedule.dayOfMonth === 1 ? "st" : schedule.dayOfMonth === 2 ? "nd" : schedule.dayOfMonth === 3 ? "rd" : "th"}`}
                    </Text>
                  </View>
                  <View style={styles.scheduleActions}>
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        openEditSchedule(schedule.id);
                      }}
                    >
                      <Feather name="edit-2" size={16} color={Colors.light.textSecondary} />
                    </Pressable>
                    <Pressable
                      style={[styles.toggleBtn, schedule.active && styles.toggleBtnActive]}
                      onPress={() => {
                        updateDCASchedule(schedule.id, { active: !schedule.active });
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                    >
                      <Text style={[styles.toggleText, schedule.active && styles.toggleTextActive]}>
                        {schedule.active ? "Active" : "Paused"}
                      </Text>
                    </Pressable>
                  </View>
                </View>
                {schedule.tickerAllocations && schedule.tickerAllocations.length > 0 && (
                  <View style={styles.schedTickerBadges}>
                    {schedule.tickerAllocations.map((ta) => (
                      <View key={ta.tickerId} style={styles.schedTickerBadge}>
                        <Text style={styles.schedTickerBadgeText}>
                          {ta.symbol} {ta.mode === "fixed" ? `${curr}${ta.value}` : `${ta.value}%`}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
                <View style={styles.scheduleBottom}>
                  <Pressable
                    style={[styles.logBtn, !schedule.active && styles.logBtnDisabled]}
                    onPress={() => { if (schedule.active) handleLogInvestment(schedule.id); }}
                    disabled={!schedule.active}
                  >
                    <Ionicons name="checkmark-circle" size={16} color={schedule.active ? Colors.light.tint : Colors.light.gray300} />
                    <Text style={[styles.logBtnText, !schedule.active && styles.logBtnTextDisabled]}>Log to Activity</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      Alert.alert(
                        "Delete Schedule",
                        `Delete this ${curr}${schedule.amount.toLocaleString()} ${FREQ_OPTIONS.find(f => f.value === schedule.frequency)?.label || ""} schedule?`,
                        [
                          { text: "Cancel", style: "cancel" },
                          { text: "Delete", style: "destructive", onPress: () => removeDCASchedule(schedule.id) },
                        ]
                      );
                    }}
                  >
                    <Feather name="trash-2" size={16} color={Colors.light.danger} />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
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
                <Pressable
                  onPress={() => {
                    Alert.alert(
                      "Remove Investment",
                      "Would you like to reverse this investment and reduce the corresponding ticker holding amounts?",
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
                        {
                          text: "Remove Log Only",
                          onPress: () => removeInvestmentLog(entry.id),
                        },
                      ]
                    );
                  }}
                  style={styles.logDeleteBtn}
                >
                  <Feather name="trash-2" size={14} color={Colors.light.danger} />
                </Pressable>
                {entry.status === "pending" && (
                  <View style={styles.logActions}>
                    <Pressable
                      onPress={() => {
                        updateInvestmentLog(entry.id, { status: "completed" });
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      }}
                    >
                      <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        updateInvestmentLog(entry.id, { status: "skipped" });
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                    >
                      <Ionicons name="close-circle" size={22} color={Colors.light.danger} />
                    </Pressable>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Modal visible={showAddTicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Ticker</Text>
              <Pressable onPress={() => { setShowAddTicker(false); setTickerSearch(""); setSelectedExchange("ALL"); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <TextInput
              style={styles.searchInput}
              value={tickerSearch}
              onChangeText={setTickerSearch}
              placeholder="Search by symbol or name..."
              placeholderTextColor={Colors.light.gray300}
              autoFocus
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.exchangeScroll}
              contentContainerStyle={styles.exchangeScrollContent}
            >
              {EXCHANGES.map((ex) => (
                <Pressable
                  key={ex.id}
                  style={[styles.exchangeChip, selectedExchange === ex.id && styles.exchangeChipActive]}
                  onPress={() => setSelectedExchange(ex.id)}
                >
                  <Text style={[styles.exchangeChipText, selectedExchange === ex.id && styles.exchangeChipTextActive]}>
                    {ex.id === "ALL" ? "All" : ex.name}
                  </Text>
                  <Text style={[styles.exchangeChipCount, selectedExchange === ex.id && styles.exchangeChipCountActive]}>
                    {getExchangeTickerCount(ex.id)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <ScrollView style={styles.tickerList} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {filteredTickers.map((t) => (
                <Pressable
                  key={t.symbol}
                  style={styles.tickerOption}
                  onPress={async () => {
                    await addTicker(t.symbol, t.name, t.exchange);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowAddTicker(false);
                    setTickerSearch("");
                    setSelectedExchange("ALL");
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
                  <Text style={styles.noResultsDesc}>
                    Try a different exchange, or add it as a custom ticker.
                  </Text>
                  <View style={styles.noResultsActions}>
                    <Pressable
                      style={styles.noResultsAddBtn}
                      onPress={async () => {
                        await addTicker(tickerSearch.toUpperCase(), tickerSearch.toUpperCase());
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setShowAddTicker(false);
                        setTickerSearch("");
                        setSelectedExchange("ALL");
                      }}
                    >
                      <Ionicons name="add-circle-outline" size={18} color={Colors.light.white} />
                      <Text style={styles.noResultsAddText}>Add "{tickerSearch.toUpperCase()}"</Text>
                    </Pressable>
                    <Pressable
                      style={styles.noResultsClearBtn}
                      onPress={() => setTickerSearch("")}
                    >
                      <Text style={styles.noResultsClearText}>Clear Search</Text>
                    </Pressable>
                  </View>
                </View>
              )}
              {tickerSearch.length === 0 && filteredTickers.length > 0 && (
                <Text style={styles.browseHint}>
                  Showing {filteredTickers.length} of {getExchangeTickerCount(selectedExchange)} tickers. Search to find more.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showAddSchedule} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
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

              {(schedFreq === "weekly" || schedFreq === "biweekly") && (
                <>
                  <Text style={styles.fieldLabel}>Day of Week</Text>
                  <View style={styles.dayRow}>
                    {DAY_NAMES.map((d, i) => (
                      <Pressable
                        key={d}
                        style={[styles.dayChip, schedDayOfWeek === i && styles.dayChipActive]}
                        onPress={() => setSchedDayOfWeek(i)}
                      >
                        <Text style={[styles.dayChipText, schedDayOfWeek === i && styles.dayChipTextActive]}>
                          {d}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {(schedFreq === "monthly" || schedFreq === "quarterly") && (
                <>
                  <Text style={styles.fieldLabel}>Day of Month</Text>
                  <View style={styles.dayMonthGrid}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <Pressable
                        key={d}
                        style={[styles.dayGridChip, schedDay === d && styles.dayGridChipActive]}
                        onPress={() => setSchedDay(d)}
                      >
                        <Text style={[styles.dayGridChipText, schedDay === d && styles.dayGridChipTextActive]}>
                          {d}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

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
              <View style={styles.schedTickerList}>
                {schedBrowseTickers.map((t) => {
                  const alloc = schedTickerAllocs.find((a) => a.tickerId === t.id || a.symbol.toUpperCase() === t.symbol.toUpperCase());
                  const isChecked = !!alloc;
                  return (
                    <View key={t.id} style={styles.schedTickerItem}>
                      <Pressable
                        style={styles.schedTickerCheck}
                        onPress={() => toggleSchedTicker(t.id, t.symbol)}
                      >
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
                          <Pressable
                            style={styles.modeToggle}
                            onPress={() => toggleSchedTickerMode(t.id)}
                          >
                            <Text style={styles.modeToggleText}>
                              {alloc!.mode === "fixed" ? curr : "%"}
                            </Text>
                          </Pressable>
                          <TextInput
                            style={styles.schedTickerInput}
                            value={alloc!.value > 0 ? alloc!.value.toString() : ""}
                            onChangeText={(v) => updateSchedTickerValue(t.id, v)}
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={Colors.light.gray300}
                          />
                          {alloc!.mode === "fixed" && alloc!.value > 0 && (parseFloat(schedAmount) || 0) > 0 && (
                            <Text style={styles.schedTickerPctHint}>
                              {((alloc!.value / (parseFloat(schedAmount) || 1)) * 100).toFixed(1)}%
                            </Text>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {schedTickerAllocTotal.exceeds && (
                <Text style={styles.schedAllocError}>
                  Ticker allocations cannot exceed the total DCA amount.
                </Text>
              )}
              <Pressable
                style={[styles.saveBtn, (!schedAmount || parseFloat(schedAmount) <= 0 || schedTickerAllocTotal.exceeds) && styles.saveBtnDisabled]}
                onPress={handleSaveSchedule}
                disabled={!schedAmount || parseFloat(schedAmount) <= 0 || schedTickerAllocTotal.exceeds}
              >
                <Text style={styles.saveBtnText}>{editingScheduleId ? "Save Changes" : "Create Schedule"}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={!!tickerDeleteConfirm} animationType="fade" transparent>
        <View style={styles.syncModalOverlay}>
          <View style={[styles.syncModal, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.syncModalHeader}>
              <View style={[styles.syncModalIconWrap, { backgroundColor: "rgba(255,107,107,0.12)" }]}>
                <Feather name="trash-2" size={18} color={Colors.light.danger} />
              </View>
              <Text style={styles.syncModalTitle}>Remove {tickerDeleteConfirm?.ticker.symbol}?</Text>
            </View>
            <Text style={styles.syncModalDesc}>
              This ticker has {curr}{tickerDeleteConfirm?.ticker.allocation.toLocaleString()} allocated. How would you like to handle your holdings?
            </Text>
            <View style={styles.syncModalActions}>
              <Pressable
                style={[styles.syncModalUpdateBtn, { backgroundColor: Colors.light.danger }]}
                onPress={async () => {
                  if (!tickerDeleteConfirm) return;
                  await removeTicker(tickerDeleteConfirm.ticker.id);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setTickerDeleteConfirm(null);
                }}
              >
                <Feather name="trash-2" size={16} color={Colors.light.white} />
                <Text style={styles.syncModalUpdateText}>Delete & Sync Holdings</Text>
              </Pressable>
              <Pressable
                style={styles.syncModalUpdateBtn}
                onPress={async () => {
                  if (!tickerDeleteConfirm) return;
                  const ticker = tickerDeleteConfirm.ticker;
                  const assetKey = getAssetKeyForTicker(ticker);
                  const allocationAmount = ticker.allocation;
                  await removeTicker(ticker.id);
                  if (assetKey && allocationAmount > 0) {
                    const restored = { ...actualHoldings };
                    restored[assetKey] = (restored[assetKey] || 0) + allocationAmount;
                    await setActualHoldings(restored);
                    await acknowledgeDiscrepancy([assetKey]);
                  }
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setTickerDeleteConfirm(null);
                }}
              >
                <Feather name="minus-circle" size={16} color={Colors.light.white} />
                <Text style={styles.syncModalUpdateText}>Delete Ticker Only</Text>
              </Pressable>
              <Pressable
                style={styles.syncModalKeepBtn}
                onPress={() => setTickerDeleteConfirm(null)}
              >
                <Text style={styles.syncModalKeepText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!logConfirmModal} animationType="fade" transparent>
        <View style={styles.syncModalOverlay}>
          <View style={[styles.syncModal, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.syncModalHeader}>
              <View style={styles.syncModalIconWrap}>
                <Ionicons name="checkmark-circle" size={18} color={Colors.light.tint} />
              </View>
              <Text style={styles.syncModalTitle}>Log Investment</Text>
            </View>
            <Text style={styles.syncModalDesc}>
              Target: {curr}{logConfirmModal?.targetAmount.toLocaleString()}. Enter the actual amount executed.
            </Text>
            <View style={styles.logConfirmInputRow}>
              <Text style={styles.logConfirmCurr}>{curr}</Text>
              <TextInput
                style={styles.logConfirmInput}
                value={logActualAmount}
                onChangeText={setLogActualAmount}
                keyboardType="decimal-pad"
                selectTextOnFocus
                autoFocus
              />
            </View>
            {logConfirmModal && (() => {
              const actual = parseFloat(logActualAmount) || 0;
              const target = logConfirmModal.targetAmount;
              const diff = actual - target;
              if (Math.abs(diff) >= 0.01) {
                return (
                  <Text style={[styles.logVarianceText, diff > 0 ? styles.logVarianceOver : styles.logVarianceUnder]}>
                    {diff > 0 ? "+" : "-"}{curr}{Math.abs(diff).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {diff > 0 ? "over" : "under"} target
                  </Text>
                );
              }
              return null;
            })()}
            <View style={styles.syncModalActions}>
              <Pressable
                style={[styles.syncModalUpdateBtn, (!logActualAmount || (parseFloat(logActualAmount) || 0) <= 0) && { opacity: 0.5 }]}
                onPress={handleConfirmLog}
                disabled={!logActualAmount || (parseFloat(logActualAmount) || 0) <= 0}
              >
                <Ionicons name="checkmark" size={16} color={Colors.light.white} />
                <Text style={styles.syncModalUpdateText}>Confirm & Log</Text>
              </Pressable>
              <Pressable
                style={styles.syncModalKeepBtn}
                onPress={() => { setLogConfirmModal(null); setLogActualAmount(""); }}
              >
                <Text style={styles.syncModalKeepText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!holdingSyncPrompt} animationType="fade" transparent>
        <View style={styles.syncModalOverlay}>
          <View style={[styles.syncModal, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.syncModalHeader}>
              <View style={styles.syncModalIconWrap}>
                <Feather name="refresh-cw" size={18} color={Colors.light.tint} />
              </View>
              <Text style={styles.syncModalTitle}>Balance Update Needed</Text>
            </View>
            <Text style={styles.syncModalDesc}>
              Your total holdings have been updated. Let's allocate this change to your specific investments.
            </Text>
            <ScrollView style={styles.syncModalScroll} showsVerticalScrollIndicator={false}>
              {holdingSyncPrompt?.details.map((d, i) => (
                <View key={d.assetKey} style={[styles.syncModalItem, i > 0 && { marginTop: 8 }]}>
                  <View style={styles.syncModalItemHeader}>
                    <View style={[styles.syncModalDot, { backgroundColor: assetColors[d.assetKey] || Colors.light.gray300 }]} />
                    <Text style={styles.syncModalItemLabel}>{d.label}</Text>
                  </View>
                  <View style={styles.syncModalCompare}>
                    <View style={styles.syncModalCompareCol}>
                      <Text style={styles.syncModalCompareLabel}>Current holding</Text>
                      <Text style={styles.syncModalCompareVal}>{curr}{d.holdingVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                    <Feather name="arrow-right" size={14} color="rgba(255,255,255,0.3)" style={{ marginHorizontal: 6, marginTop: 14 }} />
                    <View style={styles.syncModalCompareCol}>
                      <Text style={styles.syncModalCompareLabel}>Ticker total</Text>
                      <Text style={[styles.syncModalCompareVal, { color: Colors.light.tint }]}>{curr}{d.tickerTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.syncModalActions}>
              <Pressable
                style={styles.syncModalUpdateBtn}
                onPress={async () => {
                  if (!holdingSyncPrompt) return;
                  await syncHoldingsForKeys(holdingSyncPrompt.keys);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setHoldingSyncPrompt(null);
                }}
              >
                <Feather name="check-circle" size={16} color={Colors.light.white} />
                <Text style={styles.syncModalUpdateText}>Update Holdings</Text>
              </Pressable>
              <Pressable
                style={styles.syncModalKeepBtn}
                onPress={async () => {
                  if (!holdingSyncPrompt) return;
                  await removeUnsyncedHoldingKeys(holdingSyncPrompt.keys);
                  setHoldingSyncPrompt(null);
                }}
              >
                <Text style={styles.syncModalKeepText}>Keep Current Holdings</Text>
              </Pressable>
            </View>
          </View>
        </View>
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
    marginBottom: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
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
    gap: 8,
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  totalBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 12,
  },
  totalOk: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  totalWarn: {
    backgroundColor: Colors.light.dangerMuted,
  },
  totalText: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
  },
  totalTextOk: {
    color: Colors.light.tintDark,
  },
  totalTextWarn: {
    color: Colors.light.danger,
  },
  groupSection: {
    marginBottom: 8,
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
    paddingLeft: 2,
  },
  groupLabel: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  groupPct: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
    backgroundColor: Colors.light.emeraldMuted,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: "hidden" as const,
  },
  tickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  tickerInfo: {
    flex: 1,
  },
  tickerSymbol: {
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  tickerName: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  tickerPctLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    marginTop: 1,
  },
  tickerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
    textAlign: "right" as const,
    paddingHorizontal: 8,
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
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
  scheduleInfo: {
    flex: 1,
  },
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
  logIconDone: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  logIconSkip: {
    backgroundColor: Colors.light.dangerMuted,
  },
  logInfo: {
    flex: 1,
  },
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
  tickerList: {
    maxHeight: 400,
  },
  tickerOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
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
  dayMonthRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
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
  schedTickerName: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
  schedTickerList: {
    gap: 8,
    maxHeight: 240,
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
    textAlign: "right" as const,
    paddingHorizontal: 8,
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  saveBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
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
    textAlign: "center" as const,
    marginTop: 4,
  },
  noResultsDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center" as const,
    lineHeight: 18,
  },
  noResultsActions: {
    marginTop: 12,
    gap: 10,
    width: "100%" as const,
  },
  noResultsAddBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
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
    alignItems: "center" as const,
    justifyContent: "center" as const,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
  },
  noResultsClearText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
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
    flexDirection: "row" as const,
    alignItems: "center" as const,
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
  exchangeChipTextActive: {
    color: Colors.light.tintDark,
  },
  exchangeChipCount: {
    fontSize: 10,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
  },
  exchangeChipCountActive: {
    color: Colors.light.tint,
  },
  tickerOptInfo: {
    flex: 1,
  },
  tickerOptRight: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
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
    overflow: "hidden" as const,
  },
  logDeleteBtn: {
    padding: 4,
    marginLeft: 8,
  },
  browseHint: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    textAlign: "center" as const,
    paddingVertical: 16,
  },
  syncModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  syncModal: {
    backgroundColor: Colors.light.white,
    borderRadius: 20,
    paddingTop: 24,
    paddingHorizontal: 20,
    marginHorizontal: 20,
    maxHeight: "80%" as any,
    width: "90%" as any,
  },
  syncModalHeader: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
    marginBottom: 10,
  },
  syncModalIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(46,204,113,0.12)",
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  syncModalTitle: {
    fontSize: 17,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    flex: 1,
  },
  syncModalDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 19,
    marginBottom: 14,
  },
  syncModalScroll: {
    maxHeight: 220,
  },
  syncModalItem: {
    backgroundColor: Colors.light.cardBg,
    borderRadius: 12,
    padding: 12,
  },
  syncModalItemHeader: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 8,
    marginBottom: 8,
  },
  syncModalDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  syncModalItemLabel: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  syncModalCompare: {
    flexDirection: "row" as const,
    alignItems: "flex-start" as const,
  },
  syncModalCompareCol: {
    flex: 1,
  },
  syncModalCompareLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 2,
  },
  syncModalCompareVal: {
    fontSize: 14,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  syncModalActions: {
    gap: 8,
    marginTop: 16,
    marginBottom: 8,
  },
  syncModalUpdateBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
  },
  syncModalUpdateText: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  syncModalKeepBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.light.cardBg,
    alignItems: "center" as const,
  },
  syncModalKeepText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
  },
  reconcileBanner: {
    backgroundColor: "#FFF8E7",
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#F0DFA0",
  },
  reconcileHeader: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    marginBottom: 6,
  },
  reconcileTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.accent,
    marginLeft: 8,
  },
  reconcileSubtitle: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 12,
  },
  reconcileRow: {
    backgroundColor: "#FFFDF5",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  reconcileLabel: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 6,
  },
  reconcileNums: {
    gap: 2,
  },
  reconcileNumLabel: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  reconcileNumVal: {
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  reconcileRemaining: {
    fontSize: 13,
    fontFamily: "DMSans_700Bold",
    marginTop: 4,
  },
  reconcileBalanced: {
    color: Colors.light.tint,
  },
  reconcileUnder: {
    color: Colors.light.accent,
  },
  reconcileOver: {
    color: Colors.light.danger,
  },
  reconcileSyncBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.light.tint,
    marginTop: 8,
  },
  reconcileSyncBtnText: {
    fontSize: 14,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.white,
  },
  reconcilePendingWrap: {
    alignItems: "center" as const,
    paddingVertical: 8,
    marginTop: 4,
  },
  reconcilePendingText: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    fontStyle: "italic" as const,
  },
  reconcileAcceptBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    marginTop: 8,
  },
  reconcileAcceptBtnText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  discrepancyInfoBanner: {
    flexDirection: "row" as const,
    alignItems: "flex-start" as const,
    gap: 8,
    backgroundColor: "rgba(243, 166, 35, 0.08)",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(243, 166, 35, 0.15)",
  },
  discrepancyInfoText: {
    flex: 1,
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: Colors.light.textSecondary,
    lineHeight: 17,
  },
  schedAllocError: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: Colors.light.danger,
    marginBottom: 8,
    textAlign: "center" as const,
  },
  schedTickerPctHint: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    color: Colors.light.textSecondary,
    marginLeft: 4,
  },
  logConfirmInputRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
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
    textAlign: "center" as const,
    marginBottom: 8,
  },
  logVarianceOver: {
    color: Colors.light.accent,
  },
  logVarianceUnder: {
    color: Colors.light.tint,
  },
});
