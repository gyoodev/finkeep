
# FinKeep - Architecture and Project Structure

This document provides a detailed overview of the FinKeep application's architecture, folder structure, and core concepts. It is intended to be a guide for developers working on the project.

## 1. Core Philosophy

The application is built with a modern tech stack, prioritizing developer experience, scalability, and performance. The core principles are:

- **Server-Centric:** Utilizes Next.js App Router with React Server Components (RSCs) by default to minimize client-side JavaScript and improve initial load times.
- **Component-Based:** The UI is built with reusable, isolated React components.
- **Type-Safe:** TypeScript is used throughout the project to ensure code quality and reduce runtime errors.
- **Real-time Data:** Firebase (Firestore) is used as the backend, with real-time data synchronization to the client.
- **AI-Powered:** Google's Genkit is integrated to provide intelligent features and assistance.
- **Hybrid Mobile:** Capacitor is used to wrap the web application into native iOS and Android containers, allowing it to be published on the App Store and Google Play.

---

## 2. Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [ShadCN UI](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/guide/packages/lucide-react)
- **AI/Generative**: [Google Genkit](https://firebase.google.com/docs/genkit)
- **Backend & Database**: [Firebase](https://firebase.google.com/) (Firestore, Firebase Auth)
- **State Management**: React Context API (`src/context`)
- **Form Handling**: [React Hook Form](https://react-hook-form.com/) with [Zod](https://zod.dev/) for validation
- **Mobile Wrapper**: [Capacitor](https://capacitorjs.com/)

---

## 3. Folder Structure

Here is a breakdown of the main directories and their purpose:

```
finkeep/
├── android/              # (Generated) Native Android project
├── ios/                  # (Generated) Native iOS project
├── public/               # Static assets (images, fonts, etc.)
├── src/
│   ├── ai/               # Genkit AI Flows and configuration
│   │   ├── flows/        # Individual AI flows (e.g., budget planning)
│   │   └── genkit.ts     # Genkit initialization
│   ├── app/              # Next.js App Router (all pages and layouts)
│   │   ├── (auth)/       # Route group for authentication pages (login, signup)
│   │   ├── admin/        # Admin-only dashboard pages
│   │   ├── dashboard/    # Main user dashboard pages
│   │   ├── actions.ts    # Server Actions for form submissions
│   │   ├── layout.tsx    # Root layout for the entire app
│   │   └── page.tsx      # Landing page
│   ├── components/       # Reusable React components
│   │   ├── ui/           # Unstyled components from ShadCN UI
│   │   └── ...           # Custom application components (e.g., Logo, UserNav)
│   ├── context/          # Global React Context providers
│   │   ├── data-context.tsx      # Provides user data (profile, transactions)
│   │   └── asset-price-context.tsx # Provides real-time asset prices
│   ├── firebase/         # Firebase setup and hooks
│   │   ├── client-provider.tsx   # Ensures Firebase initializes only on the client
│   │   ├── config.ts     # Firebase project configuration keys
│   │   ├── provider.tsx  # Core Firebase context and hooks (useAuth, useFirestore)
│   │   └── ...           # Other Firebase-related modules
│   ├── hooks/            # Custom React hooks
│   │   ├── use-admin.ts  # Hook to check if the current user is an admin
│   │   └── use-user-data.ts # Fetches all data for the logged-in user
│   └── lib/              # Libraries, helpers, and constants
│       ├── data.ts       # Static data (e.g., category icons)
│       ├── types.ts      # TypeScript type definitions for the app
│       └── utils.ts      # Utility functions (e.g., `cn` for Tailwind)
├── docs/                 # Project documentation
│   ├── backend.json      # Schema definitions for Firestore and entities
│   └── ARCHITECTURE.md   # This file
├── capacitor.config.ts   # Capacitor main configuration file
├── next.config.js        # Next.js configuration
├── package.json          # Project dependencies and scripts
└── tsconfig.json         # TypeScript configuration
```

---

## 4. Core Concepts

### Data Flow & State Management

- **Global State**: The primary global state is managed via React Context, located in `src/context`.
  - `DataProvider`: Fetches and provides all data for the logged-in user (profile, transactions, budgets, etc.) using the `use-user-data` hook. This data is available to all components within the dashboard.
  - `AssetPriceProvider`: Fetches and simulates real-time price updates for investment assets.
- **Server State**: Most data is fetched directly from Firestore. Client-side caching and real-time updates are handled by the `useLiveDoc` and `useLiveCollection` hooks.
- **Local State**: Component-level state is managed with `useState` and `useReducer`.

### Authentication

- Authentication is handled by **Firebase Authentication**.
- The main authentication logic resides in `src/(auth)/login/page.tsx` and `src/(auth)/signup/page.tsx`.
- The `useUser()` hook from `src/firebase/provider.tsx` provides the current user's authentication state throughout the app.
- A user's role (`user` or `admin`) is stored in their Firestore `UserProfile` document and is used to control access to the admin panel via the `useAdmin` hook.

### AI Integration (Genkit)

- All AI functionality is managed through Google's Genkit framework.
- The main configuration is in `src/ai/genkit.ts`.
- **Flows**: Each distinct AI capability (e.g., "summarize spending", "suggest investments") is defined as a "flow" in `src/ai/flows/`.
- **Server-Side Execution**: Genkit flows are executed on the server, invoked by Server Actions or client-side requests.

### Mobile Application (Capacitor)

- The project uses **Capacitor** to create native mobile apps from the web codebase.
- The `capacitor.config.ts` file defines the mobile app's settings.
- The `next.config.js` is configured with `output: 'export'` to generate a static HTML/CSS/JS site.
- The workflow is:
  1. `npm run build:mobile` - Builds the static Next.js site into the `/out` directory.
  2. `npm run sync:mobile` - Copies the web build into the native `android/` and `ios/` projects.
  3. `npx cap run android` / `npx cap run ios` - Opens the native project in Android Studio or Xcode to be run on an emulator or physical device.
