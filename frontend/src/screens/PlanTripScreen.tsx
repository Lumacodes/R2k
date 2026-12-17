import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  Clock,
  Cpu,
  Navigation,
  Plus,
  Route,
  Share2,
  SlidersHorizontal,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BudgetChart } from '@/components/BudgetChart';
import { DiscoverMap } from '@/components/DiscoverMap';
import { PairTravelPanel } from '@/components/PairTravelPanel';
import { R2KMascot } from '@/components/R2KMascot';
import { RouteBuildingLoader } from '@/components/RouteBuildingLoader';
import { StreetWalkView } from '@/components/StreetWalkView';
import { useAppState } from '@/context/AppStateContext';
import { ORIGIN_PRESETS } from '@/data/catalog';
import { api } from '@/services/api';
import { distanceKm, generateItinerary } from '@/services/itineraryEngine';
import {
  AmbientNoisePref,
  BudgetScope,
  CrowdPreference,
  GeneratedItinerary,
  ItineraryInput,
  Place,
  TransportMode,
  TravelMode,
  TravelPace,
  WeatherCondition,
} from '@/types/domain';

const INTEREST_OPTIONS = [
  { id: 'hidden_gem', label: 'Hidden gems' },
  { id: 'food', label: 'Local food' },
  { id: 'heritage', label: 'Heritage' },
  { id: 'nature', label: 'Nature & riverfront' },
  { id: 'cultural', label: 'Culture' },
  { id: 'neighbourhood', label: 'Neighbourhoods' },
];

const TRANSPORT_OPTIONS: { id: TransportMode; label: string }[] = [
  { id: 'public_transport', label: 'Public transport' },
  { id: 'metro', label: 'Metro' },
  { id: 'local_train', label: 'Local train' },
  { id: 'walking', label: 'Walking' },
  { id: 'toto', label: 'Toto (E-Rickshaw)' },
  { id: 'auto', label: 'Auto' },
  { id: 'ferry', label: 'Ferry' },
  { id: 'taxi', label: 'Taxi / Cab' },
];

