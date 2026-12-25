# FinKeep workspace

## Running and testing

Use Node 22 LTS, `npm ci`, then `npm run dev`. Configure Firebase client variables from the README and deploy `firestore.rules` to a test project first. Enable Google or email sign-in. `npm test` covers ledger calculations. `npm run typecheck` and `npm run build` check the Next.js application.

The web build runs server routes. Use Application Default Credentials on App Hosting, or supply the Firebase Admin service-account environment variables in `src/app/firebase-admin.ts`. The admin app must belong to the same Firebase project as the browser client. Keep credentials and `GEMINI_API_KEY` on the server. Confirm the configured Gemini model is enabled before testing. The assistant sends financial context and up to 100 selected-period transactions. Receipt extraction sends the chosen image and text only after review is requested. Voice processing depends on browser speech recognition. Confirming a draft is the only step that saves it.

## Ledger conventions

- `users/{uid}/planner` holds one document per account, transfer, schedule, goal, debt, split, symbol or snapshot. Older transactions lacking `accountId` appear under Unassigned. Amounts are positive, with an explicit Income or Expense type. New dates are local calendar dates; older ISO timestamps use local time.
- Enter opening balances before all recorded activity. Transactions and transfers are in profile currency. An account's manually entered rate converts its opening balance to base currency; changing it revalues the opening balance. This is a planning tool, without historical exchange-rate accounting.
- Transfers have no impact on total cash. Goals reserve existing cash. Splits track settlements separately. Investment holdings are valued at purchase cost, with no automatic cash leg. Exclude invested funds from opening cash. Debt installments reduce cash by the full payment and outstanding debt by principal only. Enter interest manually. Avoid recording the same liability twice.
- Schedules generate expected entries. Confirming an occurrence uses a stable transaction ID to suppress that occurrence. Past unpaid bills can be recorded through Calendar. Forecasts include scheduled and future transactions. Use the schedule's Record action to avoid duplicate projections. Net worth history uses explicit snapshots. The monthly score is an estimate; see Net worth for its inputs.
- Active budgets derive spending from dated transactions. Old manual funding remains in budget history. The `spent` field is retained for compatibility with older clients; it is not the selected-month total.
- CSV: `date,description,amount,category` with optional `currency`. Use ISO dates and negative expenses. Import up to 350 lines, 1 MB per file. Identical date, description and signed amount matches are skipped; review before confirming. Exports contain transaction data, not a backup of all account metadata. Use the browser print dialog for PDF.
- Layout and theme preferences are local. Privacy mode obscures displayed dashboard amounts; it is not an access control. Firestore queues pending writes in memory while offline by default. Settings can opt a trusted device into persistent IndexedDB caching on restart; clear browser site data after syncing to erase that cache. Weekly AI summaries are opt-in and run when the dashboard is opened.

## Administration

Deploy the updated `firestore.rules` before using `/admin`. Provision the first administrator by assigning `role: "admin"` to a trusted existing profile with the Firebase console. The admin panel verifies the current role online. Profile changes cannot grant access to the caller. Only grant the role to people authorized to see all financial records. Avoid enabling persistent offline caching on shared admin devices.

- Overview uses server aggregates. Missing counts appear as dashes. The Sessions list shows last recorded dashboard activity per user, not active login tokens.
- Lists initially subscribe to 100 records. Search, filters, sorting and CSV export apply to loaded rows. Load more to expand the selection. In Users, use **Exact email / ID** to query across profiles, or open a profile from a financial record. Role changes require confirmation. Account deletion through Firebase Auth and recursive cleanup are outside this panel.
- Inbox treats legacy messages without a status as New. Select up to 200 messages for a status change. Reply opens the device's email application.
- Asset prices are shared numeric reference values. There is no conversion between portfolio currencies. Verify units before publishing. Changing the public plan descriptions does not change PayPal prices. **Refresh live prices** in `/admin/assets` calls the admin-only `POST /api/admin/assets/refresh` route, which quotes stocks and metals through Yahoo Finance and crypto through CoinGecko (falling back to Yahoo), updates each `assets/{id}` price and `updatedAt`, and logs an `adminEvents` entry per updated asset. Per-symbol failures are returned without discarding successful quotes.
- App-wide settings live in `settings/app`, edited from `/admin/settings`. The admin page controls billing checkout, site tool availability, app name, description, support email, and per-page SEO metadata. Firestore rules allow public reads of `settings/app` and admin-only writes. Billing checkout disabled from settings still enforces Free, Pro and Ultra plan limits and tool access from each account's stored subscription; only checkout and billing management routes are disabled.
- Use **Plans → Add default plans** in `/admin/plans` or run `npm run seed:plans` with Firebase Admin credentials to create or update the Free, Pro and Ultra `plans` documents. The command is idempotent and seeds the built-in descriptions, monthly/yearly prices, access period, promotion defaults and features.
- Edit a plan in `/admin/plans` to manage its **subscription access period** (Monthly = 1 month, Yearly = 12 months), separate **monthly and yearly prices**, and an optional **price promotion** (on/off switch plus percentage). Saving updates `priceMonthly`, `priceYearly`, `interval`, `promoEnabled`, `promoPercent` and keeps legacy `price` set to the active period's list price. Public pricing cards show the active period price and any promotional discount; new checkout/expiry calculations read the saved plan's period through `src/lib/plan-config-server.ts`. PayPal still controls the actual charged amount.
- Each panel mutation writes an `adminEvents` entry with the actor, target path, action and server timestamp in the same commit. This log covers panel actions. Direct console, SDK, and billing webhook changes are outside its scope.

