'use client';

import { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { AssistantChat } from '@/components/assistant-chat';
import { useAppSettings } from '@/components/app-settings-provider';
import { isToolEnabled } from '@/lib/app-settings';
import { cn } from '@/lib/utils';

export function AssistantWidget() {
  const { settings } = useAppSettings();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  if (!isToolEnabled(settings, 'aiAssistant')) return null;

  function show() {
    setMounted(true);
    setOpen(true);
  }

  return (
    <div className="no-print">
      <button
        type="button"
        onClick={show}
        aria-label="Open FinKeep Assistant"
        aria-expanded={open}
        className={cn(
          'fixed bottom-[calc(4.9rem+env(safe-area-inset-bottom))] right-4 z-50 grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(145deg,#0a7a5f,#043d33)] text-lime-100 shadow-lg ring-1 ring-white/10 transition hover:scale-105 hover:shadow-xl active:scale-95 md:bottom-6 md:right-6 md:h-14 md:w-14',
          open && 'invisible',
        )}
      >
        <Bot className="h-6 w-6" />
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-lime-300 ring-2 ring-card"
        />
      </button>

      {mounted && (
        <div
          role="dialog"
          aria-label="FinKeep Assistant"
          aria-modal="false"
          className={cn(
            'fixed inset-x-2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 h-[min(680px,calc(100dvh-9.5rem))] transition-all duration-300 ease-out sm:inset-x-auto sm:right-4 sm:w-[min(430px,calc(100vw-2rem))] md:bottom-6 md:right-6 md:h-[min(680px,calc(100dvh-7.5rem))]',
            open
              ? 'visible translate-y-0 opacity-100'
              : 'pointer-events-none invisible translate-y-3 opacity-0',
          )}
        >
          <AssistantChat variant="floating" onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
