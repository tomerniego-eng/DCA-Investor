import AsyncStorage from "@react-native-async-storage/async-storage";

const KEYS = {
  PROFILE: "steadyfolio_profile",
  ALLOCATION: "steadyfolio_allocation",
  TICKERS: "steadyfolio_tickers",
  DCA_SCHEDULES: "steadyfolio_dca_schedules",
  SPENDING_BUDGET: "steadyfolio_spending_budget",
  ACTUAL_HOLDINGS: "steadyfolio_actual_holdings",
  INVESTMENT_LOG: "steadyfolio_investment_log",
  SPENDING_LOG: "steadyfolio_spending_log",
  ONBOARDING_DONE: "steadyfolio_onboarding_done",
};

export type IncomeFrequency = "weekly" | "biweekly" | "monthly";

export interface UserProfile {
  afterTaxIncome: number; // typical take-home pay (estimate)
  incomeFrequency: IncomeFrequency;
  brokerage: string;
  currency: string;
}

export const CURRENCIES = [
  { symbol: "$", code: "USD", name: "US Dollar" },
  { symbol: "C$", code: "CAD", name: "Canadian Dollar" },
  { symbol: "A$", code: "AUD", name: "Australian Dollar" },
  { symbol: "€", code: "EUR", name: "Euro" },
  { symbol: "£", code: "GBP", name: "British Pound" },
  { symbol: "¥", code: "JPY", name: "Japanese Yen" },
  { symbol: "₩", code: "KRW", name: "Korean Won" },
  { symbol: "CHF", code: "CHF", name: "Swiss Franc" },
  { symbol: "S$", code: "SGD", name: "Singapore Dollar" },
  { symbol: "NZ$", code: "NZD", name: "New Zealand Dollar" },
  { symbol: "HK$", code: "HKD", name: "Hong Kong Dollar" },
  { symbol: "kr", code: "SEK", name: "Swedish Krona" },
  { symbol: "R$", code: "BRL", name: "Brazilian Real" },
  { symbol: "₹", code: "INR", name: "Indian Rupee" },
];

export interface AssetAllocation {
  hisa: number;
  bonds: number;
  stocks: number;
  crypto: number;
  realEstate: number;
  commodities: number;
}

export interface Ticker {
  id: string;
  symbol: string;
  name: string;
  allocation: number;
}

export type DCAFrequency = "weekly" | "biweekly" | "monthly" | "quarterly";

export interface DCASchedule {
  id: string;
  amount: number;
  frequency: DCAFrequency;
  dayOfWeek: number;
  dayOfMonth: number;
  timeHour: number;
  timeMinute: number;
  active: boolean;
  createdAt: string;
}

export interface SpendingCategory {
  id: string;
  name: string;
  percentage: number;
}

export interface ActualHoldings {
  hisa: number;
  bonds: number;
  stocks: number;
  crypto: number;
  realEstate: number;
  commodities: number;
}

export interface InvestmentLogEntry {
  id: string;
  date: string;
  amount: number;
  tickers: { symbol: string; amount: number }[];
  status: "completed" | "skipped" | "pending";
  note?: string;
}

export interface SpendingLogEntry {
  id: string;
  date: string;
  categoryId: string;
  amount: number;
  note?: string;
}

export const BROKERAGES = [
  "Fidelity",
  "Vanguard",
  "Charles Schwab",
  "Robinhood",
  "E*TRADE",
  "TD Ameritrade",
  "Interactive Brokers",
  "Merrill Edge",
  "Webull",
  "SoFi",
  "Wealthsimple",
  "Questrade",
  "Other",
];

export const ASSET_CLASS_LABELS: Record<keyof AssetAllocation, string> = {
  hisa: "HISA / Savings",
  bonds: "Bonds",
  stocks: "Stocks",
  crypto: "Crypto",
  realEstate: "Real Estate",
  commodities: "Commodities",
};

