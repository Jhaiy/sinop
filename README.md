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

It is open source, offline and private by design. There is no login, no Wi-Fi or mobile data needed, and no deployed database or server. What you record is stored on your phone.

## Privacy

- **Stored on your phone:** the app keeps its data on the device and has no code that uploads it.
- **No account:** there is nothing to sign up for or log in to.
- **No sensitive bank details:** tracking a card takes a name you choose, a balance, the name on the card and the last 4 digits. It never asks for the full card number, expiry date, CVV, PIN, account number or online banking password. An e-wallet takes only a name and a balance.
- **Hidden amounts:** balances, income and card digits start hidden each time you open the app.

Copies of your data can leave the phone in these cases:

- **Android backup:** if your phone backs up apps to your Google account, Android may include Sinop's data. That is a feature of the phone, not of Sinop.
- **Export and backup folder:** the files are not encrypted. They go where you send or save them, so a folder synced to a cloud service will upload them.

## Features

- **Quick logging:** add income, expenses and money toward a goal, using built-in or your own categories.
- **Accounts:** track the balance of each bank card and e-wallet.
- **Automations:** repeat your pay weekly, twice a month or monthly, added by itself or after you confirm it.
- **Home dashboard:** see your balance, monthly income and expenses, goal progress, and charts of where the money goes.
- **Budgets:** set a monthly limit per category, see what is left to spend, and get a "Near limit" flag at 80%.
- **Savings goals:** pick a target and a timeframe, and see how much to save each month.
- **Milestones:** keep a logging streak, and cheer or share the progress you make.
- **Search:** look through past income and expenses.
- **Your way:** light or dark theme, 12 currency symbols (amounts are not converted), a profile photo, a first-visit tour of each page, and optional reminders (daily at 8 pm, and on paydays).
- **Export and restore:** save a copy of your data as a JSON file, or pick a backup folder that is updated as you go and can restore your data after a reinstall.

## Built with

Expo and React Native, Expo Router, AniUI components styled with Uniwind, and on-device storage through `expo-sqlite`.

## Run it

For developers. Installing the packages and connecting to the development server need a network; the installed app does not.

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

## License

MIT. See [LICENSE](LICENSE).

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): how the code is laid out
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md): plan, assumptions and progress
