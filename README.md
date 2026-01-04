# FinKeep - Your Personal Finance Companion

FinKeep is a modern, AI-powered personal finance application designed to help you take control of your financial life. Track your income and expenses, create budgets, manage investments, and get smart financial advice from our integrated AI assistant, FinKeepBot.

## Tech Stack

This project is built with a modern, robust, and scalable tech stack:

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [ShadCN UI](https://ui.shadcn.com/)
- **AI/Generative**: [Google Genkit](https://firebase.google.com/docs/genkit)
- **Backend & Database**: [Firebase](https://firebase.google.com/) (Firestore, Firebase Auth)
- **State Management**: React Context API
- **Form Handling**: [React Hook Form](https://react-hook-form.com/) with [Zod](https://zod.dev/) for validation

## Core Features

- **Secure Authentication**: Email/password and Google sign-in.
- **Financial Tracking**: Real-time tracking of income and expenses.
- **Budget Management**: Create and monitor category-based budgets.
- **Investment Portfolio**: Track your stocks, cryptocurrencies, and precious metals.
- **AI Assistant**: Get personalized financial advice, budget plans, and spending summaries.
- **Admin Dashboard**: A comprehensive back-office for managing users, content, plans, and application data.

## Getting Started

To get the project up and running on your local machine, follow these steps.

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or later recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)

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

    # Firebase Admin SDK Configuration
    FIREBASE_ADMIN_TYPE=...
    FIREBASE_ADMIN_PROJECT_ID=...
    # ... and other admin config variables
    ```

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
