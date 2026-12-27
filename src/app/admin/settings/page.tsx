'use client';

import { useEffect, useState } from 'react';
import { doc, serverTimestamp } from 'firebase/firestore';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAppSettings } from '@/components/app-settings-provider';
import {
  normalizeAppSettings,
  SETTINGS_COLLECTION,
  SETTINGS_DOC_ID,
  TOOL_DEFINITIONS,
  type AppSettings,
  type AppToolKey,
  type SeoPageKey,
} from '@/lib/app-settings';
import { useAdminWrite } from '../admin-data';

const seoPages: { key: SeoPageKey; label: string; path: string }[] = [
  { key: 'home', label: 'Home page', path: '/' },
  { key: 'pricing', label: 'Pricing page', path: '/pricing' },
  { key: 'faq', label: 'FAQ page', path: '/faq' },
];

export default function AdminSettingsPage() {
  const { settings, isLoading } = useAppSettings();
  const firestore = useFirestore();
  const write = useAdminWrite();
  const { toast } = useToast();
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && !draft) setDraft(normalizeAppSettings(settings));
  }, [isLoading, settings, draft]);

  if (isLoading || !draft) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const saved = normalizeAppSettings(settings);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  function update<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  }

  function updateTool(key: AppToolKey, enabled: boolean) {
    setDraft((current) =>
      current ? { ...current, tools: { ...current.tools, [key]: enabled } } : current,
    );
  }

  function updateSeo(
    page: SeoPageKey,
    field: 'title' | 'description',
    value: string,
  ) {
    setDraft((current) =>
      current
        ? { ...current, seo: { ...current.seo, [page]: { ...current.seo[page], [field]: value } } }
        : current,
    );
  }

  async function save() {
    if (!draft || saving) return;
    if (!draft.siteName.trim()) {
      toast({
        title: 'App name is required',
        description: 'Enter a public name for the application before saving.',
        variant: 'destructive',
      });
      return;
    }
    const next = normalizeAppSettings(draft);
    setSaving(true);
    try {
      const ref = doc(firestore, SETTINGS_COLLECTION, SETTINGS_DOC_ID);
      await write('App settings updated', [
        {
          ref,
          op: 'set',
          fields: { ...next, updatedAt: serverTimestamp() },
        },
      ]);
      setDraft(next);
      toast({
        title: 'Settings saved',
        description: 'Public pages, tools and billing now use the updated settings.',
      });
    } catch {
      toast({
        title: 'No changes saved',
        description: 'Check admin access, connection and Firestore rules, then retry.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="line flex-wrap">
        <div>
          <h1>Settings</h1>
          <p className="hint">
            Control billing, available tools, public branding and search metadata for the whole app.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!dirty || saving}
            onClick={() => setDraft(normalizeAppSettings(saved))}
          >
            <RotateCcw size={15} className="mr-2" />
            Reset changes
          </Button>
          <Button disabled={!dirty || saving} onClick={() => void save()}>
            {saving ? (
              <Loader2 size={15} className="mr-2 animate-spin" />
            ) : (
              <Save size={15} className="mr-2" />
            )}
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Billing</CardTitle>
          <CardDescription>
            Checkout uses one-time PayPal Orders. Turning billing off only disables checkout and
            PayPal return/webhook processing; Free, Pro and Ultra plan limits and tool access are
            always enforced from each account&apos;s stored plan expiry.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start justify-between gap-5 rounded-xl border p-4">
            <div>
              <label htmlFor="billing-enabled" className="font-semibold">
                Allow billing checkout
              </label>
              <p className="hint mt-1">
                When off, `/api/billing` and PayPal return/webhook routes report that billing is not
                configured, while paid plan access already on an account remains active until it
                expires.
              </p>
            </div>
            <Switch
              id="billing-enabled"
              checked={draft.billingEnabled}
              onCheckedChange={(checked) => update('billingEnabled', checked)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Site tools</CardTitle>
          <CardDescription>
            Disabled tools are hidden from navigation and replaced with an unavailable notice.
            Plan-level limits continue to apply whenever a tool is enabled.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {TOOL_DEFINITIONS.map((tool) => (
            <div
              key={tool.key}
              className="flex items-start justify-between gap-4 rounded-xl border p-4"
            >
              <div>
                <label htmlFor={`tool-${tool.key}`} className="font-semibold">
                  {tool.label}
                </label>
                <p className="hint mt-1">{tool.description}</p>
              </div>
              <Switch
                id={`tool-${tool.key}`}
                checked={draft.tools[tool.key]}
                onCheckedChange={(checked) => updateTool(tool.key, checked)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>App name &amp; description</CardTitle>
          <CardDescription>
            Used across the landing page, public shell, sign-in screens, dashboards and default
            metadata.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <label className="entry">
            App name
            <Input
              value={draft.siteName}
              maxLength={80}
              onChange={(event) => update('siteName', event.target.value)}
              placeholder="FinKeep"
            />
          </label>
          <label className="entry">
            Support email
            <Input
              type="email"
              value={draft.supportEmail}
              maxLength={160}
              onChange={(event) => update('supportEmail', event.target.value)}
              placeholder="contact@finkeep.app"
            />
          </label>
          <label className="entry md:col-span-2">
            Description
            <Textarea
              rows={3}
              value={draft.siteDescription}
              maxLength={400}
              onChange={(event) => update('siteDescription', event.target.value)}
              placeholder="Track expenses, plan monthly budgets, and reach your savings goals."
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Search &amp; social metadata</CardTitle>
          <CardDescription>
            Titles, descriptions and keywords apply to each public page&apos;s metadata on the next
            request. Leave a field blank to fall back to the built-in copy.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {seoPages.map(({ key, label, path }) => (
            <fieldset key={key} className="space-y-3 rounded-xl border p-4">
              <legend className="px-1 text-sm font-semibold">
                {label} <span className="hint font-normal">({path})</span>
              </legend>
              <label className="entry">
                Title
                <Input
                  value={draft.seo[key].title}
                  maxLength={120}
                  onChange={(event) => updateSeo(key, 'title', event.target.value)}
                />
              </label>
              <label className="entry">
                Meta description
                <Textarea
                  rows={2}
                  value={draft.seo[key].description}
                  maxLength={320}
                  onChange={(event) => updateSeo(key, 'description', event.target.value)}
                />
              </label>
            </fieldset>
          ))}
          <label className="entry">
            Keywords
            <Input
              value={draft.seo.keywords}
              maxLength={300}
              onChange={(event) =>
                setDraft((current) =>
                  current ? { ...current, seo: { ...current.seo, keywords: event.target.value } } : current,
                )
              }
              placeholder="budgeting app, expense tracker, personal finance"
            />
            <span className="hint">Comma-separated keywords. Optional.</span>
          </label>
        </CardContent>
        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <span className="hint">
            {dirty ? 'You have unsaved changes.' : 'All settings are saved.'}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={!dirty || saving}
              onClick={() => setDraft(normalizeAppSettings(saved))}
            >
              Reset
            </Button>
            <Button disabled={!dirty || saving} onClick={() => void save()}>
              {saving ? <Loader2 size={15} className="mr-2 animate-spin" /> : <Save size={15} className="mr-2" />}
              {saving ? 'Saving…' : 'Save settings'}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
