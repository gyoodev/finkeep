# FinKeep - Your Personal Finance Companion

See [Finance workspace setup](docs/FINANCE.md) for dashboard tools, ledger conventions, tests, AI, mobile integrations and optional billing.

FinKeep is a modern, AI-powered personal finance application designed to help you take control of your financial life. Track your income and expenses, create budgets, manage investments, and get smart financial advice from our integrated AI assistant, FinKeepBot.

## Tech Stack

This project is built with a modern, robust, and scalable tech stack:

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [ShadCN UI](https://ui.shadcn.com/)
- **AI/Generative**: [Google Genkit](https://firebase.google.com/docs/genkit)
- **Backend & Database**: [Firebase](https://firebase.google.com/) (Firestore, Firebase Auth)
- **Mobile**: [Capacitor](https://capacitorjs.com/) for iOS and Android builds.
- **State Management**: React Context API
- **Form Handling**: [React Hook Form](https://react-hook-form.com/) with [Zod](https://zod.dev/) for validation

## Core Features

- **Secure Authentication**: Email/password and Google sign-in.
- **Financial Tracking**: Real-time tracking of income and expenses.
- **Budget Management**: Create and monitor category-based budgets.
- **Investment Portfolio**: Track your stocks, cryptocurrencies, and precious metals.
- **AI Assistant**: Get personalized financial advice, budget plans, spending summaries and a redesigned chat workspace.
- **Optional plans**: Free, Pro and Ultra tiers add scenarios, planning tools and wealth analysis (PayPal checkout; billing is off by default).
- **Admin Dashboard**: A comprehensive back-office for managing users, content, plans, and application data.

## Getting Started

To get the project up and running on your local machine, follow these steps.

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
- [Android Studio](https://developer.android.com/studio) (for Android development)
- [Xcode](https://developer.apple.com/xcode/) (for iOS development, requires macOS)

### Installation & Setup

1.  **Clone the repository:**
    ```bash
    git clone <your-repository-url>
    cd <repository-name>
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Set up environment variables:**
    Create a `.env.local` file in the root of your project and add your Firebase project configuration keys. You can get these from the Firebase console.

    ```bash
    # Firebase Client SDK Configuration
    NEXT_PUBLIC_API_KEY=...
    NEXT_PUBLIC_AUTH_DOMAIN=...
    NEXT_PUBLIC_PROJECT_ID=...
    NEXT_PUBLIC_STORAGE_BUCKET=...
    NEXT_PUBLIC_MESSAGING_SENDER_ID=...
    NEXT_PUBLIC_APP_ID=...
    NEXT_PUBLIC_MEASUREMENT_ID=...

    # Server only: full service account JSON or its base64 encoding
    FIREBASE_SERVICE_ACCOUNT=...
    ```

    For checkout, set this secret in the hosting environment that runs `/api/billing`.
    Use a service account with Firestore read and write access to the app's project.
    Keep `project_id`, `client_email` and `private_key` in the JSON. Never expose it
    through `NEXT_PUBLIC_*`. On Google Cloud you can use the runtime service identity instead.

### Running the Development Server

To start the Next.js development server, run:

```bash
npm run dev
```

The application will be available at `http://localhost:9002`.

To run the Genkit flows locally for AI development, use:
```bash
npm run genkit:dev
```

---

## Mobile apps (Android & iOS)

The `android/` and `ios/` Capacitor projects are included with FinKeep branding,
permissions and release configuration. See **[docs/MOBILE.md](docs/MOBILE.md)** for
prerequisites, required `.env.mobile` values, CORS setup, signing keys and store steps.

```bash
# 1. Fill .env.mobile (copy .env.mobile.example) with your Firebase + API URL
npm run mobile:prepare   # static export + sync into android/ and ios/

npm run mobile:android   # JDK 17/21 + Android SDK 35 -> signed APK/AAB in mobile-artifacts/
npm run mobile:ios       # macOS + Xcode + IOS_TEAM_ID -> signed IPA in mobile-artifacts/ios/
```

`npm run android` / `npm run ios` remain available for running from Android Studio or
Xcode during development. The apps need a real Firebase project and deployed HTTPS API
to sign in and sync data; binaries built without those credentials only show the setup
screen. Never commit `.env.mobile`, keystores or `google-services.json`.

### Live Reload (Hot Reload) for Mobile Development

For a faster development experience, you can use live reload to see your web code changes instantly on your mobile device or emulator without needing to rebuild the native app.

1.  **Find your computer's local IP address.** On macOS, you can run `ipconfig getifaddr en0`. On Windows, use `ipconfig`.

2.  **Update `capacitor.config.ts`:**
    Change the `url` property under `server` to point to your computer's IP address and port (e.g., `http://192.168.1.100:9002`).

3.  **Run the Next.js dev server:**
    ```bash
    npm run dev
    ```

4.  **Run the app from the native IDE:**
    Open Android Studio or Xcode (using `npm run android` or `npm run ios`) and run the app. It will now load from your development server, and any changes you make to the web code will be reflected instantly.
