'use client';

// "1 Route — 2 Meter — 3 Result": shows where the passenger is in the fare check.
import React from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function FlowSteps({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useTranslation();
  const steps = [t('flow.route'), t('flow.meter'), t('flow.result')];

  return (
    <ol className="flex items-center gap-2" aria-label={t('nav.checkFare')}>
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < step ? 'done' : n === step ? 'now' : 'next';
        return (
          <li key={label} aria-current={state === 'now' ? 'step' : undefined} className="flex items-center gap-2 flex-1 last:flex-none min-w-0">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                state === 'now' ? 'bg-ink text-primary' : state === 'done' ? 'bg-primary' : 'bg-surface text-muted-foreground'
              }`}
            >
              {state === 'done' ? <Check className="w-4 h-4" aria-hidden="true" /> : n}
            </span>
            <span className={`text-sm truncate ${state === 'now' ? 'font-semibold' : 'text-muted-foreground'}`}>{label}</span>
            {n < steps.length && <span className="h-px flex-1 min-w-3 bg-muted-foreground/25" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
