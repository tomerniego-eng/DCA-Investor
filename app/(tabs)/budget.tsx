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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/lib/AppContext";
import { RingChart } from "@/components/RingChart";
import { SPENDING_COLORS, SpendingCategory } from "@/lib/storage";
import * as Crypto from "expo-crypto";

export default function BudgetScreen() {
  const insets = useSafeAreaInsets();
  const {
    profile,
    spendingBudget,
    setSpendingBudget,
    spendingLog,
    addSpendingLog,
  } = useApp();

  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseNote, setExpenseNote] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editBudget, setEditBudget] = useState<SpendingCategory[]>([]);
  const [newCatName, setNewCatName] = useState("");

  const curr = profile?.currency || "$";
  const income = profile?.afterTaxIncome || 0;
  const freqLabel = profile?.incomeFrequency === "weekly" ? "/ week"
    : profile?.incomeFrequency === "biweekly" ? "/ 2 weeks"
    : "/ month";

  const budgetTotal = useMemo(
    () => spendingBudget.reduce((s, c) => s + c.percentage, 0),
    [spendingBudget]
  );

  const ringSegments = useMemo(
    () =>
      spendingBudget.map((c) => ({
        value: c.percentage,
        color: SPENDING_COLORS[c.id] || Colors.light.gray400,
      })),
    [spendingBudget]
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

  const editTotal = editBudget.reduce((s, c) => s + c.percentage, 0);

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

        <View style={styles.overviewCard}>
          <View style={styles.overviewTop}>
            <RingChart segments={ringSegments} size={120} strokeWidth={10}>
              <Text style={styles.overviewPercent}>
                {income > 0 ? Math.round((totalSpentThisMonth / income) * 100) : 0}%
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
                <Text style={styles.overviewStatLabel}>Remaining {freqLabel}</Text>
                <Text style={[styles.overviewStatValue, { color: Colors.light.tint }]}>
                  {curr}{Math.max(0, income - totalSpentThisMonth).toLocaleString()}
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

        {spendingBudget.map((category) => {
          const budgetAmount = (category.percentage / 100) * income;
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
                </View>
                <Text style={styles.budgetPercent}>{category.percentage}%</Text>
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
                  {curr}{spent.toLocaleString()} / {curr}{budgetAmount.toLocaleString()}
                </Text>
                {isOver && <Text style={styles.overBudget}>Over budget</Text>}
              </View>
            </View>
          );
        })}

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
            <View style={[styles.totalBadge, editTotal <= 100 ? styles.totalOk : styles.totalWarn]}>
              <Text style={[styles.totalText, editTotal <= 100 ? styles.totalTextOk : styles.totalTextWarn]}>
                Total: {editTotal}%{editTotal < 100 ? ` (${100 - editTotal}% unallocated)` : ""}
              </Text>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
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
                  <View style={styles.editInputWrap}>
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
                  </View>
                </View>
              ))}
              <View style={styles.addCatSection}>
                <TextInput
                  style={styles.addCatInput}
                  value={newCatName}
                  onChangeText={setNewCatName}
                  placeholder="New category name"
                  placeholderTextColor={Colors.light.gray300}
                />
                <Pressable
                  style={[styles.addCatBtn, !newCatName.trim() && styles.saveBtnDisabled]}
                  onPress={() => {
                    if (!newCatName.trim()) return;
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setEditBudget([
                      ...editBudget,
                      { id: Crypto.randomUUID(), name: newCatName.trim(), percentage: 0 },
                    ]);
                    setNewCatName("");
                  }}
                  disabled={!newCatName.trim()}
                >
                  <Ionicons name="add" size={18} color={Colors.light.white} />
                  <Text style={styles.addCatBtnText}>Add</Text>
                </Pressable>
              </View>
            </ScrollView>
            <Pressable
              style={[styles.saveBtn, editTotal > 100 && styles.saveBtnDisabled]}
              onPress={saveEdit}
              disabled={editTotal > 100}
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
  addCatSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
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
});
