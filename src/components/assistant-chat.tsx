'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bot,
  Crown,
  Lightbulb,
  LineChart,
  Loader2,
  Lock,
  PieChart,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { format, isValid, parseISO } from 'date-fns';
import { useFirebase } from '@/firebase';
import { useWorkspace } from '@/app/dashboard/workspace';
import { authenticatedFetch } from '@/lib/api';
import { buildAdvisorReportInput, formatAdvisorReport } from '@/lib/advisor';
import type { FinkeepBotInput, FinkeepBotOutput } from '@/ai/flows/finkeep-bot-flow';
import type { AdvisorReportOutput } from '@/ai/flows/advisor-report';
import type { FinKeepChat } from '@/lib/types';
import { planAtLeast, planName, type PlanTier } from '@/lib/plans';
import { cn } from '@/lib/utils';

type ChatMessage = {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp?: unknown;
  options?: string[];
  cta?: { label: string; href: string };
  kind?: 'normal' | 'error' | 'upsell';
};

type Suggestion = {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  prompt?: string;
  action?: 'advisorReport';
  minPlan?: PlanTier;
};

const SUGGESTIONS: Record<string, Suggestion> = {
  summarize: {
    id: 'summarize',
    label: 'Summarize spending',
    hint: 'Top categories and one thing to improve',
    icon: PieChart,
    prompt: 'Summarize my spending this month and point out one thing I can improve.',
  },
  budget: {
    id: 'budget',
    label: 'Create a budget plan',
    hint: 'Personalized to income and goals',
    icon: Wallet,
    prompt: 'Help me create a practical budget plan for this month based on my income, expenses and goals.',
  },
  investments: {
    id: 'investments',
    label: 'Review investments',
    hint: 'Ideas based on my risk profile',
    icon: LineChart,
    prompt: 'Review my investing approach and suggest next steps based on my risk tolerance and goals.',
  },
  goals: {
    id: 'goals',
    label: 'Plan savings goals',
    hint: 'How much to set aside each month',
    icon: Target,
    prompt: 'Review my savings goals and suggest how much I should set aside each month to stay on track.',
    minPlan: 'plus',
  },
  scenario: {
    id: 'scenario',
    label: 'Stress-test a purchase',
    hint: 'Check a big expense against cash flow',
    icon: TrendingUp,
    prompt: 'Help me stress-test a large purchase against my 30, 60 and 90 day cash flow.',
    minPlan: 'plus',
  },
  advisor: {
    id: 'advisor',
    label: 'Monthly advisor report',
    hint: 'AI briefing with wins, risks and actions',
    icon: Sparkles,
    action: 'advisorReport',
    minPlan: 'pro',
  },
};

function suggestionsFor(plan: PlanTier): Suggestion[] {
  const ids =
    plan === 'free'
      ? ['summarize', 'budget', 'investments', 'advisor']
      : plan === 'plus'
        ? ['goals', 'scenario', 'summarize', 'advisor']
        : ['advisor', 'goals', 'scenario', 'summarize'];
  return ids.map((id) => SUGGESTIONS[id]);
}

class ChatRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ChatRequestError';
  }
}

async function callFlow<T>(flow: string, input: unknown): Promise<T> {
  const response = await authenticatedFetch('/api/genkit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ flow, input }),
  });
  if (!response.ok) {
    let message = `Request failed (${response.status}). Please try again.`;
    if (response.status === 401) message = 'Please sign in again to continue.';
    try {
      const data = await response.json();
      if (typeof data?.error === 'string' && data.error.trim()) message = data.error;
    } catch {
      /* Keep the HTTP status fallback. */
    }
    throw new ChatRequestError(message, response.status);
  }
  return response.json();
}

