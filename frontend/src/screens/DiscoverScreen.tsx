import { useEffect, useMemo, useState } from 'react';
import { Headphones, MapPin, Pause, Play, Search, Tag } from 'lucide-react';
import { DiscoverMap } from '@/components/DiscoverMap';
import { PlaceDetailModal } from '@/components/PlaceDetailModal';
import { R2KMascotCallout } from '@/components/R2KMascot';
import { useAppState } from '@/context/AppStateContext';
import { api } from '@/services/api';
import { distanceKm } from '@/services/itineraryEngine';
import { Place, PlaceClassification } from '@/types/domain';

type DiscoverFilter = 'all' | PlaceClassification | 'prices' | 'audio';

const FILTERS: { id: DiscoverFilter; label: string; colorVar: string; tintVar: string }[] = [
  { id: 'all', label: 'All Places', colorVar: 'var(--crayon-coral)', tintVar: 'var(--crayon-coral-bg)' },
  { id: 'hidden_gem', label: 'Hidden Gems', colorVar: 'var(--crayon-plum)', tintVar: 'var(--crayon-plum-bg)' },
  { id: 'food', label: 'Local Food', colorVar: 'var(--crayon-amber)', tintVar: 'var(--crayon-amber-bg)' },
  { id: 'heritage', label: 'Heritage', colorVar: 'var(--crayon-blue)', tintVar: 'var(--crayon-blue-bg)' },
  { id: 'seasonal', label: 'Durga Puja & Seasonal', colorVar: 'var(--crayon-coral)', tintVar: 'var(--crayon-coral-bg)' },
  { id: 'prices', label: 'Fair Price Index', colorVar: 'var(--crayon-green)', tintVar: 'var(--crayon-green-bg)' },
  { id: 'audio', label: 'Audio Stories', colorVar: 'var(--crayon-plum)', tintVar: 'var(--crayon-plum-bg)' },
];

