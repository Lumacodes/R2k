import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Landmark, MapPin, Navigation, Route, ShieldCheck, Users, Utensils } from 'lucide-react';
import { R2KMascotCallout } from '@/components/R2KMascot';
import { PlaceDetailModal } from '@/components/PlaceDetailModal';
import { useAppState } from '@/context/AppStateContext';
import { ORIGIN_PRESETS } from '@/data/catalog';
import { distanceKm } from '@/services/itineraryEngine';
import { Place } from '@/types/domain';

export function HomeScreen() {
  const {
    origin,
    locationStatus,
    setOrigin,
    requestGeolocation,
    places,
    setActiveTab,
    addMustVisitPlace,
    launchQuickPlan,
  } = useAppState();
  const [selectedPlace, setSelectedPlace] = useState<{ place: Place; dist: number } | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [quickBudget, setQuickBudget] = useState(1500);
  const [quickTravellers, setQuickTravellers] = useState(2);
  const [quickHours, setQuickHours] = useState(360);

  const placesWithDistance = places
    .map((p) => ({
      place: p,
      dist: distanceKm(origin.latitude, origin.longitude, p.latitude, p.longitude),
    }))
    .sort((a, b) => a.dist - b.dist);

  const nearby = placesWithDistance.slice(0, 8);
  const hiddenGems = placesWithDistance
    .filter(({ place }) => place.classification.includes('hidden_gem'))
    .slice(0, 4);
  const localFood = placesWithDistance
    .filter(({ place }) => place.classification.includes('food'))
    .slice(0, 3);

  return (
    <div className="space-y-7 sm:space-y-10">
      {/* Crayon Minimal Editorial Hero */}
      <section className="surface-card overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="grid md:grid-cols-12">
          <div className="order-last flex flex-col justify-between p-4 sm:p-6 md:order-first md:col-span-7 md:p-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--crayon-coral-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--crayon-coral)]">
                  <MapPin className="h-3 w-3" />
                  {locationStatus === 'detecting'
                    ? 'Detecting your location...'
                    : locationStatus === 'gps'
                    ? `Live GPS · ${origin.area || origin.label}`
                    : `Location · ${origin.area || origin.label}`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowLocationPicker((s) => !s)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-[var(--crayon-blue)] hover:bg-[var(--crayon-blue-bg)]"
                >
                  {showLocationPicker ? 'Done' : 'Change'}
                </button>
              </div>

              {showLocationPicker && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5">
                  <select
                    aria-label="Select area manually"
                    value={ORIGIN_PRESETS.some((p) => p.label === origin.label) ? origin.label : ''}
                    onChange={(e) => {
                      const found = ORIGIN_PRESETS.find((p) => p.label === e.target.value);
                      if (found) {
                        setOrigin(found);
                        setShowLocationPicker(false);
                      }
                    }}
                    className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {!ORIGIN_PRESETS.some((p) => p.label === origin.label) && (
                      <option value="">{origin.label}</option>
                    )}
                    {ORIGIN_PRESETS.map((preset) => (
                      <option key={preset.label} value={preset.label}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={requestGeolocation}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <Navigation className="h-3 w-3" />
                    <span>Refresh GPS</span>
                  </button>
                </div>
              )}

              <h1 className="font-editorial text-2xl font-semibold leading-tight tracking-tight md:text-3xl">
                Personalised routes built from your location, budget, and group size.
              </h1>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                We match verified places, local food, and transit near you—not the same tourist checklist every time.
              </p>
            </div>

            <div className="mt-6 space-y-3 border-t border-[var(--border-default)] pt-4">
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2">
                <div className="min-w-0 px-0.5">
                  <label className="mb-0.5 block text-[11px] font-medium text-[var(--text-muted)]">Budget (₹)</label>
                  <input
                    type="number"
                    min={200}
                    step={100}
                    value={quickBudget}
                    onChange={(e) => setQuickBudget(Math.max(200, Number(e.target.value)))}
                    className="tabular-nums w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 text-base font-semibold sm:text-xs"
                  />
                </div>
                <div className="min-w-0 px-0.5">
                  <label className="mb-0.5 block text-[11px] font-medium text-[var(--text-muted)]">People</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={quickTravellers}
                    onChange={(e) => setQuickTravellers(Math.max(1, Number(e.target.value)))}
                    className="tabular-nums w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 text-base font-semibold sm:text-xs"
                  />
                </div>
                <div className="min-w-0 px-0.5">
                  <label className="mb-0.5 block text-[11px] font-medium text-[var(--text-muted)]">Time</label>
                  <select
                    value={quickHours}
                    onChange={(e) => setQuickHours(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 text-base font-semibold sm:text-xs"
                  >
                    <option value={240}>4 hrs</option>
                    <option value={360}>6 hrs</option>
                    <option value={480}>8 hrs</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    launchQuickPlan({
                      budgetAmount: quickBudget,
                      travellers: quickTravellers,
                      durationMinutes: quickHours,
                    })
                  }
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 sm:w-auto"
                >
                  <Route className="h-4 w-4" />
                  <span>Generate My Journey</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('discover')}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] sm:w-auto"
                >
                  <Compass className="h-4 w-4 text-[var(--text-secondary)]" />
                  <span>Discover Nearby</span>
                </button>
              </div>
            </div>
          </div>

          <div className="order-first relative h-44 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] sm:h-56 md:order-last md:col-span-5 md:h-auto md:min-h-[240px] md:border-b-0 md:border-l">
            <img
              src="/places/princep-ghat.jpg"
              alt="Hooghly riverfront at Princep Ghat"
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]/92 px-3 py-1.5 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-xs font-medium text-[var(--text-primary)]">Princep Ghat</span>
              <span className="text-[11px] tabular-nums text-[var(--text-muted)]">22.556° N</span>
            </div>
          </div>
        </div>
      </section>

      <R2KMascotCallout
        mood="happy"
        speaker="Kolu · Your Kolkata Tram Guide"
        message="Live Open-Meteo weather checks local Toto and taxi fares automatically when you generate a route—Metro and local trains stay at fixed fares."
      />

      {/* Nearby Discovery */}
      <section className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-lg font-semibold tracking-tight sm:text-xl">
              Nearby from {origin.area || origin.label}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">Sorted by distance from your starting point</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className="shrink-0 rounded-lg bg-[var(--crayon-coral-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--crayon-coral)] hover:opacity-90"
          >
            View all
          </button>
        </div>

        <div className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
          {nearby.map(({ place, dist }) => (
            <motion.button
              key={place.id}
              type="button"
              whileTap={{ scale: 0.985 }}
              onClick={() => setSelectedPlace({ place, dist })}
              className="surface-card group flex w-[76vw] max-w-[270px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-left transition-colors hover:border-[var(--border-strong)] sm:w-auto sm:max-w-none"
            >
              <div className="w-full">
                <div className="relative">
                  {place.image ? (
                    <img
                      src={place.image}
                      alt={place.name}
                      onError={(e) => {
                        if (e.currentTarget.dataset.fallbackApplied) return;
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = '/places/victoria-memorial.jpg';
                      }}
                      className="aspect-[16/10] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[16/10] w-full items-end bg-[var(--bg-subtle)] p-3">
                      <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                        {place.subRegion}
                      </span>
                    </div>
                  )}
                  <span className="tabular-nums absolute right-2.5 top-2.5 rounded-full bg-black/65 px-2 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-md">
                    {dist.toFixed(1)} km
                  </span>
                </div>
                <div className="space-y-1 p-3.5 sm:p-4">
                  <p className="truncate text-[11px] font-semibold text-[var(--crayon-coral)]">{place.area}</p>
                  <h3 className="text-sm font-semibold leading-snug">{place.name}</h3>
                  <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">{place.description}</p>
                </div>
              </div>
              <div className="flex w-full items-center justify-between border-t border-[var(--border-default)] bg-[var(--bg-canvas)]/60 px-3.5 py-2.5 text-xs text-[var(--text-muted)] sm:px-4">
                <span className="font-semibold text-[var(--crayon-green)]">
                  {place.entryFeeInr === 0 ? 'Free entry' : `Entry ₹${place.entryFeeInr}`}
                </span>
                <span>{place.estimatedDurationMin} min</span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Hidden Gems & Local Food */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-[var(--border-default)] border-t-2 border-t-[var(--accent-primary)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                <Landmark className="h-4 w-4" />
              </span>
              <h2 className="font-editorial text-base font-semibold sm:text-lg">Hidden Gems &amp; Quiet Spots</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className="text-xs font-semibold text-[var(--crayon-plum)] hover:underline"
            >
              Explore
            </button>
          </div>
          <ul className="divide-y divide-[var(--border-default)]">
            {hiddenGems.map(({ place, dist }) => (
              <li key={place.id}>
                <button
                  type="button"
                  onClick={() => setSelectedPlace({ place, dist })}
                  className="flex w-full items-start justify-between gap-3 py-3 text-left transition-colors hover:bg-[var(--bg-canvas)] first:pt-1 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium">{place.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {place.area} · {place.crowdLevel === 'low' ? 'Low crowd' : 'Moderate crowd'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--crayon-plum-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--crayon-plum)]">
                    {dist.toFixed(1)} km
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-xl border border-[var(--border-default)] border-t-4 border-t-[var(--crayon-amber)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--crayon-amber-bg)] text-[var(--crayon-amber)]">
                <Utensils className="h-4 w-4" />
              </span>
              <h2 className="font-editorial text-base font-semibold sm:text-lg">Local Food &amp; Delicacies</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className="text-xs font-semibold text-[var(--crayon-amber)] hover:underline"
            >
              Price guide
            </button>
          </div>
          <ul className="divide-y divide-[var(--border-default)]">
            {localFood.map(({ place, dist }) => (
              <li key={place.id}>
                <button
                  type="button"
                  onClick={() => setSelectedPlace({ place, dist })}
                  className="flex w-full items-start justify-between gap-3 py-3 text-left transition-colors hover:bg-[var(--bg-canvas)] first:pt-1 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium">{place.name}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {place.signatureItems?.[0] || place.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--crayon-amber-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--crayon-amber)]">
                    {dist.toFixed(1)} km
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Pair Travel & Membership Callouts */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-start sm:p-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--crayon-blue-bg)] text-[var(--crayon-blue)]">
                <Users className="h-4 w-4" />
              </span>
              <span>Pair Travel</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Invite someone you know or match with a compatible traveller by route, budget, and pace. Mutual approval required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className="min-h-10 w-full shrink-0 rounded-lg bg-[var(--crayon-blue-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--crayon-blue)] hover:opacity-90 sm:w-auto"
          >
            Plan Pair Trip
          </button>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-start sm:p-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--crayon-green-bg)] text-[var(--crayon-green)]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span>Membership &amp; Travel Credits</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Member-plus-one discounts on eligible hotels and packages, plus carry-forward travel coins.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className="min-h-10 w-full shrink-0 rounded-lg bg-[var(--crayon-green-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--crayon-green)] hover:opacity-90 sm:w-auto"
          >
            View Bookings
          </button>
        </div>
      </section>

      <PlaceDetailModal
        place={selectedPlace?.place ?? null}
        distanceKm={selectedPlace?.dist}
        onClose={() => setSelectedPlace(null)}
        onAddToPlan={addMustVisitPlace}
      />
    </div>
  );
}
