import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Platform,
  Keyboard,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { RingChart } from "@/components/RingChart";
import { SPENDING_COLORS, SpendingCategory, BudgetConfig, BudgetAmountMode, DEFAULT_SPENDING_DATABASE, searchSpendingCategories, INCOME_FREQUENCY_OPTIONS } from "@/lib/storage";
import * as Crypto from "expo-crypto";

export default function BudgetScreen() {
  const insets = useSafeAreaInsets();
  const {
    profile,
    spendingBudget,
    setSpendingBudget,
    spendingLog,
    addSpendingLog,
    budgetConfig,
    setBudgetConfig,
  } = useApp();

  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseNote, setExpenseNote] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editBudget, setEditBudget] = useState<SpendingCategory[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"discretionary" | "non-discretionary">("discretionary");
  const [showDefaultCats, setShowDefaultCats] = useState(false);
  const [defaultCatSearch, setDefaultCatSearch] = useState("");
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configMode, setConfigMode] = useState<"percentage" | "fixed">(budgetConfig.expenditureMode);
  const [configValue, setConfigValue] = useState(budgetConfig.expenditureValue.toString());
  const [configNonDiscMode, setConfigNonDiscMode] = useState<"percentage" | "fixed">("percentage");
  const [configNonDiscValue, setConfigNonDiscValue] = useState((100 - budgetConfig.discretionaryPct).toString());

  const curr = profile?.currency || "$";
  const income = profile?.afterTaxIncome || 0;
  const freqLabel = INCOME_FREQUENCY_OPTIONS.find(f => f.value === profile?.incomeFrequency)?.short || "/ mo";

  const expenditure = useMemo(() => {
    if (budgetConfig.expenditureMode === "percentage") {
      return income * (budgetConfig.expenditureValue / 100);
    }
    return budgetConfig.expenditureValue;
  }, [income, budgetConfig]);

  const discretionaryBudget = useMemo(() => {
    return expenditure * (budgetConfig.discretionaryPct / 100);
  }, [expenditure, budgetConfig.discretionaryPct]);

  const nonDiscretionaryBudget = useMemo(() => {
    return expenditure * (1 - budgetConfig.discretionaryPct / 100);
  }, [expenditure, budgetConfig.discretionaryPct]);

  const getCategoryBudgetAmount = (cat: SpendingCategory): number => {
    if (cat.amountMode === "fixed" || (cat.fixedAmount !== undefined && cat.amountMode !== "percentage")) {
      return cat.fixedAmount || 0;
    }
    return expenditure * (cat.percentage / 100);
  };

  const isFixedCategory = (cat: SpendingCategory): boolean => {
    return cat.amountMode === "fixed" || (cat.fixedAmount !== undefined && cat.amountMode !== "percentage");
  };

  const nonDiscCategories = useMemo(
    () => spendingBudget.filter((c) => c.type === "non-discretionary"),
    [spendingBudget]
  );

  const discCategories = useMemo(
    () => spendingBudget.filter((c) => c.type === "discretionary"),
    [spendingBudget]
  );

  const nonDiscTotalAmount = useMemo(
    () => nonDiscCategories.reduce((s, c) => s + getCategoryBudgetAmount(c), 0),
    [nonDiscCategories, expenditure]
  );

  const discTotalAmount = useMemo(
    () => discCategories.reduce((s, c) => s + getCategoryBudgetAmount(c), 0),
    [discCategories, expenditure]
  );

  const totalBudgetAmount = useMemo(
    () => spendingBudget.reduce((s, c) => s + getCategoryBudgetAmount(c), 0),
    [spendingBudget, expenditure]
  );

  const ringSegments = useMemo(
    () =>
      spendingBudget.map((c) => ({
        value: totalBudgetAmount > 0 ? (getCategoryBudgetAmount(c) / totalBudgetAmount) * 100 : 0,
        color: SPENDING_COLORS[c.id] || Colors.light.gray400,
      })),
    [spendingBudget, totalBudgetAmount, expenditure]
  );

  const monthlySpending = useMemo(() => {
    const now = new Date();
    const thisMonth = spendingLog.filter((e) => {
      const d = new Date(e.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const byCategory: Record<string, number> = {};
    thisMonth.forEach((e) => {
      byCategory[e.categoryId] = (byCategory[e.categoryId] || 0) + e.amount;
    });
    return byCategory;
  }, [spendingLog]);

  const totalSpentThisMonth = useMemo(
    () => Object.values(monthlySpending).reduce((s, v) => s + v, 0),
    [monthlySpending]
  );

  const handleAddExpense = async () => {
    const amount = parseFloat(expenseAmount);
    if (!amount || !expenseCategory) return;
    await addSpendingLog({
      date: new Date().toISOString(),
      categoryId: expenseCategory,
      amount,
      note: expenseNote || undefined,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowAddExpense(false);
    setExpenseAmount("");
    setExpenseNote("");
    setExpenseCategory("");
  };

  const startEdit = () => {
    setEditBudget(spendingBudget.map((c) => ({ ...c })));
    setEditMode(true);
  };

  const saveEdit = async () => {
    await setSpendingBudget(editBudget);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEditMode(false);
  };

  const openConfigModal = () => {
    setConfigMode(budgetConfig.expenditureMode);
    setConfigValue(budgetConfig.expenditureValue.toString());
    setConfigNonDiscMode("percentage");
    setConfigNonDiscValue((100 - budgetConfig.discretionaryPct).toString());
    setShowConfigModal(true);
  };

  const configExpenditure = useMemo(() => {
    const val = parseFloat(configValue) || 0;
    if (configMode === "percentage") {
      return income * (Math.min(Math.max(val, 1), 100) / 100);
    }
    return Math.max(val, 0);
  }, [configMode, configValue, income]);

  const configNonDiscAmount = useMemo(() => {
    const ndVal = parseFloat(configNonDiscValue) || 0;
    if (configNonDiscMode === "percentage") {
      return configExpenditure * (Math.min(Math.max(ndVal, 0), 100) / 100);
    }
    return Math.max(ndVal, 0);
  }, [configNonDiscMode, configNonDiscValue, configExpenditure]);

  const configDiscAmount = useMemo(() => {
    return Math.max(0, configExpenditure - configNonDiscAmount);
  }, [configExpenditure, configNonDiscAmount]);

  const configDiscPctDerived = useMemo(() => {
    if (configExpenditure <= 0) return 100;
    return Math.max(0, Math.min(100, (configDiscAmount / configExpenditure) * 100));
  }, [configDiscAmount, configExpenditure]);

  const saveConfig = async () => {
    const val = parseFloat(configValue) || 0;
    await setBudgetConfig({
      expenditureMode: configMode,
      expenditureValue: configMode === "percentage" ? Math.min(Math.max(val, 1), 100) : Math.max(val, 0),
      discretionaryPct: Math.round(configDiscPctDerived * 100) / 100,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowConfigModal(false);
  };

  const availableDefaults = useMemo(() => {
    const existingIds = editBudget.map(c => c.id);
    return searchSpendingCategories(defaultCatSearch, existingIds);
  }, [editBudget, defaultCatSearch]);

  const editTotalAmount = useMemo(() => {
    return editBudget.reduce((s, c) => {
      if (c.amountMode === "fixed") return s + (c.fixedAmount || 0);
      return s + expenditure * (c.percentage / 100);
    }, 0);
  }, [editBudget, expenditure]);

  const editPctTotal = editBudget.filter(c => c.amountMode !== "fixed").reduce((s, c) => s + c.percentage, 0);

  const renderCategoryRow = (category: SpendingCategory) => {
    const budgetAmount = getCategoryBudgetAmount(category);
    const fixed = isFixedCategory(category);
    const spent = monthlySpending[category.id] || 0;
    const progress = budgetAmount > 0 ? Math.min(spent / budgetAmount, 1) : 0;
    const isOver = spent > budgetAmount && budgetAmount > 0;
    const catColor = SPENDING_COLORS[category.id] || Colors.light.gray400;

    return (
      <View key={category.id} style={styles.budgetRow}>
        <View style={styles.budgetHeader}>
          <View style={styles.budgetLabelRow}>
            <View style={[styles.budgetDot, { backgroundColor: catColor }]} />
            <Text style={styles.budgetLabel}>{category.name}</Text>
            <View style={[styles.typeBadge, category.type === "discretionary" ? styles.typeBadgeDisc : styles.typeBadgeNonDisc]}>
              <Text style={[styles.typeBadgeText, category.type === "discretionary" ? styles.typeBadgeTextDisc : styles.typeBadgeTextNonDisc]}>
                {category.type === "discretionary" ? "D" : "ND"}
              </Text>
            </View>
          </View>
          <Text style={styles.budgetPercent}>
            {fixed ? `${curr}${(category.fixedAmount || 0).toLocaleString()}` : `${category.percentage}%`}
          </Text>
        </View>
        <View style={styles.budgetBarBg}>
          <View
            style={[
              styles.budgetBarFill,
              {
                width: `${progress * 100}%`,
                backgroundColor: isOver ? Colors.light.danger : catColor,
              },
            ]}
          />
        </View>
        <View style={styles.budgetFooter}>
          <Text style={styles.budgetSpent}>
            {curr}{spent.toLocaleString()} / {curr}{budgetAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </Text>
          {isOver && <Text style={styles.overBudget}>Over budget</Text>}
        </View>
      </View>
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
        <View style={styles.titleRow}>
          <Text style={styles.pageTitle}>Budget</Text>
          <Pressable
            style={styles.addExpBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowAddExpense(true);
            }}
          >
            <Ionicons name="add" size={18} color={Colors.light.white} />
            <Text style={styles.addExpText}>Expense</Text>
          </Pressable>
        </View>

        <Pressable style={styles.configCard} onPress={openConfigModal}>
          <View style={styles.configTop}>
            <View style={styles.configLeft}>
              <Text style={styles.configLabel}>Expenditure Budget</Text>
              <Text style={styles.configValue}>
                {curr}{expenditure.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                {budgetConfig.expenditureMode === "percentage" ? ` (${budgetConfig.expenditureValue}%)` : ""}
              </Text>
            </View>
            <Feather name="edit-2" size={16} color={Colors.light.tint} />
          </View>
          <View style={styles.configSplit}>
            <View style={styles.configSplitItem}>
              <View style={[styles.configSplitDot, { backgroundColor: Colors.light.accent }]} />
              <Text style={styles.configSplitLabel}>Non-Discretionary</Text>
              <Text style={styles.configSplitValue}>
                {curr}{nonDiscretionaryBudget.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({Math.round(100 - budgetConfig.discretionaryPct)}%)
              </Text>
            </View>
            <View style={styles.configSplitItem}>
              <View style={[styles.configSplitDot, { backgroundColor: Colors.light.tint }]} />
              <Text style={styles.configSplitLabel}>Discretionary</Text>
              <Text style={styles.configSplitValue}>
                {curr}{discretionaryBudget.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({Math.round(budgetConfig.discretionaryPct)}%)
              </Text>
            </View>
          </View>
        </Pressable>

        <View style={styles.overviewCard}>
          <View style={styles.overviewTop}>
            <RingChart segments={ringSegments} size={120} strokeWidth={10}>
              <Text style={styles.overviewPercent}>
                {expenditure > 0 ? Math.round((totalSpentThisMonth / expenditure) * 100) : 0}%
              </Text>
              <Text style={styles.overviewPercentLabel}>spent</Text>
            </RingChart>
            <View style={styles.overviewStats}>
              <View style={styles.overviewStat}>
                <Text style={styles.overviewStatLabel}>Income {freqLabel}</Text>
                <Text style={styles.overviewStatValue}>{curr}{income.toLocaleString()}</Text>
              </View>
              <View style={styles.overviewStat}>
                <Text style={styles.overviewStatLabel}>Expenses</Text>
                <Text style={[styles.overviewStatValue, { color: Colors.light.danger }]}>
                  {curr}{totalSpentThisMonth.toLocaleString()}
                </Text>
              </View>
              <View style={styles.overviewStat}>
                <Text style={styles.overviewStatLabel}>Budget Left</Text>
                <Text style={[styles.overviewStatValue, { color: Colors.light.tint }]}>
                  {curr}{Math.max(0, expenditure - totalSpentThisMonth).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Spending Budget</Text>
          <Pressable
            style={styles.editBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              startEdit();
            }}
          >
            <Feather name="edit-2" size={14} color={Colors.light.tint} />
          </Pressable>
        </View>

        {nonDiscCategories.length > 0 && (
          <>
            <View style={styles.groupHeader}>
              <View style={[styles.groupDot, { backgroundColor: Colors.light.accent }]} />
              <Text style={styles.groupTitle}>Non-Discretionary</Text>
              <Text style={styles.groupSubtotal}>{curr}{nonDiscTotalAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</Text>
            </View>
            {nonDiscCategories.map(renderCategoryRow)}
          </>
        )}

        {discCategories.length > 0 && (
          <>
            <View style={styles.groupHeader}>
              <View style={[styles.groupDot, { backgroundColor: Colors.light.tint }]} />
              <Text style={styles.groupTitle}>Discretionary</Text>
              <Text style={styles.groupSubtotal}>{curr}{discTotalAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</Text>
            </View>
            {discCategories.map(renderCategoryRow)}
          </>
        )}

        {spendingLog.length > 0 && (
          <View style={styles.recentSection}>
            <Text style={styles.sectionTitle}>Recent Expenses</Text>
            {spendingLog.slice(0, 8).map((entry) => {
              const cat = spendingBudget.find((c) => c.id === entry.categoryId);
              return (
                <View key={entry.id} style={styles.expenseRow}>
                  <View
                    style={[
                      styles.expenseDot,
                      { backgroundColor: SPENDING_COLORS[entry.categoryId] || Colors.light.gray400 },
                    ]}
                  />
                  <View style={styles.expenseInfo}>
                    <Text style={styles.expenseCat}>{cat?.name || entry.categoryId}</Text>
                    <Text style={styles.expenseDate}>
                      {new Date(entry.date).toLocaleDateString()}
                      {entry.note ? ` - ${entry.note}` : ""}
                    </Text>
                  </View>
                  <Text style={styles.expenseAmount}>-{curr}{entry.amount.toLocaleString()}</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal visible={showConfigModal} animationType="slide" transparent>
        <Pressable style={styles.modalOverlay} onPress={Keyboard.dismiss}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Expenditure Settings</Text>
              <Pressable onPress={() => setShowConfigModal(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Budget Mode</Text>
            <View style={styles.modeToggle}>
              <Pressable
                style={[styles.modeBtn, configMode === "percentage" && styles.modeBtnActive]}
                onPress={() => setConfigMode("percentage")}
              >
                <Text style={[styles.modeBtnText, configMode === "percentage" && styles.modeBtnTextActive]}>% of Income</Text>
              </Pressable>
              <Pressable
                style={[styles.modeBtn, configMode === "fixed" && styles.modeBtnActive]}
                onPress={() => setConfigMode("fixed")}
              >
                <Text style={[styles.modeBtnText, configMode === "fixed" && styles.modeBtnTextActive]}>Fixed Amount</Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>
              {configMode === "percentage" ? "Expenditure % of Income (1-100)" : "Fixed Expenditure Amount"}
            </Text>
            <View style={styles.amountRow}>
              <Text style={styles.amountCurr}>{configMode === "percentage" ? "%" : curr}</Text>
              <TextInput
                style={styles.amountInput}
                value={configValue}
                onChangeText={setConfigValue}
                placeholder={configMode === "percentage" ? "70" : "0"}
                placeholderTextColor={Colors.light.gray300}
                keyboardType="numeric"
              />
            </View>

            <Text style={styles.fieldLabel}>Non-Discretionary Amount</Text>
            <View style={styles.modeToggle}>
              <Pressable
                style={[styles.modeBtn, configNonDiscMode === "percentage" && styles.modeBtnActive]}
                onPress={() => {
                  setConfigNonDiscMode("percentage");
                  if (configExpenditure > 0) {
                    const ndVal = parseFloat(configNonDiscValue) || 0;
                    setConfigNonDiscValue(Math.round((ndVal / configExpenditure) * 100).toString());
                  }
                }}
              >
                <Text style={[styles.modeBtnText, configNonDiscMode === "percentage" && styles.modeBtnTextActive]}>% of Expenditure</Text>
              </Pressable>
              <Pressable
                style={[styles.modeBtn, configNonDiscMode === "fixed" && styles.modeBtnActive]}
                onPress={() => {
                  setConfigNonDiscMode("fixed");
                  const ndPct = parseFloat(configNonDiscValue) || 0;
                  setConfigNonDiscValue(Math.round(configExpenditure * (ndPct / 100)).toString());
                }}
              >
                <Text style={[styles.modeBtnText, configNonDiscMode === "fixed" && styles.modeBtnTextActive]}>Fixed Amount</Text>
              </Pressable>
            </View>
            <View style={[styles.amountRow, { marginTop: 8 }]}>
              <Text style={styles.amountCurr}>{configNonDiscMode === "percentage" ? "%" : curr}</Text>
              <TextInput
                style={styles.amountInput}
                value={configNonDiscValue}
                onChangeText={setConfigNonDiscValue}
                placeholder={configNonDiscMode === "percentage" ? "60" : "0"}
                placeholderTextColor={Colors.light.gray300}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.discSummary}>
              <Text style={styles.discSummaryLabel}>Remaining for discretionary:</Text>
              <Text style={styles.discSummaryValue}>
                {curr}{configDiscAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })} ({Math.round(configDiscPctDerived)}%)
              </Text>
            </View>

            <Pressable style={styles.saveBtn} onPress={saveConfig}>
              <Text style={styles.saveBtnText}>Save Settings</Text>
            </Pressable>
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Modal visible={showAddExpense} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Expense</Text>
              <Pressable onPress={() => setShowAddExpense(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catRow}>
              {spendingBudget.map((c) => (
                <Pressable
                  key={c.id}
                  style={[styles.catChip, expenseCategory === c.id && styles.catChipActive]}
                  onPress={() => setExpenseCategory(c.id)}
                >
                  <View
                    style={[
                      styles.catChipDot,
                      { backgroundColor: SPENDING_COLORS[c.id] || Colors.light.gray400 },
                    ]}
                  />
                  <Text style={[styles.catChipText, expenseCategory === c.id && styles.catChipTextActive]}>
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.fieldLabel}>Amount</Text>
            <View style={styles.amountRow}>
              <Text style={styles.amountCurr}>{curr}</Text>
              <TextInput
                style={styles.amountInput}
                value={expenseAmount}
                onChangeText={setExpenseAmount}
                placeholder="0"
                placeholderTextColor={Colors.light.gray300}
                keyboardType="numeric"
              />
            </View>

            <Text style={styles.fieldLabel}>Note (optional)</Text>
            <TextInput
              style={styles.noteInput}
              value={expenseNote}
              onChangeText={setExpenseNote}
              placeholder="What was this for?"
              placeholderTextColor={Colors.light.gray300}
            />

            <Pressable
              style={[styles.saveBtn, (!expenseAmount || !expenseCategory) && styles.saveBtnDisabled]}
              onPress={handleAddExpense}
              disabled={!expenseAmount || !expenseCategory}
            >
              <Text style={styles.saveBtnText}>Add Expense</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={editMode} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Budget</Text>
              <Pressable onPress={() => setEditMode(false)}>
                <Feather name="x" size={24} color={Colors.light.text} />
              </Pressable>
            </View>
            <View style={[styles.totalBadge, editPctTotal <= 100 ? styles.totalOk : styles.totalWarn]}>
              <Text style={[styles.totalText, editPctTotal <= 100 ? styles.totalTextOk : styles.totalTextWarn]}>
                Total: {curr}{editTotalAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })} | Pct: {editPctTotal}%{editPctTotal < 100 ? ` (${100 - editPctTotal}% unallocated)` : ""}
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {editBudget.map((cat, i) => (
                <View key={cat.id} style={styles.editRow}>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setEditBudget((prev) => prev.filter((c) => c.id !== cat.id));
                    }}
                  >
                    <Feather name="trash-2" size={16} color={Colors.light.danger} />
                  </Pressable>
                  <View style={styles.editLabel}>
                    <View style={[styles.budgetDot, { backgroundColor: SPENDING_COLORS[cat.id] || Colors.light.gray400 }]} />
                    <TextInput
                      style={styles.editNameInput}
                      value={cat.name}
                      onChangeText={(v) => {
                        const updated = [...editBudget];
                        updated[i] = { ...updated[i], name: v };
                        setEditBudget(updated);
                      }}
                      placeholder="Category name"
                      placeholderTextColor={Colors.light.gray300}
                    />
                  </View>
                  <Pressable
                    style={[styles.typeToggle, cat.type === "discretionary" ? styles.typeToggleDisc : styles.typeToggleNonDisc]}
                    onPress={() => {
                      const updated = [...editBudget];
                      updated[i] = { ...updated[i], type: cat.type === "discretionary" ? "non-discretionary" : "discretionary" };
                      setEditBudget(updated);
                    }}
                  >
                    <Text style={[styles.typeToggleText, cat.type === "discretionary" ? styles.typeToggleTextDisc : styles.typeToggleTextNonDisc]}>
                      {cat.type === "discretionary" ? "D" : "ND"}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.amountModeToggle, (cat.amountMode || "percentage") === "fixed" ? styles.amountModeFixed : styles.amountModePct]}
                    onPress={() => {
                      const updated = [...editBudget];
                      const newMode: BudgetAmountMode = (cat.amountMode || "percentage") === "percentage" ? "fixed" : "percentage";
                      updated[i] = { ...updated[i], amountMode: newMode };
                      setEditBudget(updated);
                    }}
                  >
                    <Text style={[styles.amountModeText, (cat.amountMode || "percentage") === "fixed" ? styles.amountModeTextFixed : styles.amountModeTextPct]}>
                      {(cat.amountMode || "percentage") === "fixed" ? curr : "%"}
                    </Text>
                  </Pressable>
                  <View style={styles.editInputWrap}>
                    {(cat.amountMode || "percentage") === "fixed" ? (
                      <TextInput
                        style={[styles.editInput, { width: 72 }]}
                        value={(cat.fixedAmount || 0).toString()}
                        onChangeText={(v) => {
                          const num = parseFloat(v) || 0;
                          const updated = [...editBudget];
                          updated[i] = { ...updated[i], fixedAmount: Math.max(num, 0) };
                          setEditBudget(updated);
                        }}
                        keyboardType="numeric"
                      />
                    ) : (
                      <>
                        <TextInput
                          style={styles.editInput}
                          value={cat.percentage.toString()}
                          onChangeText={(v) => {
                            const num = parseInt(v) || 0;
                            const updated = [...editBudget];
                            updated[i] = { ...updated[i], percentage: Math.min(num, 100) };
                            setEditBudget(updated);
                          }}
                          keyboardType="numeric"
                          maxLength={3}
                        />
                        <Text style={styles.editPercent}>%</Text>
                      </>
                    )}
                  </View>
                </View>
              ))}
              {showDefaultCats ? (
                <View style={styles.defaultCatSection}>
                  <View style={styles.defaultCatHeader}>
                    <Pressable onPress={() => { setShowDefaultCats(false); setDefaultCatSearch(""); }}>
                      <Ionicons name="arrow-back" size={20} color={Colors.light.text} />
                    </Pressable>
                    <Text style={styles.defaultCatTitle}>Add from Defaults</Text>
                  </View>
                  <View style={styles.defaultCatSearchRow}>
                    <Feather name="search" size={14} color={Colors.light.gray300} />
                    <TextInput
                      style={styles.defaultCatSearchInput}
                      value={defaultCatSearch}
                      onChangeText={setDefaultCatSearch}
                      placeholder="Search categories..."
                      placeholderTextColor={Colors.light.gray300}
                      autoFocus
                    />
                    {defaultCatSearch.length > 0 && (
                      <Pressable onPress={() => setDefaultCatSearch("")}>
                        <Feather name="x" size={14} color={Colors.light.gray300} />
                      </Pressable>
                    )}
                  </View>
                  {availableDefaults.map((def) => (
                    <Pressable
                      key={def.id}
                      style={styles.defaultCatItem}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setEditBudget(prev => [...prev, { id: def.id, name: def.name, percentage: 0, type: def.type }]);
                        setDefaultCatSearch("");
                      }}
                    >
                      <View style={styles.defaultCatInfo}>
                        <View style={[styles.budgetDot, { backgroundColor: def.color }]} />
                        <Text style={styles.defaultCatName}>{def.name}</Text>
                        <View style={[styles.typeBadge, def.type === "discretionary" ? styles.typeBadgeDisc : styles.typeBadgeNonDisc]}>
                          <Text style={[styles.typeBadgeText, def.type === "discretionary" ? styles.typeBadgeTextDisc : styles.typeBadgeTextNonDisc]}>
                            {def.type === "discretionary" ? "D" : "ND"}
                          </Text>
                        </View>
                      </View>
                      <Feather name="plus-circle" size={18} color={Colors.light.tint} />
                    </Pressable>
                  ))}
                  {availableDefaults.length === 0 && (
                    <Text style={styles.noCatsText}>No more defaults available</Text>
                  )}
                </View>
              ) : (
                <View style={styles.addCatSection}>
                  <Pressable
                    style={styles.browseDefaultsBtn}
                    onPress={() => setShowDefaultCats(true)}
                  >
                    <Ionicons name="list" size={16} color={Colors.light.tint} />
                    <Text style={styles.browseDefaultsBtnText}>Browse Defaults</Text>
                  </Pressable>
                  <View style={styles.addCatRow}>
                    <TextInput
                      style={styles.addCatInput}
                      value={newCatName}
                      onChangeText={setNewCatName}
                      placeholder="Custom category name"
                      placeholderTextColor={Colors.light.gray300}
                    />
                    <Pressable
                      style={[styles.newCatTypeToggle, newCatType === "discretionary" ? styles.typeToggleDisc : styles.typeToggleNonDisc]}
                      onPress={() => setNewCatType(newCatType === "discretionary" ? "non-discretionary" : "discretionary")}
                    >
                      <Text style={[styles.typeToggleText, newCatType === "discretionary" ? styles.typeToggleTextDisc : styles.typeToggleTextNonDisc]}>
                        {newCatType === "discretionary" ? "D" : "ND"}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[styles.addCatBtn, !newCatName.trim() && styles.saveBtnDisabled]}
                      onPress={() => {
                        if (!newCatName.trim()) return;
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setEditBudget([
                          ...editBudget,
                          { id: Crypto.randomUUID(), name: newCatName.trim(), percentage: 0, type: newCatType },
                        ]);
                        setNewCatName("");
                      }}
                      disabled={!newCatName.trim()}
                    >
                      <Ionicons name="add" size={18} color={Colors.light.white} />
                      <Text style={styles.addCatBtnText}>Add</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </ScrollView>
            <Pressable
              style={[styles.saveBtn, editPctTotal > 100 && styles.saveBtnDisabled]}
              onPress={saveEdit}
              disabled={editPctTotal > 100}
            >
              <Text style={styles.saveBtnText}>Save Budget</Text>
            </Pressable>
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
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 28,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  addExpBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.tint,
  },
  addExpText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  configCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  configTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  configLeft: {
    flex: 1,
  },
  configLabel: {
    fontSize: 12,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
    textTransform: "uppercase" as const,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  configValue: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  configSplit: {
    gap: 8,
  },
  configSplitItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  configSplitDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  configSplitLabel: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  configSplitValue: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginLeft: "auto",
  },
  overviewCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  overviewTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  overviewPercent: {
    fontSize: 22,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
  },
  overviewPercentLabel: {
    fontSize: 11,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: -2,
  },
  overviewStats: {
    flex: 1,
    gap: 10,
  },
  overviewStat: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  overviewStatLabel: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  overviewStatValue: {
    fontSize: 14,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.text,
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
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.light.emeraldMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
    marginTop: 4,
  },
  groupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  groupTitle: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
    flex: 1,
  },
  groupSubtotal: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  budgetRow: {
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  budgetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  budgetLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  budgetDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  budgetLabel: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeBadgeDisc: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  typeBadgeNonDisc: {
    backgroundColor: Colors.light.goldMuted,
  },
  typeBadgeText: {
    fontSize: 10,
    fontFamily: "DMSans_600SemiBold",
  },
  typeBadgeTextDisc: {
    color: Colors.light.tintDark,
  },
  typeBadgeTextNonDisc: {
    color: Colors.light.accent,
  },
  budgetPercent: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  budgetBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.light.gray100,
    marginBottom: 6,
  },
  budgetBarFill: {
    height: 6,
    borderRadius: 3,
  },
  budgetFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  budgetSpent: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
  },
  overBudget: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.danger,
  },
  recentSection: {
    marginTop: 16,
  },
  expenseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.light.card,
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  expenseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseCat: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  expenseDate: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  expenseAmount: {
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.danger,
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
  fieldLabel: {
    fontSize: 14,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
    marginBottom: 8,
    marginTop: 12,
  },
  modeToggle: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 4,
  },
  modeBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
    alignItems: "center",
    justifyContent: "center",
  },
  modeBtnActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  modeBtnText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  modeBtnTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
  },
  splitRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 4,
  },
  splitInput: {
    flex: 1,
  },
  splitLabel: {
    fontSize: 12,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    marginBottom: 4,
  },
  splitValueBox: {
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
    alignItems: "center",
    justifyContent: "center",
  },
  splitValueText: {
    fontSize: 20,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.textSecondary,
  },
  discSummary: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: Colors.light.emeraldMuted,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  discSummaryLabel: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  discSummaryValue: {
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
    color: Colors.light.tintDark,
  },
  catRow: {
    maxHeight: 44,
  },
  catChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    marginRight: 8,
  },
  catChipActive: {
    backgroundColor: Colors.light.emeraldMuted,
    borderWidth: 1,
    borderColor: Colors.light.tint,
  },
  catChipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  catChipText: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  catChipTextActive: {
    color: Colors.light.tintDark,
    fontFamily: "DMSans_600SemiBold",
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
  noteInput: {
    height: 48,
    borderRadius: 12,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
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
  editRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
    gap: 8,
  },
  editLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  editLabelText: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  editInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  editInput: {
    width: 48,
    height: 36,
    borderRadius: 8,
    backgroundColor: Colors.light.inputBg,
    textAlign: "center",
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  editPercent: {
    fontSize: 13,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.textSecondary,
  },
  editNameInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
    height: 36,
    padding: 0,
  },
  typeToggle: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeToggleDisc: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  typeToggleNonDisc: {
    backgroundColor: Colors.light.goldMuted,
  },
  typeToggleText: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
  },
  typeToggleTextDisc: {
    color: Colors.light.tintDark,
  },
  typeToggleTextNonDisc: {
    color: Colors.light.accent,
  },
  amountModeToggle: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    minWidth: 28,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  amountModePct: {
    backgroundColor: Colors.light.emeraldMuted,
  },
  amountModeFixed: {
    backgroundColor: Colors.light.goldMuted,
  },
  amountModeText: {
    fontSize: 11,
    fontFamily: "DMSans_600SemiBold",
  },
  amountModeTextPct: {
    color: Colors.light.tintDark,
  },
  amountModeTextFixed: {
    color: Colors.light.accent,
  },
  newCatTypeToggle: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addCatSection: {
    paddingVertical: 14,
    marginTop: 4,
  },
  addCatInput: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: Colors.light.inputBg,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  addCatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Colors.light.tint,
  },
  addCatBtnText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.white,
  },
  defaultCatSection: {
    marginTop: 8,
    marginBottom: 12,
  },
  defaultCatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  defaultCatTitle: {
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.text,
  },
  defaultCatSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.light.inputBg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  defaultCatSearchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.text,
  },
  defaultCatItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.gray100,
  },
  defaultCatInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  defaultCatName: {
    fontSize: 14,
    fontFamily: "DMSans_500Medium",
    color: Colors.light.text,
  },
  noCatsText: {
    fontSize: 13,
    fontFamily: "DMSans_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center" as const,
    paddingVertical: 20,
  },
  browseDefaultsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.light.tint,
    borderStyle: "dashed" as const,
    marginBottom: 10,
    justifyContent: "center",
  },
  browseDefaultsBtnText: {
    fontSize: 13,
    fontFamily: "DMSans_600SemiBold",
    color: Colors.light.tint,
  },
  addCatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
});
