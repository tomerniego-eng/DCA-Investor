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
  BROKERAGES,
  ASSET_CLASS_LABELS,
  ASSET_CLASS_COLORS,
  AssetAllocation,
  DEFAULT_ALLOCATION,
  CURRENCIES,
  IncomeFrequency,
} from "@/lib/storage";

type Step = "welcome" | "income" | "brokerage" | "allocation" | "done";

const FREQ_OPTIONS: { label: string; value: IncomeFrequency }[] = [
  { label: "Weekly", value: "weekly" },
  { label: "Bi-weekly", value: "biweekly" },
  { label: "Monthly", value: "monthly" },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { setProfile, setAllocation, setOnboardingDone } = useApp();
  const [step, setStep] = useState<Step>("welcome");
  const [income, setIncome] = useState("");
  const [currencyIndex, setCurrencyIndex] = useState(0);
  const [incomeFrequency, setIncomeFrequency] = useState<IncomeFrequency>("monthly");
  const [brokerage, setBrokerage] = useState("");
  const [alloc, setAlloc] = useState<AssetAllocation>({ ...DEFAULT_ALLOCATION });
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  const selectedCurrency = CURRENCIES[currencyIndex];
  const allocTotal = Object.values(alloc).reduce((s, v) => s + v, 0);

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
        brokerage,
        currency: selectedCurrency.symbol,
      });
      await setAllocation(alloc);
      setStep("done");
    } else if (step === "done") {
      await setOnboardingDone(true);
      router.replace("/(tabs)");
    }
  };

  const updateAlloc = (key: keyof AssetAllocation, value: string) => {
    const num = parseInt(value) || 0;
    setAlloc((prev) => ({ ...prev, [key]: Math.min(num, 100) }));
  };

  const canProceed = () => {
    if (step === "income") return parseFloat(income) > 0;
    if (step === "brokerage") return brokerage.length > 0;
    if (step === "allocation") return allocTotal === 100;
    return true;
  };

  const renderStep = () => {
    switch (step) {
      case "welcome":
        return (
          <View style={styles.stepContainer}>
            <View style={styles.iconCircle}>
              <Ionicons name="trending-up" size={48} color={Colors.light.tint} />
            </View>
            <Text style={styles.heading}>SteadyFolio</Text>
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
                onChangeText={setIncome}
                placeholder="5,000"
                placeholderTextColor={Colors.light.gray300}
                keyboardType="numeric"
              />
            </View>

            <Text style={styles.fieldLabel}>Pay Frequency</Text>
            <View style={styles.freqRow}>
              {FREQ_OPTIONS.map((opt) => (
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
            <Text style={styles.stepTitle}>Your Brokerage</Text>
            <Text style={styles.stepDesc}>
              Select the brokerage you use for reference tracking. This is just for your records.
            </Text>
            <ScrollView
              style={styles.brokerageList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.brokerageContent}
            >
              {BROKERAGES.map((b) => (
                <Pressable
                  key={b}
                  style={[
                    styles.brokerageItem,
                    brokerage === b && styles.brokerageItemSelected,
                  ]}
                  onPress={() => {
                    setBrokerage(b);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text
                    style={[
                      styles.brokerageText,
                      brokerage === b && styles.brokerageTextSelected,
                    ]}
                  >
                    {b}
                  </Text>
                  {brokerage === b && (
                    <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />
                  )}
                </Pressable>
              ))}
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
            <View style={[styles.totalBadge, allocTotal === 100 ? styles.totalOk : styles.totalBad]}>
              <Text style={[styles.totalText, allocTotal === 100 ? styles.totalTextOk : styles.totalTextBad]}>
                Total: {allocTotal}%
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.allocList} keyboardShouldPersistTaps="handled">
              {(Object.keys(alloc) as Array<keyof AssetAllocation>).map((key) => (
                <View key={key} style={styles.allocRow}>
                  <View style={styles.allocLabel}>
                    <View style={[styles.allocDot, { backgroundColor: ASSET_CLASS_COLORS[key] }]} />
                    <Text style={styles.allocLabelText}>{ASSET_CLASS_LABELS[key]}</Text>
                  </View>
                  <View style={styles.allocInputWrap}>
                    <TextInput
                      style={styles.allocInput}
                      value={alloc[key].toString()}
                      onChangeText={(v) => updateAlloc(key, v)}
                      keyboardType="numeric"
                      maxLength={3}
                    />
                    <Text style={styles.allocPercent}>%</Text>
                  </View>
                </View>
              ))}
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
        {step !== "welcome" && step !== "done" && (
          <Pressable
            style={styles.backBtn}
            onPress={() => {
              Keyboard.dismiss();
              const steps: Step[] = ["welcome", "income", "brokerage", "allocation", "done"];
              const idx = steps.indexOf(step);
              if (idx > 0) setStep(steps[idx - 1]);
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
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Currency</Text>
              <Pressable onPress={() => setShowCurrencyPicker(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {CURRENCIES.map((c, i) => (
                <Pressable
                  key={c.code}
                  style={[
                    styles.currencyOption,
                    currencyIndex === i && styles.currencyOptionActive,
                  ]}
                  onPress={() => {
                    setCurrencyIndex(i);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowCurrencyPicker(false);
                  }}
                >
                  <Text style={styles.currencyOptSymbol}>{c.symbol}</Text>
                  <View style={styles.currencyOptInfo}>
                    <Text style={[styles.currencyOptCode, currencyIndex === i && styles.currencyOptCodeActive]}>
                      {c.code}
                    </Text>
                    <Text style={styles.currencyOptName}>{c.name}</Text>
                  </View>
                  {currencyIndex === i && (
                    <Ionicons name="checkmark-circle" size={22} color={Colors.light.tint} />
                  )}
                </Pressable>
              ))}
            </ScrollView>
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
    gap: 10,
  },
  freqChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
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
  brokerageList: {
    flex: 1,
    maxHeight: 400,
  },
  brokerageContent: {
    gap: 8,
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
  brokerageText: {
    fontSize: 15,
    fontFamily: "DMSans_500Medium",
    color: "rgba(255,255,255,0.8)",
  },
  brokerageTextSelected: {
    color: Colors.light.white,
    fontFamily: "DMSans_600SemiBold",
  },
  totalBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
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
});
