import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── Storage Keys ────────────────────────────────────────────────────────────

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
  ASSET_CLASSES: "steadyfolio_asset_classes",
  BUDGET_CONFIG: "steadyfolio_budget_config",
  UNSYNCED_HOLDING_KEYS: "steadyfolio_unsynced_holding_keys",
  TARGET_ALLOCATIONS_ENABLED: "steadyfolio_target_alloc_enabled",
  RECONCILIATION_TOLERANCE: "steadyfolio_recon_tolerance",
  ACKNOWLEDGED_DISCREPANCIES: "steadyfolio_acknowledged_discrepancies",
};

// ─── Income Frequency ────────────────────────────────────────────────────────

export type IncomeFrequency = "daily" | "weekly" | "biweekly" | "fortnightly" | "semi-monthly" | "monthly" | "quarterly" | "annually" | "custom";

export const INCOME_FREQUENCY_OPTIONS: { label: string; short: string; value: IncomeFrequency }[] = [
  { label: "Daily", short: "/day", value: "daily" },
  { label: "Weekly", short: "/wk", value: "weekly" },
  { label: "Bi-weekly", short: "/2wk", value: "biweekly" },
  { label: "Fortnightly", short: "/fn", value: "fortnightly" },
  { label: "Semi-monthly", short: "/2mo", value: "semi-monthly" },
  { label: "Monthly", short: "/mo", value: "monthly" },
  { label: "Quarterly", short: "/qtr", value: "quarterly" },
  { label: "Annually", short: "/yr", value: "annually" },
];

// ─── User Profile ────────────────────────────────────────────────────────────

export interface UserProfile {
  afterTaxIncome: number;
  incomeFrequency: IncomeFrequency;
  brokerages: string[];
  currency: string;
}

// ─── Currencies ─────────────────────────────────────────────────────────────

export interface CurrencyDef {
  symbol: string;
  code: string;
  name: string;
}

export const MAIN_CURRENCIES: CurrencyDef[] = [
  { symbol: "A$", code: "AUD", name: "Australian Dollar" },
  { symbol: "$", code: "USD", name: "US Dollar" },
  { symbol: "\u20AC", code: "EUR", name: "Euro" },
  { symbol: "\u00A3", code: "GBP", name: "British Pound" },
  { symbol: "C$", code: "CAD", name: "Canadian Dollar" },
  { symbol: "\u00A5", code: "JPY", name: "Japanese Yen" },
  { symbol: "NZ$", code: "NZD", name: "New Zealand Dollar" },
  { symbol: "CHF", code: "CHF", name: "Swiss Franc" },
  { symbol: "S$", code: "SGD", name: "Singapore Dollar" },
  { symbol: "HK$", code: "HKD", name: "Hong Kong Dollar" },
  { symbol: "\u20B9", code: "INR", name: "Indian Rupee" },
  { symbol: "\u00A5", code: "CNY", name: "Chinese Yuan" },
];

