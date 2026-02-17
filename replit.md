# SteadyFolio - DCA Investment Tracker

## Overview
SteadyFolio is a mobile app for defensive investors to manage dollar-cost averaging (DCA) investment strategies, track target capital allocations across asset classes, and maintain spending budgets. Built with Expo/React Native.

## Recent Changes
- 2026-02-17: Ticker allocation changed from percentages to dollar amounts (smooth decimal input with string state, onBlur save); budget categories made optional (save allowed <=100%); frequency labels added to budget overview; "Update Holdings" renamed to "Holdings"; expense category deletion fixed (functional updater); Bank Account migration added for existing users; dashboard ticker chips show dollar amounts; DCA schedule modal keyboard handling improved
- 2026-02-17: Expanded ticker database to 1054 tickers across 22 global exchanges (NYSE, NASDAQ, ASX, TSX, LSE, HKEX, JPX, Euronext, XETRA, SGX, NZX, BSE, KRX, TWSE, SSE, B3, JSE, SIX, OMX, ETFs, Crypto) with exchange picker in add-ticker modal; fixed holdings input for smooth decimal entry (string state, decimal-pad keyboard, auto-clear zeros)
- 2026-02-17: Added Bank Account asset class (7 total), expanded ticker list to 68 (ASX, TSX, LSE), notification settings, customizable budget categories, dashboard instruction card, improved search UX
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
- Target capital allocation across 7 asset classes (Bank Account, HISA, Bonds, Stocks, Crypto, Real Estate, Commodities)
- DCA schedule management with ticker selection and allocation splits
- Spending budget tracker with category breakdowns
- Manual holdings entry for tracking actual vs target allocation
- Investment history log
- Onboarding flow for first-time setup

## User Preferences
- Defensive investor focus
- Simple budgeting-investment-spending strategies
- No brokerage API integration (reference tracking only)
