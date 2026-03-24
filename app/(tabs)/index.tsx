import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { RingChart } from "@/components/RingChart";
import { AllocationBar } from "@/components/AllocationBar";
import {
  AssetAllocation,
  DCAFrequency,
  DCATickerAllocation,
  CycleStep,
} from "@/lib/storage";

const FREQ_LABELS: Record<DCAFrequency, string> = {
  weekly: "Weekly",
  biweekly: "Bi-weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getNextDCADate(schedule: {
  frequency: DCAFrequency;
  dayOfWeek: number;
  dayOfMonth: number;
}): Date {
  const now = new Date();
  const result = new Date(now);

  if (schedule.frequency === "weekly" || schedule.frequency === "biweekly") {
    const currentDay = now.getDay();
    let daysUntil = schedule.dayOfWeek - currentDay;
    if (daysUntil <= 0) daysUntil += 7;
    if (schedule.frequency === "biweekly" && daysUntil <= 0) daysUntil += 14;
    result.setDate(now.getDate() + daysUntil);
  } else if (schedule.frequency === "monthly") {
    result.setDate(schedule.dayOfMonth);
    if (result <= now) result.setMonth(result.getMonth() + 1);
  } else {
    result.setDate(schedule.dayOfMonth);
    if (result <= now) result.setMonth(result.getMonth() + 3);
  }

  return result;
}

function formatDaysUntil(date: Date): string {
  const now = new Date();
  const diff = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `${diff} days`;
}