function messageTime(value: unknown) {
  if (!value) return '';
  const date =
    typeof value === 'object' && value && 'toDate' in value && typeof value.toDate === 'function'
      ? value.toDate()
      : new Date(value as string | number | Date);
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function monthLabel(month: string) {
  const parsed = parseISO(month + '-01');
  return isValid(parsed) ? format(parsed, 'MMMM yyyy') : month;
}

export function AssistantChat({
  variant = 'page',
  onClose,
  className,
}: {
  variant?: 'page' | 'floating';
  onClose?: () => void;
  className?: string;
}) {
  const { f, data, month, plan, can, billing, uid } = useWorkspace();
  const { firestore } = useFirebase();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const firstName = data.userProfile?.name?.split(' ')[0]?.trim() || 'there';
  const initial = (data.userProfile?.name || 'You').slice(0, 1).toUpperCase();
  const suggestions = useMemo(() => suggestionsFor(plan), [plan]);
  const period = useMemo(() => monthLabel(month), [month]);
  const disabled = thinking || loadingHistory || !data.userProfile;

  const loadChatHistory = useCallback(async () => {
    if (!uid || !firestore) {
      setLoadingHistory(false);
      return;
    }
    setLoadingHistory(true);
    try {
      const chatsRef = collection(firestore, `users/${uid}/finkeepChats`);
      const latestQuery = query(chatsRef, orderBy('createdAt', 'desc'), limit(1));
      const snapshot = await getDocs(latestQuery);
      if (snapshot.empty) {
        setMessages([]);
        setChatId(null);
        return;
      }
      const latest = snapshot.docs[0];
      const chat = latest.data() as FinKeepChat;
      const createdAt =
        chat.createdAt && typeof chat.createdAt.toDate === 'function'
          ? chat.createdAt.toDate()
          : null;
      const oneDay = 24 * 60 * 60 * 1000;
      if (!createdAt || Date.now() - createdAt.getTime() < oneDay) {
        setMessages(
          Array.isArray(chat.messages)
            ? chat.messages.map((message) => ({ ...message }) as ChatMessage)
            : [],
        );
        setChatId(latest.id);
      } else {
        setMessages([]);
        setChatId(null);
      }
    } catch (error) {
      console.error('Error loading chat history:', error);
      setMessages([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [uid, firestore]);

  useEffect(() => {
    void loadChatHistory();
  }, [loadChatHistory]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, thinking, loadingHistory]);

  const resizeInput = () => {
    const element = inputRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = Math.min(element.scrollHeight, 128) + 'px';
  };

  async function persist(next: ChatMessage[], currentId: string | null) {
    if (!uid || !firestore) return currentId;
    try {
      if (!currentId) {
        const created = await addDoc(collection(firestore, `users/${uid}/finkeepChats`), {
          userId: uid,
          createdAt: serverTimestamp(),
          messages: next,
        });
        setChatId(created.id);
        return created.id;
      }
      await updateDoc(doc(firestore, `users/${uid}/finkeepChats`, currentId), { messages: next });
      return currentId;
    } catch (error) {
      console.error('Unable to save chat history:', error);
      return currentId;
    }
  }

  function appendMessage(message: ChatMessage, nextId: string | null) {
    const next = [...messages, message];
    setMessages(next);
    void persist(next, nextId);
  }

  function showUpsell(feature: string, required: PlanTier) {
    if (!billing) return;
    const message: ChatMessage = {
      id: Date.now().toString(),
      sender: 'bot',
      kind: 'upsell',
      text: `${feature} is available on FinKeep ${planName(required)}. Upgrade to unlock it together with the rest of the ${planName(required)} toolkit.`,
      cta: { label: `Explore ${planName(required)}`, href: '/dashboard/pricing' },
      timestamp: new Date().toISOString(),
    };
    appendMessage(message, chatId);
  }

  function failureMessage(error: unknown, fallback: string): ChatMessage {
    const detail = error instanceof Error && error.message ? error.message : '';
    const status = error instanceof ChatRequestError ? error.status : 0;
    const planError = billing && (status === 403 || status === 429);
    return {
      id: (Date.now() + 1).toString(),
      text:
        detail && detail !== 'Failed to fetch'
          ? detail
          : detail === 'Failed to fetch'
            ? "I couldn't reach the assistant. Check your connection and try again."
            : fallback,
      sender: 'bot',
      kind: planError ? 'upsell' : 'error',
      cta: planError ? { label: 'View plans', href: '/dashboard/pricing' } : undefined,
      timestamp: new Date().toISOString(),
    };
  }

  async function sendMessage(raw: string) {
    const text = raw.trim();
    if (!text || thinking || !data.userProfile) return;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      text,
      sender: 'user',
      timestamp: new Date().toISOString(),
    };
    const afterUser = [...messages, userMessage];
    setMessages(afterUser);
    setThinking(true);

    let currentChatId = await persist(afterUser, chatId);
    try {
      const botInput: FinkeepBotInput = {
        message: `${text}\nVerified figures (${month}): ${JSON.stringify(f.stats)}. Scheduled cash forecasts (30/60/90 days): ${[30, 60, 90].map(f.forecast)}. Goals reserved: ${f.reserved}. Seven-day expenses: ${f.weekly.expenses}.`,
        userProfile: {
          ...data.userProfile,
          email: '',
          phoneNumber: null,
          id: '',
        },
        transactions: f.rows.slice(0, 100).map((transaction) => ({
          ...transaction,
          userId: '',
          id: '',
        })),
        plan,
      };
      const result = await callFlow<FinkeepBotOutput>('finkeepBot', botInput);
      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text:
          result.response?.trim() ||
          "I couldn't put together an answer for that. Try rephrasing your question.",
        sender: 'bot',
        timestamp: new Date().toISOString(),
      };
      const withReply = [...afterUser, botMessage];
      setMessages(withReply);
      currentChatId = await persist(withReply, currentChatId);
    } catch (error) {
      const botMessage = failureMessage(
        error,
        "I couldn't reach the assistant. Check your connection and try again.",
      );
      const withReply = [...afterUser, botMessage];
      setMessages(withReply);
      currentChatId = await persist(withReply, currentChatId);
    } finally {
      setThinking(false);
      inputRef.current?.focus();
    }
  }

  async function runAdvisorReport() {
    if (!can('advisorReport')) {
      showUpsell('Monthly AI Advisor Report', 'pro');
      return;
    }
    if (thinking || !data.userProfile) return;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = 'auto';

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      text: 'Run my monthly advisor report',
      sender: 'user',
      timestamp: new Date().toISOString(),
    };
    const afterUser = [...messages, userMessage];
    setMessages(afterUser);
    setThinking(true);
    let currentChatId = await persist(afterUser, chatId);

    try {
      const input = buildAdvisorReportInput({
        f,
        month,
        profile: data.userProfile,
        data: {
          transactions: data.transactions || [],
          investments: data.investments || [],
        },
      });
      const report = await callFlow<AdvisorReportOutput>('advisorReport', input);
      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: formatAdvisorReport(report),
        sender: 'bot',
        timestamp: new Date().toISOString(),
      };
      const withReply = [...afterUser, botMessage];
      setMessages(withReply);
      currentChatId = await persist(withReply, currentChatId);
    } catch (error) {
      const botMessage = failureMessage(
        error,
        "I couldn't generate your advisor report right now. Please try again.",
      );
      const withReply = [...afterUser, botMessage];
      setMessages(withReply);
      currentChatId = await persist(withReply, currentChatId);
    } finally {
      setThinking(false);
      inputRef.current?.focus();
    }
  }

  function pickSuggestion(suggestion: Suggestion) {
    const required = suggestion.minPlan ?? 'free';
    if (!planAtLeast(plan, required)) {
      showUpsell(suggestion.label, required);
      return;
    }
    if (suggestion.action === 'advisorReport') {
      void runAdvisorReport();
      return;
    }
    void sendMessage(suggestion.prompt || suggestion.label);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(input);
  }

  const planBadge = billing ? (
    plan === 'free' ? (
      <Link
        href="/dashboard/pricing"
        onClick={() => onClose?.()}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/20"
      >
        Free · Upgrade
      </Link>
    ) : (
      <Link
        href="/dashboard/pricing"
        onClick={() => onClose?.()}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lime-200/95 px-2.5 py-1 text-[11px] font-extrabold text-emerald-950 transition hover:bg-lime-100"
      >
        {plan === 'pro' ? <Crown size={12} /> : <Sparkles size={12} />}
        {planName(plan)}
      </Link>
    )
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-lime-200/95 px-2.5 py-1 text-[11px] font-extrabold text-emerald-950">
      <Sparkles size={12} /> All access
    </span>
  );

  return (
    <section
      className={cn(
        'assistant-chat flex min-h-0 flex-col overflow-hidden rounded-[1.75rem] border bg-card',
        variant === 'floating' ? 'h-full' : 'h-[min(78vh,800px)] min-h-[560px]',
        className,
      )}
      aria-label="FinKeep Assistant chat"
    >
      <header className="relative shrink-0 overflow-hidden bg-[linear-gradient(118deg,#032f29_0%,#00694f_56%,#0a8062_100%)] px-4 py-4 text-white sm:px-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full border border-white/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -top-10 h-28 w-28 rounded-full border border-lime-200/20"
        />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-lime-200 text-emerald-950 shadow-inner">
            <Bot size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight text-white">FinKeep Assistant</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-50">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-300" />
                Live
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-emerald-50/75">
              {period} data in context
            </p>
          </div>
          {planBadge}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close assistant"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-emerald-50 transition hover:bg-white/15"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </header>

      <div
        ref={scrollRef}
        className="assistant-canvas min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5"
        aria-live="polite"
      >
        {loadingHistory ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Loading conversation…
          </div>
        ) : messages.length === 0 ? (
          <div className="assistant-bubble flex min-h-full flex-col justify-center gap-5 py-2">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1 text-[11px] font-semibold text-muted-foreground shadow-sm">
                <Sparkles size={13} className="text-primary" />
                {period} snapshot ready
              </div>
              <h3 className="text-2xl font-extrabold tracking-[-0.035em] text-foreground">
                Hi {firstName}, where should we start?
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Ask about spending, budgets, savings goals or investments. I can see your
                selected-month totals and goals, and I&apos;ll keep the numbers grounded in your data.
              </p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {suggestions.map((suggestion) => {
                const Icon = suggestion.icon;
                const required = suggestion.minPlan ?? 'free';
                const locked = !planAtLeast(plan, required);
                return (
                  <button
                    key={suggestion.id}
                    type="button"
                    onClick={() => pickSuggestion(suggestion)}
                    className={cn(
                      'group flex items-start gap-3 rounded-2xl border bg-card/85 p-3 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md',
                      locked && 'border-dashed bg-card/60',
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                        locked
                          ? 'bg-muted text-muted-foreground'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
                      )}
                    >
                      {locked ? <Lock size={15} /> : <Icon size={17} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                        {suggestion.label}
                        {locked && (
                          <span className="rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-accent-foreground">
                            {planName(required)}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {suggestion.hint}
                      </span>
                    </span>
                    <ArrowUpRight
                      size={15}
                      className="mt-1 shrink-0 text-muted-foreground/50 transition group-hover:text-primary"
                    />
                  </button>
                );
              })}
            </div>
            {billing && plan !== 'pro' && (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {plan === 'free'
                  ? 'Plus adds cash-flow forecasts, the Goal Roadmap and Spending Deep Dive. Pro adds Portfolio X-ray, Debt Payoff Optimizer and the monthly Advisor Report.'
                  : 'Pro adds Portfolio X-ray, Debt Payoff Optimizer and the monthly AI Advisor Report.'}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message, index) => {
              const time = messageTime(message.timestamp);
              return (
                <div
                  key={`${message.id}-${index}`}
                  className={cn(
                    'assistant-bubble flex gap-2.5',
                    message.sender === 'user' ? 'justify-end' : 'justify-start',
                  )}
                >
                  {message.sender === 'bot' && (
                    <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[linear-gradient(145deg,#0a7a5f,#043d33)] text-lime-100 shadow-sm">
                      <Bot size={16} />
                    </span>
                  )}
                  <div
                    className={cn(
                      'flex max-w-[86%] flex-col gap-1.5',
                      message.sender === 'user' ? 'items-end' : 'items-start',
                    )}
                  >
                    <div
                      className={cn(
                        'whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm',
                        message.sender === 'user'
                          ? 'rounded-tr-md bg-[linear-gradient(135deg,#00795d,#045e4b)] text-white'
                          : 'rounded-tl-md border bg-card text-card-foreground',
                        message.kind === 'error' && 'border-destructive/30 bg-destructive/5',
                        message.kind === 'upsell' && 'border-primary/25 bg-accent/60',
                      )}
                    >
                      {message.text}
                    </div>
                    {message.cta && (
                      <Link
                        href={message.cta.href}
                        onClick={() => onClose?.()}
                        className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition hover:bg-primary/90"
                      >
                        {message.cta.label}
                        <ArrowUpRight size={13} />
                      </Link>
                    )}
                    {!!message.options?.length && (
                      <div className="flex flex-wrap gap-1.5">
                        {message.options.map((option, index) => (
                          <button
                            key={index}
                            type="button"
                            disabled={disabled}
                            onClick={() => void sendMessage(option)}
                            className="rounded-full border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    )}
                    {time && (
                      <time className="px-1 text-[10px] text-muted-foreground/70">{time}</time>
                    )}
                  </div>
                  {message.sender === 'user' && (
                    <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent text-xs font-bold text-accent-foreground">
                      {initial}
                    </span>
                  )}
                </div>
              );
            })}
            {thinking && (
              <div className="assistant-bubble flex items-start gap-2.5" role="status">
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[linear-gradient(145deg,#0a7a5f,#043d33)] text-lime-100 shadow-sm">
                  <Bot size={16} />
                </span>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border bg-card px-4 py-3 shadow-sm">
                  <span className="flex items-center gap-1">
                    <span className="assistant-dot" />
                    <span className="assistant-dot" />
                    <span className="assistant-dot" />
                  </span>
                  <span className="text-xs text-muted-foreground">Reading your numbers…</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="shrink-0 border-t bg-card/95 px-3 pb-3 pt-2.5 sm:px-4">
        {messages.length > 0 && !loadingHistory && (
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {suggestions.slice(0, 4).map((suggestion) => {
              const required = suggestion.minPlan ?? 'free';
              const locked = !planAtLeast(plan, required);
              const Icon = suggestion.icon;
              return (
                <button
                  key={suggestion.id}
                  type="button"
                  disabled={thinking}
                  onClick={() => pickSuggestion(suggestion)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-background px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground transition hover:border-primary/35 hover:text-primary disabled:opacity-50',
                    locked && 'border-dashed opacity-80',
                  )}
                >
                  {locked ? <Lock size={11} /> : <Icon size={12} />}
                  {suggestion.label}
                </button>
              );
            })}
          </div>
        )}
        <form
          ref={formRef}
          onSubmit={submit}
          className="flex items-end gap-2 rounded-[1.35rem] border bg-background p-1.5 shadow-inner transition focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10"
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onInput={resizeInput}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                formRef.current?.requestSubmit();
              }
            }}
            maxLength={1200}
            disabled={disabled}
            placeholder="Ask FinKeep about your money…"
            aria-label="Message FinKeep Assistant"
            className="max-h-32 min-h-[2.5rem] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={disabled || !input.trim()}
            aria-label="Send message"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#042e29] text-lime-100 shadow-sm transition hover:bg-[#06443c] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {thinking ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
          </button>
        </form>
        <p className="mt-1.5 px-1 text-[10px] text-muted-foreground/80">
          AI can make mistakes — verify important figures before acting.
        </p>
        <p className="mt-1 text-center text-[10px] text-muted-foreground/70">
          Powered by{' '}
          <a
            href="https://www.gkdev.org"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary/80 hover:underline"
          >
            GKDEV
          </a>{' '}
          (https://www.gkdev.org)
        </p>
      </footer>
    </section>
  );
}