export const ALL_CURRENCIES: CurrencyDef[] = [
  ...MAIN_CURRENCIES,
  { symbol: "MX$", code: "MXN", name: "Mexican Peso" },
  { symbol: "kr", code: "SEK", name: "Swedish Krona" },
  { symbol: "kr", code: "NOK", name: "Norwegian Krone" },
  { symbol: "kr", code: "DKK", name: "Danish Krone" },
  { symbol: "kr", code: "ISK", name: "Icelandic Krona" },
  { symbol: "z\u0142", code: "PLN", name: "Polish Zloty" },
  { symbol: "K\u010D", code: "CZK", name: "Czech Koruna" },
  { symbol: "Ft", code: "HUF", name: "Hungarian Forint" },
  { symbol: "lei", code: "RON", name: "Romanian Leu" },
  { symbol: "kn", code: "HRK", name: "Croatian Kuna" },
  { symbol: "\u20BD", code: "RUB", name: "Russian Ruble" },
  { symbol: "\u20B4", code: "UAH", name: "Ukrainian Hryvnia" },
  { symbol: "\u20A9", code: "KRW", name: "Korean Won" },
  { symbol: "NT$", code: "TWD", name: "Taiwanese Dollar" },
  { symbol: "\u20B1", code: "PHP", name: "Philippine Peso" },
  { symbol: "\u0E3F", code: "THB", name: "Thai Baht" },
  { symbol: "RM", code: "MYR", name: "Malaysian Ringgit" },
  { symbol: "Rp", code: "IDR", name: "Indonesian Rupiah" },
  { symbol: "\u20AB", code: "VND", name: "Vietnamese Dong" },
  { symbol: "\u20A8", code: "PKR", name: "Pakistani Rupee" },
  { symbol: "\u09F3", code: "BDT", name: "Bangladeshi Taka" },
  { symbol: "\u062F.\u0625", code: "AED", name: "UAE Dirham" },
  { symbol: "\uFDFC", code: "SAR", name: "Saudi Riyal" },
  { symbol: "\uFDFC", code: "QAR", name: "Qatari Riyal" },
  { symbol: "\u062F.\u0643", code: "KWD", name: "Kuwaiti Dinar" },
  { symbol: "BD", code: "BHD", name: "Bahraini Dinar" },
  { symbol: "\uFDFC", code: "OMR", name: "Omani Rial" },
  { symbol: "\u20AA", code: "ILS", name: "Israeli Shekel" },
  { symbol: "\u20BA", code: "TRY", name: "Turkish Lira" },
  { symbol: "R$", code: "BRL", name: "Brazilian Real" },
  { symbol: "COL$", code: "COP", name: "Colombian Peso" },
  { symbol: "CL$", code: "CLP", name: "Chilean Peso" },
  { symbol: "S/", code: "PEN", name: "Peruvian Sol" },
  { symbol: "AR$", code: "ARS", name: "Argentine Peso" },
  { symbol: "R", code: "ZAR", name: "South African Rand" },
  { symbol: "E\u00A3", code: "EGP", name: "Egyptian Pound" },
  { symbol: "\u20A6", code: "NGN", name: "Nigerian Naira" },
  { symbol: "KSh", code: "KES", name: "Kenyan Shilling" },
];

export const CURRENCIES = ALL_CURRENCIES;

