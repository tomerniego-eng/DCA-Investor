import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { getScheduleStatus } from "@/lib/scheduleStatus";

const RING_SIZE = 100;
const RING_STROKE = 10;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function AdherenceRing({
  percentage,
  color,
  label,
  sub,
}: {
  percentage: number;
  color: string;
  label: string;
  sub: string;
}) {
  const clampedPct = Math.min(100, Math.max(0, percentage));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - clampedPct / 100);

  return (
    <View style={styles.ringContainer}>
      <View style={styles.ringWrapper}>
        <Svg width={RING_SIZE} height={RING_SIZE}>
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={Colors.light.gray100}
            strokeWidth={RING_STROKE}
            fill="none"
          />
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={color}
            strokeWidth={RING_STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
          />
        </Svg>
        <Text style={styles.ringPct}>{Math.round(clampedPct)}%</Text>
      </View>
      <Text style={styles.ringLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.ringSub}>{sub}</Text>
    </View>
  );
}

function BarChart({ data, maxVal }: { data: { label: string; value: number }[]; maxVal: number }) {
  const safeMax = maxVal || 1;
  return (
    <View style={styles.barChart}>
      {data.map((d, i) => (
        <View key={i} style={styles.barCol}>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  height: `${Math.min(100, (d.value / safeMax) * 100)}%`,
                  backgroundColor: d.value > 0 ? Colors.light.tint : Colors.light.gray200,
                },
              ]}
            />
          </View>
          <Text style={styles.barLabel}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { dcaSchedules, investmentLog, dcaLedger, dcaStreak, profile } = useApp();

  const curr = profile?.currency?.symbol || "$";

  const scheduleAdherence = useMemo(() => {
    if (dcaSchedules.length === 0) return [];
    return dcaSchedules.map((sched) => {
      const logs = dcaLedger.filter((l) => l.scheduleId === sched.id);
      const target = Math.max(1, Math.ceil(
        (Date.now() - new Date(sched.createdAt || Date.now()).getTime()) /
          (sched.frequency === "daily" ? 86400000 :
           sched.frequency === "weekly" ? 604800000 :
           sched.frequency === "fortnightly" ? 1209600000 :
           sched.frequency === "quarterly" ? 7776000000 :
           sched.frequency === "biyearly" ? 15552000000 :
           sched.frequency === "annually" ? 31536000000 :
           2592000000)
      ));
      const pct = Math.min(100, (logs.length / target) * 100);
      return {
        label: `${curr}${sched.amount}`,
        percentage: pct,
        logs: logs.length,
        target,
      };
    });
  }, [dcaSchedules, dcaLedger, curr]);

  const overallAdherence = useMemo(() => {
    if (scheduleAdherence.length === 0) return 0;
    return scheduleAdherence.reduce((sum, s) => sum + s.percentage, 0) / scheduleAdherence.length;
  }, [scheduleAdherence]);

  const monthlyData = useMemo(() => {
    const now = new Date();
    const months: { label: string; value: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const total = investmentLog
        .filter((e) => e.date.startsWith(monthKey) && e.status === "completed")
        .reduce((sum, e) => sum + e.amount, 0);
      months.push({
        label: d.toLocaleDateString("en", { month: "short" }),
        value: total,
      });
    }
    return months;
  }, [investmentLog]);

  const maxMonthly = Math.max(...monthlyData.map((m) => m.value), 1);

  const totalInvested = useMemo(() => {
    return investmentLog
      .filter((e) => e.status === "completed")
      .reduce((sum, e) => sum + e.amount, 0);
  }, [investmentLog]);

  const avgInvestment = useMemo(() => {
    const completed = investmentLog.filter((e) => e.status === "completed");
    if (completed.length === 0) return 0;
    return completed.reduce((sum, e) => sum + e.amount, 0) / completed.length;
  }, [investmentLog]);

  const scheduleStatuses = useMemo(() => {
    const map: Record<string, ReturnType<typeof getScheduleStatus>> = {};
    dcaSchedules.forEach((s) => {
      if (s.active) map[s.id] = getScheduleStatus(s, dcaLedger);
    });
    return map;
  }, [dcaSchedules, dcaLedger]);

  const hasGracePeriod = Object.values(scheduleStatuses).some((s) => s.status === "grace_period");
  const hasFailed = Object.values(scheduleStatuses).some((s) => s.status === "failed");
  const streakFrozen = hasGracePeriod && !hasFailed;

  const hasData = dcaSchedules.length > 0 || investmentLog.length > 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Platform.OS === "web" ? 67 : insets.top + 16,
            paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 90,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>Insights</Text>

        {(hasGracePeriod || hasFailed) && (
          <View style={[styles.disciplineBanner, hasFailed ? styles.disciplineBannerFailed : styles.disciplineBannerGrace]}>
            <Ionicons name={hasFailed ? "alert-circle" : "warning"} size={18} color={hasFailed ? Colors.light.danger : Colors.light.accent} />
            <Text style={styles.disciplineBannerText}>
              {hasFailed
                ? "A schedule was missed. Your streak has been reset."
                : "A schedule is overdue. Catch up to keep your streak alive."}
            </Text>
          </View>
        )}

        {!hasData ? (
          <View style={styles.emptyState}>
            <Ionicons name="analytics-outline" size={48} color={Colors.light.gray300} />
            <Text style={styles.emptyTitle}>No data yet</Text>
            <Text style={styles.emptyDesc}>
              Create a DCA schedule and log some investments to see your consistency insights here.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Overall Consistency</Text>
              <View style={styles.overallRow}>
                <AdherenceRing
                  percentage={overallAdherence}
                  color={Colors.light.tint}
                  label="Adherence"
                  sub={`${dcaStreak.completedCount} total`}
                />
                <View style={styles.streakCol}>
                  <View style={[styles.statBox, streakFrozen && { borderWidth: 1, borderColor: Colors.light.accent, borderRadius: 10 }]}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Ionicons name="flame" size={20} color={streakFrozen ? Colors.light.accent : hasFailed ? Colors.light.danger : Colors.light.accent} />
                      {streakFrozen && <Ionicons name="pause-circle" size={14} color={Colors.light.accent} />}
                    </View>
                    <Text style={[styles.statValue, hasFailed && { color: Colors.light.danger }]}>{dcaStreak.currentStreak}</Text>
                    <Text style={styles.statLabel}>{streakFrozen ? "Frozen" : hasFailed ? "Broken" : "Current"}{"\n"}Streak</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Ionicons name="trophy" size={20} color={Colors.light.tint} />
                    <Text style={styles.statValue}>{dcaStreak.longestStreak}</Text>
                    <Text style={styles.statLabel}>Longest{"\n"}Streak</Text>
                  </View>
                </View>
              </View>
            </View>

            {scheduleAdherence.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Schedule Adherence</Text>
                <View style={styles.ringsRow}>
                  {scheduleAdherence.map((s, i) => (
                    <AdherenceRing
                      key={i}
                      percentage={s.percentage}
                      color={s.percentage >= 80 ? Colors.light.tint : s.percentage >= 50 ? Colors.light.accent : Colors.light.danger}
                      label={s.label}
                      sub={`${s.logs}/${s.target}`}
                    />
                  ))}
                </View>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Monthly Investments</Text>
              <BarChart data={monthlyData} maxVal={maxMonthly} />
            </View>

            <View style={styles.card}>
              <View style={styles.summaryRow}>
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Total Invested</Text>
                  <Text style={styles.summaryValue}>{curr}{totalInvested.toLocaleString()}</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Avg per Log</Text>
                  <Text style={styles.summaryValue}>{curr}{avgInvestment.toFixed(0)}</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryItem}>
                  <Text style={styles.summaryLabel}>Schedules</Text>
                  <Text style={styles.summaryValue}>{dcaSchedules.length}</Text>
                </View>
              </View>
            </View>
          </>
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
  pageTitle: {
    fontSize: 28,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    marginBottom: 20,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    maxWidth: 280,
    lineHeight: 20,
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
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 16,
  },
  overallRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
  },
  streakCol: {
    flex: 1,
    gap: 12,
  },
  statBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 14,
  },
  ringsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    justifyContent: "center",
  },
  ringContainer: {
    alignItems: "center",
    width: 110,
  },
  ringWrapper: {
    position: "relative",
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  ringPct: {
    position: "absolute",
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  ringLabel: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
    marginTop: 6,
  },
  ringSub: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  barChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    height: 120,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
  },
  barTrack: {
    flex: 1,
    width: "100%",
    maxWidth: 32,
    backgroundColor: Colors.light.gray100,
    borderRadius: 6,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    borderRadius: 6,
    minHeight: 2,
  },
  barLabel: {
    fontSize: 11,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    marginTop: 6,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.light.cardBorder,
  },
  summaryLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  summaryValue: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  disciplineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
  },
  disciplineBannerGrace: {
    backgroundColor: Colors.light.goldMuted,
    borderColor: Colors.light.accent,
  },
  disciplineBannerFailed: {
    backgroundColor: "rgba(255,59,48,0.08)",
    borderColor: Colors.light.danger,
  },
  disciplineBannerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
    lineHeight: 18,
  },
});
