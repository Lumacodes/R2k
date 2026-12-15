import React, { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CURATED_PLACES, mergeWithApiPlaces, ORIGIN_PRESETS } from '@/data/catalog';
import { api, getStoredToken, setStoredToken } from '@/services/api';
import { distanceKm } from '@/services/itineraryEngine';
import {
  GeneratedItinerary,
  GeoPoint,
  NavTab,
  Place,
  PriceReference,
  RewardsSummary,
  TravelPreferenceProfile,
  UserSession,
} from '@/types/domain';

interface AppStateContextValue {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  isDark: boolean;
  toggleTheme: () => void;
  origin: GeoPoint;
  locationStatus: 'detecting' | 'gps' | 'manual';
  setOrigin: (point: GeoPoint) => void;
  requestGeolocation: () => void;
  quickPlanParams: { budgetAmount: number; travellers: number; durationMinutes: number } | null;
  launchQuickPlan: (params: { budgetAmount: number; travellers: number; durationMinutes: number }) => void;
  clearQuickPlan: () => void;
  places: Place[];
  prices: PriceReference[];
  savedItineraries: GeneratedItinerary[];
  saveItinerary: (itinerary: GeneratedItinerary) => void;
  deleteItinerary: (id: string) => void;
  mustVisitPlaceIds: string[];
  addMustVisitPlace: (place: Place) => void;
  removeMustVisitPlace: (placeId: string) => void;
  preferences: TravelPreferenceProfile;
  updatePreferences: (next: Partial<TravelPreferenceProfile>) => void;
  user: UserSession['user'] | null;
  rewards: RewardsSummary | null;
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_PREFERENCES: TravelPreferenceProfile = {
  preferredBudgetInr: 1500,
  pace: 'relaxed',
  crowdPreference: 'less_crowded',
  foodPreference: 'any',
  interests: ['hidden_gem', 'heritage', 'food'],
  preferredTransport: ['public_transport', 'metro', 'walking'],
  accessibilityNotes: '',
  discoverableForPair: false,
};

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('idea01_theme') === 'dark';
  });
  const [origin, setOriginState] = useState<GeoPoint>(ORIGIN_PRESETS[0]);
  const [locationStatus, setLocationStatus] = useState<'detecting' | 'gps' | 'manual'>('detecting');
  const [quickPlanParams, setQuickPlanParams] = useState<{
    budgetAmount: number;
    travellers: number;
    durationMinutes: number;
  } | null>(null);
  const [places, setPlaces] = useState<Place[]>(CURATED_PLACES);
  const [prices, setPrices] = useState<PriceReference[]>([]);
  const [savedItineraries, setSavedItineraries] = useState<GeneratedItinerary[]>(() => {
    try {
      const raw = localStorage.getItem('idea01_saved_itineraries');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [preferences, setPreferences] = useState<TravelPreferenceProfile>(() => {
    try {
      const raw = localStorage.getItem('idea01_preferences');
      return raw ? { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) } : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });
  const [user, setUser] = useState<UserSession['user'] | null>(null);
  const [rewards, setRewards] = useState<RewardsSummary | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [mustVisitPlaceIds, setMustVisitPlaceIds] = useState<string[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('idea01_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('idea01_theme', 'light');
    }
  }, [isDark]);

  // Load places & prices from existing port-3001 API server
  useEffect(() => {
    api
      .getPlaces()
      .then((res) => {
        if (res?.data?.length) {
          setPlaces(mergeWithApiPlaces(res.data));
        }
      })
      .catch(() => {
        // Offline / API down fallback: curated catalog remains available
      });

    api
      .getPrices()
      .then((res) => {
        if (res?.data?.length) {
          setPrices(
            res.data.map((p) => ({
              id: p.id,
              category: p.category,
              itemName: p.itemName,
              touristPrice: p.touristPrice,
              verifiedPrice: p.verifiedPrice,
              source: p.verified ? 'official_tariff' : 'community_moderated',
              confidence: p.verified ? 'high' : 'medium',
              lastUpdated: p.lastUpdated,
              verified: Boolean(p.verified),
            }))
          );
        }
      })
      .catch(() => {});

    const ensureGuest = () => {
      const savedGuestId = localStorage.getItem('r2k_guest_id') || undefined;
      const savedGuestName = localStorage.getItem('r2k_guest_name') || undefined;
      api
        .guestSession(savedGuestId, savedGuestName)
        .then((session) => {
          setStoredToken(session.token);
          localStorage.setItem('r2k_guest_id', session.user.id);
          localStorage.setItem('r2k_guest_name', session.user.name);
          setUser(session.user);
          return api.getRewardsMe().then(setRewards).catch(() => undefined);
        })
        .catch(() => undefined);
    };

    if (getStoredToken()) {
      api
        .me()
        .then((res) => {
          setUser(res.user);
          return api.getRewardsMe();
        })
        .then((rew) => setRewards(rew))
        .catch(() => {
          setStoredToken(null);
          ensureGuest();
        });
    } else {
      ensureGuest();
    }
  }, []);

  // Subscribe to SSE stream for live price updates
  useEffect(() => {
    const es = new EventSource('/api/events');
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'PRICE_UPDATED' && msg.payload) {
          const item = msg.payload;
          setPrices((prev) => [
            {
              id: item.id,
              category: item.category,
              itemName: item.itemName,
              touristPrice: item.touristPrice,
              verifiedPrice: item.verifiedPrice,
              source: 'official_tariff',
              confidence: 'high',
              lastUpdated: item.lastUpdated || 'Just now',
              verified: true,
            },
            ...prev.filter((p) => p.id !== item.id),
          ]);
        }
      } catch {
        // ignore non-JSON keepalive
      }
    };
    return () => es.close();
  }, []);

  const toggleTheme = () => setIsDark((d) => !d);

  const resolveNearestArea = (lat: number, lng: number): string => {
    let best = ORIGIN_PRESETS[0];
    let minD = Infinity;
    for (const preset of ORIGIN_PRESETS) {
      const d = distanceKm(lat, lng, preset.latitude, preset.longitude);
      if (d < minD) {
        minD = d;
        best = preset;
      }
    }
    return best.area || best.label;
  };

  // Auto-detect location on first load
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationStatus('manual');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const nearestArea = resolveNearestArea(lat, lng);
        setOriginState({
          latitude: lat,
          longitude: lng,
          label: `Near ${nearestArea}`,
          area: nearestArea,
        });
        setLocationStatus('gps');
      },
      () => {
        setLocationStatus('manual');
      },
      { enableHighAccuracy: false, timeout: 4500 }
    );
  }, []);

  const setOrigin = (point: GeoPoint) => {
    setOriginState(point);
    setLocationStatus('manual');
  };

  const requestGeolocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by this browser.');
      return;
    }
    setLocationStatus('detecting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const nearestArea = resolveNearestArea(lat, lng);
        setOriginState({
          latitude: lat,
          longitude: lng,
          label: `Near ${nearestArea}`,
          area: nearestArea,
        });
        setLocationStatus('gps');
        toast.success(`Location detected near ${nearestArea}.`);
      },
      () => {
        setLocationStatus('manual');
        toast.error('Location permission unavailable. You can pick an area manually.');
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  };

  const launchQuickPlan = (params: { budgetAmount: number; travellers: number; durationMinutes: number }) => {
    setQuickPlanParams(params);
    setActiveTab('plan');
  };

  const clearQuickPlan = () => setQuickPlanParams(null);

  const saveItinerary = (itinerary: GeneratedItinerary) => {
    setSavedItineraries((prev) => {
      const next = [itinerary, ...prev.filter((i) => i.id !== itinerary.id)];
      localStorage.setItem('idea01_saved_itineraries', JSON.stringify(next));
      return next;
    });
    toast.success('Itinerary saved to your profile.');
  };

  const deleteItinerary = (id: string) => {
    setSavedItineraries((prev) => {
      const next = prev.filter((i) => i.id !== id);
      localStorage.setItem('idea01_saved_itineraries', JSON.stringify(next));
      return next;
    });
  };

  const addMustVisitPlace = (place: Place) => {
    setMustVisitPlaceIds((prev) => (prev.includes(place.id) ? prev : [...prev, place.id]));
    setActiveTab('plan');
    toast.success(`Added "${place.name}" as a must-visit stop.`);
  };

  const removeMustVisitPlace = (placeId: string) => {
    setMustVisitPlaceIds((prev) => prev.filter((id) => id !== placeId));
  };

  const updatePreferences = (next: Partial<TravelPreferenceProfile>) => {
    setPreferences((prev) => {
      const merged = { ...prev, ...next };
      localStorage.setItem('idea01_preferences', JSON.stringify(merged));
      return merged;
    });
  };

  const openAuthModal = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
  };

  const applySession = async (session: UserSession) => {
    setStoredToken(session.token);
    setUser(session.user);
    setAuthModalOpen(false);
    const rew = await api.getRewardsMe().catch(() => null);
    if (rew) setRewards(rew);
    toast.success(`Signed in as ${session.user.name}`);
  };

  const signIn = async (email: string, password: string) => {
    const session = await api.login(email, password);
    await applySession(session);
  };

  const signUp = async (name: string, email: string, password: string) => {
    const session = await api.signup(name, email, password);
    await applySession(session);
  };

  const signOut = async () => {
    await api.logout().catch(() => {});
    setStoredToken(null);
    setUser(null);
    setRewards(null);
    toast.success('Signed out.');
  };

  return (
    <AppStateContext.Provider
      value={{
        activeTab,
        setActiveTab,
        isDark,
        toggleTheme,
        origin,
        locationStatus,
        setOrigin,
        requestGeolocation,
        quickPlanParams,
        launchQuickPlan,
        clearQuickPlan,
        places,
        prices,
        savedItineraries,
        saveItinerary,
        deleteItinerary,
        mustVisitPlaceIds,
        addMustVisitPlace,
        removeMustVisitPlace,
        preferences,
        updatePreferences,
        user,
        rewards,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