## Optional billing

Billing checkout defaults to off: while `NEXT_PUBLIC_BILLING` is not `true` and `settings/app` has no saved `billingEnabled` value, plan limits and tool access are still enforced from each account’s `subscriptions/{uid}` record (accounts without a paid plan get Free), and checkout is disabled. Toggle billing on or off at runtime from `/admin/settings`; disabling it there keeps plan and tool gating active from stored subscriptions while checkout and management routes return not configured. Set `NEXT_PUBLIC_BILLING=true` and `SITE_URL` (HTTPS web origin) after configuring PayPal checkout below. Keep Firestore `plans` documents named Free, Pro and Ultra (or set their `tier`) in sync with the checkout prices; without documents the built-in catalog is used. `npm run seed:plans` or **Add default plans** in `/admin/plans` saves the built-in plan cards to Firestore. Verify sign-in, plan purchase, one-time access expiry, plan management and the daily expiry cron in sandbox before launch.

**PayPal:** Create PayPal plans (configured for a single billing cycle so each purchase is one-time) and configure `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` (`sandbox` or `live`), `PAYPAL_PRO_PLAN_ID`, `PAYPAL_ULTRA_PLAN_ID`, and `PAYPAL_WEBHOOK_ID` on the server. Set `NEXT_PUBLIC_PAYPAL_ENV=live` as well when using live so the client admin panel links to the live PayPal management page. Set `NEXT_PUBLIC_BILLING=true` before building to offer PayPal checkout (`NEXT_PUBLIC_*` flags are applied at build time). Configure the PayPal webhook URL as `/api/paypal/webhook` for `BILLING.SUBSCRIPTION.ACTIVATED`, `BILLING.SUBSCRIPTION.RE-ACTIVATED`, `BILLING.SUBSCRIPTION.UPDATED`, `BILLING.SUBSCRIPTION.SUSPENDED`, `BILLING.SUBSCRIPTION.CANCELLED`, `BILLING.SUBSCRIPTION.EXPIRED`, and `PAYMENT.SALE.COMPLETED`. `/api/paypal/return` handles the approval redirect and activates the subscription after checking its status with PayPal, setting `expiresAt` from the plan term (Pro 1 month, Ultra 12 months). Optional `PAYPAL_API_BASE` overrides the REST base URL for testing.

Plans and limits (list prices shown in the app; PayPal controls the actual charge):

- **Free**: 3 accounts, 5 monthly budgets, 2 savings goals, 15 AI requests and 3 receipt scans per month, transaction tracking, calendar, bills and CSV/Excel exports.
- **Pro** (default $14.99 one-time monthly access; optional yearly price): unlimited accounts, budgets and goals; 1,000 AI requests and 100 scans per month; Portfolio X-ray; Debt Payoff Optimizer (avalanche vs snowball); Monthly AI Advisor Report; printable PDF reports.
- **Ultra** (default $24.99 one-time yearly access; optional monthly price): everything in Pro; 5,000 AI assistant messages and 500 receipt scans per month; Advanced AI predictive insights; Priority email support; Custom financial reporting; Team collaboration and shared dashboards.