export const ASSET_CLASS_COLORS: Record<keyof AssetAllocation, string> = {
  hisa: "#00C9A7",
  bonds: "#4A90D9",
  stocks: "#F5A623",
  crypto: "#9B59B6",
  realEstate: "#E67E22",
  commodities: "#1ABC9C",
};

export const DEFAULT_ALLOCATION: AssetAllocation = {
  hisa: 25,
  bonds: 25,
  stocks: 25,
  crypto: 10,
  realEstate: 10,
  commodities: 5,
};

export const DEFAULT_HOLDINGS: ActualHoldings = {
  hisa: 0,
  bonds: 0,
  stocks: 0,
  crypto: 0,
  realEstate: 0,
  commodities: 0,
};

export const DEFAULT_SPENDING: SpendingCategory[] = [
  { id: "housing", name: "Housing", percentage: 30 },
  { id: "food", name: "Food & Groceries", percentage: 15 },
  { id: "transport", name: "Transportation", percentage: 10 },
  { id: "savings", name: "Savings & Investments", percentage: 20 },
  { id: "entertainment", name: "Entertainment", percentage: 5 },
  { id: "health", name: "Health & Insurance", percentage: 10 },
  { id: "other", name: "Other", percentage: 10 },
];

export const SPENDING_COLORS: Record<string, string> = {
  housing: "#FF6B6B",
  food: "#F5A623",
  transport: "#4A90D9",
  savings: "#00C9A7",
  entertainment: "#9B59B6",
  health: "#E67E22",
  other: "#6B7785",
};

async function getItem<T>(key: string, fallback: T): Promise<T> {
  try {
    const val = await AsyncStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch {
    return fallback;
  }
}

async function setItem<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export const AppStorage = {
  getProfile: () =>
    getItem<UserProfile | null>(KEYS.PROFILE, null),
  setProfile: (p: UserProfile) => setItem(KEYS.PROFILE, p),

  getAllocation: () =>
    getItem<AssetAllocation>(KEYS.ALLOCATION, DEFAULT_ALLOCATION),
  setAllocation: (a: AssetAllocation) => setItem(KEYS.ALLOCATION, a),

  getTickers: () => getItem<Ticker[]>(KEYS.TICKERS, []),
  setTickers: (t: Ticker[]) => setItem(KEYS.TICKERS, t),

  getDCASchedules: () => getItem<DCASchedule[]>(KEYS.DCA_SCHEDULES, []),
  setDCASchedules: (s: DCASchedule[]) => setItem(KEYS.DCA_SCHEDULES, s),

  getSpendingBudget: () =>
    getItem<SpendingCategory[]>(KEYS.SPENDING_BUDGET, DEFAULT_SPENDING),
  setSpendingBudget: (b: SpendingCategory[]) =>
    setItem(KEYS.SPENDING_BUDGET, b),

  getActualHoldings: () =>
    getItem<ActualHoldings>(KEYS.ACTUAL_HOLDINGS, DEFAULT_HOLDINGS),
  setActualHoldings: (h: ActualHoldings) => setItem(KEYS.ACTUAL_HOLDINGS, h),

  getInvestmentLog: () =>
    getItem<InvestmentLogEntry[]>(KEYS.INVESTMENT_LOG, []),
  setInvestmentLog: (l: InvestmentLogEntry[]) =>
    setItem(KEYS.INVESTMENT_LOG, l),

  getSpendingLog: () => getItem<SpendingLogEntry[]>(KEYS.SPENDING_LOG, []),
  setSpendingLog: (l: SpendingLogEntry[]) => setItem(KEYS.SPENDING_LOG, l),

  isOnboardingDone: () => getItem<boolean>(KEYS.ONBOARDING_DONE, false),
  setOnboardingDone: (v: boolean) => setItem(KEYS.ONBOARDING_DONE, v),

  clearAll: () => AsyncStorage.multiRemove(Object.values(KEYS)),
};
