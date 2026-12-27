<p align="center">
  <img src="assets/images/icon.png" alt="Sinop logo: a coin marked S dropping into a jar" width="128">
</p>

<h1 align="center">Sinop</h1>

<p align="center">
  <strong>May sinop, may ipon.</strong><br>
  Spend wisely, and savings follow.
</p>

## Overview

Sinop is a personal finance tracker for Android. It helps you spend with care: record what comes in and goes out, save toward your goals, and celebrate progress along the way.

It is private by design. Your data stays on your phone, with no account to create and no server to send it to.

## Features

- **Quick logging:** add income, expenses and money toward a goal, using built-in or your own categories.
- **Home dashboard:** see your balance, monthly income and expenses, goal progress, and charts of where the money goes.
- **Budgets:** set a monthly limit per category, see what is left to spend, and get a "Near limit" flag at 80%.
- **Savings goals:** pick a target and a timeframe, and see how much to save each month.
- **Milestones:** keep a logging streak, and cheer or share the progress you make.
- **Search:** look through past income and expenses.
- **Your way:** light or dark theme, 12 currency symbols (amounts are not converted), a profile photo, and an optional daily reminder at 8 pm.
- **Export:** save a copy of your data as a JSON file.

## Built with

Expo and React Native, Expo Router, AniUI components styled with Uniwind, and on-device storage through `expo-sqlite`.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go on an Android phone.

## Check it

```bash
npm test
npx @expo/agent-cli typecheck
npx @expo/agent-cli lint
```

## Mock data

Set `USE_MOCK_DATA` to `true` in `src/lib/overrides.ts` to fill a fresh install with sample records. It works in development builds only.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): how the code is laid out
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md): plan, assumptions and progress