function formatCompact(val: number, currency: string): string {
  if (val >= 1000000) return `${currency}${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${currency}${(val / 1000).toFixed(1)}K`;
  return `${currency}${val.toFixed(0)}`;
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const {
    profile,
    allocation,
    actualHoldings,
    totalHoldings,
    dcaSchedules,
    tickers,
    investmentLog,
    assetClasses,
    assetLabels,
    assetColors,
    budgetConfig,
    targetAllocationsEnabled,
    dcaStreak,
  } = useApp();

  const ringSegments = useMemo(() => {
    return assetClasses.map((ac) => ({
      value: allocation[ac.key] || 0,
      color: assetColors[ac.key] || "#6B7785",
    }));
  }, [allocation, assetClasses, assetColors]);

  const actualPercentages = useMemo(() => {
    if (totalHoldings === 0) return null;
    const result: Record<string, number> = {};
    assetClasses.forEach((ac) => {
      result[ac.key] = ((actualHoldings[ac.key] || 0) / totalHoldings) * 100;
    });
    return result;
  }, [actualHoldings, totalHoldings, assetClasses]);

  const nextSchedule = useMemo(() => {
    const active = dcaSchedules.filter((s) => s.active);
    if (active.length === 0) return null;
    let nearest = active[0];
    let nearestDate = getNextDCADate(nearest);
    for (const s of active) {
      const d = getNextDCADate(s);
      if (d < nearestDate) {
        nearest = s;
        nearestDate = d;
      }
    }
    return { schedule: nearest, date: nearestDate };
  }, [dcaSchedules]);

  const completedThisMonth = useMemo(() => {
    const now = new Date();
    return investmentLog.filter(
      (e) =>
        e.status === "completed" &&
        new Date(e.date).getMonth() === now.getMonth() &&
        new Date(e.date).getFullYear() === now.getFullYear()
    ).length;
  }, [investmentLog]);

  const totalInvestedThisMonth = useMemo(() => {
    const now = new Date();
    return investmentLog
      .filter(
        (e) =>
          e.status === "completed" &&
          new Date(e.date).getMonth() === now.getMonth() &&
          new Date(e.date).getFullYear() === now.getFullYear()
      )
      .reduce((sum, e) => sum + e.amount, 0);
  }, [investmentLog]);

  const curr = profile?.currency || "$";

  const allocationKeys = useMemo(() => {
    return assetClasses.map((ac) => ac.key);
  }, [assetClasses]);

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
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Folio</Text>
            <Text style={styles.subtitle}>
              {profile?.brokerages?.length ? `via ${profile.brokerages.join(", ")}` : "Investment Tracker"}
            </Text>
          </View>
          <Pressable
            style={styles.settingsBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/(tabs)/settings");
            }}
          >
            <Feather name="sliders" size={20} color={Colors.light.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Net Worth</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
              {curr}{totalHoldings.toLocaleString()}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Invested</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
              {curr}{totalInvestedThisMonth.toLocaleString()}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Streak</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{dcaStreak.currentStreak}</Text>
          </View>
        </View>

        {totalHoldings === 0 && (
          <View style={styles.getStartedCard}>
            <View style={styles.getStartedRow}>
              <Ionicons name="information-circle-outline" size={22} color={Colors.light.tintDark} />
              <Text style={styles.getStartedText}>
                Enter your current holdings for each asset class to see how your portfolio compares to your targets.
              </Text>
            </View>
            <Pressable
              style={styles.getStartedBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/(tabs)/settings");
              }}
            >
              <Text style={styles.getStartedBtnText}>Add Holdings</Text>
              <Feather name="arrow-right" size={14} color={Colors.light.tintDark} />
            </Pressable>
          </View>
        )}

        {targetAllocationsEnabled && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Target Allocation</Text>
            <View style={styles.chartRow}>
              <RingChart segments={ringSegments} size={140} strokeWidth={12}>
                <Text style={styles.chartCenter}>
                  {allocationKeys.filter((k) => (allocation[k] || 0) > 0).length}
                </Text>
                <Text style={styles.chartCenterSub}>classes</Text>
              </RingChart>
              <View style={styles.legendCol}>
                {allocationKeys.map((key) =>
                  (allocation[key] || 0) > 0 ? (
                    <View key={key} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: assetColors[key] || "#6B7785" }]} />
                      <Text style={styles.legendLabel}>{assetLabels[key] || key}</Text>
                      <Text style={styles.legendValue}>{allocation[key]}%</Text>
                    </View>
                  ) : null
                )}
              </View>
            </View>
          </View>
        )}

        {totalHoldings > 0 && actualPercentages && targetAllocationsEnabled && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Current vs Target</Text>
            {allocationKeys.map((key) => {
              const targetPct = allocation[key] || 0;
              const actualPct = actualPercentages[key] || 0;
              const holdingAmt = actualHoldings[key] || 0;
              if (targetPct <= 0 && holdingAmt <= 0) return null;

              const targetAmt = totalHoldings * (targetPct / 100);
              const dollarDev = holdingAmt - targetAmt;
              const absDev = Math.abs(dollarDev);

              return (
                <View key={key}>
                  <AllocationBar
                    label={assetLabels[key] || key}
                    target={targetPct}
                    actual={actualPct}
                    color={assetColors[key] || "#6B7785"}
                    amount={holdingAmt}
                    currency={curr}
                    totalHoldings={totalHoldings}
                  />
                  <View style={styles.rebalanceRow}>
                    <Text style={styles.rebalanceLabel}>Rebalance:</Text>
                    <Text style={[
                      styles.rebalanceAmount,
                      dollarDev > 0
                        ? { color: Colors.light.danger }
                        : dollarDev < 0
                          ? { color: Colors.light.tintDark }
                          : { color: Colors.light.textSecondary }
                    ]}>
                      {dollarDev >= 0 ? "+" : "-"}{formatCompact(absDev, curr)}
                    </Text>
                    {dollarDev > 0 && <Text style={styles.rebalanceHint}>overweight</Text>}
                    {dollarDev < 0 && <Text style={[styles.rebalanceHint, { color: Colors.light.tintDark }]}>underweight</Text>}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {totalHoldings > 0 && actualPercentages && !targetAllocationsEnabled && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Portfolio Breakdown</Text>
            {allocationKeys.map((key) => {
              const holdingAmt = actualHoldings[key] || 0;
              const actualPct = actualPercentages[key] || 0;
              if (holdingAmt <= 0) return null;

              return (
                <View key={key} style={styles.breakdownRow}>
                  <View style={[styles.legendDot, { backgroundColor: assetColors[key] || "#6B7785" }]} />
                  <Text style={styles.breakdownLabel}>{assetLabels[key] || key}</Text>
                  <Text style={styles.breakdownAmount}>
                    {curr}{holdingAmt.toLocaleString()}
                  </Text>
                  <Text style={styles.breakdownPct}>{actualPct.toFixed(1)}%</Text>
                </View>
              );
            })}
          </View>
        )}

        {nextSchedule && (
          <View style={styles.nextDcaCard}>
            <View style={styles.nextDcaTop}>
              <View style={styles.nextDcaIcon}>
                <Ionicons name="calendar" size={20} color={Colors.light.tint} />
              </View>
              <View style={styles.nextDcaInfo}>
                <Text style={styles.nextDcaLabel}>Next Investment</Text>
                <Text style={styles.nextDcaDate}>
                  {formatDaysUntil(nextSchedule.date)} - {nextSchedule.date.toLocaleDateString()}
                </Text>
              </View>
            </View>
            <View style={styles.nextDcaBottom}>
              <Text style={styles.nextDcaAmount}>
                {nextSchedule.schedule.cycleSteps && nextSchedule.schedule.cycleSteps.length > 0
                  ? `${curr}${nextSchedule.schedule.cycleSteps[nextSchedule.schedule.currentCycleIndex || 0]?.amount.toLocaleString()}`
                  : `${curr}${nextSchedule.schedule.amount.toLocaleString()}`}
              </Text>
              <Text style={styles.nextDcaFreq}>
                {FREQ_LABELS[nextSchedule.schedule.frequency]}
              </Text>
            </View>
            {(() => {
              const cs = nextSchedule.schedule.cycleSteps;
              if (cs && cs.length > 0) {
                const idx = nextSchedule.schedule.currentCycleIndex || 0;
                const currentStep = cs[idx];
                return (
                  <View style={styles.cycleInfo}>
                    <View style={styles.cycleStepRow}>
                      <Ionicons name="repeat" size={14} color={Colors.light.tint} />
                      <Text style={styles.cycleStepLabel}>
                        Step {idx + 1}/{cs.length}: {currentStep.ticker} {curr}{currentStep.amount.toLocaleString()}
                      </Text>
                    </View>
                    <View style={styles.cycleDots}>
                      {cs.map((_, i) => (
                        <View key={i} style={[styles.cycleDot, i === idx && styles.cycleDotActive]} />
                      ))}
                    </View>
                  </View>
                );
              }

              const scheduleAllocations = nextSchedule.schedule.tickerAllocations;
              if (scheduleAllocations && scheduleAllocations.length > 0) {
                return (
                  <View style={styles.tickerPreview}>
                    {scheduleAllocations.slice(0, 4).map((ta) => (
                      <View key={ta.tickerId} style={styles.tickerChip}>
                        <Text style={styles.tickerChipText}>
                          {ta.symbol} {ta.mode === "fixed" ? `${curr}${ta.value.toLocaleString()}` : `${ta.value}%`}
                        </Text>
                      </View>
                    ))}
                    {scheduleAllocations.length > 4 && (
                      <Text style={styles.moreText}>+{scheduleAllocations.length - 4} more</Text>
                    )}
                  </View>
                );
              }
              const activeTickers = tickers.filter((t) => t.allocation > 0);
              if (activeTickers.length > 0) {
                return (
                  <View style={styles.tickerPreview}>
                    {activeTickers.slice(0, 4).map((t) => (
                      <View key={t.id} style={styles.tickerChip}>
                        <Text style={styles.tickerChipText}>
                          {t.symbol} {curr}{t.allocation.toLocaleString()}
                        </Text>
                      </View>
                    ))}
                    {activeTickers.length > 4 && (
                      <Text style={styles.moreText}>+{activeTickers.length - 4} more</Text>
                    )}
                  </View>
                );
              }
              return null;
            })()}
          </View>
        )}

        {!nextSchedule && (
          <Pressable
            style={styles.setupCard}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/(tabs)/invest");
            }}
          >
            <Ionicons name="add-circle-outline" size={32} color={Colors.light.tint} />
            <Text style={styles.setupText}>Set up your first DCA schedule</Text>
            <Feather name="arrow-right" size={18} color={Colors.light.textSecondary} />
          </Pressable>
        )}
      </ScrollView>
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  greeting: {
    fontSize: 28,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.light.card,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    marginBottom: 4,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 17,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    marginBottom: 16,
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  chartCenter: {
    fontSize: 28,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  chartCenterSub: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: -2,
  },
  legendCol: {
    flex: 1,
    gap: 6,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    flex: 1,
  },
  legendValue: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  rebalanceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: -10,
    marginBottom: 12,
    paddingLeft: 18,
  },
  rebalanceLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  rebalanceAmount: {
    fontSize: 12,
    fontFamily: "DMSans_700Bold",
  },
  rebalanceHint: {
    fontSize: 10,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.danger,
    opacity: 0.8,
  },
  nextDcaCard: {
    backgroundColor: Colors.light.navy,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  nextDcaTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  nextDcaIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(0, 201, 167, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  nextDcaInfo: {
    flex: 1,
  },
  nextDcaLabel: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.6)",
  },
  nextDcaDate: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
    marginTop: 2,
  },
  nextDcaBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  nextDcaAmount: {
    fontSize: 26,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
  },
  nextDcaFreq: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.5)",
  },
  tickerPreview: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 14,
  },
  tickerChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  tickerChipText: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: "rgba(255,255,255,0.8)",
  },
  moreText: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.4)",
    alignSelf: "center",
  },
  setupCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    borderStyle: "dashed",
  },
  setupText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  getStartedCard: {
    backgroundColor: Colors.light.emeraldMuted,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  getStartedRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  getStartedText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.tintDark,
    lineHeight: 20,
  },
  getStartedBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(0, 201, 167, 0.2)",
  },
  getStartedBtnText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.cardBorder,
  },
  breakdownLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  breakdownAmount: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginRight: 8,
  },
  breakdownPct: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    minWidth: 45,
    textAlign: "right" as const,
  },
  cycleInfo: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.light.cardBorder,
    gap: 8,
  },
  cycleStepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cycleStepLabel: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  cycleDots: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  cycleDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.light.gray200,
  },
  cycleDotActive: {
    backgroundColor: Colors.light.tint,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
