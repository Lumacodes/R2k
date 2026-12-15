import { ChevronLeft, ChevronRight, Clock, Compass, Footprints, MapPin, ShieldCheck, Volume2 } from 'lucide-react';
import { ItineraryStop } from '@/types/domain';

interface StreetWalkViewProps {
  stops: ItineraryStop[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
}

const SHELTER_LABELS: Record<string, string> = {
  indoor: 'Indoor shelter',
  covered_arcade: 'Covered arcade',
  tree_shaded: 'Tree-shaded path',
  open_air: 'Open-air spot',
};

export function StreetWalkView({ stops, activeIndex, onChangeIndex }: StreetWalkViewProps) {
  const stop = stops[activeIndex];
  if (!stop) return null;

  const { place } = stop;

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]">
      {/* Top Stepper */}
      <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-canvas)] px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <Compass className="h-4 w-4 text-[var(--accent-primary)]" />
          <span className="text-xs font-semibold">
            Street Walk · Stop {stop.order} of {stops.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {stops.map((s, idx) => (
            <button
              key={s.place.id}
              type="button"
              onClick={() => onChangeIndex(idx)}
              aria-label={`Jump to stop ${idx + 1}`}
              className={`h-7 min-w-7 rounded px-2 text-xs font-medium transition-colors ${
                idx === activeIndex
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Street-Level Photo & Overlay */}
      <div className="relative h-52 w-full bg-[var(--bg-subtle)] sm:h-64">
        {place.image ? (
          <img src={place.image} alt={place.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-[var(--text-muted)]">
            {place.area} · Street-level preview
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 text-white">
          <p className="tabular-nums text-[11px] font-medium text-white/85">
            {place.area} · {stop.arrivalTime} – {stop.departureTime}
          </p>
          <h3 className="font-editorial text-lg font-semibold leading-snug">{place.name}</h3>
        </div>
      </div>

      {/* Street-Level Sensory & Entry Details */}
      <div className="space-y-3 p-4">
        {stop.legFromPrevious && (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            <Footprints className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <span>
              <strong>Approach from {stop.legFromPrevious.fromLabel}:</strong> {stop.legFromPrevious.distanceKm} km ·{' '}
              {stop.legFromPrevious.durationMin} min via {stop.legFromPrevious.mode.replace('_', ' ')} (est. ₹
              {stop.legFromPrevious.estimatedCostInr})
            </span>
          </div>
        )}

        {place.streetCue && (
          <div className="flex items-start gap-2 text-xs">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <div>
              <span className="font-semibold text-[var(--text-primary)]">Street entry cue: </span>
              <span className="text-[var(--text-secondary)]">{place.streetCue}</span>
            </div>
          </div>
        )}

        {stop.whyRecommended && (
          <p className="rounded-md bg-[var(--accent-muted)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)]">
            {stop.whyRecommended}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[var(--text-secondary)]">
          {place.shelterType && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] px-2.5 py-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              {SHELTER_LABELS[place.shelterType] || place.shelterType}
            </span>
          )}
          {place.noiseLevel && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] px-2.5 py-1">
              <Volume2 className="h-3.5 w-3.5" />
              {place.noiseLevel} vibe
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] px-2.5 py-1">
            <Clock className="h-3.5 w-3.5" />
            {stop.visitMinutes} min stop · {stop.notes}
          </span>
        </div>

        {/* Prev / Next Controls */}
        <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-3">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => onChangeIndex(activeIndex - 1)}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[var(--border-default)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Previous Stop</span>
          </button>

          <button
            type="button"
            disabled={activeIndex === stops.length - 1}
            onClick={() => onChangeIndex(activeIndex + 1)}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary-fg)] hover:opacity-90 disabled:opacity-40"
          >
            <span>Next Stop</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
