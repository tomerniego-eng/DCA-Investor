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
  NOTIFICATION_SETTINGS: "steadyfolio_notification_settings",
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
  bankAccount: number;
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
  bankAccount: number;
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

export interface NotificationSettings {
  dcaReminders: boolean;
  reminderHoursBefore: number; // hours before DCA to remind
  budgetAlerts: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  dcaReminders: true,
  reminderHoursBefore: 24,
  budgetAlerts: false,
};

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
  bankAccount: "Bank Account",
  hisa: "HISA / Savings",
  bonds: "Bonds",
  stocks: "Stocks",
  crypto: "Crypto",
  realEstate: "Real Estate",
  commodities: "Commodities",
};

export const ASSET_CLASS_COLORS: Record<keyof AssetAllocation, string> = {
  bankAccount: "#3498DB",
  hisa: "#00C9A7",
  bonds: "#4A90D9",
  stocks: "#F5A623",
  crypto: "#9B59B6",
  realEstate: "#E67E22",
  commodities: "#1ABC9C",
};

export const DEFAULT_ALLOCATION: AssetAllocation = {
  bankAccount: 10,
  hisa: 15,
  bonds: 25,
  stocks: 25,
  crypto: 10,
  realEstate: 10,
  commodities: 5,
};

export const DEFAULT_HOLDINGS: ActualHoldings = {
  bankAccount: 0,
  hisa: 0,
  bonds: 0,
  stocks: 0,
  crypto: 0,
  realEstate: 0,
  commodities: 0,
};

export const POPULAR_TICKERS = [
  // US ETFs
  { symbol: "SPY", name: "S&P 500 ETF (US)" },
  { symbol: "VOO", name: "Vanguard S&P 500 (US)" },
  { symbol: "VTI", name: "Total Stock Market (US)" },
  { symbol: "QQQ", name: "Nasdaq-100 ETF (US)" },
  { symbol: "SCHD", name: "Schwab US Dividend (US)" },
  { symbol: "VGT", name: "Vanguard Info Tech (US)" },
  { symbol: "BND", name: "Total Bond Market (US)" },
  { symbol: "VNQ", name: "Real Estate ETF (US)" },
  { symbol: "GLD", name: "Gold ETF (US)" },
  { symbol: "ARKK", name: "ARK Innovation ETF (US)" },
  { symbol: "VXUS", name: "Intl Stock Market (US)" },
  { symbol: "VWO", name: "Emerging Markets (US)" },
  { symbol: "IWM", name: "Russell 2000 ETF (US)" },
  { symbol: "DIA", name: "Dow Jones ETF (US)" },
  { symbol: "XLF", name: "Financial Select (US)" },
  { symbol: "XLE", name: "Energy Select (US)" },
  // US Stocks
  { symbol: "AAPL", name: "Apple Inc. (US)" },
  { symbol: "MSFT", name: "Microsoft Corp. (US)" },
  { symbol: "GOOGL", name: "Alphabet Inc. (US)" },
  { symbol: "AMZN", name: "Amazon.com (US)" },
  { symbol: "NVDA", name: "NVIDIA Corp. (US)" },
  { symbol: "TSLA", name: "Tesla Inc. (US)" },
  { symbol: "META", name: "Meta Platforms (US)" },
  { symbol: "BRK.B", name: "Berkshire Hathaway (US)" },
  { symbol: "JPM", name: "JPMorgan Chase (US)" },
  { symbol: "V", name: "Visa Inc. (US)" },
  { symbol: "JNJ", name: "Johnson & Johnson (US)" },
  { symbol: "WMT", name: "Walmart Inc. (US)" },
  { symbol: "PG", name: "Procter & Gamble (US)" },
  { symbol: "MA", name: "Mastercard Inc. (US)" },
  { symbol: "UNH", name: "UnitedHealth Group (US)" },
  // ASX (Australia)
  { symbol: "IVV.AX", name: "iShares S&P 500 (ASX)" },
  { symbol: "VAS.AX", name: "Vanguard Aus Shares (ASX)" },
  { symbol: "VGS.AX", name: "Vanguard Intl Shares (ASX)" },
  { symbol: "A200.AX", name: "BetaShares ASX 200 (ASX)" },
  { symbol: "NDQ.AX", name: "BetaShares Nasdaq 100 (ASX)" },
  { symbol: "DHHF.AX", name: "BetaShares Diversified (ASX)" },
  { symbol: "VDHG.AX", name: "Vanguard Diversified High (ASX)" },
  { symbol: "IOZ.AX", name: "iShares ASX 200 (ASX)" },
  { symbol: "STW.AX", name: "SPDR S&P/ASX 200 (ASX)" },
  { symbol: "ETHI.AX", name: "BetaShares Ethical (ASX)" },
  { symbol: "VEU.AX", name: "Vanguard Ex-US (ASX)" },
  { symbol: "HACK.AX", name: "BetaShares Cybersec (ASX)" },
  { symbol: "BHP.AX", name: "BHP Group (ASX)" },
  { symbol: "CBA.AX", name: "Commonwealth Bank (ASX)" },
  { symbol: "CSL.AX", name: "CSL Limited (ASX)" },
  { symbol: "NAB.AX", name: "National Aus Bank (ASX)" },
  { symbol: "WBC.AX", name: "Westpac Banking (ASX)" },
  { symbol: "ANZ.AX", name: "ANZ Banking Group (ASX)" },
  { symbol: "FMG.AX", name: "Fortescue Metals (ASX)" },
  { symbol: "WES.AX", name: "Wesfarmers (ASX)" },
  // TSX (Canada)
  { symbol: "XIU.TO", name: "iShares S&P/TSX 60 (TSX)" },
  { symbol: "VFV.TO", name: "Vanguard S&P 500 (TSX)" },
  { symbol: "XEQT.TO", name: "iShares All-Equity (TSX)" },
  { symbol: "VEQT.TO", name: "Vanguard All-Equity (TSX)" },
  { symbol: "TD.TO", name: "Toronto-Dominion (TSX)" },
  { symbol: "RY.TO", name: "Royal Bank of Canada (TSX)" },
  { symbol: "SHOP.TO", name: "Shopify Inc. (TSX)" },
  // LSE (UK)
  { symbol: "VWRL.L", name: "Vanguard FTSE All-World (LSE)" },
  { symbol: "ISF.L", name: "iShares Core FTSE 100 (LSE)" },
  { symbol: "VUSA.L", name: "Vanguard S&P 500 (LSE)" },
  { symbol: "HSBA.L", name: "HSBC Holdings (LSE)" },
  { symbol: "AZN.L", name: "AstraZeneca (LSE)" },
  // Crypto
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "SOL", name: "Solana" },
  { symbol: "ADA", name: "Cardano" },
  { symbol: "DOT", name: "Polkadot" },
  { symbol: "LINK", name: "Chainlink" },
  { symbol: "AVAX", name: "Avalanche" },
  { symbol: "MATIC", name: "Polygon" },
];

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

  getNotificationSettings: () => getItem<NotificationSettings>(KEYS.NOTIFICATION_SETTINGS, DEFAULT_NOTIFICATION_SETTINGS),
  setNotificationSettings: (n: NotificationSettings) => setItem(KEYS.NOTIFICATION_SETTINGS, n),

  clearAll: () => AsyncStorage.multiRemove(Object.values(KEYS)),
};
