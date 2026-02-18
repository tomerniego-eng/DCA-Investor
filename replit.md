# SteadyFolio - DCA Investment Tracker

## Overview
SteadyFolio is a mobile app for defensive investors to manage dollar-cost averaging (DCA) investment strategies, track target capital allocations across asset classes, and maintain spending budgets. Built with Expo/React Native.

## Recent Changes
- 2026-02-18: Multiple brokerages support - UserProfile.brokerages (string[]) with chip-based multi-select in onboarding and settings; backward compat migration from single brokerage
- 2026-02-18: 50+ world currencies with unicode symbols; 9 income frequency options (daily through annually)
- 2026-02-18: 19 new asset classes (MBS, ABS, structured products, convertible bonds, municipal bonds, TIPS, preferred stock, MLPs, SPACs, NFTs, farmland, private credit, etc.)
- 2026-02-18: Default spending categories database (23 categories) with searchable "Browse Defaults" in budget edit modal
- 2026-02-18: Delete confirmations (Alert popups) for DCA schedules, tickers, and investment log entries
- 2026-02-18: removeInvestmentLog functionality to delete activity entries
- 2026-02-18: "Log Investment" renamed to "Log to Activity" for clarity
- 2026-02-18: Dynamic asset classes - users can add from 30+ searchable options or create custom classes
- 2026-02-18: Searchable broker database (80+ brokers across Australia, US, Canada, UK, Europe, Asia, Crypto)
- 2026-02-18: Budget restructure - BudgetConfig with expenditure mode (% of income or fixed), discretionary/non-discretionary split
- 2026-02-18: Enhanced notifications - DCA reminders (30min-1wk), rebalance alerts (3-20%), budget alerts (70-95%)
- 2026-02-18: Rebalancing calculations with +$X/-$X dollar amounts and percentage deviation
- 2026-02-17: Initial build with onboarding, dashboard, DCA investing, budget tracking, and settings screens

## Architecture
- **Frontend**: Expo Router with file-based routing, 4 tab screens (Dashboard, Invest, Budget, Settings)
- **State Management**: React Context (AppContext) + AsyncStorage for local persistence
- **No backend database**: All data stored locally via AsyncStorage
- **Font**: DM Sans (Google Fonts)
- **Color Palette**: Navy/emerald/gold financial theme

## Key Files
- `lib/storage.ts` - Data models, AsyncStorage helpers, default values
- `lib/tickers.ts` - Comprehensive ticker database (1054 tickers, 22 exchanges) with search
- `lib/AppContext.tsx` - Global state context provider
- `app/onboarding.tsx` - First-time setup flow (income, brokerage, allocation)
- `app/(tabs)/index.tsx` - Dashboard with allocation ring chart
- `app/(tabs)/invest.tsx` - DCA schedule & ticker management
- `app/(tabs)/budget.tsx` - Spending budget tracking
- `app/(tabs)/settings.tsx` - Profile, allocation, holdings management
- `components/RingChart.tsx` - SVG ring chart component
- `components/AllocationBar.tsx` - Target vs actual allocation bar

## Features
- Dynamic asset classes: 7 defaults (Cash (Savings), HISA, Bonds, Stocks, Crypto, Real Estate, Commodities) + 23 searchable extras + custom creation
- Searchable broker database: 80+ brokers across 8 regions with search and filter
- DCA schedule management with ticker selection and allocation splits (dollar amounts)
- Budget tracking: expenditure mode (% of income or fixed), discretionary/non-discretionary split, category grouping
- Rebalancing calculations: +$X/-$X dollar amounts and percentage deviation per asset class
- Enhanced notifications: DCA reminders (30min-1wk), rebalance alerts (3-20%), budget alerts (70-95%)
- Manual holdings entry for tracking actual vs target allocation
- Investment history log
- Onboarding flow for first-time setup

## User Preferences
- Defensive investor focus
- Simple budgeting-investment-spending strategies
- No brokerage API integration (reference tracking only)
