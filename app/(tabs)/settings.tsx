import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Alert,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { AllocationBar } from "@/components/AllocationBar";
import {
  BROKERAGES,
  ASSET_CLASS_LABELS,
  ASSET_CLASS_COLORS,
  AssetAllocation,
  ActualHoldings,
  CURRENCIES,
  IncomeFrequency,
  NotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
} from "@/lib/storage";

const FREQ_OPTIONS: { label: string; short: string; value: IncomeFrequency }[] = [
  { label: "Weekly", short: "/wk", value: "weekly" },
  { label: "Bi-weekly", short: "/2wk", value: "biweekly" },
  { label: "Monthly", short: "/mo", value: "monthly" },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    profile,
    setProfile,
    allocation,
    setAllocation,
    actualHoldings,
    setActualHoldings,
    totalHoldings,
    notificationSettings,
    setNotificationSettings,
  } = useApp();

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showEditAllocation, setShowEditAllocation] = useState(false);
  const [showEditHoldings, setShowEditHoldings] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [editNotifSettings, setEditNotifSettings] = useState<NotificationSettings>({ ...notificationSettings });

  const [editIncome, setEditIncome] = useState(profile?.afterTaxIncome?.toString() || "");
  const [editBrokerage, setEditBrokerage] = useState(profile?.brokerage || "");
  const [editCurrency, setEditCurrency] = useState(profile?.currency || "$");
  const [editFrequency, setEditFrequency] = useState<IncomeFrequency>(profile?.incomeFrequency || "monthly");
  const [editAlloc, setEditAlloc] = useState<AssetAllocation>({ ...allocation });
  const [editHoldingsStr, setEditHoldingsStr] = useState<Record<string, string>>({});

  const curr = profile?.currency || "$";
  const allocTotal = Object.values(editAlloc).reduce((s, v) => s + v, 0);

  const freqShort = FREQ_OPTIONS.find(f => f.value === (profile?.incomeFrequency || "monthly"))?.short || "/mo";

  const saveProfile = async () => {
    await setProfile({
      afterTaxIncome: parseFloat(editIncome) || 0,
      incomeFrequency: editFrequency,
      brokerage: editBrokerage,
      currency: editCurrency,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowEditProfile(false);
  };

  const saveAllocation = async () => {
    await setAllocation(editAlloc);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowEditAllocation(false);
  };

  const saveHoldings = async () => {
    const parsed: ActualHoldings = {} as ActualHoldings;
    (Object.keys(actualHoldings) as Array<keyof ActualHoldings>).forEach((k) => {
      parsed[k] = parseFloat(editHoldingsStr[k]) || 0;
    });
    await setActualHoldings(parsed);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowEditHoldings(false);
  };

  const actualPercentages = totalHoldings > 0
    ? Object.fromEntries(
        (Object.keys(actualHoldings) as Array<keyof ActualHoldings>).map((k) => [
          k,
          (actualHoldings[k] / totalHoldings) * 100,
        ])
      )
    : null;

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
        <Text style={styles.pageTitle}>Settings</Text>

        <Pressable
          style={styles.card}
          onPress={() => {
            setEditIncome(profile?.afterTaxIncome?.toString() || "");
            setEditBrokerage(profile?.brokerage || "");
            setEditCurrency(profile?.currency || "$");
            setEditFrequency(profile?.incomeFrequency || "monthly");
            setShowEditProfile(true);
          }}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardIcon}>
              <Feather name="user" size={18} color={Colors.light.tint} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Profile</Text>
              <Text style={styles.cardDesc}>
                {curr}{(profile?.afterTaxIncome || 0).toLocaleString()}{freqShort}
                {profile?.brokerage ? ` via ${profile.brokerage}` : ""}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.light.gray300} />
          </View>
        </Pressable>

        <Pressable
          style={styles.card}
          onPress={() => {
            setEditAlloc({ ...allocation });
            setShowEditAllocation(true);
          }}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardIcon}>
              <Ionicons name="pie-chart" size={18} color={Colors.light.accent} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Target Allocation</Text>
              <Text style={styles.cardDesc}>
                {(Object.keys(allocation) as Array<keyof AssetAllocation>)
                  .filter((k) => allocation[k] > 0)
                  .map((k) => `${ASSET_CLASS_LABELS[k]} ${allocation[k]}%`)
                  .join(", ")}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.light.gray300} />
          </View>
        </Pressable>

        <Pressable
          style={styles.card}
          onPress={() => {
            const strMap: Record<string, string> = {};
            (Object.keys(actualHoldings) as Array<keyof ActualHoldings>).forEach((k) => {
              strMap[k] = actualHoldings[k] > 0 ? actualHoldings[k].toString() : "";
            });
            setEditHoldingsStr(strMap);
            setShowEditHoldings(true);
          }}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardIcon}>
              <Ionicons name="wallet" size={18} color="#9B59B6" />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Update Holdings</Text>
              <Text style={styles.cardDesc}>
                Total: {curr}{totalHoldings.toLocaleString()}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.light.gray300} />
          </View>
        </Pressable>

        <Pressable
          style={styles.card}
          onPress={() => {
            setEditNotifSettings({ ...notificationSettings });
            setShowNotifications(true);
          }}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardIcon}>
              <Ionicons name="notifications-outline" size={18} color="#E67E22" />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardLabel}>Notifications</Text>
              <Text style={styles.cardDesc}>
                {notificationSettings.dcaReminders || notificationSettings.budgetAlerts
                  ? [
                      notificationSettings.dcaReminders && "DCA reminders on",
                      notificationSettings.budgetAlerts && "Budget alerts on",
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : "All off"}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.light.gray300} />
          </View>
        </Pressable>

        {totalHoldings > 0 && actualPercentages && (
          <View style={styles.holdingsCard}>
            <Text style={styles.holdingsTitle}>Portfolio Breakdown</Text>
            {(Object.keys(allocation) as Array<keyof AssetAllocation>).map((key) =>
              allocation[key] > 0 || actualHoldings[key] > 0 ? (
                <AllocationBar
                  key={key}
                  label={ASSET_CLASS_LABELS[key]}
                  target={allocation[key]}
                  actual={actualPercentages[key] || 0}
                  color={ASSET_CLASS_COLORS[key]}
                  amount={actualHoldings[key]}
                  currency={curr}
                />
              ) : null
            )}
          </View>
        )}

        <View style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>SteadyFolio</Text>
          <Text style={styles.aboutDesc}>
            A defensive investor's companion for tracking DCA strategies, asset allocations, and spending budgets.
          </Text>
          <Text style={styles.version}>v1.0.0</Text>
        </View>
      </ScrollView>

      <Modal visible={showEditProfile} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <Pressable onPress={() => setShowEditProfile(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Currency</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.currencyScroll}>
                {CURRENCIES.map((c) => (
                  <Pressable
                    key={c.code}
                    style={[styles.currencyChip, editCurrency === c.symbol && styles.currencyChipActive]}
                    onPress={() => setEditCurrency(c.symbol)}
                  >
                    <Text style={[styles.currencyChipSymbol, editCurrency === c.symbol && styles.currencyChipSymbolActive]}>{c.symbol}</Text>
                    <Text style={[styles.currencyChipCode, editCurrency === c.symbol && styles.currencyChipCodeActive]}>{c.code}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>Typical Take-Home Pay</Text>
              <View style={styles.amountRow}>
                <Text style={styles.amountPrefix}>{editCurrency}</Text>
                <TextInput
                  style={styles.amountInput}
                  value={editIncome}
                  onChangeText={setEditIncome}
                  keyboardType="numeric"
                  placeholder="5,000"
                  placeholderTextColor={Colors.light.gray300}
                />
              </View>

              <Text style={styles.fieldLabel}>Pay Frequency</Text>
              <View style={styles.freqRow}>
                {FREQ_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.value}
                    style={[styles.freqChip, editFrequency === opt.value && styles.freqChipActive]}
                    onPress={() => setEditFrequency(opt.value)}
                  >
                    <Text style={[styles.freqChipText, editFrequency === opt.value && styles.freqChipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Brokerage</Text>
              {BROKERAGES.map((b) => (
                <Pressable
                  key={b}
                  style={[styles.brokerOption, editBrokerage === b && styles.brokerOptionActive]}
                  onPress={() => setEditBrokerage(b)}
                >
                  <Text style={[styles.brokerText, editBrokerage === b && styles.brokerTextActive]}>
                    {b}
                  </Text>
                  {editBrokerage === b && (
                    <Ionicons name="checkmark" size={18} color={Colors.light.tint} />
                  )}
                </Pressable>
              ))}

              <Pressable style={styles.saveBtn} onPress={saveProfile}>
                <Text style={styles.saveBtnText}>Save</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showEditAllocation} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Target Allocation</Text>
              <Pressable onPress={() => setShowEditAllocation(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <View style={[styles.totalBadge, allocTotal === 100 ? styles.totalOk : styles.totalWarn]}>
              <Text style={[styles.totalText, allocTotal === 100 ? styles.totalTextOk : styles.totalTextWarn]}>
                Total: {allocTotal}%
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {(Object.keys(editAlloc) as Array<keyof AssetAllocation>).map((key) => (
                <View key={key} style={styles.allocRow}>
                  <View style={styles.allocLabel}>
                    <View style={[styles.allocDot, { backgroundColor: ASSET_CLASS_COLORS[key] }]} />
                    <Text style={styles.allocLabelText}>{ASSET_CLASS_LABELS[key]}</Text>
                  </View>
                  <View style={styles.allocInputWrap}>
                    <TextInput
                      style={styles.allocInput}
                      value={editAlloc[key].toString()}
                      onChangeText={(v) => {
                        const num = parseInt(v) || 0;
                        setEditAlloc((prev) => ({ ...prev, [key]: Math.min(num, 100) }));
                      }}
                      keyboardType="numeric"
                      maxLength={3}
                    />
                    <Text style={styles.allocPercent}>%</Text>
                  </View>
                </View>
              ))}
              <Pressable
                style={[styles.saveBtn, allocTotal !== 100 && styles.saveBtnDisabled]}
                onPress={saveAllocation}
                disabled={allocTotal !== 100}
              >
                <Text style={styles.saveBtnText}>Save Allocation</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showEditHoldings} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Update Holdings</Text>
              <Pressable onPress={() => setShowEditHoldings(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <Text style={styles.holdingsDesc}>
              Enter the current value of your holdings in each asset class.
            </Text>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {(Object.keys(actualHoldings) as Array<keyof ActualHoldings>).map((key) => (
                <View key={key} style={styles.holdingRow}>
                  <View style={styles.holdingLabel}>
                    <View style={[styles.allocDot, { backgroundColor: ASSET_CLASS_COLORS[key] }]} />
                    <Text style={styles.allocLabelText}>{ASSET_CLASS_LABELS[key]}</Text>
                  </View>
                  <View style={styles.holdingInputWrap}>
                    <Text style={styles.holdingCurr}>{curr}</Text>
                    <TextInput
                      style={styles.holdingInput}
                      value={editHoldingsStr[key] ?? ""}
                      onChangeText={(v) => {
                        const cleaned = v.replace(/[^0-9.]/g, "");
                        const parts = cleaned.split(".");
                        const sanitized = parts.length > 2
                          ? parts[0] + "." + parts.slice(1).join("")
                          : cleaned;
                        setEditHoldingsStr((prev) => ({ ...prev, [key]: sanitized }));
                      }}
                      keyboardType="decimal-pad"
                      placeholder="0.00"
                      placeholderTextColor={Colors.light.gray300}
                      selectTextOnFocus
                    />
                  </View>
                </View>
              ))}
              <Pressable style={styles.saveBtn} onPress={saveHoldings}>
                <Text style={styles.saveBtnText}>Save Holdings</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showNotifications} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Notifications</Text>
              <Pressable onPress={() => setShowNotifications(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Pressable
                style={styles.notifToggleRow}
                onPress={() =>
                  setEditNotifSettings((prev) => ({
                    ...prev,
                    dcaReminders: !prev.dcaReminders,
                  }))
                }
              >
                <View style={styles.notifToggleInfo}>
                  <Ionicons name="calendar-outline" size={20} color={Colors.light.tint} />
                  <Text style={styles.notifToggleLabel}>DCA Reminders</Text>
                </View>
                <View
                  style={[
                    styles.notifSwitch,
                    editNotifSettings.dcaReminders && styles.notifSwitchOn,
                  ]}
                >
                  <View
                    style={[
                      styles.notifSwitchThumb,
                      editNotifSettings.dcaReminders && styles.notifSwitchThumbOn,
                    ]}
                  />
                </View>
              </Pressable>

              {editNotifSettings.dcaReminders && (
                <View style={styles.notifChipsSection}>
                  <Text style={styles.notifChipsLabel}>Remind me</Text>
                  <View style={styles.notifChipsRow}>
                    {[
                      { label: "1 hour before", value: 1 },
                      { label: "6 hours before", value: 6 },
                      { label: "24 hours before", value: 24 },
                    ].map((opt) => (
                      <Pressable
                        key={opt.value}
                        style={[
                          styles.notifChip,
                          editNotifSettings.reminderHoursBefore === opt.value && styles.notifChipActive,
                        ]}
                        onPress={() =>
                          setEditNotifSettings((prev) => ({
                            ...prev,
                            reminderHoursBefore: opt.value,
                          }))
                        }
                      >
                        <Text
                          style={[
                            styles.notifChipText,
                            editNotifSettings.reminderHoursBefore === opt.value && styles.notifChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              <Pressable
                style={styles.notifToggleRow}
                onPress={() =>
                  setEditNotifSettings((prev) => ({
                    ...prev,
                    budgetAlerts: !prev.budgetAlerts,
                  }))
                }
              >
                <View style={styles.notifToggleInfo}>
                  <Ionicons name="wallet-outline" size={20} color="#E67E22" />
                  <Text style={styles.notifToggleLabel}>Budget Alerts</Text>
                </View>
                <View
                  style={[
                    styles.notifSwitch,
                    editNotifSettings.budgetAlerts && styles.notifSwitchOn,
                  ]}
                >
                  <View
                    style={[
                      styles.notifSwitchThumb,
                      editNotifSettings.budgetAlerts && styles.notifSwitchThumbOn,
                    ]}
                  />
                </View>
              </Pressable>

              <Pressable
                style={styles.saveBtn}
                onPress={async () => {
                  await setNotificationSettings(editNotifSettings);
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  setShowNotifications(false);
                }}
              >
                <Text style={styles.saveBtnText}>Save</Text>
              </Pressable>
            </ScrollView>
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
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInfo: {
    flex: 1,
  },
  cardLabel: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  cardDesc: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  holdingsCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 20,
    marginTop: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  holdingsTitle: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    marginBottom: 16,
  },
  aboutCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 20,
    marginTop: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  aboutTitle: {
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    marginBottom: 6,
  },
  aboutDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 8,
  },
  version: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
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
    maxHeight: "85%",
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
  fieldLabel: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 8,
    marginTop: 16,
  },
  currencyScroll: {
    marginBottom: 4,
  },
  currencyChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    marginRight: 8,
    alignItems: "center",
  },
  currencyChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  currencyChipSymbol: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.textSecondary,
  },
  currencyChipSymbolActive: {
    color: Colors.light.tintDark,
  },
  currencyChipCode: {
    fontSize: 10,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    marginTop: 2,
  },
  currencyChipCodeActive: {
    color: Colors.light.tint,
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  amountPrefix: {
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
  },
  freqRow: {
    flexDirection: "row",
    gap: 8,
  },
  freqChip: {
    flex: 1,
    alignItems: "center",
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
  amountInput: {
    flex: 1,
    height: 48,
    fontSize: 18,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  brokerOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 4,
  },
  brokerOptionActive: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  brokerText: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  brokerTextActive: {
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  totalBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 12,
  },
  totalOk: { backgroundColor: Colors.light.emeraldMuted },
  totalWarn: { backgroundColor: Colors.light.dangerMuted },
  totalText: { fontSize: 12, fontFamily: "DMSans_600SemiBold" },
  totalTextOk: { color: Colors.light.tintDark },
  totalTextWarn: { color: Colors.light.danger },
  allocRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  allocLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  allocDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  allocLabelText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  allocInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  allocInput: {
    width: 48,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    textAlign: "center",
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  allocPercent: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  holdingsDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  holdingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  holdingLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  holdingInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  holdingCurr: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  holdingInput: {
    width: 100,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 10,
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    textAlign: "right",
  },
  saveBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  notifToggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  notifToggleInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  notifToggleLabel: {
    fontSize: 15,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  notifSwitch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.light.gray200,
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  notifSwitchOn: {
    backgroundColor: Colors.light.tint,
  },
  notifSwitchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.light.white,
  },
  notifSwitchThumbOn: {
    alignSelf: "flex-end" as const,
  },
  notifChipsSection: {
    paddingVertical: 14,
    paddingLeft: 32,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  notifChipsLabel: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    marginBottom: 10,
  },
  notifChipsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  notifChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
  },
  notifChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  notifChipText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  notifChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
});
