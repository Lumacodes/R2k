import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, Compass, Home, MapPin, Moon, Route, Sun, User } from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import { R2KLogo } from '@/components/R2KLogo';
import { useAppState } from '@/context/AppStateContext';
import { NavTab } from '@/types/domain';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'plan', label: 'Plan a Trip', shortLabel: 'Plan', icon: Route },
  { id: 'discover', label: 'Discover', shortLabel: 'Discover', icon: Compass },
  { id: 'bookings', label: 'Bookings', shortLabel: 'Book', icon: CalendarCheck },
  { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: User },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { activeTab, setActiveTab, isDark, toggleTheme, origin } = useAppState();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Minimal Crayon Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
          <div className="flex items-center gap-4 lg:gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-strong)] rounded-lg"
            >
              <R2KLogo />
            </button>

            {/* Desktop 5-destination navigation */}
            <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      active
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="absolute inset-0 rounded-lg border border-[var(--border-default)] bg-[var(--bg-subtle)]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--crayon-coral-bg)] px-2.5 text-xs font-semibold text-[var(--crayon-coral)] transition-colors hover:border-[var(--border-strong)] sm:h-10 sm:px-3"
              title="Change starting area"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[88px] truncate sm:max-w-[140px]">
                {origin.area || origin.label}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] sm:h-10 sm:w-10"
            >
              {isDark ? <Sun className="h-4 w-4 text-[var(--crayon-amber)]" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pb-[calc(5.25rem+env(safe-area-inset-bottom))] pt-4 sm:px-4 sm:pt-6 md:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile 5-tab Frosted Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-default)] bg-[var(--bg-surface)]/90 shadow-[0_-6px_24px_-8px_rgba(0,0,0,0.08)] backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold tracking-tight"
              >
                <span
                  className="relative flex h-7 w-12 items-center justify-center rounded-full transition-colors"
                  style={{ color: active ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full bg-[var(--accent-muted)]"
                    />
                  )}
                  <Icon className={`relative z-10 h-4 w-4 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} />
                </span>
                <span
                  className="truncate"
                  style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      <AuthModal />
    </div>
  );
}