export function searchCurrencies(query: string): CurrencyDef[] {
  if (!query) return MAIN_CURRENCIES;
  const q = query.toLowerCase();
  return ALL_CURRENCIES.filter(
    (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.symbol.includes(q)
  );
}

// ─── Asset Classes ───────────────────────────────────────────────────────────

export interface AssetClassDef {
  key: string;
  label: string;
  color: string;
  description?: string;
}

export const DEFAULT_ASSET_CLASSES: AssetClassDef[] = [
  { key: "bankAccount", label: "Cash (Savings)", color: "#3498DB", description: "Standard bank accounts, low/no interest" },
  { key: "hisa", label: "HISA", color: "#00C9A7", description: "High-interest savings accounts" },
  { key: "bonds", label: "Bonds", color: "#4A90D9", description: "Government & corporate bonds" },
  { key: "stocks", label: "Stocks", color: "#F5A623", description: "Individual stocks & equity ETFs" },
  { key: "crypto", label: "Crypto", color: "#9B59B6", description: "Cryptocurrencies & digital assets" },
  { key: "realEstate", label: "Real Estate", color: "#E67E22", description: "Property & REITs" },
  { key: "commodities", label: "Commodities", color: "#1ABC9C", description: "Gold, silver, oil & raw materials" },
];

export const ASSET_CLASS_DATABASE: AssetClassDef[] = [
  { key: "termDeposit", label: "Term Deposits", color: "#2E86C1", description: "Fixed-term savings with guaranteed interest" },
  { key: "preciousMetals", label: "Precious Metals", color: "#D4AC0D", description: "Gold, silver, platinum, palladium" },
  { key: "privateEquity", label: "Private Equity", color: "#6C3483", description: "Private company investments" },
  { key: "ventureCapital", label: "Venture Capital", color: "#884EA0", description: "Early-stage startup investments" },
  { key: "managedFunds", label: "Managed Funds", color: "#2980B9", description: "Professionally managed investment pools" },
  { key: "reits", label: "REITs", color: "#CA6F1E", description: "Real estate investment trusts" },
  { key: "infrastructure", label: "Infrastructure", color: "#5D6D7E", description: "Roads, utilities & infrastructure assets" },
  { key: "alternatives", label: "Alternatives", color: "#7D3C98", description: "Hedge funds, art, collectibles" },
  { key: "fixedIncome", label: "Fixed Income", color: "#1A5276", description: "CDs, notes & fixed-return instruments" },
  { key: "moneyMarket", label: "Money Market", color: "#148F77", description: "Short-term, low-risk instruments" },
  { key: "superannuation", label: "Superannuation", color: "#117A65", description: "Australian retirement savings" },
  { key: "pension", label: "Pension Funds", color: "#0E6655", description: "Retirement & pension accounts" },
  { key: "intlEquities", label: "International Equities", color: "#D35400", description: "Foreign stock markets" },
  { key: "emergingMarkets", label: "Emerging Markets", color: "#E74C3C", description: "Developing market investments" },
  { key: "forex", label: "Forex", color: "#3498DB", description: "Foreign currency exchange" },
  { key: "options", label: "Options & Derivatives", color: "#8E44AD", description: "Options, futures, swaps" },
  { key: "p2pLending", label: "Peer-to-Peer Lending", color: "#27AE60", description: "Direct lending platforms" },
  { key: "artCollectibles", label: "Art & Collectibles", color: "#C0392B", description: "Fine art, wine, collectibles" },
  { key: "annuities", label: "Annuities", color: "#2C3E50", description: "Insurance-based income products" },
  { key: "stablecoins", label: "Stablecoins", color: "#16A085", description: "USD-pegged digital currencies" },
  { key: "defi", label: "DeFi", color: "#AF7AC5", description: "Decentralized finance protocols" },
  { key: "etfs", label: "ETFs (General)", color: "#5DADE2", description: "Exchange-traded funds" },
  { key: "indexFunds", label: "Index Funds", color: "#45B39D", description: "Passive index tracking funds" },
  { key: "mbs", label: "Mortgage-Backed Securities", color: "#1F618D", description: "Agency & non-agency MBS" },
  { key: "abs", label: "Asset-Backed Securities", color: "#2471A3", description: "ABS, CLOs & structured credit" },
  { key: "structuredProducts", label: "Structured Products", color: "#154360", description: "CDOs, structured notes, warrants" },
  { key: "convertibles", label: "Convertible Bonds", color: "#1B4F72", description: "Bonds convertible to equity" },
  { key: "municipalBonds", label: "Municipal Bonds", color: "#1A5276", description: "Tax-exempt local government bonds" },
  { key: "tips", label: "TIPS / Inflation-Linked", color: "#2E4053", description: "Treasury inflation-protected securities" },
  { key: "preferredStock", label: "Preferred Stock", color: "#D4AC0D", description: "Preferred shares with fixed dividends" },
  { key: "mlps", label: "MLPs", color: "#7E5109", description: "Master limited partnerships" },
  { key: "closedEndFunds", label: "Closed-End Funds", color: "#6E2C00", description: "Traded closed-end investment funds" },
  { key: "spacs", label: "SPACs", color: "#4A235A", description: "Special purpose acquisition companies" },
  { key: "nfts", label: "NFTs & Digital Assets", color: "#6C3483", description: "Non-fungible tokens, digital collectibles" },
  { key: "farmland", label: "Farmland & Timber", color: "#196F3D", description: "Agricultural land investments" },
  { key: "privateCredit", label: "Private Credit", color: "#1A237E", description: "Direct lending, mezzanine debt" },
  { key: "insurance", label: "Insurance Products", color: "#0D47A1", description: "Whole life, universal life, variable" },
  { key: "treasuryBills", label: "Treasury Bills", color: "#283747", description: "Short-term government debt" },
  { key: "corporateBonds", label: "Corporate Bonds", color: "#1B2631", description: "Investment-grade & high-yield corporate" },
  { key: "socialImpact", label: "Social Impact / ESG", color: "#1E8449", description: "Environmental, social & governance funds" },
  { key: "royalties", label: "Royalties", color: "#7D6608", description: "Music, patent, mineral royalty streams" },
  { key: "crowdfunding", label: "Crowdfunding", color: "#922B21", description: "Equity & debt crowdfunding platforms" },
];

export function searchAssetClasses(query: string, existingKeys: string[]): AssetClassDef[] {
  const q = query.toLowerCase();
  const all = [...DEFAULT_ASSET_CLASSES, ...ASSET_CLASS_DATABASE];
  return all.filter(
    (a) =>
      !existingKeys.includes(a.key) &&
      (a.label.toLowerCase().includes(q) ||
        (a.description || "").toLowerCase().includes(q))
  );
}

export function getAssetLabel(key: string, classes: AssetClassDef[]): string {
  return classes.find((a) => a.key === key)?.label || key;
}

export function getAssetColor(key: string, classes: AssetClassDef[]): string {
  return classes.find((a) => a.key === key)?.color || "#6B7785";
}

// ─── Allocations & Holdings ──────────────────────────────────────────────────

export type AssetAllocation = Record<string, number>;
export type ActualHoldings = Record<string, number>;

export function buildDefaultAllocation(classes: AssetClassDef[]): AssetAllocation {
  const alloc: AssetAllocation = {};
  const defaults: Record<string, number> = {
    bankAccount: 10, hisa: 15, bonds: 25, stocks: 25,
    crypto: 10, realEstate: 10, commodities: 5,
  };
  classes.forEach((c) => { alloc[c.key] = defaults[c.key] ?? 0; });
  return alloc;
}

export function buildDefaultHoldings(classes: AssetClassDef[]): ActualHoldings {
  const hold: ActualHoldings = {};
  classes.forEach((c) => { hold[c.key] = 0; });
  return hold;
}

// ─── Tickers ─────────────────────────────────────────────────────────────────

export type SecurityType = "stock" | "etf" | "crypto" | "bond" | "commodity" | "reit" | "other";

export const SECURITY_TYPE_LABELS: Record<SecurityType, string> = {
  stock: "Stock",
  etf: "ETF",
  crypto: "Crypto",
  bond: "Bond",
  commodity: "Commodity",
  reit: "REIT",
  other: "Other",
};

export function inferSecurityType(symbol: string, exchange: string): SecurityType {
  if (exchange === "CRYPTO") return "crypto";
  if (exchange === "FIXED_INCOME") return "bond";
  if (exchange === "ETF") return "etf";
  const s = symbol.toUpperCase();
  if (s.includes("REIT") || s.includes("VNQ") || s.includes("IYR")) return "reit";
  return "stock";
}

export interface Ticker {
  id: string;
  symbol: string;
  name: string;
  allocation: number;
  securityType: SecurityType;
  exchange?: string;
}

// ─── DCA Schedules ───────────────────────────────────────────────────────────

export type DCAFrequency = "weekly" | "biweekly" | "monthly" | "quarterly";

export interface DCATickerAllocation {
  tickerId: string;
  symbol: string;
  mode: "fixed" | "percentage";
  value: number;
}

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
  tickerAllocations?: DCATickerAllocation[];
}