PayPal returns and verified webhooks write `subscriptions/{uid}` with `plan` and `tier` (`pro`, `ultra`, or `free` when inactive), a derived `pro` flag for compatibility, `provider: "paypal"`, `billingModel`, `interval` (from the saved plan period), `promoPercent` when a promotion is active, `expiresAt`, map subscriptions in `paypalSubscriptions/{subscriptionId}`, and store completed sales in `payments/{saleId}`. Clients have no write permission for these collections. `/api/genkit` treats an expired `expiresAt` as Free, enforces monthly AI and scan limits by tier, requires Pro for the `advisorReport` flow, and passes the resolved tier to the assistant prompt. Client-side plan controls and account/budget/goal limits on planning tools are interface gates; a client with direct Firestore access can bypass them. Add server-enforced quotas before relying on them for revenue. Existing paid subscribers are sent to PayPal's automatic payments page to manage their subscription instead of opening a second one. Validate store purchase policies before enabling billing in native apps.

Plan documents edited from `/admin/plans` control the public pricing display and the access period used for new one-time subscriptions:

- `priceMonthly` / `priceYearly`: separate USD list prices for each period.
- `interval`: `'month'` or `'year'`; the active period shown on the pricing card and used to derive `expiresAt` (1 or 12 months).
- `promoEnabled` / `promoPercent`: optional percentage discount shown on the pricing card for the active period. Turning the switch off clears the displayed discount; PayPal confirms the final charge.
- `price`: kept in sync with the active period's list price for older clients and list ordering.
- `billingModel`: `'one-time'` (the current PayPal checkout model).

## One-Time Payments

FinKeep now supports one-time payments for the Pro and Ultra plans. When enabled (`NEXT_PUBLIC_BILLING=true`):

- **Pro plan**: One-time payment for 1-month access ($14.99)
- **Ultra plan**: One-time payment for 12-month access ($24.99)

**How it works:**
1. User clicks "Subscribe" on the pricing page for a one-time plan
2. PayPal checkout opens with a single payment (not a recurring subscription)
3. After PayPal approval, the subscription is activated in FinKeep
4. The subscription is automatically active for the selected period (1 month or 12 months)
5. A daily cron job (`POST /api/reminders` with `REMINDER_SECRET`) checks for expired subscriptions and marks them as `expired`
6. Users receive a FinKeep notification when their subscription expires

**Configuration:**
- Set `NEXT_PUBLIC_BILLING=true` and configure PayPal credentials
- Plans default to `billingModel: 'one-time'` with an editable `interval` (`month` = 1 month, `year` = 12 months), separate monthly/yearly prices and optional promotion percentage in `/admin/plans`
- The cron job uses `SUBSCRIPTION_SWEEP_DAYS` environment variable (default 30) for legacy subscriptions without an `expiresAt` field; one-time plans always expire from `expiresAt`.
- A `subscriptions/{uid}` record whose `expiresAt` has passed is treated as Free immediately, even before the daily cron runs.
- Webhook `/api/paypal/webhook` must be configured for subscription events

**Plan document fields:**
- `billingModel`: `'one-time'` (for one-time plans)
- `interval`: `'month'` or `'year'` (the active access period managed in `/admin/plans`)
- `priceMonthly` / `priceYearly`: monthly and yearly list prices
- `promoEnabled` / `promoPercent`: promotion switch and percentage
- `expiresAt`: ISO date string when the subscription expires (set automatically from the saved plan period)

## Mobile

See [Mobile apps](MOBILE.md) for the full Android/iOS configuration and release guide.

Use `npm run mobile:prepare` to validate `.env.mobile`, generate the static `out` export and sync Capacitor. Set `NEXT_PUBLIC_API_ORIGIN` to the hosted HTTPS API origin when building the client. On the server allow both native WebView origins with `MOBILE_ORIGINS=https://localhost,capacitor://localhost` (the older singular `MOBILE_ORIGIN` is still accepted). Never include a service account in the client. `npm run mobile:android` builds a signed release APK/AAB (JDK 17 + Android SDK 34 required); `npm run mobile:ios` archives/exports an IPA on macOS with Xcode and `IOS_TEAM_ID`. Native builds use email/password auth (Google popup is web-only) and validate that an HTTPS API origin is configured. Add `NSFaceIDUsageDescription` on iOS (already present), verify biometric permissions on Android, and test background/resume, sign-out and disabled biometric enrollment on real devices. The lock protects the interface; it does not encrypt local data.

Settings offers local bill reminders and foreground browser notifications. Optional Android FCM: install the project's `google-services.json` in the Android app, enable `NEXT_PUBLIC_ANDROID_PUSH=true` for the native build, set a private `REMINDER_SECRET` on the server, and configure a daily authenticated `POST /api/reminders` with `Authorization: Bearer <secret>`. The job uses server time and one token per user. It scans enabled accounts, so partition the job before scaling. Test with one device first. iOS uses local notifications. Notification text omits financial details.
