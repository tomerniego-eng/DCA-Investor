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
} from "@/lib/storage";

type Step = "welcome" | "income" | "brokerage" | "allocation" | "done";

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { setProfile, setAllocation, setOnboardingDone } = useApp();
  const [step, setStep] = useState<Step>("welcome");
  const [income, setIncome] = useState("");
  const [currency, setCurrency] = useState("$");
  const [brokerage, setBrokerage] = useState("");
  const [alloc, setAlloc] = useState<AssetAllocation>({ ...DEFAULT_ALLOCATION });

  const allocTotal = Object.values(alloc).reduce((s, v) => s + v, 0);

  const handleNext = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step === "welcome") setStep("income");
    else if (step === "income") setStep("brokerage");
    else if (step === "brokerage") setStep("allocation");
    else if (step === "allocation") {
      await setProfile({
        afterTaxIncome: parseFloat(income) || 0,
        brokerage,
        currency,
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
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>After-Tax Income</Text>
            <Text style={styles.stepDesc}>
              Enter your monthly after-tax income. This helps calculate your spending and savings targets.
            </Text>
            <View style={styles.inputRow}>
              <Pressable
                style={styles.currencyBtn}
                onPress={() => setCurrency(currency === "$" ? "€" : currency === "€" ? "£" : "$")}
              >
                <Text style={styles.currencyText}>{currency}</Text>
              </Pressable>
              <TextInput
                style={styles.incomeInput}
                value={income}
                onChangeText={setIncome}
                placeholder="5,000"
                placeholderTextColor={Colors.light.gray300}
                keyboardType="numeric"
                autoFocus
              />
            </View>
            <Text style={styles.perMonth}>per month</Text>
          </View>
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
            <ScrollView showsVerticalScrollIndicator={false} style={styles.allocList}>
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
    <View style={[styles.screen, { paddingTop: Platform.OS === "web" ? 67 : insets.top }]}>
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

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={90}
      >
        {renderStep()}
      </KeyboardAvoidingView>

      <View style={[styles.footer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
        {step !== "welcome" && step !== "done" && (
          <Pressable
            style={styles.backBtn}
            onPress={() => {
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
    </View>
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
    marginBottom: 24,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  currencyBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  currencyText: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tint,
  },
  incomeInput: {
    flex: 1,
    height: 56,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 16,
    fontSize: 24,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  perMonth: {
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: "rgba(255,255,255,0.5)",
    marginTop: 8,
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
});