// ─── Spending ────────────────────────────────────────────────────────────────

export type BudgetAmountMode = "percentage" | "fixed";

export interface SpendingCategory {
  id: string;
  name: string;
  percentage: number;
  fixedAmount?: number;
  amountMode?: BudgetAmountMode;
  type: "discretionary" | "non-discretionary";
}

export interface DefaultSpendingDef {
  id: string;
  name: string;
  color: string;
  type: "discretionary" | "non-discretionary";
}

export const DEFAULT_SPENDING_DATABASE: DefaultSpendingDef[] = [
  { id: "housing", name: "Housing", color: "#FF6B6B", type: "non-discretionary" },
  { id: "food", name: "Food & Groceries", color: "#F5A623", type: "non-discretionary" },
  { id: "transport", name: "Transportation", color: "#4A90D9", type: "non-discretionary" },
  { id: "health", name: "Health & Insurance", color: "#E67E22", type: "non-discretionary" },
  { id: "savings", name: "Savings & Investments", color: "#00C9A7", type: "non-discretionary" },
  { id: "entertainment", name: "Entertainment", color: "#9B59B6", type: "discretionary" },
  { id: "other", name: "Other", color: "#6B7785", type: "discretionary" },
  { id: "utilities", name: "Utilities", color: "#3498DB", type: "non-discretionary" },
  { id: "subscriptions", name: "Subscriptions", color: "#8E44AD", type: "discretionary" },
  { id: "dining", name: "Dining Out", color: "#E74C3C", type: "discretionary" },
  { id: "clothing", name: "Clothing", color: "#2ECC71", type: "discretionary" },
  { id: "education", name: "Education", color: "#1ABC9C", type: "non-discretionary" },
  { id: "personal", name: "Personal Care", color: "#D35400", type: "discretionary" },
  { id: "gifts", name: "Gifts & Donations", color: "#C0392B", type: "discretionary" },
  { id: "travel", name: "Travel", color: "#2980B9", type: "discretionary" },
  { id: "pets", name: "Pets", color: "#27AE60", type: "discretionary" },
  { id: "childcare", name: "Childcare", color: "#F39C12", type: "non-discretionary" },
  { id: "debt", name: "Debt Repayment", color: "#34495E", type: "non-discretionary" },
  { id: "phone", name: "Phone & Internet", color: "#16A085", type: "non-discretionary" },
  { id: "fitness", name: "Fitness & Sport", color: "#2E86C1", type: "discretionary" },
  { id: "hobbies", name: "Hobbies", color: "#884EA0", type: "discretionary" },
  { id: "alcohol", name: "Alcohol & Tobacco", color: "#922B21", type: "discretionary" },
  { id: "maintenance", name: "Home Maintenance", color: "#5D6D7E", type: "non-discretionary" },
];

