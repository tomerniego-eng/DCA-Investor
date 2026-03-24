# Folio - DCA Investment Tracker

## Overview
Folio is a mobile app for defensive investors to manage dollar-cost averaging (DCA) investment strategies, track target capital allocations across asset classes, and maintain spending budgets. Built with Expo/React Native.

## Recent Changes
- 2026-03-24: Hybrid Asset Class Entry: all asset classes now open the unified search modal; "Add Custom Asset (No Ticker)" button prominently shown below search bar for every class; non-ticker classes show contextual empty state; all classes support both tickers AND custom entries
- 2026-03-24: Log DCA keyboard fix: modal converted from bottom-sheet to center-aligned popup with KeyboardAvoidingView; tap-outside-to-dismiss; input and Confirm button always above keyboard
- 2026-03-24: Dashboard cleanup: removed obsolete "Add Holdings" card that linked to Settings; holdings now managed exclusively via Investments page
- 2026-03-24: Universal routing: non-ticker classes (Cash, HISA, etc.) bypass ticker search and go directly to "Add Position" modal; ticker-valid classes open search modal with "Add Custom Asset" button
- 2026-03-24: Confirm bug fix: addTicker now accepts initialAllocation parameter so ticker creation + amount set happen in single state update (no stale closure race condition)
- 2026-03-24: Web keyboard fix: visualViewport API hook dynamically adjusts center-aligned modals when mobile keyboard opens; Add Position modal also converted to center popup
- 2026-03-24: DCA Cycle Engine: DCASchedule supports cycleSteps[] array with currentCycleIndex; logging advances index (loops back at end); dashboard shows current cycle step + progress dots
- 2026-03-24: State Separation (Gamification): DCA_Ledger (contribution log) and DCA_Streak (completedCount, currentStreak, longestStreak) tracked separately from Market_Value (ticker.allocation); logging DCA updates both; manual edits only update market value
- 2026-03-24: DCA schedule creation supports Standard mode (fixed/% ticker allocations) and Cycle mode (sequence of ticker+amount steps)
- 2026-03-24: Dashboard streak counter replaces "Completed" stat; shows dcaStreak.currentStreak
- 2026-03-24: Contextual ticker search: searchTickersForAssetClass() filters results by asset class (stocks→equities, crypto→crypto, bonds→fixed income, etc.)
- 2026-03-24: $0 ticker bug fix: tapping a ticker in search opens "Set Holding Amount" modal before adding; prevents $0 tickers
- 2026-03-24: Custom ticker fallback always visible at bottom of search results with dashed border button
- 2026-03-24: KeyboardAvoidingView added to all modals for proper keyboard handling
- 2026-03-24: Single Source of Truth (Bottom-Up) architecture refactor complete: actualHoldings is now a derived useMemo from tickers (ticker-valid classes) and CustomEntry objects (non-ticker classes); eliminated all manual holdings entry, discrepancy tracking, and reconciliation systems
- 2026-03-24: Added CustomEntry interface and CRUD (addCustomEntry/updateCustomEntry/removeCustomEntry) for non-ticker asset classes (bankAccount, hisa, custom classes)
- 2026-03-24: Added TICKER_VALID_ASSET_KEYS Set (stocks, crypto, bonds, commodities, realEstate) to drive computed holdings routing
- 2026-03-24: Investments page redesigned: Portfolio section organized by asset class with colored dots; ticker-valid classes show editable ticker rows; non-ticker classes show custom entry rows; removed all reconciliation banners
- 2026-03-24: Settings page cleaned up: removed Holdings card, Balance Tolerance card, holdingsEditModal, holdingsMismatchInfo modal, and all reconciliation-related state/functions
- 2026-02-19: Editable DCA logging: confirmation modal with variance display (+$X over / -$X under target); actual amount scales ticker allocations proportionally
- 2026-02-19: DCA schedule allocation validation: disabled Save when ticker amounts exceed total, inline error message
- 2026-02-19: DCA schedule auto-percentage display: shows calculated % next to fixed amounts (e.g., "$600 → 60.0%")
- 2026-02-19: Global ticker search in DCA setup auto-adds new tickers to portfolio with $0 balance before saving schedule
- 2026-02-19: Persistent info banner on Investments page when discrepancies are acknowledged (amber border, holdings vs aggregates note)
- 2026-02-19: Setup flow back button on "done" step when user skips target allocations; re-enables targets on back navigation
- 2026-02-19: Reconciliation state leakage fix: holdings freeze during top-down reconciliation (updateTickerAllocations, logDCAInvestment, removeTicker skip delta sync when reconciliationTargets active)
- 2026-02-19: Accept Discrepancy escape button in reconciliation banner when balances don't match tolerance
- 2026-02-19: Reconciliation Save & Sync uses configurable reconciliationTolerance (not hardcoded 0.02)
- 2026-02-19: Settings Portfolio Breakdown: simplified view when targets disabled (no AllocationBar, just asset/amount/%)
- 2026-02-19: Terminology: "Holding Discrepancy" -> "Balance Update Needed", "Reconciliation Mode" -> "Allocate Balances", "Reconciliation Tolerance" -> "Balance Tolerance"
- 2026-02-19: Optional target allocations: toggle in Settings + "Skip Targets" in onboarding; Dashboard shows simplified Portfolio Breakdown when disabled
- 2026-02-19: User-configurable reconciliation tolerance (Exact/5/10/50/Custom) in Settings; replaces hardcoded 0.02 threshold
- 2026-02-19: Acknowledged discrepancy state per asset class: "Proceed without aligning" prevents repeated sync prompts
- 2026-02-19: Ticker deletion modal with "Delete & Sync Holdings" vs "Delete Ticker Only" options
- 2026-02-19: Paused DCA schedules: Log to Activity button greyed out and disabled when schedule is inactive
- 2026-02-19: Zero ticker bug fix: discrepancy check triggers even when no tickers exist for an asset class
- 2026-02-19: Top-down reconciliation flow: Settings holdings save triggers "Allocate Balances" option that navigates to Invest page with yellow reconciliation banner showing Target/Allocated/Remaining per asset class, real-time tracking, and "Save & Sync" when balanced
- 2026-02-19: ReconciliationTarget state in AppContext (non-persisted, in-memory only) with setReconciliationTargets/clearReconciliation
- 2026-02-19: Holdings discrepancy modal: "Proceed without aligning" and "Allocate Balances" options (half-screen bottom sheet with dark backdrop)
- 2026-02-19: Delta-based sync: ticker deletions/reductions decrease holdings by the change amount (not reset to ticker total), preserving intentional discrepancies
- 2026-02-19: updateTickerAllocations uses delta sync: changing a ticker from $5K to $3K decreases holdings by $2K
- 2026-02-19: Removed auto-sync for single-ticker asset classes; all mismatches now show the discrepancy popup consistently
- 2026-02-18: removeTicker now properly syncs asset class holdings down (zeroes holding when last ticker of type removed)
- 2026-02-18: Ticker input focus tracking prevents stale cached values after DCA operations
- 2026-02-18: Non-ticker asset classes (HISA, Cash, Term Deposits, etc.) skip ticker mismatch warnings and save freely
- 2026-02-18: Pay frequency chips wrap properly on small screens (flexWrap layout)
- 2026-02-18: Income input strips non-numeric characters for reliable parsing
- 2026-02-18: DCA log ticker matching uses symbol-first (case-insensitive) to prevent duplicates and reliably update holdings
- 2026-02-18: DCA schedule editing - edit amount, frequency, day, and ticker allocations of existing schedules
- 2026-02-18: Ticker holding edits on Invest page auto-sync to asset class holdings, Current vs Target, and net worth
- 2026-02-18: Multi-ticker discrepancy warning: Settings flags when asset class totals don't match ticker sums (>=2c)
- 2026-02-18: Reverse & Remove: deleting investment logs properly reduces ticker and asset class holding amounts
- 2026-02-18: Fixed duplicate tickers: DCA schedule and manual add now match by symbol, preventing duplicates
- 2026-02-18: Bidirectional sync: ticker allocations auto-sync to Settings holdings via SECURITY_TYPE_ASSET_CLASS_MAP
- 2026-02-18: DCA log investment now adds amounts to tickers and syncs holdings (logDCAInvestment in AppContext)
- 2026-02-18: DCA schedule ticker selector browses full ticker database (1054 tickers) with search, not just portfolio
- 2026-02-18: Settings holdings save syncs back single-ticker asset classes to invest page tickers
- 2026-02-18: Dashboard "This Month" stat renamed to "Invested" for clarity
- 2026-02-18: Settings currency picker is inline with search-to-reveal behavior (collapsed by default, opens on typing)
- 2026-02-18: Renamed app from SteadyFolio to Folio
- 2026-02-18: Tickers grouped by security type (stock, etf, crypto, bond, commodity, reit) with portfolio % per group
- 2026-02-18: DCA schedule ticker allocations - assign fixed $ or % per ticker within each schedule
- 2026-02-18: Budget fixed amounts - categories can use percentage OR fixed dollar amounts (BudgetAmountMode)
- 2026-02-18: Searchable currency picker with main currencies (AUD, USD, EUR, GBP, etc.) shown first
- 2026-02-18: Custom notification time units (minutes, hours, days, weeks) via ReminderUnit
- 2026-02-18: Asset class search shows all available classes on open, not just when typing
- 2026-02-18: Fixed ticker allocation $0 bug (string state race condition on blur)
- 2026-02-18: "DCA Investing" page renamed to "Investments"
- 2026-02-18: Multiple brokerages support - UserProfile.brokerages (string[]) with chip-based multi-select
- 2026-02-18: 50+ world currencies with unicode symbols; 9 income frequency options
- 2026-02-18: 19 new asset classes (MBS, ABS, structured products, convertible bonds, etc.)
- 2026-02-18: Default spending categories database (23 categories) with searchable browse
- 2026-02-18: Delete confirmations for DCA schedules, tickers, and investment log entries
- 2026-02-18: Dynamic asset classes - users can add from 30+ searchable options or create custom
- 2026-02-18: Searchable broker database (80+ brokers across 8 regions)
- 2026-02-18: Budget restructure - BudgetConfig with expenditure mode, discretionary/non-discretionary split
- 2026-02-18: Enhanced notifications - DCA reminders (30min-1wk), rebalance alerts (3-20%), budget alerts (70-95%)
- 2026-02-18: Rebalancing calculations with +$X/-$X dollar amounts and percentage deviation
- 2026-02-17: Initial build with onboarding, dashboard, DCA investing, budget tracking, and settings

