import type { Metadata } from 'next';

export const origin = new URL(process.env.SITE_URL || 'https://finkeep.app').origin;
export const pages = {
  '/': {
    title: 'FinKeep – Personal Finance Tracker & Budget Planner',
    description: 'Track expenses, plan monthly budgets and save for your goals with FinKeep. Explore cash flow forecasts, receipt scanning and free interactive budgeting tools.',
  },
  '/pricing': {
    title: 'FinKeep Pricing – Budgeting Tools & Plan Features',
    description: 'See what’s included in FinKeep, from expense tracking and savings goals to cash forecasts, AI receipt scanning and financial reports.',
  },
  '/faq': {
    title: 'FinKeep FAQ – Accounts, Budgets & Expense Tracking',
    description: 'Learn how to get started with FinKeep, record expenses, plan a budget, track savings goals and export your financial records.',
  },
};

export function publicMetadata(path: keyof typeof pages): Metadata {
  const {title,description}=pages[path];
  const url=new URL(path,origin).href;
  const image={url:`${origin}/social.png`,width:1200,height:630,alt:'FinKeep — Personal finance and budget planner'};
  return {
    title,description,alternates:{canonical:url},
    robots:{index:true,follow:true,googleBot:{'max-image-preview':'large'}},
    openGraph:{title,description,url,type:'website',siteName:'FinKeep',locale:'en_US',images:[image]},
    twitter:{card:'summary_large_image',title,description,images:[image]},
  };
}