export function searchSpendingCategories(query: string, existingIds: string[]): DefaultSpendingDef[] {
  const q = query.toLowerCase();
  return DEFAULT_SPENDING_DATABASE.filter(
    (c) => !existingIds.includes(c.id) && (c.name.toLowerCase().includes(q) || c.id.includes(q))
  );
}

// ─── Budget Config ───────────────────────────────────────────────────────────

export interface BudgetConfig {
  expenditureMode: "percentage" | "fixed";
  expenditureValue: number;
  discretionaryPct: number;
}

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  expenditureMode: "percentage",
  expenditureValue: 70,
  discretionaryPct: 40,
};

// ─── Investment & Spending Logs ──────────────────────────────────────────────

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

// ─── Notification Settings ───────────────────────────────────────────────────

export type ReminderUnit = "minutes" | "hours" | "days" | "weeks";

export interface NotificationSettings {
  dcaReminders: boolean;
  reminderValue: number;
  reminderUnit: ReminderUnit;
  budgetAlerts: boolean;
  budgetAlertThreshold: number;
  rebalanceAlerts: boolean;
  rebalanceThreshold: number;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  dcaReminders: true,
  reminderValue: 1,
  reminderUnit: "days",
  budgetAlerts: false,
  budgetAlertThreshold: 80,
  rebalanceAlerts: false,
  rebalanceThreshold: 10,
};

export const DCA_REMINDER_OPTIONS: { label: string; value: number; unit: ReminderUnit }[] = [
  { label: "30 min", value: 30, unit: "minutes" },
  { label: "1 hour", value: 1, unit: "hours" },
  { label: "6 hours", value: 6, unit: "hours" },
  { label: "1 day", value: 1, unit: "days" },
  { label: "3 days", value: 3, unit: "days" },
  { label: "1 week", value: 1, unit: "weeks" },
];

export function formatReminderLabel(value: number, unit: ReminderUnit): string {
  if (value === 1) {
    const singular: Record<ReminderUnit, string> = { minutes: "minute", hours: "hour", days: "day", weeks: "week" };
    return `1 ${singular[unit]}`;
  }
  return `${value} ${unit}`;
}

export const RECONCILIATION_TOLERANCE_OPTIONS = [
  { label: "Exact (0)", value: 0 },
  { label: "5", value: 5 },
  { label: "10", value: 10 },
  { label: "50", value: 50 },
  { label: "Custom", value: -1 },
];

export const REBALANCE_THRESHOLD_OPTIONS = [
  { label: "3%", value: 3 },
  { label: "5%", value: 5 },
  { label: "10%", value: 10 },
  { label: "15%", value: 15 },
  { label: "20%", value: 20 },
];

export const BUDGET_ALERT_OPTIONS = [
  { label: "70% used", value: 70 },
  { label: "80% used", value: 80 },
  { label: "90% used", value: 90 },
  { label: "95% used", value: 95 },
];

// ─── Brokerages ──────────────────────────────────────────────────────────────

export interface BrokerDef {
  name: string;
  region: string;
}