export function PlanTripScreen() {
  const {
    origin,
    setOrigin,
    requestGeolocation,
    places,
    preferences,
    saveItinerary,
    mustVisitPlaceIds,
    removeMustVisitPlace,
    quickPlanParams,
    clearQuickPlan,
  } = useAppState();

  const [travelMode, setTravelMode] = useState<TravelMode>('solo');
  const [durationMinutes, setDurationMinutes] = useState<number>(360);
  const [budgetAmount, setBudgetAmount] = useState<number>(preferences.preferredBudgetInr || 1500);
  const [budgetScope, setBudgetScope] = useState<BudgetScope>('group');
  const [travellers, setTravellers] = useState<number>(1);
  const [interests, setInterests] = useState<string[]>(['hidden_gem', 'food', 'heritage']);
  const [transport, setTransport] = useState<TransportMode[]>(['public_transport', 'metro', 'toto', 'walking']);
  const [crowdPreference, setCrowdPreference] = useState<CrowdPreference>('less_crowded');
  const [pace, setPace] = useState<TravelPace>('relaxed');
  const [weatherCondition, setWeatherCondition] = useState<WeatherCondition>('clear');
  const [manualWeatherOverride, setManualWeatherOverride] = useState(false);
  const [ambientNoisePref, setAmbientNoisePref] = useState<AmbientNoisePref>('quiet');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [itinerary, setItinerary] = useState<GeneratedItinerary | null>(null);
  const [viewMode, setViewMode] = useState<'timeline' | 'street_walk'>('timeline');
  const [streetWalkIndex, setStreetWalkIndex] = useState(0);
  const [generating, setGenerating] = useState(false);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const runGeneration = async (planInput: ItineraryInput) => {
    setGenerating(true);
    try {
      const apiRes = await api.generateItinerary(planInput);
      setItinerary({ ...apiRes, input: planInput });
      if (apiRes.detectedWeather && !planInput.weatherCondition) {
        setWeatherCondition(apiRes.detectedWeather);
      }
      setStreetWalkIndex(0);
    } catch {
      const fallback = generateItinerary(planInput, places);
      setItinerary(fallback);
      setStreetWalkIndex(0);
    } finally {
      setGenerating(false);
      if (window.innerWidth < 1024) {
        window.setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  };

  useEffect(() => {
    if (!quickPlanParams) return;
    setBudgetAmount(quickPlanParams.budgetAmount);
    setTravellers(quickPlanParams.travellers);
    setDurationMinutes(quickPlanParams.durationMinutes);
    if (quickPlanParams.travellers === 2) {
      setBudgetScope('group');
    }
    const planInput: ItineraryInput = {
      origin,
      durationMinutes: quickPlanParams.durationMinutes,
      budgetAmount: quickPlanParams.budgetAmount,
      budgetScope: 'group',
      travellers: quickPlanParams.travellers,
      transport: transport.length ? transport : ['public_transport'],
      interests: interests.length ? interests : ['hidden_gem', 'food', 'heritage'],
      crowdPreference,
      pace,
      travelMode,
      mustVisitPlaceIds,
      weatherCondition,
      ambientNoisePref,
    };
    clearQuickPlan();
    void runGeneration(planInput);
  }, [quickPlanParams]);

  const toggleInterest = (id: string) => {
    setInterests((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const toggleTransport = (id: TransportMode) => {
    setTransport((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const planInput: ItineraryInput = {
      origin,
      durationMinutes,
      budgetAmount: Math.max(100, budgetAmount),
      budgetScope,
      travellers: travelMode === 'group' ? Math.max(3, travellers) : travelMode === 'pair' ? Math.max(2, travellers) : Math.max(1, travellers),
      transport: transport.length ? transport : ['public_transport'],
      interests: interests.length ? interests : ['heritage', 'food'],
      crowdPreference,
      pace,
      travelMode,
      mustVisitPlaceIds,
      weatherCondition: manualWeatherOverride ? weatherCondition : undefined,
      ambientNoisePref,
    };
    void runGeneration(planInput);
  };

  const applyLiveContext = (nextWeather: WeatherCondition, nextNoise: AmbientNoisePref) => {
    setManualWeatherOverride(true);
    setWeatherCondition(nextWeather);
    setAmbientNoisePref(nextNoise);
    if (!itinerary) return;
    void runGeneration({
      ...itinerary.input,
      weatherCondition: nextWeather,
      ambientNoisePref: nextNoise,
    });
  };

  const formatMinFrom9 = (minutesFrom9AM: number): string => {
    const total = 9 * 60 + minutesFrom9AM;
    const h24 = Math.floor(total / 60) % 24;
    const mins = total % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
  };

  const moveStop = (index: number, direction: -1 | 1) => {
    if (!itinerary) return;
    const target = index + direction;
    if (target < 0 || target >= itinerary.stops.length) return;
    const nextStops = [...itinerary.stops];
    const [moved] = nextStops.splice(index, 1);
    nextStops.splice(target, 0, moved);

    let elapsed = 0;
    let transportSum = 0;
    let entrySum = 0;
    let foodSum = 0;

    const reindexed = nextStops.map((s, idx) => {
      const fromLat = idx === 0 ? itinerary.input.origin.latitude : nextStops[idx - 1].place.latitude;
      const fromLng = idx === 0 ? itinerary.input.origin.longitude : nextStops[idx - 1].place.longitude;
      const fromLabel = idx === 0 ? itinerary.input.origin.label : nextStops[idx - 1].place.name;
      const dist = Math.max(0.4, Number(distanceKm(fromLat, fromLng, s.place.latitude, s.place.longitude).toFixed(1)));
      const mode = s.legFromPrevious?.mode ?? 'public_transport';
      const legMin = Math.max(8, Math.round((dist / 18) * 60) + 5);
      const legCost = mode === 'walking' ? 0 : Math.round(10 + dist * 6) * (mode === 'taxi' || mode === 'auto' ? 1 : itinerary.input.travellers);

      elapsed += legMin;
      const arrivalTime = formatMinFrom9(elapsed);
      elapsed += s.visitMinutes;
      const departureTime = formatMinFrom9(elapsed);

      transportSum += legCost;
      entrySum += s.entryFeeInr;
      foodSum += s.foodOrActivityInr;

      return {
        ...s,
        order: idx + 1,
        arrivalTime,
        departureTime,
        legFromPrevious: {
          fromLabel,
          toLabel: s.place.name,
          distanceKm: dist,
          durationMin: legMin,
          mode,
          estimatedCostInr: legCost,
        },
      };
    });

    const totalEstimatedInr = transportSum + entrySum + foodSum;
    setItinerary({
      ...itinerary,
      totalDurationMinutes: elapsed,
      stops: reindexed,
      budget: {
        ...itinerary.budget,
        transportInr: transportSum,
        entryFeesInr: entrySum,
        foodAndLocalInr: foodSum,
        totalEstimatedInr,
        perPersonInr: Math.round(totalEstimatedInr / Math.max(1, itinerary.input.travellers)),
        withinBudget: totalEstimatedInr <= itinerary.budget.budgetLimitInr,
      },
    });
  };

  const addAlternativeStop = (altPlace: Place) => {
    if (!itinerary) return;
    const updated = generateItinerary(
      {
        ...itinerary.input,
        mustVisitPlaceIds: [...itinerary.stops.map((s) => s.place.id), altPlace.id],
      },
      places
    );
    setItinerary(updated);
    toast.success(`Added ${altPlace.name} to your route.`);
  };

  const shareItinerarySummary = () => {
    if (!itinerary) return;
    const lines = [
      `${itinerary.title} (Est. ₹${itinerary.budget.totalEstimatedInr})`,
      ...itinerary.stops.map((s) => `${s.order}. ${s.place.name} (${s.arrivalTime}–${s.departureTime})`),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    toast.success('Itinerary summary copied to clipboard.');
  };

  const removeStop = (placeId: string) => {
    if (!itinerary) return;
    const updated = generateItinerary(
      {
        ...itinerary.input,
        avoidPlaceIds: [...(itinerary.input.avoidPlaceIds || []), placeId],
      },
      places
    );
    setItinerary(updated);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Progressive-disclosure planning form */}
      <form
        onSubmit={handleGenerate}
        className="surface-card space-y-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 lg:col-span-5"
      >
        <div className="space-y-1">
          <h1 className="font-editorial text-xl font-semibold tracking-tight">Plan a Trip</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Generate a feasible route from verified places around your starting point.
          </p>
        </div>

        {/* Solo vs Pair vs Group */}
        <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[var(--bg-subtle)] p-1">
          {(
            [
              { id: 'solo', label: 'Solo' },
              { id: 'pair', label: 'Pair (2)' },
              { id: 'group', label: 'Group (3+)' },
            ] as { id: TravelMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setTravelMode(mode.id);
                if (mode.id === 'solo') {
                  setTravellers(1);
                } else if (mode.id === 'pair') {
                  setTravellers(2);
                  setBudgetScope('per_person');
                } else {
                  setTravellers((t) => Math.max(3, t));
                  setBudgetScope('per_person');
                }
              }}
              className={`flex min-h-10 items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
                travelMode === mode.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {mode.id === 'solo' ? <Route className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
              <span>{mode.label}</span>
            </button>
          ))}
        </div>

        {/* Starting location */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">Starting location</label>
          <div className="flex gap-2">
            <select
              value={ORIGIN_PRESETS.some((p) => p.label === origin.label) ? origin.label : ''}
              onChange={(e) => {
                const found = ORIGIN_PRESETS.find((p) => p.label === e.target.value);
                if (found) setOrigin(found);
              }}
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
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
              title="Detect current location"
              className="shrink-0 rounded-md border border-[var(--border-default)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            >
              <Navigation className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Duration & Travellers */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Available time</label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
            >
              <option value={120}>2 hours (Quick loop)</option>
              <option value={180}>3 hours</option>
              <option value={240}>4 hours</option>
              <option value={360}>6 hours (Half-day)</option>
              <option value={480}>8 hours (Full day)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Travellers</label>
            <input
              type="number"
              min={travelMode === 'group' ? 3 : travelMode === 'pair' ? 2 : 1}
              max={10}
              value={travellers}
              onChange={(e) => setTravellers(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
            />
          </div>
        </div>

        {/* Budget */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[var(--text-secondary)]">Budget (INR)</label>
            <div className="flex gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => setBudgetScope('group')}
                className={`rounded px-2 py-0.5 ${
                  budgetScope === 'group' ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]' : 'bg-[var(--bg-subtle)]'
                }`}
              >
                Total group
              </button>
              <button
                type="button"
                onClick={() => setBudgetScope('per_person')}
                className={`rounded px-2 py-0.5 ${
                  budgetScope === 'per_person' ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]' : 'bg-[var(--bg-subtle)]'
                }`}
              >
                Per person
              </button>
            </div>
          </div>
          <input
            type="number"
            min={100}
            step={100}
            value={budgetAmount}
            onChange={(e) => setBudgetAmount(Number(e.target.value))}
            className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-base sm:text-sm"
          />
          <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
            {budgetScope === 'group'
              ? `≈ ₹${Math.round(Math.max(100, budgetAmount) / Math.max(1, travellers)).toLocaleString('en-IN')} per person for ${travellers} ${travellers === 1 ? 'traveller' : 'travellers'}`
              : `Total ₹${(Math.max(100, budgetAmount) * Math.max(1, travellers)).toLocaleString('en-IN')} for ${travellers} ${travellers === 1 ? 'traveller' : 'travellers'}`}
          </p>
        </div>

        {/* Interests */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">Interests</label>
          <div className="flex flex-wrap gap-1.5">
            {INTEREST_OPTIONS.map((opt) => {
              const selected = interests.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleInterest(opt.id)}
                  className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Progressive disclosure for transport, crowd & pace */}
        <button
          type="button"
          onClick={() => setShowAdvanced((s) => !s)}
          className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:underline"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{showAdvanced ? 'Hide transport & pace options' : 'Transport, crowd & pace options'}</span>
        </button>

        {showAdvanced && (
          <div className="space-y-4 border-t border-[var(--border-default)] pt-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">Transport modes</label>
              <div className="flex flex-wrap gap-1.5">
                {TRANSPORT_OPTIONS.map((opt) => {
                  const selected = transport.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleTransport(opt.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        selected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                          : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">Crowd preference</label>
                <select
                  value={crowdPreference}
                  onChange={(e) => setCrowdPreference(e.target.value as CrowdPreference)}
                  className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <option value="less_crowded">Less crowded</option>
                  <option value="balanced">Balanced</option>
                  <option value="popular_ok">Popular spots OK</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">Travel pace</label>
                <select
                  value={pace}
                  onChange={(e) => setPace(e.target.value as TravelPace)}
                  className="w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <option value="relaxed">Relaxed</option>
                  <option value="balanced">Balanced</option>
                  <option value="packed">Packed</option>
                </select>
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={generating}
          className="w-full rounded-lg bg-[var(--accent-primary)] py-2.5 text-sm font-medium text-[var(--accent-primary-fg)] hover:opacity-90 disabled:opacity-60"
        >
          {generating ? 'Generating personalised route...' : 'Generate Itinerary'}
        </button>

        {mustVisitPlaceIds.length > 0 && (
          <div className="space-y-1.5 border-t border-[var(--border-default)] pt-3">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">Must-visit stops selected:</p>
            <div className="flex flex-wrap gap-1.5">
              {mustVisitPlaceIds.map((id) => {
                const found = places.find((p) => p.id === id);
                if (!found) return null;
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 py-0.5 text-xs"
                  >
                    <span>{found.name}</span>
                    <button
                      type="button"
                      onClick={() => removeMustVisitPlace(id)}
                      aria-label={`Remove ${found.name}`}
                      className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </form>

      {/* Right: Generated Itinerary Output */}
      <div ref={resultsRef} className="space-y-5 lg:col-span-7">
        {generating ? (
          <RouteBuildingLoader
            originLabel={origin.area || origin.label}
            durationMinutes={durationMinutes}
            travellers={travellers}
            budgetAmount={budgetAmount}
          />
        ) : !itinerary ? (
          <div className="surface-card flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-center sm:p-8">
            <R2KMascot mood="guide" size={68} />
            <h2 className="font-editorial mt-3 text-lg font-semibold">Where should we wander today</h2>
            <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
              Pick your starting point, hours, and INR budget—or try a curated scenario below to see R2K adapt in real time.
            </p>
            <div className="mt-5 flex w-full max-w-md flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center">
              {[
                {
                  label: 'Rajabazar CU · 3h · ₹400',
                  presetLabel: 'Rajabazar Science College (CU)',
                  budget: 400,
                  mins: 180,
                  people: 2,
                  weather: 'clear' as WeatherCondition,
                },
                {
                  label: 'Rajabazar CU · 4h · ₹600 (Rain)',
                  presetLabel: 'Rajabazar Science College (CU)',
                  budget: 600,
                  mins: 240,
                  people: 1,
                  weather: 'heavy_rain' as WeatherCondition,
                },
                {
                  label: 'South Kolkata · 6h · ₹1,200',
                  presetLabel: 'Ballygunge / Gariahat',
                  budget: 1200,
                  mins: 360,
                  people: 2,
                  weather: 'clear' as WeatherCondition,
                },
              ].map((demo) => (
                <button
                  key={demo.label}
                  type="button"
                  onClick={() => {
                    const found = ORIGIN_PRESETS.find((p) => p.label === demo.presetLabel) ?? origin;
                    setOrigin(found);
                    setBudgetAmount(demo.budget);
                    setDurationMinutes(demo.mins);
                    setTravellers(demo.people);
                    setWeatherCondition(demo.weather);
                    void runGeneration({
                      origin: found,
                      durationMinutes: demo.mins,
                      budgetAmount: demo.budget,
                      budgetScope: 'group',
                      travellers: demo.people,
                      transport: transport.length ? transport : ['public_transport', 'metro', 'toto', 'walking'],
                      interests: interests.length ? interests : ['hidden_gem', 'food', 'heritage'],
                      crowdPreference,
                      pace,
                      travelMode,
                      mustVisitPlaceIds,
                      weatherCondition: demo.weather,
                      ambientNoisePref,
                    });
                  }}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-muted)] hover:text-[var(--accent-primary)]"
                >
                  <Route className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{demo.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Header & Save */}
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--crayon-plum-bg)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--crayon-plum)]">
                    <Cpu className="h-3 w-3" />
                    {itinerary.llmUsed ? 'R2K-2B LLM Active' : 'R2K-2B Neuro-Symbolic'}
                  </span>
                  {itinerary.detectedWeather && (
                    <span className="rounded-full bg-[var(--crayon-blue-bg)] px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--crayon-blue)]">
                      {itinerary.liveWeather?.temperatureC != null
                        ? `${itinerary.liveWeather.temperatureC}°C · ${itinerary.liveWeather.humidityPercent ?? '--'}% · `
                        : 'Weather: '}
                      {itinerary.detectedWeather.replace('_', ' ')}
                    </span>
                  )}
                </div>
                {itinerary.liveWeather?.pricingImpact && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {itinerary.liveWeather.pricingImpact}
                  </p>
                )}
                <h2 className="font-editorial text-base font-semibold sm:text-lg">{itinerary.title}</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {itinerary.stops.length} stops · ~{Math.round(itinerary.totalDurationMinutes / 60)}h{' '}
                  {itinerary.totalDurationMinutes % 60}m · {itinerary.dataFreshness}
                </p>
              </div>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={shareItinerarySummary}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-default)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-subtle)] sm:flex-none"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Copy Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveItinerary(itinerary)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--crayon-green-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--crayon-green)] hover:opacity-90 sm:flex-none"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>Save Plan</span>
                </button>
              </div>
            </div>

            {/* Warnings */}
            {itinerary.warnings.map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-[var(--status-warning)]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{w}</span>
              </div>
            ))}

            {/* Budget Validation Card + Recharts Breakdown */}
            <div className="grid gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-5">
                <BudgetChart
                  transportInr={itinerary.budget.transportInr}
                  entryFeesInr={itinerary.budget.entryFeesInr}
                  foodAndLocalInr={itinerary.budget.foodAndLocalInr}
                  budgetLimitInr={itinerary.budget.budgetLimitInr}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-default)] pt-3 sm:col-span-7 sm:grid-cols-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Total ({itinerary.input.travellers}{' '}
                    {itinerary.input.travellers === 1 ? 'traveller' : 'travellers'})
                  </p>
                  <p className="text-base font-semibold">₹{itinerary.budget.totalEstimatedInr}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">₹{itinerary.budget.perPersonInr} / person</p>
                </div>
                <div>
                  <p className="text-[11px] text-[var(--text-muted)]">Transit &amp; Food</p>
                  <p className="text-sm font-medium text-[var(--crayon-blue)]">₹{itinerary.budget.transportInr} transit</p>
                  <p className="text-xs text-[var(--crayon-amber)]">
                    ₹{itinerary.budget.entryFeesInr + itinerary.budget.foodAndLocalInr} entry &amp; food
                  </p>
                </div>
                <div className="col-span-2 flex items-center sm:col-span-1">
                  {itinerary.budget.withinBudget ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--crayon-green-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--crayon-green)]">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Within ₹{itinerary.budget.budgetLimitInr}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--crayon-amber-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--crayon-amber)]">
                      <Wallet className="h-3.5 w-3.5 shrink-0" />
                      Over ₹{itinerary.budget.budgetLimitInr}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Map */}
            <DiscoverMap
              origin={itinerary.input.origin}
              places={itinerary.stops.map((s) => s.place)}
              orderedRoutePlaces={itinerary.stops.map((s) => s.place)}
              focusedPlaceId={
                viewMode === 'street_walk' ? itinerary.stops[streetWalkIndex]?.place.id : undefined
              }
              heightClassName="h-64"
            />

            {/* Live Street Conditions + Timeline / Street Walk Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="mr-1 font-medium text-[var(--text-muted)]">Street conditions:</span>
                {(
                  [
                    {
                      id: 'clear',
                      label:
                        itinerary.liveWeather?.temperatureC != null && itinerary.detectedWeather === 'clear'
                          ? `Clear (${Math.round(itinerary.liveWeather.temperatureC)}°C)`
                          : 'Clear',
                    },
                    ...((itinerary.liveWeather?.temperatureC ?? 0) >= 32 || itinerary.detectedWeather === '38C_heat'
                      ? [{ id: '38C_heat' as WeatherCondition, label: 'Heatwave' }]
                      : []),
                    { id: 'monsoon_drizzle', label: 'Drizzle' },
                    { id: 'heavy_rain', label: 'Heavy Rain' },
                  ] as { id: WeatherCondition; label: string }[]
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => applyLiveContext(w.id, ambientNoisePref)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      weatherCondition === w.id
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
                <select
                  aria-label="Ambient vibe"
                  value={ambientNoisePref}
                  onChange={(e) => applyLiveContext(weatherCondition, e.target.value as AmbientNoisePref)}
                  className="rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2 py-1 text-xs"
                >
                  <option value="quiet">Quiet vibe</option>
                  <option value="moderate">Moderate vibe</option>
                  <option value="lively">Lively adda</option>
                </select>
              </div>

              <div className="flex rounded-lg bg-[var(--bg-subtle)] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  className={`rounded-md px-3 py-1 font-medium ${
                    viewMode === 'timeline'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Timeline
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('street_walk')}
                  className={`rounded-md px-3 py-1 font-medium ${
                    viewMode === 'street_walk'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  Street Walk
                </button>
              </div>
            </div>

            {viewMode === 'street_walk' ? (
              <StreetWalkView
                stops={itinerary.stops}
                activeIndex={streetWalkIndex}
                onChangeIndex={setStreetWalkIndex}
              />
            ) : (
            /* Ordered Stops */
            <ol className="space-y-3">
              {itinerary.stops.map((stop, index) => (
                <li
                  key={stop.place.id}
                  className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
                >
                  {stop.legFromPrevious && (
                    <p className="mb-2 text-[11px] text-[var(--text-muted)]">
                      From {stop.legFromPrevious.fromLabel}: {stop.legFromPrevious.distanceKm} km ·{' '}
                      {stop.legFromPrevious.durationMin} min via {stop.legFromPrevious.mode.replace('_', ' ')} (est. ₹
                      {stop.legFromPrevious.estimatedCostInr})
                    </p>
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[11px] font-semibold text-[var(--accent-primary-fg)]">
                          {stop.order}
                        </span>
                        <h3 className="text-sm font-semibold">{stop.place.name}</h3>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">{stop.place.description}</p>
                      {stop.whyRecommended && (
                        <p className="text-xs font-medium text-[var(--accent-primary)]">
                          {stop.whyRecommended}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {stop.arrivalTime} – {stop.departureTime}
                        </span>
                        <span>{stop.place.area}</span>
                        <span>{stop.notes}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveStop(index, -1)}
                        disabled={index === 0}
                        aria-label="Move stop earlier"
                        className="flex h-10 w-10 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStop(index, 1)}
                        disabled={index === itinerary.stops.length - 1}
                        aria-label="Move stop later"
                        className="flex h-10 w-10 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStop(stop.place.id)}
                        aria-label="Remove stop and recalculate"
                        className="flex h-10 w-10 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            )}

            {/* Alternatives */}
            {itinerary.alternatives.length > 0 && (
              <div className="space-y-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                  Nearby alternatives (add without resetting)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {itinerary.alternatives.map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => addAlternativeStop(alt)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs hover:bg-[var(--bg-subtle)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{alt.name}</span>
                      <span className="text-[var(--text-muted)]">({alt.area})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pair Travel Matching & Shared Workspace */}
            {(itinerary.input.travelMode === 'pair' || itinerary.input.travelMode === 'group') && <PairTravelPanel itinerary={itinerary} />}
          </div>
        )}
      </div>
    </div>
  );
}
