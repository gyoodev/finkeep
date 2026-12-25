

import { LucideIcon } from "lucide-react";

export type User = {
  name: string;
  email: string;
  imageUrl: string;
  currency: string;
  monthlySalary: number;
  riskTolerance: 'Low' | 'Medium' | 'High';
};

export type UserProfile = {
    id: string;
    name: string;
    email: string;
    phoneCountryCode?: string | null;
    phoneNumber?: string | null;
    currency: string;
    monthlySalary: number;
    riskTolerance: 'Low' | 'Medium' | 'High';
    role: 'admin' | 'user';
}

export type Transaction = {
  accountId?: string;
  recurringId?: string;
  debtId?: string;
  principal?: number;
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'Income' | 'Expense';
  category: string;
  paymentMethod: 'Credit Card' | 'Bank Transfer' | 'Cash';
  userId: string;
};

export type Budget = {
  id: string;
  category: string;
  allocated: number;
  spent: number;
  icon: LucideIcon;
  userId: string;
  isCompleted?: boolean;
};

export type FundHistory = {
    id: string;
    amount: number;
    date: string;
}

export type Investment = {
    id: string;
    userId: string;
    type: 'stock' | 'crypto' | 'metal';
    symbol: string;
    name: string;
    quantity: number;
    purchasePrice: number;
    purchaseDate: string;
};

export type Asset = {
    id: string;
    symbol: string;
    name: string;
    type: 'stock' | 'crypto' | 'metal';
    price: number;
};

export type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  adminOnly?: boolean;
};

export type FinKeepChatMessage = {
    id: string;
    text: string;
    sender: 'user' | 'bot';
    timestamp: any; // Firestore ServerTimestamp
    options?: string[];
}

export type FinKeepChat = {
  id: string;
  userId: string;
  createdAt: any; // Firestore ServerTimestamp
  messages: FinKeepChatMessage[];
};

export type ContactMessage = {
    id: string;
    name: string;
    email: string;
    message: string;
    createdAt: string;
}

export type Plan = {
    id: string;
    name: string;
    description: string;
    price: number;
    priceMonthly?: number;
    priceYearly?: number;
    interval?: 'month' | 'year';
    billingModel?: 'one-time' | 'recurring';
    promoEnabled?: boolean;
    promoPercent?: number;
    features: string[];
    isPopular: boolean;
    tier?: 'free' | 'pro' | 'ultra';
}

export type LegalContent = {
    id: string;
    title: string;
    content: string;
}

export type FaqQuestion = {
    question: string;
    answer: string;
}

export type FaqContent = {
    id: string;
    title: string;
    questions: FaqQuestion[];
}
