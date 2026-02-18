import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Colors from "@/constants/colors";

interface AllocationBarProps {
  label: string;
  target: number;
  actual: number;
  color: string;
  amount?: number;
  currency?: string;
  totalHoldings?: number;
}

export function AllocationBar({ label, target, actual, color, amount, currency = "$", totalHoldings = 0 }: AllocationBarProps) {
  const deviation = actual - target;
  const deviationAbs = Math.abs(deviation);
  const isOver = deviation > 0;
  const isWarning = deviationAbs > 5;

  const targetAmount = totalHoldings * (target / 100);
  const actualAmount = amount ?? (totalHoldings * (actual / 100));
  const dollarDeviation = actualAmount - targetAmount;
  const absDollarDev = Math.abs(dollarDeviation);

  const formatCompact = (val: number): string => {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
    return val.toFixed(0);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelRow}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={styles.label}>{label}</Text>
        </View>
        <View style={styles.valueRow}>
          {amount !== undefined && (
            <Text style={styles.amount}>{currency}{amount.toLocaleString()}</Text>
          )}
          <Text style={[styles.deviation, isWarning ? styles.deviationWarning : styles.deviationOk]}>
            {deviation >= 0 ? "+" : ""}{deviation.toFixed(1)}%
          </Text>
          {totalHoldings > 0 && (
            <Text style={[
              styles.dollarDev,
              dollarDeviation > 0
                ? { color: Colors.light.danger }
                : dollarDeviation < 0
                  ? { color: Colors.light.tintDark }
                  : { color: Colors.light.textSecondary }
            ]}>
              {dollarDeviation >= 0 ? "+" : "-"}{currency}{formatCompact(absDollarDev)}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.barContainer}>
        <View style={styles.barBg}>
          <View
            style={[
              styles.barFill,
              {
                backgroundColor: color,
                width: `${Math.min(actual, 100)}%`,
              },
            ]}
          />
          <View
            style={[
              styles.targetMarker,
              { left: `${Math.min(target, 100)}%` },
            ]}
          />
        </View>
      </View>
      <View style={styles.footer}>
        <Text style={styles.footerText}>Target: {target}%</Text>
        <Text style={styles.footerText}>Actual: {actual.toFixed(1)}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  label: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  amount: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  deviation: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: "hidden",
  },
  deviationOk: {
    backgroundColor: Colors.light.emeraldMuted,
    color: Colors.light.tintDark,
  },
  deviationWarning: {
    backgroundColor: Colors.light.dangerMuted,
    color: Colors.light.danger,
  },
  dollarDev: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
  },
  barContainer: {
    height: 8,
    borderRadius: 4,
    overflow: "visible",
  },
  barBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.light.gray100,
    overflow: "visible",
    position: "relative",
  },
  barFill: {
    height: 8,
    borderRadius: 4,
  },
  targetMarker: {
    position: "absolute",
    top: -2,
    width: 2,
    height: 12,
    backgroundColor: Colors.light.navy,
    borderRadius: 1,
    marginLeft: -1,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  footerText: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
});
