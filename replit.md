# Folio - DCA Investment Tracker

## Overview
Folio is a mobile application designed for defensive investors to manage dollar-cost averaging (DCA) investment strategies, track target capital allocations across various asset classes, and maintain personal spending budgets. It serves as a comprehensive tool for financial management, focusing on consistent investment habits and strategic asset allocation without direct brokerage integration. The project aims to provide a robust, user-friendly platform for financial discipline and growth.

## User Preferences
- Defensive investor focus
- Simple budgeting-investment-spending strategies
- No brokerage API integration (reference tracking only)

## System Architecture
The application is built using Expo/React Native, leveraging Expo Router for file-based navigation across five primary tab screens: Dashboard, Invest, Budget, Insights, and Settings. All data is managed locally using React Context (AppContext) for state management and AsyncStorage for persistent storage, eliminating the need for a backend database. The UI/UX features a clean financial theme using the DM Sans font and a navy, emerald, and gold color palette.

Key architectural features include:
- **Unified Asset Management:** A hybrid approach allows for both ticker-based and custom asset entries across all asset classes, ensuring flexibility for various investment types (stocks, crypto, HISA, etc.).
- **DCA Cycle Engine:** Supports flexible DCA schedules with various frequencies (daily to annually) and allows for cycle-based investments with defined steps. Each cycle step can have its own `dayOfMonth`/`dayOfWeek` for async scheduling.
- **Schedule Status Engine (`lib/scheduleStatus.ts`):** Computes 5 states for each schedule: `pending`, `due_today`, `grace_period`, `failed`, `completed`. Grace period is 7 days. On app load, `checkAndHandleExpiredGracePeriods()` auto-advances failed cycle steps and resets streaks. Non-cycle schedules also trigger streak reset on failure.
- **Discipline UI:** Dashboard shows status banners (due today, grace period warnings), invest tab schedule cards display colored status badges, and insights tab shows frozen/broken streak indicators.
- **State Separation:** Distinct tracking for investment contributions (DCA_Ledger), consistency (DCA_Streak), and market value (Market_Value) ensures accurate and isolated data management.
- **Bottom-Up Data Architecture:** `actualHoldings` are derived from `tickers` and `CustomEntry` objects, establishing a single source of truth and eliminating manual reconciliation.
- **Reconciliation System:** Features a configurable balance tolerance and a guided reconciliation flow for aligning actual holdings with target allocations.
- **Dynamic Asset Classes & Ticker Management:** Users can add from a wide range of predefined or custom asset classes, with comprehensive ticker search and management capabilities.
- **Budgeting System:** Supports flexible budgeting with categories allowing for both percentage-based and fixed-dollar amounts, including discretionary/non-discretionary splits.
- **Enhanced Notifications:** Configurable reminders for DCA, rebalancing alerts, and budget thresholds.

## External Dependencies
- **AsyncStorage:** For local data persistence.
- **DM Sans (Google Fonts):** Used for application typography.
- **Comprehensive Ticker Database:** An integrated database of over 1000 tickers across multiple exchanges.
- **Currency Database:** Supports 50+ world currencies with unicode symbols.
- **Broker Database:** Contains information on 80+ brokers across 8 regions.
- **Default Spending Categories Database:** Provides 23 predefined categories for budgeting.