export const BROKERAGES_DATABASE: BrokerDef[] = [
  { name: "CommSec", region: "Australia" },
  { name: "SelfWealth", region: "Australia" },
  { name: "Stake", region: "Australia" },
  { name: "CMC Markets", region: "Australia" },
  { name: "IG Markets", region: "Australia" },
  { name: "Superhero", region: "Australia" },
  { name: "Pearler", region: "Australia" },
  { name: "Raiz Invest", region: "Australia" },
  { name: "nabtrade", region: "Australia" },
  { name: "ANZ Share Investing", region: "Australia" },
  { name: "Westpac Online Investing", region: "Australia" },
  { name: "Bell Direct", region: "Australia" },
  { name: "OpenTrader", region: "Australia" },
  { name: "Saxo Markets (AU)", region: "Australia" },
  { name: "moomoo (AU)", region: "Australia" },
  { name: "eToro (AU)", region: "Australia" },
  { name: "Interactive Brokers (AU)", region: "Australia" },
  { name: "Fidelity", region: "United States" },
  { name: "Vanguard", region: "United States" },
  { name: "Charles Schwab", region: "United States" },
  { name: "Robinhood", region: "United States" },
  { name: "E*TRADE", region: "United States" },
  { name: "TD Ameritrade", region: "United States" },
  { name: "Merrill Edge", region: "United States" },
  { name: "Webull", region: "United States" },
  { name: "SoFi", region: "United States" },
  { name: "Ally Invest", region: "United States" },
  { name: "Firstrade", region: "United States" },
  { name: "Tastytrade", region: "United States" },
  { name: "Public.com", region: "United States" },
  { name: "M1 Finance", region: "United States" },
  { name: "Betterment", region: "United States" },
  { name: "Wealthfront", region: "United States" },
  { name: "Interactive Brokers", region: "International" },
  { name: "Wealthsimple", region: "Canada" },
  { name: "Questrade", region: "Canada" },
  { name: "TD Direct Investing", region: "Canada" },
  { name: "RBC Direct Investing", region: "Canada" },
  { name: "CIBC Investor's Edge", region: "Canada" },
  { name: "BMO InvestorLine", region: "Canada" },
  { name: "Qtrade", region: "Canada" },
  { name: "National Bank Direct", region: "Canada" },
  { name: "Hargreaves Lansdown", region: "United Kingdom" },
  { name: "AJ Bell", region: "United Kingdom" },
  { name: "Trading 212", region: "United Kingdom" },
  { name: "Freetrade", region: "United Kingdom" },
  { name: "interactive investor", region: "United Kingdom" },
  { name: "Nutmeg", region: "United Kingdom" },
  { name: "Vanguard (UK)", region: "United Kingdom" },
  { name: "IG (UK)", region: "United Kingdom" },
  { name: "DEGIRO", region: "Europe" },
  { name: "Saxo Bank", region: "Europe" },
  { name: "XTB", region: "Europe" },
  { name: "Scalable Capital", region: "Europe" },
  { name: "Trade Republic", region: "Europe" },
  { name: "BUX", region: "Europe" },
  { name: "Flatex", region: "Europe" },
  { name: "Swissquote", region: "Europe" },
  { name: "Tiger Brokers", region: "Asia" },
  { name: "Futu (moomoo)", region: "Asia" },
  { name: "Rakuten Securities", region: "Asia" },
  { name: "SBI Securities", region: "Asia" },
  { name: "Zerodha", region: "Asia" },
  { name: "Groww", region: "Asia" },
  { name: "eToro", region: "International" },
  { name: "Plus500", region: "International" },
  { name: "Revolut", region: "International" },
  { name: "Coinbase", region: "Crypto" },
  { name: "Binance", region: "Crypto" },
  { name: "Kraken", region: "Crypto" },
  { name: "Gemini", region: "Crypto" },
  { name: "Crypto.com", region: "Crypto" },
  { name: "CoinSpot", region: "Crypto" },
  { name: "Swyftx", region: "Crypto" },
  { name: "Independent Reserve", region: "Crypto" },
  { name: "Bybit", region: "Crypto" },
  { name: "OKX", region: "Crypto" },
];

export const BROKER_REGIONS = [
  "All",
  "Australia",
  "United States",
  "Canada",
  "United Kingdom",
  "Europe",
  "Asia",
  "International",
  "Crypto",
];

export function searchBrokers(query: string, region?: string): BrokerDef[] {
  const q = query.toLowerCase();
  return BROKERAGES_DATABASE.filter((b) => {
    const matchSearch =
      !q || b.name.toLowerCase().includes(q) || b.region.toLowerCase().includes(q);
    const matchRegion = !region || region === "All" || b.region === region;
    return matchSearch && matchRegion;
  });
}

export const BROKERAGES = [
  "CommSec", "SelfWealth", "Stake", "Superhero", "Pearler",
  "Fidelity", "Vanguard", "Charles Schwab", "Robinhood",
  "Interactive Brokers", "Wealthsimple", "Questrade", "Other",
];

// ─── Security Type → Asset Class Mapping ────────────────────────────────────

export const SECURITY_TYPE_ASSET_CLASS_MAP: Record<SecurityType, string> = {
  stock: "stocks",
  etf: "stocks",
  crypto: "crypto",
  bond: "bonds",
  commodity: "commodities",
  reit: "realEstate",
  other: "",
};

export const ASSET_CLASSES_WITHOUT_TICKERS = new Set([
  "bankAccount", "hisa", "termDeposit", "moneyMarket", "fixedIncome",
  "peerLending", "superannuation", "insurance", "collectibles",
  "privateEquity", "ventureCapital", "alternatives", "infrastructure",
  "managedFunds",
]);

