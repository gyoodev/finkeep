import type { Metadata } from 'next';
import Link from 'next/link';
import { publicMetadata } from '@/lib/seo';
import { getServerAppSettings } from '@/lib/app-settings-server';
import { PublicShell } from '@/components/public-shell';
import { PublishedQuestions } from './published';

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata('/faq', await getServerAppSettings());
}

const questions = [
  ['How do I start tracking expenses?', 'Create a free account and add an account with its starting balance. Choose Expense on your dashboard, enter the amount and category, then save. You can also import transactions from a file.'],
  ['Do I need to share bank credentials?', 'No. You can enter balances and transactions yourself without connecting a bank.'],
  ['How do monthly budgets work?', 'Set a spending limit for a category in Budgets. Record expenses in that category to compare the amount spent this month with your limit.'],
  ['How do I plan for a savings goal?', 'Open Savings goals, set a target and record how much you have set aside. Money reserved for a goal stays part of your cash balance.'],
  ['What goes into a cash forecast?', 'Forecasts use scheduled items and future entries over the next 30, 60 or 90 days. They exclude unplanned spending, overdue bills and interest. Forecasts and Scenario Lab are available on Pro and Ultra.'],
  ['What do Pro and Ultra add?', 'Pro adds unlimited accounts, budgets and goals, higher AI limits, forecasts, Scenario Lab, the Goal Roadmap, Spending Deep Dive, custom dashboard layout, Portfolio X-ray, the Debt Payoff Optimizer, the Monthly AI Advisor Report and printable PDF reports. Ultra adds everything in Pro with higher AI and scan limits, advanced AI insights, priority support, custom reporting and team collaboration.'],
  ['Can I export my records?', 'Yes. In Reports, choose a reporting period and export records as a CSV or Excel file. Keep downloaded financial records private.'],
];
export default function FAQ() {
  return (
    <PublicShell>
      <h1 className="!text-4xl mb-6">Frequently asked questions</h1>
      <section className="panel divide-y">
        {questions.map(([question, answer]) => (
          <details key={question} className="pt-4 first:pt-0">
            <summary className="font-semibold cursor-pointer">{question}</summary>
            <p className="hint pt-3">{answer}</p>
          </details>
        ))}
      </section>
      <PublishedQuestions />
      <div className="flex flex-wrap gap-6 py-7 text-primary font-medium">
        <Link href="/pricing">Explore plans and pricing →</Link>
        <Link href="/#contact">Contact support →</Link>
      </div>
    </PublicShell>
  );
}
