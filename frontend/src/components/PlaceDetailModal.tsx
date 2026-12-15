import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, MapPin, Plus, Route, ShieldCheck, Tag, X } from 'lucide-react';
import { Place } from '@/types/domain';

interface PlaceDetailModalProps {
  place: Place | null;
  distanceKm?: number;
  onClose: () => void;
  onAddToPlan: (place: Place) => void;
}

export function PlaceDetailModal({ place, distanceKm, onClose, onAddToPlan }: PlaceDetailModalProps) {
  useEffect(() => {
    if (!place) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [place, onClose]);

  return (
    <AnimatePresence>
      {place && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="place-detail-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 48, opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Sheet Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-[var(--border-strong)]" aria-hidden="true" />
            </div>

            <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:p-5">
              {place.image && (
                <div className="relative mb-4 overflow-hidden rounded-2xl">
                  <img
                    src={place.image}
                    alt={place.name}
                    onError={(e) => {
                      if (e.currentTarget.dataset.fallbackApplied) return;
                      e.currentTarget.dataset.fallbackApplied = '1';
                      e.currentTarget.src = '/places/victoria-memorial.jpg';
                    }}
                    className="h-44 w-full object-cover sm:h-48"
                  />
                  {typeof distanceKm === 'number' && (
                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                      {distanceKm.toFixed(1)} km away
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[var(--crayon-coral)]">
                    {place.area} · {place.subRegion}
                  </p>
                  <h2 id="place-detail-title" className="font-editorial mt-0.5 text-xl font-semibold tracking-tight">
                    {place.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close details"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">{place.description}</p>

              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <div>
                  <dt className="text-[var(--text-muted)]">Entry &amp; typical spend</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--crayon-green)]">
                    {place.entryFeeInr === 0 ? 'Free entry' : `₹${place.entryFeeInr} entry`} · ~₹
                    {place.estimatedSpendInr}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Suggested visit</dt>
                  <dd className="mt-0.5 flex items-center gap-1 font-semibold">
                    <Clock className="h-3.5 w-3.5 text-[var(--crayon-blue)]" />
                    {place.estimatedDurationMin} min
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[var(--text-muted)]">Opening hours</dt>
                  <dd className="mt-0.5 font-medium">{place.openingHours}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[var(--text-muted)]">Address</dt>
                  <dd className="mt-0.5 flex items-start gap-1.5 font-medium">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--crayon-coral)]" />
                    <span>{place.address}</span>
                  </dd>
                </div>
              </dl>

              {place.signatureItems && place.signatureItems.length > 0 && (
                <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs">
                  <Tag className="h-3.5 w-3.5 text-[var(--crayon-amber)]" />
                  {place.signatureItems.map((item) => (
                    <span
                      key={item}
                      className="rounded-lg bg-[var(--crayon-amber-bg)] px-2.5 py-1 font-medium text-[var(--crayon-amber)]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--crayon-green)]" />
                <span>
                  {place.source} · Verified {place.lastVerified}
                </span>
              </div>
            </div>

            {/* Sticky Bottom Sheet Action Bar */}
            <div className="flex items-center gap-2 border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:justify-end sm:px-5 sm:py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 flex-1 rounded-xl border border-[var(--border-default)] px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-subtle)] sm:min-h-10 sm:flex-none"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToPlan(place);
                  onClose();
                }}
                className="inline-flex min-h-11 flex-[2] items-center justify-center gap-1.5 rounded-xl bg-[var(--crayon-coral)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] shadow-xs hover:opacity-90 sm:min-h-10 sm:flex-none"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Include in Trip Plan</span>
                <Route className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