export function computeHoldingsFromTickers(
  tickerList: Ticker[],
  currentHoldings: ActualHoldings,
  classes: AssetClassDef[]
): ActualHoldings {
  const classKeys = classes.map((c) => c.key);
  const assetKeyTotals: Record<string, number> = {};

  tickerList.forEach((t) => {
    const st = t.securityType || "other";
    const assetKey = SECURITY_TYPE_ASSET_CLASS_MAP[st];
    if (assetKey && classKeys.includes(assetKey)) {
      assetKeyTotals[assetKey] = (assetKeyTotals[assetKey] || 0) + t.allocation;
    }
  });

  const updated = { ...currentHoldings };
  Object.entries(assetKeyTotals).forEach(([key, total]) => {
    updated[key] = total;
  });

  return updated;
}

export function getAssetKeyForTicker(ticker: Ticker): string {
  const st = ticker.securityType || "other";
  return SECURITY_TYPE_ASSET_CLASS_MAP[st] || "";
}

export function computeTickerTotalsByAssetKey(
  tickerList: Ticker[],
  classes: AssetClassDef[]
): Record<string, number> {
  const classKeys = classes.map((c) => c.key);
  const totals: Record<string, number> = {};
  tickerList.forEach((t) => {
    const assetKey = getAssetKeyForTicker(t);
    if (assetKey && classKeys.includes(assetKey)) {
      totals[assetKey] = (totals[assetKey] || 0) + t.allocation;
    }
  });
  return totals;
}

// ─── Derived Lookups ─────────────────────────────────────────────────────────

export const ASSET_CLASS_LABELS: Record<string, string> = Object.fromEntries(
  DEFAULT_ASSET_CLASSES.map((c) => [c.key, c.label])
);

export const ASSET_CLASS_COLORS: Record<string, string> = Object.fromEntries(
  DEFAULT_ASSET_CLASSES.map((c) => [c.key, c.color])
);

export const DEFAULT_ALLOCATION: AssetAllocation = buildDefaultAllocation(DEFAULT_ASSET_CLASSES);

export const DEFAULT_HOLDINGS: ActualHoldings = buildDefaultHoldings(DEFAULT_ASSET_CLASSES);

// ─── Popular Tickers ─────────────────────────────────────────────────────────

export const POPULAR_TICKERS = [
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
  { symbol: "XIU.TO", name: "iShares S&P/TSX 60 (TSX)" },
  { symbol: "VFV.TO", name: "Vanguard S&P 500 (TSX)" },
  { symbol: "XEQT.TO", name: "iShares All-Equity (TSX)" },
  { symbol: "VEQT.TO", name: "Vanguard All-Equity (TSX)" },
  { symbol: "TD.TO", name: "Toronto-Dominion (TSX)" },
  { symbol: "RY.TO", name: "Royal Bank of Canada (TSX)" },
  { symbol: "SHOP.TO", name: "Shopify Inc. (TSX)" },
  { symbol: "VWRL.L", name: "Vanguard FTSE All-World (LSE)" },
  { symbol: "ISF.L", name: "iShares Core FTSE 100 (LSE)" },
  { symbol: "VUSA.L", name: "Vanguard S&P 500 (LSE)" },
  { symbol: "HSBA.L", name: "HSBC Holdings (LSE)" },
  { symbol: "AZN.L", name: "AstraZeneca (LSE)" },
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "SOL", name: "Solana" },
  { symbol: "ADA", name: "Cardano" },
  { symbol: "DOT", name: "Polkadot" },
  { symbol: "LINK", name: "Chainlink" },
  { symbol: "AVAX", name: "Avalanche" },
  { symbol: "MATIC", name: "Polygon" },
];

// ─── Default Spending & Colors ───────────────────────────────────────────────

export const DEFAULT_SPENDING: SpendingCategory[] = [
  { id: "housing", name: "Housing", percentage: 30, type: "non-discretionary" },
  { id: "food", name: "Food & Groceries", percentage: 15, type: "non-discretionary" },
  { id: "transport", name: "Transportation", percentage: 10, type: "non-discretionary" },
  { id: "health", name: "Health & Insurance", percentage: 10, type: "non-discretionary" },
  { id: "savings", name: "Savings & Investments", percentage: 20, type: "non-discretionary" },
  { id: "entertainment", name: "Entertainment", percentage: 5, type: "discretionary" },
  { id: "other", name: "Other", percentage: 10, type: "discretionary" },
];

export const SPENDING_COLORS: Record<string, string> = Object.fromEntries(
  DEFAULT_SPENDING_DATABASE.map(c => [c.id, c.color])
);

