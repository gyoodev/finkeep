import type { User, Transaction, Budget } from '@/lib/types';
import { Landmark, UtensilsCrossed, Car, Home, Film, Shirt, Dices, TrendingUp, TrendingDown } from 'lucide-react';

export const user: User = {
  name: 'Sofia Davis',
  email: 'sofia.davis@example.com',
  imageUrl: 'https://picsum.photos/seed/1/100/100',
  currency: 'USD',
  monthlySalary: 5000,
  financialGoals: 'Save for a down payment on a house and build an emergency fund.',
  riskTolerance: 'Medium',
};

export const transactions: Transaction[] = [
  { id: '1', date: '2024-07-28', description: 'Monthly Salary', amount: 5000, type: 'Income', category: 'Salary', paymentMethod: 'Bank Transfer' },
  { id: '2', date: '2024-07-27', description: 'Groceries', amount: 150.75, type: 'Expense', category: 'Food', paymentMethod: 'Credit Card' },
  { id: '3', date: '2024-07-26', description: 'Netflix Subscription', amount: 15.99, type: 'Expense', category: 'Entertainment', paymentMethod: 'Credit Card' },
  { id: '4', date: '2024-07-25', description: 'Gasoline', amount: 45.50, type: 'Expense', category: 'Transport', paymentMethod: 'Credit Card' },
  { id: '5', date: '2024-07-24', description: 'Dinner with friends', amount: 80.00, type: 'Expense', category: 'Food', paymentMethod: 'Credit Card' },
  { id: '6', date: '2024-07-23', description: 'New T-shirt', amount: 25.00, type: 'Expense', category: 'Shopping', paymentMethod: 'Cash' },
  { id: '7', date: '2024-07-22', description: 'Freelance Project', amount: 750, type: 'Income', category: 'Freelance', paymentMethod: 'Bank Transfer' },
  { id: '8', date: '2024-07-21', description: 'Rent', amount: 1200, type: 'Expense', category: 'Housing', paymentMethod: 'Bank Transfer' },
  { id: '9', date: '2024-07-20', description: 'Movie Tickets', amount: 30.00, type: 'Expense', category: 'Entertainment', paymentMethod: 'Credit Card' },
  { id: '10', date: '2024-07-19', description: 'Stock Dividends', amount: 120, type: 'Income', category: 'Investments', paymentMethod: 'Bank Transfer' },
];

export const budgetItems: Budget[] = [
  { id: '1', category: 'Food', allocated: 500, spent: 230.75, icon: UtensilsCrossed },
  { id: '2', category: 'Transport', allocated: 150, spent: 45.50, icon: Car },
  { id: '3', category: 'Housing', allocated: 1200, spent: 1200, icon: Home },
  { id: '4', category: 'Entertainment', allocated: 150, spent: 45.99, icon: Film },
  { id: '5', category: 'Shopping', allocated: 200, spent: 25.00, icon: Shirt },
  { id: '6', category: 'Savings', allocated: 1000, spent: 0, icon: Landmark },
];

export const categoryIcons = {
  Food: UtensilsCrossed,
  Transport: Car,
  Housing: Home,
  Entertainment: Film,
  Shopping: Shirt,
  Savings: Landmark,
  Other: Dices,
  Salary: TrendingUp,
  Freelance: TrendingUp,
  Investments: TrendingUp,
  Default: TrendingDown
}

export const getCategoryIcon = (category: string) => {
  return categoryIcons[category as keyof typeof categoryIcons] || categoryIcons.Default;
}

export const MOCK_USER: User = {
  name: 'Sofia Davis',
  email: 'sofia.davis@example.com',
  imageUrl: 'https://picsum.photos/seed/1/100/100',
  currency: 'USD',
  monthlySalary: 5000,
  financialGoals: 'Save for a down payment on a house and build an emergency fund.',
  riskTolerance: 'Medium',
};
