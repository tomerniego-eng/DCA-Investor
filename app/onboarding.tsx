import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  Modal,
  Keyboard,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import {
  AssetAllocation,
  MAIN_CURRENCIES,
  ALL_CURRENCIES,
  searchCurrencies,
  CurrencyDef,
  IncomeFrequency,
  INCOME_FREQUENCY_OPTIONS,
  searchBrokers,
  BROKER_REGIONS,
  BrokerDef,
  searchAssetClasses,
  AssetClassDef,
  EXTRA_SPENDING_COLORS,
} from "@/lib/storage";

type Step = "welcome" | "income" | "brokerage" | "allocation" | "done";

const CUSTOM_COLOR_PALETTE = [
  "#E74C3C", "#3498DB", "#2ECC71", "#9B59B6", "#1ABC9C",
  "#E67E22", "#F39C12", "#D35400", "#27AE60", "#8E44AD",
  "#2980B9", "#C0392B", "#16A085", "#34495E",
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const {
    setProfile,
    allocation,
    setAllocation,
    setOnboardingDone,
    setTargetAllocationsEnabled,
    assetClasses,
    assetLabels,
    assetColors,
    addAssetClass,
    removeAssetClass,
  } = useApp();
  const [step, setStep] = useState<Step>("welcome");
  const [income, setIncome] = useState("");
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState(MAIN_CURRENCIES[0].code);
  const [incomeFrequency, setIncomeFrequency] = useState<IncomeFrequency>("monthly");
  const [brokerages, setBrokerages] = useState<string[]>([]);
  const [alloc, setAlloc] = useState<AssetAllocation>({ ...allocation });
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [currencySearch, setCurrencySearch] = useState("");
  const [skippedTargets, setSkippedTargets] = useState(false);

  const [brokerSearch, setBrokerSearch] = useState("");
  const [brokerRegion, setBrokerRegion] = useState("All");
  const [showOtherBroker, setShowOtherBroker] = useState(false);
  const [otherBrokerName, setOtherBrokerName] = useState("");

  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const [showCustomAsset, setShowCustomAsset] = useState(false);
  const [customAssetName, setCustomAssetName] = useState("");
  const [customAssetColor, setCustomAssetColor] = useState(CUSTOM_COLOR_PALETTE[0]);

  const selectedCurrency = ALL_CURRENCIES.find(c => c.code === selectedCurrencyCode) || MAIN_CURRENCIES[0];
  const allocTotal = Object.values(alloc).reduce((s, v) => s + v, 0);

  const filteredBrokers = searchBrokers(brokerSearch, brokerRegion);

  const handleNext = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Keyboard.dismiss();
    if (step === "welcome") setStep("income");
    else if (step === "income") setStep("brokerage");
    else if (step === "brokerage") setStep("allocation");
    else if (step === "allocation") {
      await setProfile({
        afterTaxIncome: parseFloat(income) || 0,
        incomeFrequency,
        brokerages,
        currency: selectedCurrency.symbol,
      });
      await setAllocation(alloc);
      setStep("done");
    } else if (step === "done") {
      await setOnboardingDone(true);
      router.replace("/(tabs)");
    }
  };

  const updateAlloc = (key: string, value: string) => {
    const num = parseInt(value) || 0;
    setAlloc((prev) => ({ ...prev, [key]: Math.min(num, 100) }));
  };

  const canProceed = () => {
    if (step === "income") return parseFloat(income) > 0;
    if (step === "brokerage") return brokerages.length > 0;
    if (step === "allocation") return allocTotal === 100;
    return true;
  };

  const handleSelectBroker = (name: string) => {
    setBrokerages(prev => {
      if (prev.includes(name)) return prev.filter(x => x !== name);
      return [...prev, name];
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleAddAssetClass = async (def: AssetClassDef) => {
    await addAssetClass(def);
    setAlloc((prev) => ({ ...prev, [def.key]: 0 }));
    setShowAddAssetModal(false);
    setAssetSearchQuery("");
    setShowCustomAsset(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handleRemoveAssetClass = async (key: string) => {
    await removeAssetClass(key);
    setAlloc((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleCreateCustomAsset = () => {
    if (!customAssetName.trim()) return;
    const key = customAssetName.trim().toLowerCase().replace(/[^a-z0-9]/g, "") + Date.now().toString(36);
    const def: AssetClassDef = {
      key,
      label: customAssetName.trim(),
      color: customAssetColor,
    };
    handleAddAssetClass(def);
    setCustomAssetName("");
    setCustomAssetColor(CUSTOM_COLOR_PALETTE[0]);
  };

  const existingKeys = assetClasses.map((c) => c.key);
  const assetSearchResults = assetSearchQuery.length > 0
    ? searchAssetClasses(assetSearchQuery, existingKeys)
    : searchAssetClasses("", existingKeys);

  const renderStep = () => {
    switch (step) {
      case "welcome":
        return (
          <View style={styles.stepContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="trending-up" size={48} color={Colors.light.tint} />
            </View>
            <Text style={styles.heading}>Folio</Text>
            <Text style={styles.subheading}>
              Your personal investment discipline tracker. Set targets, track allocations, and stay on course with dollar-cost averaging reminders.
            </Text>
          </View>
        );

      case "income":
        return (
          <ScrollView
            style={styles.stepScroll}
            contentContainerStyle={styles.stepScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.stepTitle}>Typical Take-Home Pay</Text>
            <Text style={styles.stepDesc}>
              What do you usually take home after taxes? An estimate is fine -- this is used to set your savings and spending targets.
            </Text>

            <Text style={styles.fieldLabel}>Currency</Text>
            <Pressable
              style={styles.currencySelector}
              onPress={() => {
                Keyboard.dismiss();
                setShowCurrencyPicker(true);
              }}
            >
              <Text style={styles.currencySymbol}>{selectedCurrency.symbol}</Text>
              <View style={styles.currencyInfo}>
                <Text style={styles.currencyCode}>{selectedCurrency.code}</Text>
                <Text style={styles.currencyName}>{selectedCurrency.name}</Text>
              </View>
              <Feather name="chevron-down" size={18} color="rgba(255,255,255,0.5)" />
            </Pressable>

            <Text style={styles.fieldLabel}>Amount</Text>
            <View style={styles.inputRow}>
              <Text style={styles.inputPrefix}>{selectedCurrency.symbol}</Text>
              <TextInput
                style={styles.incomeInput}
                value={income}
                onChangeText={(v) => setIncome(v.replace(/[^0-9.]/g, ""))}
                placeholder="5000"
                placeholderTextColor={Colors.light.gray300}
                keyboardType="numeric"
              />
            </View>

            <Text style={styles.fieldLabel}>Pay Frequency</Text>
            <View style={styles.freqRow}>
              {INCOME_FREQUENCY_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.value}
                  style={[
                    styles.freqChip,
                    incomeFrequency === opt.value && styles.freqChipActive,
                  ]}
                  onPress={() => {
                    setIncomeFrequency(opt.value);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text
                    style={[
                      styles.freqChipText,
                      incomeFrequency === opt.value && styles.freqChipTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        );

      case "brokerage":
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Your Brokerages</Text>
            <Text style={styles.stepDesc}>
              Select the brokerages you use for reference tracking. You can choose multiple. This is just for your records.
            </Text>

            {brokerages.length > 0 && (
              <View style={styles.selectedBrokersRow}>
                {brokerages.map((b) => (
                  <View key={b} style={styles.selectedBrokerChip}>
                    <Text style={styles.selectedBrokerChipText}>{b}</Text>
                    <Pressable onPress={() => setBrokerages(prev => prev.filter(x => x !== b))}>
                      <Feather name="x" size={12} color="rgba(255,255,255,0.6)" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.searchInputWrap}>
              <Feather name="search" size={18} color="rgba(255,255,255,0.4)" />
              <TextInput
                style={styles.searchInput}
                value={brokerSearch}
                onChangeText={setBrokerSearch}
                placeholder="Search brokers..."
                placeholderTextColor="rgba(255,255,255,0.3)"
              />
              {brokerSearch.length > 0 && (
                <Pressable onPress={() => setBrokerSearch("")}>
                  <Feather name="x" size={16} color="rgba(255,255,255,0.4)" />
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.regionChipScroll}
              contentContainerStyle={styles.regionChipContent}
            >
              {BROKER_REGIONS.map((r) => (
                <Pressable
                  key={r}
                  style={[
                    styles.regionChip,
                    brokerRegion === r && styles.regionChipActive,
                  ]}
                  onPress={() => {
                    setBrokerRegion(r);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text
                    style={[
                      styles.regionChipText,
                      brokerRegion === r && styles.regionChipTextActive,
                    ]}
                  >
                    {r}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <ScrollView
              style={styles.brokerageList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.brokerageContent}
              keyboardShouldPersistTaps="handled"
            >
              {filteredBrokers.map((b) => {
                const isSelected = brokerages.includes(b.name);
                return (
                  <Pressable
                    key={b.name}
                    style={[
                      styles.brokerageItem,
                      isSelected && styles.brokerageItemSelected,
                    ]}
                    onPress={() => handleSelectBroker(b.name)}
                  >
                    <View style={styles.brokerInfo}>
                      <Text
                        style={[
                          styles.brokerageText,
                          isSelected && styles.brokerageTextSelected,
                        ]}
                      >
                        {b.name}
                      </Text>
                      <Text style={styles.brokerRegionLabel}>{b.region}</Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />
                    )}
                  </Pressable>
                );
              })}

              {!showOtherBroker ? (
                <Pressable
                  style={[styles.brokerageItem, styles.otherBrokerBtn]}
                  onPress={() => setShowOtherBroker(true)}
                >
                  <View style={styles.brokerInfo}>
                    <Text style={styles.brokerageText}>Other</Text>
                    <Text style={styles.brokerRegionLabel}>Enter manually</Text>
                  </View>
                  <Feather name="edit-2" size={16} color="rgba(255,255,255,0.4)" />
                </Pressable>
              ) : (
                <View style={styles.otherBrokerInput}>
                  <TextInput
                    style={styles.otherBrokerField}
                    value={otherBrokerName}
                    onChangeText={setOtherBrokerName}
                    placeholder="Type brokerage name..."
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    autoFocus
                    onSubmitEditing={() => {
                      if (otherBrokerName.trim()) {
                        handleSelectBroker(otherBrokerName.trim());
                        setOtherBrokerName("");
                        setShowOtherBroker(false);
                      }
                    }}
                  />
                  <Pressable
                    style={styles.otherBrokerConfirm}
                    onPress={() => {
                      if (otherBrokerName.trim()) {
                        handleSelectBroker(otherBrokerName.trim());
                        setOtherBrokerName("");
                        setShowOtherBroker(false);
                      }
                    }}
                  >
                    <Ionicons name="checkmark" size={20} color={Colors.light.white} />
                  </Pressable>
                </View>
              )}
            </ScrollView>
          </View>
        );

      case "allocation":
        return (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Target Allocation</Text>
            <Text style={styles.stepDesc}>
              Set your ideal capital allocation across asset classes. Must total 100%.
            </Text>
            <Pressable
              style={styles.skipTargetsBtn}
              onPress={async () => {
                await setTargetAllocationsEnabled(false);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                await setProfile({
                  afterTaxIncome: parseFloat(income) || 0,
                  incomeFrequency,
                  brokerages,
                  currency: selectedCurrency.symbol,
                });
                setSkippedTargets(true);
                setStep("done");
              }}
            >
              <Feather name="skip-forward" size={16} color="rgba(255,255,255,0.5)" />
              <Text style={styles.skipTargetsText}>I don't need target allocations</Text>
              <Feather name="chevron-right" size={14} color="rgba(255,255,255,0.35)" />
            </Pressable>
            <View style={styles.allocHeaderRow}>
              <View style={[styles.totalBadge, allocTotal === 100 ? styles.totalOk : styles.totalBad]}>
                <Text style={[styles.totalText, allocTotal === 100 ? styles.totalTextOk : styles.totalTextBad]}>
                  Total: {allocTotal}%
                </Text>
              </View>
              <Pressable
                style={styles.addAssetBtn}
                onPress={() => {
                  setShowAddAssetModal(true);
                  setAssetSearchQuery("");
                  setShowCustomAsset(false);
                }}
              >
                <Feather name="plus" size={16} color={Colors.light.tint} />
                <Text style={styles.addAssetBtnText}>Add Class</Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.allocList} keyboardShouldPersistTaps="handled">
              {assetClasses.map((ac) => {
                const key = ac.key;
                return (
                  <View key={key} style={styles.allocRow}>
                    <View style={styles.allocLabel}>
                      <View style={[styles.allocDot, { backgroundColor: assetColors[key] || "#6B7785" }]} />
                      <View style={styles.allocLabelContent}>
                        <Text style={styles.allocLabelText}>{assetLabels[key] || key}</Text>
                        {ac.description ? (
                          <Text style={styles.allocDesc}>{ac.description}</Text>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.allocInputWrap}>
                      <TextInput
                        style={styles.allocInput}
                        value={(alloc[key] ?? 0).toString()}
                        onChangeText={(v) => updateAlloc(key, v)}
                        keyboardType="numeric"
                        maxLength={3}
                      />
                      <Text style={styles.allocPercent}>%</Text>
                      {assetClasses.length > 1 && (
                        <Pressable
                          style={styles.removeAssetBtn}
                          onPress={() => handleRemoveAssetClass(key)}
                        >
                          <Feather name="x" size={14} color="rgba(255,255,255,0.3)" />
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        );

      case "done":
        return (
          <View style={styles.stepContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="checkmark" size={48} color={Colors.light.tint} />
            </View>
            <Text style={styles.heading}>All Set!</Text>
            <Text style={styles.subheading}>
              Your investment plan is configured. You can always adjust your targets in the settings tab.
            </Text>
          </View>
        );
    }
  };

  const stepIndex = ["welcome", "income", "brokerage", "allocation", "done"].indexOf(step);

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <LinearGradient
        colors={[Colors.light.navy, Colors.light.navyLight]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.progressRow}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.progressDot,
              i <= stepIndex && styles.progressDotActive,
            ]}
          />
        ))}
      </View>

      <View style={styles.content}>
        {renderStep()}
      </View>

      <View style={[styles.footer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
        {((step !== "welcome" && step !== "done") || (step === "done" && skippedTargets)) && (
          <Pressable
            style={styles.backBtn}
            onPress={() => {
              Keyboard.dismiss();
              const steps: Step[] = ["welcome", "income", "brokerage", "allocation", "done"];
              const idx = steps.indexOf(step);
              if (idx > 0) {
                setStep(steps[idx - 1]);
                if (step === "done") {
                  setSkippedTargets(false);
                  setTargetAllocationsEnabled(true);
                }
              }
            }}
          >
            <Feather name="arrow-left" size={20} color={Colors.light.white} />
          </Pressable>
        )}
        <Pressable
          style={[styles.nextBtn, !canProceed() && styles.nextBtnDisabled]}
          onPress={handleNext}
          disabled={!canProceed()}
        >
          <Text style={styles.nextBtnText}>
            {step === "done" ? "Get Started" : step === "welcome" ? "Begin Setup" : "Continue"}
          </Text>
          <Feather name="arrow-right" size={18} color={Colors.light.white} />
        </Pressable>
      </View>

      <Modal visible={showCurrencyPicker} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Currency</Text>
              <Pressable onPress={() => { setShowCurrencyPicker(false); setCurrencySearch(""); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <View style={styles.modalSearchWrap}>
              <Feather name="search" size={16} color={Colors.light.gray300} />
              <TextInput
                style={styles.modalSearchInput}
                value={currencySearch}
                onChangeText={setCurrencySearch}
                placeholder="Search currencies..."
                placeholderTextColor={Colors.light.gray300}
              />
              {currencySearch.length > 0 && (
                <Pressable onPress={() => setCurrencySearch("")}>
                  <Feather name="x" size={16} color={Colors.light.gray300} />
                </Pressable>
              )}
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {currencySearch.length === 0 ? (
                <>
                  <Text style={styles.currencySectionLabel}>Popular</Text>
                  {MAIN_CURRENCIES.map((c) => {
                    const isSelected = selectedCurrencyCode === c.code;
                    return (
                      <Pressable
                        key={c.code}
                        style={[styles.currencyOption, isSelected && styles.currencyOptionActive]}
                        onPress={() => {
                          setSelectedCurrencyCode(c.code);
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setShowCurrencyPicker(false);
                          setCurrencySearch("");
                        }}
                      >
                        <Text style={styles.currencyOptSymbol}>{c.symbol}</Text>
                        <View style={styles.currencyOptInfo}>
                          <Text style={[styles.currencyOptCode, isSelected && styles.currencyOptCodeActive]}>{c.code}</Text>
                          <Text style={styles.currencyOptName}>{c.name}</Text>
                        </View>
                        {isSelected && <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />}
                      </Pressable>
                    );
                  })}
                  {ALL_CURRENCIES.filter(c => !MAIN_CURRENCIES.some(m => m.code === c.code)).length > 0 && (
                    <>
                      <Text style={[styles.currencySectionLabel, { marginTop: 12 }]}>All Currencies</Text>
                      {ALL_CURRENCIES.filter(c => !MAIN_CURRENCIES.some(m => m.code === c.code)).map((c) => {
                        const isSelected = selectedCurrencyCode === c.code;
                        return (
                          <Pressable
                            key={c.code}
                            style={[styles.currencyOption, isSelected && styles.currencyOptionActive]}
                            onPress={() => {
                              setSelectedCurrencyCode(c.code);
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              setShowCurrencyPicker(false);
                              setCurrencySearch("");
                            }}
                          >
                            <Text style={styles.currencyOptSymbol}>{c.symbol}</Text>
                            <View style={styles.currencyOptInfo}>
                              <Text style={[styles.currencyOptCode, isSelected && styles.currencyOptCodeActive]}>{c.code}</Text>
                              <Text style={styles.currencyOptName}>{c.name}</Text>
                            </View>
                            {isSelected && <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />}
                          </Pressable>
                        );
                      })}
                    </>
                  )}
                </>
              ) : (
                <>
                  {searchCurrencies(currencySearch).map((c) => {
                    const isSelected = selectedCurrencyCode === c.code;
                    return (
                      <Pressable
                        key={c.code}
                        style={[styles.currencyOption, isSelected && styles.currencyOptionActive]}
                        onPress={() => {
                          setSelectedCurrencyCode(c.code);
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setShowCurrencyPicker(false);
                          setCurrencySearch("");
                        }}
                      >
                        <Text style={styles.currencyOptSymbol}>{c.symbol}</Text>
                        <View style={styles.currencyOptInfo}>
                          <Text style={[styles.currencyOptCode, isSelected && styles.currencyOptCodeActive]}>{c.code}</Text>
                          <Text style={styles.currencyOptName}>{c.name}</Text>
                        </View>
                        {isSelected && <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />}
                      </Pressable>
                    );
                  })}
                  {searchCurrencies(currencySearch).length === 0 && (
                    <Text style={styles.noResultsText}>No currencies found</Text>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={showAddAssetModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Asset Class</Text>
              <Pressable onPress={() => { setShowAddAssetModal(false); setShowCustomAsset(false); }}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>

            {!showCustomAsset ? (
              <>
                <View style={styles.modalSearchWrap}>
                  <Feather name="search" size={16} color={Colors.light.gray300} />
                  <TextInput
                    style={styles.modalSearchInput}
                    value={assetSearchQuery}
                    onChangeText={setAssetSearchQuery}
                    placeholder="Search asset classes..."
                    placeholderTextColor={Colors.light.gray300}
                  />
                  {assetSearchQuery.length > 0 && (
                    <Pressable onPress={() => setAssetSearchQuery("")}>
                      <Feather name="x" size={16} color={Colors.light.gray300} />
                    </Pressable>
                  )}
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={styles.assetSearchList}>
                  {assetSearchResults.map((ac) => (
                    <Pressable
                      key={ac.key}
                      style={styles.assetSearchItem}
                      onPress={() => handleAddAssetClass(ac)}
                    >
                      <View style={[styles.allocDot, { backgroundColor: ac.color }]} />
                      <View style={styles.assetSearchInfo}>
                        <Text style={styles.assetSearchName}>{ac.label}</Text>
                        {ac.description ? (
                          <Text style={styles.assetSearchDesc}>{ac.description}</Text>
                        ) : null}
                      </View>
                      <Feather name="plus-circle" size={20} color={Colors.light.tint} />
                    </Pressable>
                  ))}
                  {assetSearchResults.length === 0 && assetSearchQuery.length > 0 && (
                    <Text style={styles.noResultsText}>No matching asset classes found</Text>
                  )}
                </ScrollView>

                <Pressable
                  style={styles.createCustomBtn}
                  onPress={() => setShowCustomAsset(true)}
                >
                  <Feather name="edit-3" size={16} color={Colors.light.tint} />
                  <Text style={styles.createCustomBtnText}>Create Custom Asset Class</Text>
                </Pressable>
              </>
            ) : (
              <View style={styles.customAssetForm}>
                <Text style={styles.customFormLabel}>Name</Text>
                <TextInput
                  style={styles.customFormInput}
                  value={customAssetName}
                  onChangeText={setCustomAssetName}
                  placeholder="e.g. NFTs, Wine Collection"
                  placeholderTextColor={Colors.light.gray300}
                  autoFocus
                />

                <Text style={styles.customFormLabel}>Color</Text>
                <View style={styles.colorPalette}>
                  {CUSTOM_COLOR_PALETTE.map((color) => (
                    <Pressable
                      key={color}
                      style={[
                        styles.colorSwatch,
                        { backgroundColor: color },
                        customAssetColor === color && styles.colorSwatchSelected,
                      ]}
                      onPress={() => setCustomAssetColor(color)}
                    >
                      {customAssetColor === color && (
                        <Ionicons name="checkmark" size={14} color={Colors.light.white} />
                      )}
                    </Pressable>
                  ))}
                </View>

                <View style={styles.customFormActions}>
                  <Pressable
                    style={styles.customCancelBtn}
                    onPress={() => setShowCustomAsset(false)}
                  >
                    <Text style={styles.customCancelText}>Back</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.customCreateBtn, !customAssetName.trim() && styles.nextBtnDisabled]}
                    onPress={handleCreateCustomAsset}
                    disabled={!customAssetName.trim()}
                  >
                    <Text style={styles.customCreateText}>Add</Text>
                    <Feather name="plus" size={16} color={Colors.light.white} />
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.light.navy,
  },
  progressRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  progressDotActive: {
    backgroundColor: Colors.light.tint,
    width: 24,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  stepContainer: {
    flex: 1,
    justifyContent: "center",
  },
  stepScroll: {
    flex: 1,
  },
  stepScrollContent: {
    paddingTop: 40,
    paddingBottom: 20,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "rgba(0, 201, 167, 0.15)",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 24,
  },
  heading: {
    fontSize: 32,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.white,
    textAlign: "center",
    marginBottom: 12,
  },
  subheading: {
    fontSize: 16,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  stepTitle: {
    fontSize: 26,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.white,
    marginBottom: 8,
  },
  stepDesc: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.6)",
    lineHeight: 20,
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: "rgba(255,255,255,0.5)",
    textTransform: "uppercase" as const,
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 20,
  },
  currencySelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  currencySymbol: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
    width: 40,
    textAlign: "center",
  },
  currencyInfo: {
    flex: 1,
  },
  currencyCode: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  currencyName: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.5)",
    marginTop: 1,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  inputPrefix: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
  },
  incomeInput: {
    flex: 1,
    height: 56,
    fontSize: 24,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  freqRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  freqChip: {
    paddingHorizontal: 14,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  freqChipActive: {
    backgroundColor: "rgba(0, 201, 167, 0.2)",
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  freqChipText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.6)",
  },
  freqChipTextActive: {
    color: Colors.light.tint,
    fontFamily: "DMSans_600SemiBold",
  },
  searchInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 15,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.white,
  },
  regionChipScroll: {
    maxHeight: 40,
    marginBottom: 12,
  },
  regionChipContent: {
    gap: 8,
    paddingRight: 8,
  },
  regionChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  regionChipActive: {
    backgroundColor: "rgba(0, 201, 167, 0.2)",
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  regionChipText: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.5)",
  },
  regionChipTextActive: {
    color: Colors.light.tint,
    fontFamily: "DMSans_600SemiBold",
  },
  brokerageList: {
    flex: 1,
  },
  brokerageContent: {
    gap: 8,
    paddingBottom: 16,
  },
  brokerageItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  brokerageItemSelected: {
    backgroundColor: "rgba(0, 201, 167, 0.15)",
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  brokerInfo: {
    flex: 1,
  },
  brokerageText: {
    fontSize: 15,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.8)",
  },
  brokerageTextSelected: {
    color: Colors.light.white,
    fontFamily: "DMSans_600SemiBold",
  },
  brokerRegionLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.35)",
    marginTop: 2,
  },
  otherBrokerBtn: {
    borderStyle: "dashed" as const,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  otherBrokerInput: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  otherBrokerField: {
    flex: 1,
    height: 48,
    fontSize: 15,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.white,
  },
  otherBrokerConfirm: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.light.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  skipTargetsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    marginBottom: 16,
  },
  skipTargetsText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.5)",
  },
  allocHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  totalBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  totalOk: {
    backgroundColor: "rgba(0, 201, 167, 0.2)",
  },
  totalBad: {
    backgroundColor: "rgba(255, 107, 107, 0.2)",
  },
  totalText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
  },
  totalTextOk: {
    color: Colors.light.tint,
  },
  totalTextBad: {
    color: Colors.light.danger,
  },
  addAssetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "rgba(0, 201, 167, 0.12)",
  },
  addAssetBtnText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  allocList: {
    flex: 1,
  },
  allocRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  allocLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  allocLabelContent: {
    flex: 1,
  },
  allocDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  allocLabelText: {
    fontSize: 15,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.85)",
  },
  allocDesc: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.35)",
    marginTop: 2,
  },
  allocInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  allocInput: {
    width: 56,
    height: 40,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.1)",
    textAlign: "center",
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  allocPercent: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.5)",
  },
  removeAssetBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 24,
    gap: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  nextBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.light.tint,
  },
  nextBtnDisabled: {
    opacity: 0.4,
  },
  nextBtnText: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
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
    maxHeight: "70%",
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
  currencyOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 2,
  },
  currencyOptionActive: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  currencyOptSymbol: {
    fontSize: 20,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
    width: 40,
    textAlign: "center",
  },
  currencyOptInfo: {
    flex: 1,
  },
  currencyOptCode: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  currencyOptCodeActive: {
    color: Colors.light.tintDark,
  },
  currencyOptName: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 1,
  },
  currencySectionLabel: {
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.gray400,
    textTransform: "uppercase" as const,
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  modalSearchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    height: 42,
    fontSize: 15,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  assetSearchList: {
    maxHeight: 300,
  },
  assetSearchItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  assetSearchInfo: {
    flex: 1,
  },
  assetSearchName: {
    fontSize: 15,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  assetSearchDesc: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  noResultsText: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.gray300,
    textAlign: "center",
    paddingVertical: 24,
  },
  createCustomBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.light.gray100,
  },
  createCustomBtnText: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  customAssetForm: {
    paddingTop: 4,
  },
  customFormLabel: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
    textTransform: "uppercase" as const,
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 12,
  },
  customFormInput: {
    height: 48,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  colorPalette: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingVertical: 4,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  colorSwatchSelected: {
    borderWidth: 3,
    borderColor: Colors.light.text,
  },
  customFormActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  customCancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.light.inputBg,
  },
  customCancelText: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
  },
  customCreateBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.light.tint,
  },
  customCreateText: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  selectedBrokersRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  selectedBrokerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(0,201,167,0.2)",
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  selectedBrokerChipText: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.tint,
  },
});