export const EXTRA_SPENDING_COLORS = [
  "#E74C3C", "#3498DB", "#2ECC71", "#9B59B6", "#1ABC9C",
  "#E67E22", "#34495E", "#F39C12", "#D35400", "#27AE60",
  "#8E44AD", "#2980B9", "#C0392B", "#16A085",
];

// ─── AsyncStorage Helpers ────────────────────────────────────────────────────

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

// ─── App Storage ─────────────────────────────────────────────────────────────

export const AppStorage = {
  getProfile: () => getItem<UserProfile | null>(KEYS.PROFILE, null),
  setProfile: (p: UserProfile) => setItem(KEYS.PROFILE, p),

  getAllocation: () => getItem<AssetAllocation>(KEYS.ALLOCATION, DEFAULT_ALLOCATION),
  setAllocation: (a: AssetAllocation) => setItem(KEYS.ALLOCATION, a),

  getTickers: () => getItem<Ticker[]>(KEYS.TICKERS, []),
  setTickers: (t: Ticker[]) => setItem(KEYS.TICKERS, t),

  getDCASchedules: () => getItem<DCASchedule[]>(KEYS.DCA_SCHEDULES, []),
  setDCASchedules: (s: DCASchedule[]) => setItem(KEYS.DCA_SCHEDULES, s),

  getSpendingBudget: () => getItem<SpendingCategory[]>(KEYS.SPENDING_BUDGET, DEFAULT_SPENDING),
  setSpendingBudget: (b: SpendingCategory[]) => setItem(KEYS.SPENDING_BUDGET, b),

  getActualHoldings: () => getItem<ActualHoldings>(KEYS.ACTUAL_HOLDINGS, DEFAULT_HOLDINGS),
  setActualHoldings: (h: ActualHoldings) => setItem(KEYS.ACTUAL_HOLDINGS, h),

  getInvestmentLog: () => getItem<InvestmentLogEntry[]>(KEYS.INVESTMENT_LOG, []),
  setInvestmentLog: (l: InvestmentLogEntry[]) => setItem(KEYS.INVESTMENT_LOG, l),

  getSpendingLog: () => getItem<SpendingLogEntry[]>(KEYS.SPENDING_LOG, []),
  setSpendingLog: (l: SpendingLogEntry[]) => setItem(KEYS.SPENDING_LOG, l),

  isOnboardingDone: () => getItem<boolean>(KEYS.ONBOARDING_DONE, false),
  setOnboardingDone: (v: boolean) => setItem(KEYS.ONBOARDING_DONE, v),

  getNotificationSettings: () =>
    getItem<NotificationSettings>(KEYS.NOTIFICATION_SETTINGS, DEFAULT_NOTIFICATION_SETTINGS),
  setNotificationSettings: (n: NotificationSettings) =>
    setItem(KEYS.NOTIFICATION_SETTINGS, n),

  getAssetClasses: () =>
    getItem<AssetClassDef[]>(KEYS.ASSET_CLASSES, DEFAULT_ASSET_CLASSES),
  setAssetClasses: (c: AssetClassDef[]) => setItem(KEYS.ASSET_CLASSES, c),

  getBudgetConfig: () =>
    getItem<BudgetConfig>(KEYS.BUDGET_CONFIG, DEFAULT_BUDGET_CONFIG),
  setBudgetConfig: (c: BudgetConfig) => setItem(KEYS.BUDGET_CONFIG, c),

  getUnsyncedHoldingKeys: () =>
    getItem<string[]>(KEYS.UNSYNCED_HOLDING_KEYS, []),
  setUnsyncedHoldingKeys: (keys: string[]) =>
    setItem(KEYS.UNSYNCED_HOLDING_KEYS, keys),

  getTargetAllocationsEnabled: () =>
    getItem<boolean>(KEYS.TARGET_ALLOCATIONS_ENABLED, true),
  setTargetAllocationsEnabled: (v: boolean) =>
    setItem(KEYS.TARGET_ALLOCATIONS_ENABLED, v),

  getReconciliationTolerance: () =>
    getItem<number>(KEYS.RECONCILIATION_TOLERANCE, 0),
  setReconciliationTolerance: (v: number) =>
    setItem(KEYS.RECONCILIATION_TOLERANCE, v),

  getAcknowledgedDiscrepancies: () =>
    getItem<string[]>(KEYS.ACKNOWLEDGED_DISCREPANCIES, []),
  setAcknowledgedDiscrepancies: (keys: string[]) =>
    setItem(KEYS.ACKNOWLEDGED_DISCREPANCIES, keys),

  clearAll: () => AsyncStorage.multiRemove(Object.values(KEYS)),
};
