
import type { User, Transaction, Budget } from '@/lib/types';
import { Landmark, UtensilsCrossed, Car, Home, Film, Shirt, Dices, TrendingUp, TrendingDown } from 'lucide-react';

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
