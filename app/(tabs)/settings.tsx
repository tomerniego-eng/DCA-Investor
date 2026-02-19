import React, { useState, useMemo } from "react";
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
  Keyboard,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { AllocationBar } from "@/components/AllocationBar";
import {
  AssetAllocation,
  ActualHoldings,
  CURRENCIES,
  IncomeFrequency,
  NotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
  searchBrokers,
  BROKER_REGIONS,
  BrokerDef,
  searchAssetClasses,
  AssetClassDef,
  DCA_REMINDER_OPTIONS,
  REBALANCE_THRESHOLD_OPTIONS,
  BUDGET_ALERT_OPTIONS,
  DEFAULT_ASSET_CLASSES,
  INCOME_FREQUENCY_OPTIONS,
  ASSET_CLASS_DATABASE,
  MAIN_CURRENCIES,
  ALL_CURRENCIES,
  searchCurrencies,
  CurrencyDef,
  formatReminderLabel,
  ReminderUnit,
  SECURITY_TYPE_ASSET_CLASS_MAP,
  SecurityType,
  ASSET_CLASSES_WITHOUT_TICKERS,
} from "@/lib/storage";

const DEFAULT_KEYS = DEFAULT_ASSET_CLASSES.map((c) => c.key);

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
    assetClasses,
    assetLabels,
    assetColors,
    addAssetClass,
    removeAssetClass,
    budgetConfig,
    setBudgetConfig,
    tickers,
    updateTickerAllocations,
    syncTickerHoldings,
    addUnsyncedHoldingKeys,
  } = useApp();

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showEditAllocation, setShowEditAllocation] = useState(false);
  const [showEditHoldings, setShowEditHoldings] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [addClassMode, setAddClassMode] = useState(false);
  const [holdingsAddClassMode, setHoldingsAddClassMode] = useState(false);
  const [editNotifSettings, setEditNotifSettings] = useState<NotificationSettings>({ ...notificationSettings });
  const [showCustomRebalance, setShowCustomRebalance] = useState(false);
  const [customRebalanceValue, setCustomRebalanceValue] = useState("");
  const [holdingsMismatchInfo, setHoldingsMismatchInfo] = useState<{
    parsed: ActualHoldings;
    discrepancies: { label: string; assetKey: string; newVal: number; tickerSum: number }[];
  } | null>(null);

  const [editIncome, setEditIncome] = useState(profile?.afterTaxIncome?.toString() || "");
  const [editBrokerages, setEditBrokerages] = useState<string[]>(profile?.brokerages || []);
  const [editCurrency, setEditCurrency] = useState(profile?.currency || "$");
  const [editFrequency, setEditFrequency] = useState<IncomeFrequency>(profile?.incomeFrequency || "monthly");
  const [editAlloc, setEditAlloc] = useState<AssetAllocation>({ ...allocation });
  const [editHoldingsStr, setEditHoldingsStr] = useState<Record<string, string>>({});

  const [brokerSearch, setBrokerSearch] = useState("");
  const [brokerRegion, setBrokerRegion] = useState("All");
  const [assetClassSearch, setAssetClassSearch] = useState("");
  const [currencySearch, setCurrencySearch] = useState("");
  const [showCurrencyList, setShowCurrencyList] = useState(false);

  const curr = profile?.currency || "$";
  const allocTotal = Object.values(editAlloc).reduce((s, v) => s + v, 0);

  const freqShort = INCOME_FREQUENCY_OPTIONS.find(f => f.value === (profile?.incomeFrequency || "monthly"))?.short || "/mo";

  const filteredBrokers = useMemo(
    () => searchBrokers(brokerSearch, brokerRegion),
    [brokerSearch, brokerRegion]
  );

  const existingAssetKeys = useMemo(
    () => assetClasses.map((c) => c.key),
    [assetClasses]
  );

  const filteredAssetClasses = useMemo(
    () => {
      if (assetClassSearch.length > 0) return searchAssetClasses(assetClassSearch, existingAssetKeys);
      const combined = [...DEFAULT_ASSET_CLASSES, ...ASSET_CLASS_DATABASE];
      return combined.filter((a) => !existingAssetKeys.includes(a.key));
    },
    [assetClassSearch, existingAssetKeys]
  );

  const filteredCurrencies = useMemo(
    () => searchCurrencies(currencySearch),
    [currencySearch]
  );

  const mainCurrencyCodes = useMemo(() => MAIN_CURRENCIES.map(c => c.code), []);

  const saveProfile = async () => {
    await setProfile({
      afterTaxIncome: parseFloat(editIncome) || 0,
      incomeFrequency: editFrequency,
      brokerages: editBrokerages,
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
    Keyboard.dismiss();
    try {
      const parsed: ActualHoldings = {} as ActualHoldings;
      assetClasses.forEach((c) => {
        parsed[c.key] = parseFloat(editHoldingsStr[c.key]) || 0;
      });

      const reverseMap: Record<string, SecurityType[]> = {};
      for (const [secType, assetKey] of Object.entries(SECURITY_TYPE_ASSET_CLASS_MAP)) {
        if (!reverseMap[assetKey]) reverseMap[assetKey] = [];
        reverseMap[assetKey].push(secType as SecurityType);
      }

      const discrepancies: { label: string; assetKey: string; newVal: number; tickerSum: number }[] = [];

      for (const cls of assetClasses) {
        const assetKey = cls.key;
        const newVal = parsed[assetKey] || 0;

        if (ASSET_CLASSES_WITHOUT_TICKERS.has(assetKey)) continue;

        const secTypes = reverseMap[assetKey] || [];
        const matchingTickers = tickers.filter((t) => secTypes.includes(t.securityType || "other"));
        if (matchingTickers.length === 0) continue;

        const tickerSum = matchingTickers.reduce((s, t) => s + t.allocation, 0);
        if (Math.abs(newVal - tickerSum) < 0.02) continue;

        discrepancies.push({ label: cls.label, assetKey, newVal, tickerSum });
      }

      if (discrepancies.length > 0) {
        setHoldingsMismatchInfo({ parsed, discrepancies });
        return;
      }

      await setActualHoldings(parsed);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowEditHoldings(false);
    } catch (e) {
      console.error("saveHoldings error:", e);
      Alert.alert("Error", "Failed to save holdings. Please try again.");
    }
  };

  const actualPercentages = totalHoldings > 0
    ? Object.fromEntries(
        assetClasses.map((c) => [
          c.key,
          (actualHoldings[c.key] / totalHoldings) * 100,
        ])
      )
    : null;

  const handleAddAssetClass = async (def: AssetClassDef) => {
    await addAssetClass(def);
    setEditAlloc((prev) => ({ ...prev, [def.key]: 0 }));
    setAssetClassSearch("");
    setAddClassMode(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleAddAssetClassFromHoldings = async (def: AssetClassDef) => {
    await addAssetClass(def);
    setEditAlloc((prev) => ({ ...prev, [def.key]: 0 }));
    setEditHoldingsStr((prev) => ({ ...prev, [def.key]: "" }));
    setAssetClassSearch("");
    setHoldingsAddClassMode(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const isCustomRebalance = editNotifSettings.rebalanceThreshold > 0 && !REBALANCE_THRESHOLD_OPTIONS.find(o => o.value === editNotifSettings.rebalanceThreshold);

  const handleRemoveAssetClass = async (key: string) => {
    if (DEFAULT_KEYS.includes(key)) return;
    await removeAssetClass(key);
    setEditAlloc((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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
        <Text style={styles.pageTitle}>Settings</Text>

        <Pressable
          style={styles.card}
          onPress={() => {
            setEditIncome(profile?.afterTaxIncome?.toString() || "");
            setEditBrokerages(profile?.brokerages || []);
            setEditCurrency(profile?.currency || "$");
            setEditFrequency(profile?.incomeFrequency || "monthly");
            setBrokerSearch("");
            setBrokerRegion("All");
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
                {profile?.brokerages?.length ? ` via ${profile.brokerages.join(", ")}` : ""}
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
                {assetClasses
                  .filter((c) => allocation[c.key] > 0)
                  .map((c) => `${assetLabels[c.key]} ${allocation[c.key]}%`)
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
            assetClasses.forEach((c) => {
              strMap[c.key] = actualHoldings[c.key] > 0 ? actualHoldings[c.key].toString() : "";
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
              <Text style={styles.cardLabel}>Holdings</Text>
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
                {notificationSettings.dcaReminders || notificationSettings.budgetAlerts || notificationSettings.rebalanceAlerts
                  ? [
                      notificationSettings.dcaReminders && "DCA reminders on",
                      notificationSettings.budgetAlerts && "Budget alerts on",
                      notificationSettings.rebalanceAlerts && "Rebalance alerts on",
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
            {assetClasses.map((c) => {
              const key = c.key;
              if (allocation[key] <= 0 && (actualHoldings[key] || 0) <= 0) return null;
              const targetAmount = totalHoldings * ((allocation[key] || 0) / 100);
              const holdingAmount = actualHoldings[key] || 0;
              const dollarDeviation = holdingAmount - targetAmount;
              const pctDeviation = (actualPercentages[key] || 0) - (allocation[key] || 0);
              return (
                <View key={key}>
                  <AllocationBar
                    label={assetLabels[key]}
                    target={allocation[key] || 0}
                    actual={actualPercentages[key] || 0}
                    color={assetColors[key]}
                    amount={holdingAmount}
                    currency={curr}
                  />
                  <View style={styles.rebalanceRow}>
                    <Text style={[
                      styles.rebalanceTag,
                      pctDeviation >= 0 ? styles.rebalanceOver : styles.rebalanceUnder,
                    ]}>
                      {pctDeviation >= 0 ? "+" : ""}{pctDeviation.toFixed(1)}% {pctDeviation >= 0 ? "overweight" : "underweight"}
                    </Text>
                    <Text style={[
                      styles.rebalanceAmount,
                      dollarDeviation >= 0 ? styles.rebalanceAmountOver : styles.rebalanceAmountUnder,
                    ]}>
                      {dollarDeviation >= 0 ? "+" : "-"}{curr}{Math.abs(dollarDeviation).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>Folio</Text>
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
              <View style={styles.currencyInlineWrap}>
                <Text style={styles.currencyInlineLabel}>
                  {editCurrency} {ALL_CURRENCIES.find(c => c.symbol === editCurrency)?.code || ""}
                </Text>
                <View style={styles.currencySearchRow}>
                  <Feather name="search" size={14} color={Colors.light.gray300} />
                  <TextInput
                    style={styles.currencySearchInput}
                    value={currencySearch}
                    onChangeText={(v) => {
                      setCurrencySearch(v);
                      if (!showCurrencyList && v.length > 0) setShowCurrencyList(true);
                    }}
                    onSubmitEditing={() => {
                      setShowCurrencyList(false);
                      setCurrencySearch("");
                    }}
                    placeholder="Search to change..."
                    placeholderTextColor={Colors.light.gray300}
                    returnKeyType="done"
                  />
                  {currencySearch.length > 0 && (
                    <Pressable onPress={() => { setCurrencySearch(""); setShowCurrencyList(false); }}>
                      <Feather name="x" size={16} color={Colors.light.gray300} />
                    </Pressable>
                  )}
                </View>
              </View>
              {showCurrencyList && currencySearch.length > 0 && (
                <View>
                  {filteredCurrencies.map((c) => {
                    const isSelected = editCurrency === c.symbol;
                    return (
                      <Pressable
                        key={c.code}
                        style={[styles.currencyOption, isSelected && styles.currencyOptionActive]}
                        onPress={() => {
                          setEditCurrency(c.symbol);
                          setShowCurrencyList(false);
                          setCurrencySearch("");
                        }}
                      >
                        <View style={styles.currencyOptionInfo}>
                          <Text style={[styles.currencyOptionSymbol, isSelected && styles.currencyOptionSymbolActive]}>{c.symbol}</Text>
                          <View>
                            <Text style={[styles.currencyOptionCode, isSelected && styles.currencyOptionCodeActive]}>{c.code}</Text>
                            <Text style={styles.currencyOptionName}>{c.name}</Text>
                          </View>
                        </View>
                        {isSelected && <Ionicons name="checkmark" size={20} color={Colors.light.tint} />}
                      </Pressable>
                    );
                  })}
                  {filteredCurrencies.length === 0 && (
                    <View style={styles.noResultsHint}>
                      <Text style={styles.noResultsText}>No matching currencies found</Text>
                    </View>
                  )}
                </View>
              )}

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
                {INCOME_FREQUENCY_OPTIONS.map((opt) => (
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

              <Text style={styles.fieldLabel}>Brokerages</Text>
              {editBrokerages.length > 0 && (
                <View style={styles.selectedBrokerChips}>
                  {editBrokerages.map((b) => (
                    <View key={b} style={styles.selectedBrokerChip}>
                      <Text style={styles.selectedBrokerChipText}>{b}</Text>
                      <Pressable onPress={() => setEditBrokerages(prev => prev.filter(x => x !== b))}>
                        <Feather name="x" size={14} color={Colors.light.tint} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.brokerSearchRow}>
                <Feather name="search" size={16} color={Colors.light.gray300} />
                <TextInput
                  style={styles.brokerSearchInput}
                  value={brokerSearch}
                  onChangeText={setBrokerSearch}
                  placeholder="Search or type broker name..."
                  placeholderTextColor={Colors.light.gray300}
                />
                {brokerSearch.length > 0 && (
                  <Pressable onPress={() => setBrokerSearch("")}>
                    <Feather name="x" size={16} color={Colors.light.gray300} />
                  </Pressable>
                )}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.regionScroll}>
                {BROKER_REGIONS.map((r) => (
                  <Pressable
                    key={r}
                    style={[styles.regionChip, brokerRegion === r && styles.regionChipActive]}
                    onPress={() => setBrokerRegion(r)}
                  >
                    <Text style={[styles.regionChipText, brokerRegion === r && styles.regionChipTextActive]}>{r}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.brokerList}>
                {filteredBrokers.slice(0, 20).map((b) => {
                  const isSelected = editBrokerages.includes(b.name);
                  return (
                    <Pressable
                      key={b.name}
                      style={[styles.brokerOption, isSelected && styles.brokerOptionActive]}
                      onPress={() => {
                        if (isSelected) {
                          setEditBrokerages(prev => prev.filter(x => x !== b.name));
                        } else {
                          setEditBrokerages(prev => [...prev, b.name]);
                        }
                        setBrokerSearch("");
                      }}
                    >
                      <View>
                        <Text style={[styles.brokerText, isSelected && styles.brokerTextActive]}>
                          {b.name}
                        </Text>
                        <Text style={styles.brokerRegionText}>{b.region}</Text>
                      </View>
                      {isSelected && (
                        <Ionicons name="checkmark" size={18} color={Colors.light.tint} />
                      )}
                    </Pressable>
                  );
                })}
                {filteredBrokers.length === 0 && brokerSearch.length > 0 && (
                  <Pressable
                    style={styles.customBrokerOption}
                    onPress={() => {
                      setEditBrokerages(prev => [...prev, brokerSearch.trim()]);
                      setBrokerSearch("");
                    }}
                  >
                    <Feather name="plus-circle" size={16} color={Colors.light.tint} />
                    <Text style={styles.customBrokerAddText}>
                      Add "{brokerSearch}" as custom broker
                    </Text>
                  </Pressable>
                )}
              </View>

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
              {addClassMode ? (
                <>
                  <View style={styles.modalHeaderLeft}>
                    <Pressable onPress={() => { setAddClassMode(false); setAssetClassSearch(""); }}>
                      <Ionicons name="arrow-back" size={24} color={Colors.light.text} />
                    </Pressable>
                    <Text style={styles.modalTitle}>Add Asset Class</Text>
                  </View>
                  <View />
                </>
              ) : (
                <>
                  <Text style={styles.modalTitle}>Target Allocation</Text>
                  <Pressable onPress={() => { setShowEditAllocation(false); setAddClassMode(false); }}>
                    <Feather name="x" size={24} color={Colors.light.text} />
                  </Pressable>
                </>
              )}
            </View>
            {!addClassMode ? (
              <>
                <View style={styles.allocHeaderRow}>
                  <View style={[styles.totalBadge, allocTotal === 100 ? styles.totalOk : styles.totalWarn]}>
                    <Text style={[styles.totalText, allocTotal === 100 ? styles.totalTextOk : styles.totalTextWarn]}>
                      Total: {allocTotal}%
                    </Text>
                  </View>
                  <Pressable
                    style={styles.addAssetBtn}
                    onPress={() => {
                      setAssetClassSearch("");
                      setAddClassMode(true);
                    }}
                  >
                    <Feather name="plus" size={16} color={Colors.light.tint} />
                    <Text style={styles.addAssetBtnText}>Add Class</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {assetClasses.map((c) => {
                    const key = c.key;
                    const isDefault = DEFAULT_KEYS.includes(key);
                    return (
                      <View key={key} style={styles.allocRow}>
                        <View style={styles.allocLabel}>
                          <View style={[styles.allocDot, { backgroundColor: assetColors[key] }]} />
                          <Text style={styles.allocLabelText}>{assetLabels[key]}</Text>
                        </View>
                        <View style={styles.allocActions}>
                          <View style={styles.allocInputWrap}>
                            <TextInput
                              style={styles.allocInput}
                              value={(editAlloc[key] ?? 0).toString()}
                              onChangeText={(v) => {
                                const num = parseInt(v) || 0;
                                setEditAlloc((prev) => ({ ...prev, [key]: Math.min(num, 100) }));
                              }}
                              keyboardType="numeric"
                              maxLength={3}
                            />
                            <Text style={styles.allocPercent}>%</Text>
                          </View>
                          {!isDefault && (
                            <Pressable
                              onPress={() => handleRemoveAssetClass(key)}
                              style={styles.removeAssetBtn}
                            >
                              <Feather name="trash-2" size={14} color={Colors.light.danger} />
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })}
                  <Pressable
                    style={[styles.saveBtn, allocTotal !== 100 && styles.saveBtnDisabled]}
                    onPress={saveAllocation}
                    disabled={allocTotal !== 100}
                  >
                    <Text style={styles.saveBtnText}>Save Allocation</Text>
                  </Pressable>
                </ScrollView>
              </>
            ) : (
              <>
                <View style={styles.brokerSearchRow}>
                  <Feather name="search" size={16} color={Colors.light.gray300} />
                  <TextInput
                    style={styles.brokerSearchInput}
                    value={assetClassSearch}
                    onChangeText={setAssetClassSearch}
                    placeholder="Search asset classes..."
                    placeholderTextColor={Colors.light.gray300}
                    autoFocus
                  />
                  {assetClassSearch.length > 0 && (
                    <Pressable onPress={() => setAssetClassSearch("")}>
                      <Feather name="x" size={16} color={Colors.light.gray300} />
                    </Pressable>
                  )}
                </View>
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {filteredAssetClasses.map((ac) => (
                    <Pressable
                      key={ac.key}
                      style={styles.assetClassOption}
                      onPress={() => handleAddAssetClass(ac)}
                    >
                      <View style={styles.assetClassInfo}>
                        <View style={[styles.allocDot, { backgroundColor: ac.color }]} />
                        <View>
                          <Text style={styles.assetClassName}>{ac.label}</Text>
                          {ac.description && (
                            <Text style={styles.assetClassDesc}>{ac.description}</Text>
                          )}
                        </View>
                      </View>
                      <Feather name="plus-circle" size={20} color={Colors.light.tint} />
                    </Pressable>
                  ))}
                  {filteredAssetClasses.length === 0 && (
                    <View style={styles.noResultsHint}>
                      <Text style={styles.noResultsText}>No matching asset classes</Text>
                    </View>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showEditHoldings} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              {holdingsAddClassMode ? (
                <>
                  <View style={styles.modalHeaderLeft}>
                    <Pressable onPress={() => { setHoldingsAddClassMode(false); setAssetClassSearch(""); }}>
                      <Ionicons name="arrow-back" size={24} color={Colors.light.text} />
                    </Pressable>
                    <Text style={styles.modalTitle}>Add Asset Class</Text>
                  </View>
                  <View />
                </>
              ) : (
                <>
                  <Text style={styles.modalTitle}>Holdings</Text>
                  <Pressable onPress={() => { setShowEditHoldings(false); setHoldingsAddClassMode(false); }}>
                    <Feather name="x" size={24} color={Colors.light.text} />
                  </Pressable>
                </>
              )}
            </View>
            {!holdingsAddClassMode ? (
              <>
                <View style={styles.allocHeaderRow}>
                  <Text style={styles.holdingsDesc}>
                    Enter the current value of your holdings in each asset class.
                  </Text>
                  <Pressable
                    style={styles.addAssetBtn}
                    onPress={() => {
                      setAssetClassSearch("");
                      setHoldingsAddClassMode(true);
                    }}
                  >
                    <Feather name="plus" size={16} color={Colors.light.tint} />
                    <Text style={styles.addAssetBtnText}>Add Class</Text>
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}>
                  {assetClasses.map((c) => {
                    const key = c.key;
                    return (
                      <View key={key}>
                        <View style={styles.holdingRow}>
                          <View style={styles.holdingLabel}>
                            <View style={[styles.allocDot, { backgroundColor: assetColors[key] }]} />
                            <Text style={styles.allocLabelText}>{assetLabels[key]}</Text>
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
                      </View>
                    );
                  })}
                  <Pressable style={styles.saveBtn} onPress={saveHoldings}>
                    <Text style={styles.saveBtnText}>Save Holdings</Text>
                  </Pressable>
                </ScrollView>
              </>
            ) : (
              <>
                <View style={styles.brokerSearchRow}>
                  <Feather name="search" size={16} color={Colors.light.gray300} />
                  <TextInput
                    style={styles.brokerSearchInput}
                    value={assetClassSearch}
                    onChangeText={setAssetClassSearch}
                    placeholder="Search asset classes..."
                    placeholderTextColor={Colors.light.gray300}
                    autoFocus
                  />
                  {assetClassSearch.length > 0 && (
                    <Pressable onPress={() => setAssetClassSearch("")}>
                      <Feather name="x" size={16} color={Colors.light.gray300} />
                    </Pressable>
                  )}
                </View>
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  {filteredAssetClasses.map((ac) => (
                    <Pressable
                      key={ac.key}
                      style={styles.assetClassOption}
                      onPress={() => handleAddAssetClassFromHoldings(ac)}
                    >
                      <View style={styles.assetClassInfo}>
                        <View style={[styles.allocDot, { backgroundColor: ac.color }]} />
                        <View>
                          <Text style={styles.assetClassName}>{ac.label}</Text>
                          {ac.description && (
                            <Text style={styles.assetClassDesc}>{ac.description}</Text>
                          )}
                        </View>
                      </View>
                      <Feather name="plus-circle" size={20} color={Colors.light.tint} />
                    </Pressable>
                  ))}
                  {filteredAssetClasses.length === 0 && (
                    <View style={styles.noResultsHint}>
                      <Text style={styles.noResultsText}>No matching asset classes</Text>
                    </View>
                  )}
                </ScrollView>
              </>
            )}
          </View>
          {!!holdingsMismatchInfo && (
            <View style={styles.mismatchOverlay}>
              <View style={[styles.mismatchScreen, { paddingTop: Platform.OS === "web" ? 67 : Math.max(insets.top, 20) + 10, paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 20) }]}>
                <View style={styles.mismatchTopBar}>
                  <Pressable onPress={() => setHoldingsMismatchInfo(null)} hitSlop={12}>
                    <Feather name="arrow-left" size={24} color={Colors.light.text} />
                  </Pressable>
                </View>
                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}>
                  <View style={styles.mismatchIconCircle}>
                    <Feather name="alert-triangle" size={32} color={Colors.light.accent} />
                  </View>
                  <Text style={styles.mismatchTitle}>Holding Discrepancy Detected</Text>
                  <Text style={styles.mismatchBody}>
                    The holding amounts you entered for the following asset classes don't match the total ticker values on your Investments page.
                  </Text>

                  {holdingsMismatchInfo.discrepancies.map((d, i) => (
                    <View key={d.assetKey} style={[styles.mismatchCard, i > 0 && { marginTop: 10 }]}>
                      <View style={styles.mismatchCardHeader}>
                        <View style={[styles.allocDot, { backgroundColor: assetColors[d.assetKey] }]} />
                        <Text style={styles.mismatchCardTitle}>{d.label}</Text>
                      </View>
                      <View style={styles.mismatchCardRow}>
                        <View style={styles.mismatchCardCol}>
                          <Text style={styles.mismatchCardLabel}>Holdings (Settings)</Text>
                          <Text style={styles.mismatchCardVal}>{curr}{d.newVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
                        </View>
                        <View style={styles.mismatchCardDivider} />
                        <View style={styles.mismatchCardCol}>
                          <Text style={styles.mismatchCardLabel}>Tickers (Investments)</Text>
                          <Text style={[styles.mismatchCardVal, { color: Colors.light.tint }]}>
                            {curr}{d.tickerSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}

                  <View style={styles.mismatchOptionSection}>
                    <Text style={styles.mismatchOptionHeading}>What would you like to do?</Text>

                    <View style={styles.mismatchOption}>
                      <View style={styles.mismatchOptionInfo}>
                        <Feather name="check-circle" size={20} color={Colors.light.textSecondary} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mismatchOptionTitle}>Keep these holding values</Text>
                          <Text style={styles.mismatchOptionDesc}>
                            Your net worth projection and Current vs Target table will be based on the holding amounts you entered here in Settings, not the ticker totals on the Investments page.
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        style={styles.mismatchKeepBtn}
                        onPress={async () => {
                          if (!holdingsMismatchInfo) return;
                          await setActualHoldings(holdingsMismatchInfo.parsed);
                          await addUnsyncedHoldingKeys(
                            holdingsMismatchInfo.discrepancies.map((d) => d.assetKey)
                          );
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                          setHoldingsMismatchInfo(null);
                          setShowEditHoldings(false);
                        }}
                      >
                        <Text style={styles.mismatchKeepBtnText}>Save Without Fixing</Text>
                      </Pressable>
                    </View>

                    <View style={styles.mismatchDividerLine} />

                    <View style={styles.mismatchOption}>
                      <View style={styles.mismatchOptionInfo}>
                        <Feather name="edit-3" size={20} color={Colors.light.tint} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.mismatchOptionTitle}>Fix the discrepancy</Text>
                          <Text style={styles.mismatchOptionDesc}>
                            You'll be redirected to the Investments page where you can adjust your ticker amounts until they match these holding values.
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        style={styles.mismatchFixBtn}
                        onPress={async () => {
                          if (!holdingsMismatchInfo) return;
                          await setActualHoldings(holdingsMismatchInfo.parsed);
                          await addUnsyncedHoldingKeys(
                            holdingsMismatchInfo.discrepancies.map((d) => d.assetKey)
                          );
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                          setHoldingsMismatchInfo(null);
                          setShowEditHoldings(false);
                          router.navigate("/(tabs)/invest");
                        }}
                      >
                        <Feather name="arrow-right" size={16} color={Colors.light.white} />
                        <Text style={styles.mismatchFixBtnText}>Go to Investments</Text>
                      </Pressable>
                    </View>
                  </View>
                </ScrollView>
              </View>
            </View>
          )}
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
                  <View>
                    <Text style={styles.notifToggleLabel}>DCA Reminders</Text>
                    <Text style={styles.notifToggleDesc}>Get reminded before scheduled investments</Text>
                  </View>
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
                    {DCA_REMINDER_OPTIONS.map((opt) => {
                      const isActive = editNotifSettings.reminderValue === opt.value && editNotifSettings.reminderUnit === opt.unit;
                      return (
                        <Pressable
                          key={`${opt.value}-${opt.unit}`}
                          style={[
                            styles.notifChip,
                            isActive && styles.notifChipActive,
                          ]}
                          onPress={() => {
                            setEditNotifSettings((prev) => ({
                              ...prev,
                              reminderValue: opt.value,
                              reminderUnit: opt.unit,
                            }));
                          }}
                        >
                          <Text
                            style={[
                              styles.notifChipText,
                              isActive && styles.notifChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              <Pressable
                style={styles.notifToggleRow}
                onPress={() =>
                  setEditNotifSettings((prev) => ({
                    ...prev,
                    rebalanceAlerts: !prev.rebalanceAlerts,
                  }))
                }
              >
                <View style={styles.notifToggleInfo}>
                  <Ionicons name="swap-horizontal-outline" size={20} color={Colors.light.accent} />
                  <View>
                    <Text style={styles.notifToggleLabel}>Rebalance Alerts</Text>
                    <Text style={styles.notifToggleDesc}>Get notified when actual allocation deviates from target</Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.notifSwitch,
                    editNotifSettings.rebalanceAlerts && styles.notifSwitchOn,
                  ]}
                >
                  <View
                    style={[
                      styles.notifSwitchThumb,
                      editNotifSettings.rebalanceAlerts && styles.notifSwitchThumbOn,
                    ]}
                  />
                </View>
              </Pressable>

              {editNotifSettings.rebalanceAlerts && (
                <View style={styles.notifChipsSection}>
                  <Text style={styles.notifChipsLabel}>Alert when deviation exceeds</Text>
                  <View style={styles.notifChipsRow}>
                    {REBALANCE_THRESHOLD_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt.value}
                        style={[
                          styles.notifChip,
                          editNotifSettings.rebalanceThreshold === opt.value && styles.notifChipActive,
                        ]}
                        onPress={() => {
                          setEditNotifSettings((prev) => ({
                            ...prev,
                            rebalanceThreshold: opt.value,
                          }));
                          setShowCustomRebalance(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.notifChipText,
                            editNotifSettings.rebalanceThreshold === opt.value && styles.notifChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    ))}
                    <Pressable
                      style={[styles.notifChip, isCustomRebalance && styles.notifChipActive]}
                      onPress={() => setShowCustomRebalance(!showCustomRebalance)}
                    >
                      <Text style={[styles.notifChipText, isCustomRebalance && styles.notifChipTextActive]}>
                        {isCustomRebalance ? `${editNotifSettings.rebalanceThreshold}%` : "Custom"}
                      </Text>
                    </Pressable>
                  </View>
                  {showCustomRebalance && (
                    <View style={styles.customInputRow}>
                      <TextInput
                        style={styles.customInput}
                        value={customRebalanceValue}
                        onChangeText={setCustomRebalanceValue}
                        placeholder="%"
                        placeholderTextColor={Colors.light.gray300}
                        keyboardType="numeric"
                      />
                      <Text style={styles.customInputLabel}>% threshold</Text>
                      <Pressable onPress={() => {
                        const v = parseFloat(customRebalanceValue) || 5;
                        setEditNotifSettings(prev => ({...prev, rebalanceThreshold: v}));
                        setShowCustomRebalance(false);
                        Keyboard.dismiss();
                      }}>
                        <Ionicons name="checkmark-circle" size={24} color={Colors.light.tint} />
                      </Pressable>
                    </View>
                  )}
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
                  <View>
                    <Text style={styles.notifToggleLabel}>Budget Alerts</Text>
                    <Text style={styles.notifToggleDesc}>Get notified when spending approaches budget limit</Text>
                  </View>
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

              {editNotifSettings.budgetAlerts && (
                <View style={styles.notifChipsSection}>
                  <Text style={styles.notifChipsLabel}>Alert when budget usage reaches</Text>
                  <View style={styles.notifChipsRow}>
                    {BUDGET_ALERT_OPTIONS.map((opt) => (
                      <Pressable
                        key={opt.value}
                        style={[
                          styles.notifChip,
                          editNotifSettings.budgetAlertThreshold === opt.value && styles.notifChipActive,
                        ]}
                        onPress={() =>
                          setEditNotifSettings((prev) => ({
                            ...prev,
                            budgetAlertThreshold: opt.value,
                          }))
                        }
                      >
                        <Text
                          style={[
                            styles.notifChipText,
                            editNotifSettings.budgetAlertThreshold === opt.value && styles.notifChipTextActive,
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
  rebalanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: -10,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  rebalanceTag: {
    fontSize: 11,
    fontFamily: "DMSans_500Medium",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  },
  rebalanceOver: {
    backgroundColor: Colors.light.dangerMuted,
    color: Colors.light.danger,
  },
  rebalanceUnder: {
    backgroundColor: Colors.light.emeraldMuted,
    color: Colors.light.tintDark,
  },
  rebalanceAmount: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
  },
  rebalanceAmountOver: {
    color: Colors.light.danger,
  },
  rebalanceAmountUnder: {
    color: Colors.light.tintDark,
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
    flexWrap: "wrap",
  },
  freqChip: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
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
  brokerSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 8,
  },
  brokerSearchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
    height: 44,
  },
  regionScroll: {
    marginBottom: 8,
    maxHeight: 36,
  },
  regionChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    marginRight: 6,
  },
  regionChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  regionChipText: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  regionChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
  brokerList: {
    maxHeight: 200,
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
  brokerRegionText: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    marginTop: 1,
  },
  selectedBrokerChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  selectedBrokerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  selectedBrokerChipText: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tintDark,
  },
  customBrokerOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  customBrokerAddText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tint,
  },
  allocHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  addAssetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: Colors.light.emeraldMuted,
  },
  addAssetBtnText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tintDark,
  },
  totalBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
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
  allocActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  removeAssetBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.light.dangerMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  assetClassOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  assetClassInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  assetClassName: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  assetClassDesc: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  noResultsHint: {
    paddingVertical: 20,
    alignItems: "center",
  },
  noResultsText: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  holdingsDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 0,
    lineHeight: 20,
    flex: 1,
  },
  holdingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  mismatchOverlay: {
    position: "absolute" as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
  },
  mismatchScreen: {
    flex: 1,
    backgroundColor: Colors.light.white,
  },
  mismatchTopBar: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  mismatchIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(233,163,51,0.12)",
    alignItems: "center" as const,
    justifyContent: "center" as const,
    alignSelf: "center" as const,
    marginBottom: 16,
    marginTop: 8,
  },
  mismatchTitle: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    textAlign: "center" as const,
    marginBottom: 10,
  },
  mismatchBody: {
    fontSize: 15,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 22,
    textAlign: "center" as const,
    marginBottom: 20,
  },
  mismatchCard: {
    backgroundColor: Colors.light.cardBg,
    borderRadius: 14,
    padding: 14,
  },
  mismatchCardHeader: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 8,
    marginBottom: 10,
  },
  mismatchCardTitle: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  mismatchCardRow: {
    flexDirection: "row" as const,
    alignItems: "stretch" as const,
  },
  mismatchCardCol: {
    flex: 1,
    alignItems: "center" as const,
  },
  mismatchCardLabel: {
    fontSize: 11,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    marginBottom: 4,
  },
  mismatchCardVal: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  mismatchCardDivider: {
    width: 1,
    backgroundColor: Colors.light.gray200,
    marginHorizontal: 8,
  },
  mismatchOptionSection: {
    marginTop: 28,
  },
  mismatchOptionHeading: {
    fontSize: 17,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 16,
  },
  mismatchOption: {
    gap: 14,
  },
  mismatchOptionInfo: {
    flexDirection: "row" as const,
    gap: 12,
    alignItems: "flex-start" as const,
  },
  mismatchOptionTitle: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 4,
  },
  mismatchOptionDesc: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 19,
  },
  mismatchKeepBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: Colors.light.cardBg,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderWidth: 1,
    borderColor: Colors.light.gray200,
  },
  mismatchKeepBtnText: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  mismatchDividerLine: {
    height: 1,
    backgroundColor: Colors.light.gray100,
    marginVertical: 20,
  },
  mismatchFixBtn: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    backgroundColor: Colors.light.tint,
  },
  mismatchFixBtnText: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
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
    flex: 1,
    paddingRight: 12,
  },
  notifToggleLabel: {
    fontSize: 15,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  notifToggleDesc: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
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
  modalHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  customInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  customInput: {
    width: 80,
    height: 40,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    textAlign: "center",
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  customInputLabel: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    flex: 1,
  },
  currencyInlineWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  currencyInlineLabel: {
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
    backgroundColor: Colors.light.emeraldMuted,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    overflow: "hidden" as const,
  },
  currencySearchRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  currencySearchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 2,
  },
  currencyOptionActive: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  currencyOptionInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  currencyOptionSymbol: {
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
    width: 44,
    textAlign: "center",
  },
  currencyOptionSymbolActive: {
    color: Colors.light.tintDark,
  },
  currencyOptionCode: {
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  currencyOptionCodeActive: {
    color: Colors.light.tintDark,
  },
  currencyOptionName: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
});
