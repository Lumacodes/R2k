import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, MapPin } from 'lucide-react';
import { R2KMascot } from '@/components/R2KMascot';

interface RouteBuildingLoaderProps {
  originLabel: string;
  durationMinutes: number;
  travellers: number;
  budgetAmount: number;
}

const STEPS = [
  {
    id: 'filter',
    title: 'Filtering verified stops within reach & budget',
    detail: 'Matching distance, opening hours, and interests',
  },
  {
    id: 'weather',
    title: 'Checking Open-Meteo weather & transit fares',
    detail: 'Adjusting Toto, Metro, and shelter priorities',
  },
  {
    id: 'rank',
    title: 'Ranking stops with R2K-2B & ordering route',
    detail: 'Optimizing nearest-neighbour path & local tips',
  },
];

export function RouteBuildingLoader({
  originLabel,
  durationMinutes,
  travellers,
  budgetAmount,
}: RouteBuildingLoaderProps) {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    setActiveStep(0);
    const t1 = setTimeout(() => setActiveStep(1), 650);
    const t2 = setTimeout(() => setActiveStep(2), 1400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const progressPct = activeStep === 0 ? 28 : activeStep === 1 ? 64 : 92;
  const hoursLabel =
    durationMinutes % 60 === 0
      ? `${durationMinutes / 60}h`
      : `${(durationMinutes / 60).toFixed(1)}h`;

  return (
    <div className="surface-card flex min-h-[380px] flex-col justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 sm:p-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Header with gently bobbing Kolu mascot */}
        <div className="flex items-center gap-3.5">
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="shrink-0"
          >
            <R2KMascot mood="thinking" size={56} />
          </motion.div>
          <div className="min-w-0">
            <h2 className="font-editorial text-lg font-semibold text-[var(--text-primary)]">
              Building your Kolkata route
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span className="truncate">{originLabel}</span>
            </p>
          </div>
        </div>

        {/* Kolkata Tram-Line Progress Track */}
        <div className="space-y-2">
          <div className="relative flex items-center justify-between px-1">
            {/* Base rail */}
            <div className="absolute left-3 right-3 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-[var(--border-strong)]" />
            {/* Animated terracotta rail */}
            <motion.div
              className="absolute left-3 top-1/2 h-0.5 -translate-y-1/2 origin-left rounded-full bg-[var(--accent-primary)]"
              initial={{ width: '8%' }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              style={{ maxWidth: 'calc(100% - 24px)' }}
            />
            {/* Station nodes */}
            {['Start', 'Weather', 'R2K-2B', 'Route'].map((station, idx) => {
              const reached =
                idx === 0 ||
                (idx === 1 && activeStep >= 1) ||
                (idx === 2 && activeStep >= 2);
              return (
                <div key={station} className="relative z-10 flex flex-col items-center gap-1.5">
                  <motion.span
                    animate={{
                      scale: reached ? 1 : 0.88,
                      backgroundColor: reached ? 'var(--accent-primary)' : 'var(--bg-surface)',
                    }}
                    transition={{ duration: 0.25 }}
                    className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
                      reached
                        ? 'border-[var(--accent-primary)]'
                        : 'border-[var(--border-strong)]'
                    }`}
                  >
                    {reached && <span className="h-1 w-1 rounded-full bg-[var(--accent-primary-fg)]" />}
                  </motion.span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] font-medium text-[var(--text-muted)]">
            <span>Origin</span>
            <span>Weather</span>
            <span>R2K-2B</span>
            <span>Ready</span>
          </div>
        </div>

        {/* Staged Checklist */}
        <div className="space-y-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5">
          {STEPS.map((step, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep;

            return (
              <motion.div
                key={step.id}
                initial={{ opacity: 0.55, y: 2 }}
                animate={{
                  opacity: done || current ? 1 : 0.5,
                  y: 0,
                }}
                transition={{ duration: 0.25 }}
                className={`flex items-start gap-3 rounded-lg px-2.5 py-2 transition-colors ${
                  current ? 'bg-[var(--bg-surface)] border border-[var(--border-default)]' : ''
                }`}
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                  {done ? (
                    <motion.span
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.2 }}
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--status-success)] text-white"
                    >
                      <Check className="h-2.5 w-2.5" />
                    </motion.span>
                  ) : current ? (
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
                      className="h-3.5 w-3.5 rounded-full border-2 border-[var(--accent-primary)] border-t-transparent"
                    />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-[var(--border-strong)]" />
                  )}
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-xs font-medium ${
                      done
                        ? 'text-[var(--status-success)]'
                        : current
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {step.title}
                  </p>
                  {current && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mt-0.5 text-[11px] text-[var(--text-muted)]"
                    >
                      {step.detail}
                    </motion.p>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Active Parameter Summary */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] tabular-nums text-[var(--text-muted)]">
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">{hoursLabel}</span>
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
            {travellers} {travellers === 1 ? 'traveller' : 'travellers'}
          </span>
          <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5">
            ₹{budgetAmount.toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </div>
  );
}