export function DiscoverScreen() {
  const { origin, places, prices, addMustVisitPlace } = useAppState();
  const [filter, setFilter] = useState<DiscoverFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<{ place: Place; dist: number } | null>(null);
  const [audioStories, setAudioStories] = useState<
    Array<{
      id: string;
      title: string;
      area: string;
      category: string;
      durationSec: number;
      languages: string[];
      editorialAttribution: string;
      transcript: string;
    }>
  >([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState<number>(0);
  const [audioLang, setAudioLang] = useState<'English' | 'Bengali' | 'Hindi'>('English');

  useEffect(() => {
    if (!playingId) return;
    const timer = window.setInterval(() => {
      setAudioProgress((prev) => {
        if (prev >= 100) {
          setPlayingId(null);
          return 0;
        }
        return prev + 4;
      });
    }, 500);
    return () => {
      window.clearInterval(timer);
    };
  }, [playingId]);

  const toggleAudio = (story: { id: string; transcript: string }) => {
    if (playingId === story.id) {
      setPlayingId(null);
      window.speechSynthesis?.cancel();
      return;
    }
    setAudioProgress(0);
    setPlayingId(story.id);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(story.transcript);
      utter.lang = audioLang === 'Hindi' ? 'hi-IN' : audioLang === 'Bengali' ? 'bn-IN' : 'en-IN';
      utter.onend = () => setPlayingId(null);
      window.speechSynthesis.speak(utter);
    }
  };

  useEffect(() => {
    api
      .getAudioStories()
      .then((res) => setAudioStories(res.data))
      .catch(() => {});
  }, []);

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return places
      .filter((p) => {
        if (filter !== 'all' && filter !== 'prices' && filter !== 'audio' && !p.classification.includes(filter)) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      })
      .map((p) => ({
        place: p,
        dist: distanceKm(origin.latitude, origin.longitude, p.latitude, p.longitude),
      }))
      .sort((a, b) => a.dist - b.dist);
  }, [places, filter, query, origin]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-tight">Discover</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Verified destinations, hidden gems, local pricing, and editorial audio stories near{' '}
            {origin.area || origin.label}.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search area, dish, or place..."
            className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {/* Category Filters */}
      <div className="no-scrollbar -mx-3 flex flex-nowrap gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              style={
                active
                  ? { backgroundColor: f.tintVar, color: f.colorVar, borderColor: f.colorVar }
                  : undefined
              }
              className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? ''
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {filter === 'prices' ? (
        <section className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
          <div>
            <h2 className="text-base font-semibold">Local Price Reference</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Typical local rates vs. common tourist quotes. Estimates include source and verification state.
            </p>
          </div>

          {prices.length === 0 ? (
            <p className="py-6 text-xs text-[var(--text-muted)]">
              Start the API server on port 3001 to load live price reference entries.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-default)]">
              {prices.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-medium">{item.itemName}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.category} · {item.verified ? 'Verified tariff / merchant' : 'Community estimate'} ·{' '}
                      {item.lastUpdated}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-[var(--text-muted)] line-through">{item.touristPrice}</span>
                    <span className="rounded-md bg-[var(--crayon-green-bg)] px-2.5 py-1 font-semibold text-[var(--crayon-green)]">
                      {item.verifiedPrice}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : filter === 'audio' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-secondary)]">
              Editorial neighbourhood &amp; heritage audio notes with transcripts.
            </p>
            <select
              aria-label="Audio language"
              value={audioLang}
              onChange={(e) => setAudioLang(e.target.value as 'English' | 'Bengali' | 'Hindi')}
              className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
            >
              <option value="English">English</option>
              <option value="Bengali">Bengali</option>
              <option value="Hindi">Hindi</option>
            </select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {audioStories.map((story) => {
              const isPlaying = playingId === story.id;
              return (
                <article
                  key={story.id}
                  className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {story.area} · {story.category} · {Math.round(story.durationSec / 60)}m
                      </p>
                      <h3 className="text-sm font-semibold">{story.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleAudio(story)}
                      aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--crayon-plum-bg)] text-[var(--crayon-plum)] hover:opacity-90"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {isPlaying && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full bg-[var(--accent-primary)] transition-[width]"
                        style={{ width: `${audioProgress}%` }}
                      />
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{story.transcript}</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <Headphones className="h-3 w-3" />
                    <span>
                      {story.editorialAttribution} · {audioLang}
                    </span>
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          <DiscoverMap origin={origin} places={filteredPlaces.map((x) => x.place)} heightClassName="h-48 sm:h-72" />

          {filter === 'hidden_gem' && (
            <R2KMascotCallout
              mood="guide"
              speaker="Kolu · Hidden Gem Tip"
              message="Quiet Hooghly ghats and 19th-century lanes are best visited before 10:30 AM or after 4:30 PM."
            />
          )}

          {filter === 'seasonal' && (
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)]">
              Seasonal &amp; Durga Puja discovery: Crowd levels shown reflect historical &amp; editorial baselines (verified Nov 2026), not live crowd sensors.
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPlaces.map(({ place, dist }) => (
              <button
                key={place.id}
                type="button"
                onClick={() => setSelectedPlace({ place, dist })}
                className="group flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-left transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  {place.image ? (
                    <img
                      src={place.image}
                      alt={place.name}
                      onError={(e) => {
                        if (e.currentTarget.dataset.fallbackApplied) return;
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = '/places/victoria-memorial.jpg';
                      }}
                      className="h-36 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-36 w-full items-end bg-[var(--bg-subtle)] p-3">
                      <span className="rounded bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                        {place.subRegion}
                      </span>
                    </div>
                  )}
                  <div className="space-y-2 p-4">
                    <div className="flex w-full items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[var(--accent-primary)]" />
                        {place.area}
                      </span>
                      <span>{dist.toFixed(1)} km</span>
                    </div>

                    <h3 className="text-sm font-semibold leading-snug">{place.name}</h3>
                    <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">{place.description}</p>

                    {place.signatureItems && place.signatureItems.length > 0 && (
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        <Tag className="mr-1 inline h-3 w-3" />
                        {place.signatureItems.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex w-full items-center justify-between border-t border-[var(--border-default)] px-4 py-3 text-[11px] text-[var(--text-muted)]">
                  <span>{place.entryFeeInr === 0 ? 'Free entry' : `Entry ₹${place.entryFeeInr}`}</span>
                  <span>~{place.estimatedDurationMin} min</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <PlaceDetailModal
        place={selectedPlace?.place ?? null}
        distanceKm={selectedPlace?.dist}
        onClose={() => setSelectedPlace(null)}
        onAddToPlan={addMustVisitPlace}
      />
    </div>
  );
}
