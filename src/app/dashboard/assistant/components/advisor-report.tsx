'use client';

import { useState } from 'react';
import { format, isValid, parseISO } from 'date-fns';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Printer,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspace } from '@/app/dashboard/workspace';
import { authenticatedFetch } from '@/lib/api';
import { buildAdvisorReportInput } from '@/lib/advisor';
import type { AdvisorReportOutput } from '@/ai/flows/advisor-report';
import { ToolBadge, ToolHeader, ToolLock } from './tool-shell';

function monthLabel(month: string) {
  const parsed = parseISO(month + '-01');
  return isValid(parsed) ? format(parsed, 'MMMM yyyy') : month;
}

export function AdvisorReport() {
  const { f, data, month, can } = useWorkspace();
  const [report, setReport] = useState<AdvisorReportOutput | null>(null);
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function generate() {
    if (busy) return;
    setBusy(true);
    setError('');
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
      const response = await authenticatedFetch('/api/genkit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ flow: 'advisorReport', input }),
      });
      if (!response.ok) {
        let message = `Could not generate the report (${response.status}).`;
        try {
          const payload = await response.json();
          if (typeof payload?.error === 'string' && payload.error.trim()) message = payload.error;
        } catch {
          /* Keep the HTTP status fallback. */
        }
        throw new Error(message);
      }
      const result = (await response.json()) as AdvisorReportOutput;
      setReport(result);
      setGeneratedFor(month);
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Could not generate your advisor report right now. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!can('advisorReport'))
    return (
      <ToolLock
        feature="advisorReport"
        title="Monthly AI Advisor Report"
        description="Generate a structured monthly briefing with wins, watch-outs and concrete next actions grounded in your accounts, budgets, goals, debts and investments."
        icon={Sparkles}
      />
    );

  return (
    <section className="advisor-report-panel panel space-y-4">
      <div className="no-print space-y-4">
        <ToolHeader
          icon={Sparkles}
          title="Monthly AI Advisor Report"
          description="A structured review of your selected month, grounded in your recorded numbers."
          badge={<ToolBadge>Pro</ToolBadge>}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void generate()} disabled={busy || !data.userProfile}>
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
            {busy ? 'Generating…' : report ? 'Regenerate for ' + monthLabel(month) : 'Generate report'}
          </Button>
          {report && can('printReports') && (
            <Button variant="outline" onClick={() => window.print()}>
              <Printer size={15} /> Print / Save PDF
            </Button>
          )}
        </div>
        <p className="hint">
          Sends the selected-month totals, budgets, goals, debts and holdings (at cost) to Google AI only
          when you generate a report. Educational planning information, not regulated advice.
        </p>
        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      {report && generatedFor && (
        <article className="advisor-report-sheet space-y-4 rounded-2xl border bg-background p-4" aria-live="polite">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {monthLabel(generatedFor)} briefing
            </p>
            <h3 className="mt-1 text-lg font-bold tracking-tight">{report.headline}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{report.summary}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={14} /> Wins
              </p>
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {report.wins.length ? (
                  report.wins.map((item, index) => <li key={index}>• {item}</li>)
                ) : (
                  <li>No clear wins in this month&apos;s data.</li>
                )}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400">
                <TriangleAlert size={14} /> Watch-outs
              </p>
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {report.risks.length ? (
                  report.risks.map((item, index) => <li key={index}>• {item}</li>)
                ) : (
                  <li>No notable risks flagged.</li>
                )}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-primary">
                <ArrowRight size={14} /> Next actions
              </p>
              <ol className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                {report.actions.length ? (
                  report.actions.map((item, index) => <li key={index}>{index + 1}. {item}</li>)
                ) : (
                  <li>No actions suggested.</li>
                )}
              </ol>
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