## Architecture
- **Frontend**: Expo Router with file-based routing, 4 tab screens (Dashboard, Invest, Budget, Settings)
- **State Management**: React Context (AppContext) + AsyncStorage for local persistence
- **No backend database**: All data stored locally via AsyncStorage
- **Font**: DM Sans (Google Fonts)
- **Color Palette**: Navy/emerald/gold financial theme

## Key Files
- `lib/storage.ts` - Data models, AsyncStorage helpers, default values, currency/broker databases
- `lib/tickers.ts` - Comprehensive ticker database (1054 tickers, 22 exchanges) with search
- `lib/AppContext.tsx` - Global state context provider with migrations
- `app/onboarding.tsx` - First-time setup flow (income, brokerage, allocation)
- `app/(tabs)/index.tsx` - Dashboard with allocation ring chart
- `app/(tabs)/invest.tsx` - Investments page: tickers by security type + DCA schedules
- `app/(tabs)/budget.tsx` - Spending budget tracking with fixed/percentage modes
- `app/(tabs)/settings.tsx` - Profile, allocation, holdings, notifications management
- `components/RingChart.tsx` - SVG ring chart component
- `components/AllocationBar.tsx` - Target vs actual allocation bar

## Data Models
- **Ticker**: id, symbol, name, allocation, securityType (SecurityType), exchange?
- **SecurityType**: "stock" | "etf" | "crypto" | "bond" | "commodity" | "reit" | "other"
- **DCASchedule**: includes optional tickerAllocations (DCATickerAllocation[]) with per-ticker fixed/% splits
- **SpendingCategory**: percentage + optional fixedAmount/amountMode for fixed dollar budgets
- **NotificationSettings**: reminderValue + reminderUnit (ReminderUnit: minutes/hours/days/weeks)
- **CurrencyDef**: MAIN_CURRENCIES (12 popular) + ALL_CURRENCIES (50+) with searchCurrencies()

## Features
- Dynamic asset classes: 7 defaults + 23 searchable extras + custom creation
- Searchable broker database: 80+ brokers across 8 regions
- Tickers grouped by security type with portfolio percentage per group
- DCA schedule management with per-ticker allocation splits (fixed $ or %)
- Budget tracking: percentage or fixed dollar per category, discretionary/non-discretionary split
- Searchable currency picker with popular currencies featured
- Notification time units: minutes, hours, days, weeks
- Rebalancing calculations: +$X/-$X dollar amounts and percentage deviation
- Manual holdings entry for tracking actual vs target allocation
- Investment history log
- Onboarding flow for first-time setup

## User Preferences
- Defensive investor focus
- Simple budgeting-investment-spending strategies
- No brokerage API integration (reference tracking only)
