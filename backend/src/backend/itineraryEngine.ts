import { PHASE_EXTRA_PLACES } from './kolkataCatalog5Phases';
import { places as apiPlaces } from './store';

export interface EnrichedPlace {
  id: string;
  name: string;
  area: string;
  subRegion: string;
  address: string;
  latitude: number;
  longitude: number;
  category: string;
  classification: string[];
  description: string;
  image?: string;
  openingHours: string;
  entryFeeInr: number;
  estimatedSpendInr: number;
  estimatedDurationMin: number;
  transportAccess: string[];
  crowdLevel: 'low' | 'moderate' | 'high';
  shelterType: 'indoor' | 'covered_arcade' | 'tree_shaded' | 'open_air';
  noiseLevel: 'quiet' | 'moderate' | 'lively';
  streetCue: string;
  wheelchairFriendly: boolean;
  vegetarianFriendly: boolean;
  source: string;
  lastVerified: string;
  verified: boolean;
  signatureItems?: string[];
}

export interface GenerateItineraryRequest {
  origin: {
    latitude: number;
    longitude: number;
    label: string;
    area?: string;
  };
  duration_minutes: number;
  budget: {
    amount: number;
    currency: 'INR';
    scope: 'group' | 'per_person';
  };
  travellers: number;
  transport: string[];
  interests: string[];
  crowd_preference: 'less_crowded' | 'balanced' | 'popular_ok';
  pace: 'relaxed' | 'balanced' | 'packed';
  travel_mode: 'solo' | 'pair';
  food_preference?: 'any' | 'vegetarian' | 'street_food';
  accessibility_required?: boolean;
  avoid_place_ids?: string[];
  visited_place_ids?: string[];
  must_visit_place_ids?: string[];
  weather_condition?: 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid';
  ambient_noise_pref?: 'quiet' | 'moderate' | 'lively';
}

export interface LiveWeatherDetails {
  condition: 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid';
  temperatureC: number | null;
  humidityPercent: number | null;
  source: 'open-meteo' | 'fallback';
}

const weatherCache = new Map<string, { expiresAt: number; data: LiveWeatherDetails }>();

function classifyWeather(temp: number, humidity: number, wmoOrDesc: number | string): LiveWeatherDetails['condition'] {
  if (typeof wmoOrDesc === 'number') {
    if ([63, 65, 81, 82, 95, 96, 99].includes(wmoOrDesc)) return 'heavy_rain';
    if ([51, 53, 55, 61, 80].includes(wmoOrDesc)) return 'monsoon_drizzle';
  } else {
    const d = wmoOrDesc.toLowerCase();
    if (/heavy rain|thunderstorm|torrential/.test(d)) return 'heavy_rain';
    if (/rain|drizzle|shower/.test(d)) return 'monsoon_drizzle';
  }
  if (temp >= 36) return '38C_heat';
  if (humidity >= 82) return 'humid';
  return 'clear';
}

export async function fetchLiveWeatherDetails(
  latitude: number,
  longitude: number
): Promise<LiveWeatherDetails> {
  const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // 1. Primary: Open-Meteo (free, public, no API key)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.ok) {
      const data: any = await res.json();
      const code = Number(data?.current?.weather_code ?? 0);
      const temp = Number(data?.current?.temperature_2m ?? 28);
      const humidity = Number(data?.current?.relative_humidity_2m ?? 60);
      const result: LiveWeatherDetails = {
        condition: classifyWeather(temp, humidity, code),
        temperatureC: Number.isFinite(temp) ? Math.round(temp * 10) / 10 : null,
        humidityPercent: Number.isFinite(humidity) ? Math.round(humidity) : null,
        source: 'open-meteo',
      };
      weatherCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60 * 1000, data: result });
      return result;
    }
  } catch {
    // fall through to secondary public API
  } finally {
    clearTimeout(timer);
  }

  // 2. Backup: wttr.in (free, public, no API key)
  const wttrController = new AbortController();
  const wttrTimer = setTimeout(() => wttrController.abort(), 3000);
  try {
    const wttrUrl = `https://wttr.in/${latitude.toFixed(4)},${longitude.toFixed(4)}?format=j1`;
    const res = await fetch(wttrUrl, { signal: wttrController.signal });
    if (res.ok) {
      const data: any = await res.json();
      const cur = data?.current_condition?.[0];
      const temp = Number(cur?.temp_C ?? 28);
      const humidity = Number(cur?.humidity ?? 60);
      const desc = String(cur?.weatherDesc?.[0]?.value ?? '');
      const result: LiveWeatherDetails = {
        condition: classifyWeather(temp, humidity, desc),
        temperatureC: Number.isFinite(temp) ? Math.round(temp * 10) / 10 : null,
        humidityPercent: Number.isFinite(humidity) ? Math.round(humidity) : null,
        source: 'open-meteo',
      };
      weatherCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60 * 1000, data: result });
      return result;
    }
  } catch {
    // fall through to default
  } finally {
    clearTimeout(wttrTimer);
  }

  return { condition: 'clear', temperatureC: null, humidityPercent: null, source: 'fallback' };
}

export async function fetchLiveWeatherCondition(
  latitude: number,
  longitude: number
): Promise<'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid'> {
  const details = await fetchLiveWeatherDetails(latitude, longitude);
  return details.condition;
}

function estimateLocalTotoFareInr(
  distKm: number,
  weather: 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid'
): number {
  const isRain = weather === 'heavy_rain' || weather === 'monsoon_drizzle';
  const heatExtra = weather === '38C_heat' ? 5 : 0;
  if (distKm <= 2.0) {
    return (isRain ? (weather === 'heavy_rain' ? 20 : 15) : 10) + heatExtra;
  }
  if (distKm <= 4.0) {
    const base = distKm <= 3.0 ? 20 : 30;
    return (isRain ? base + 10 : base) + heatExtra;
  }
  const extra = Math.ceil((distKm - 4.0) * 8);
  return (isRain ? 40 : 30) + extra + heatExtra;
}

function estimateWeatherAwareLegCostInr(
  mode: string,
  distKm: number,
  weather: 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid'
): number {
  if (mode === 'walking') return 0;
  if (mode === 'toto') return estimateLocalTotoFareInr(distKm, weather);
  if (mode === 'auto') {
    const base = 12 + distKm * 10;
    const multiplier =
      weather === 'heavy_rain' ? 1.25 : weather === 'monsoon_drizzle' ? 1.15 : weather === '38C_heat' ? 1.1 : 1.0;
    return Math.round(base * multiplier);
  }
  if (mode === 'taxi') {
    const base = 30 + distKm * 24;
    const multiplier =
      weather === 'heavy_rain' ? 1.3 : weather === 'monsoon_drizzle' || weather === '38C_heat' ? 1.15 : 1.0;
    return Math.round(base * multiplier);
  }
  if (mode === 'metro' || mode === 'local_train') {
    return Math.round(10 + distKm * 2.5);
  }
  return Math.round(10 + distKm * 4);
}

function describeWeatherPricingImpact(
  weather: 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid',
  temperatureC?: number | null
): string {
  switch (weather) {
    case 'heavy_rain':
      return 'Heavy rain surge (+25–30% auto/taxi, +₹10 toto); Metro & train fares unchanged';
    case 'monsoon_drizzle':
      return 'Monsoon drizzle (+15% auto/taxi, +₹5–10 toto); Metro & train fares unchanged';
    case '38C_heat':
      return 'Heatwave AC/sunlight buffer (+15% taxi, +₹5 toto, +₹15 hydration/stop)';
    case 'humid':
      if (temperatureC != null && temperatureC < 28) {
        return 'Cool & humid — standard Kolkata transit & local fares applied';
      }
      return 'High humidity (+₹15 hydration buffer on outdoor stops); standard transit fares';
    default:
      return 'Clear weather — standard Kolkata transit & local fares applied';
  }
}

export interface LiveContextTelemetry {
  gps_area: string;
  time_of_day: string;
  available_time_min: number;
  weather_condition: 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid';
  ambient_noise_pref: 'quiet' | 'moderate' | 'lively';
  crowd_tolerance: 'low' | 'medium' | 'high';
  budget_inr: number;
  total_budget_inr: number;
  budget_scope: 'group' | 'per_person';
  travellers: string;
  travellers_count: number;
  interests: string[];
}

export interface CandidatePlace {
  place_id: string;
  name: string;
  category: string;
  est_cost_inr: number;
  distance_km: number;
  tags?: string[];
}

interface RankedStopOutput {
  place_id: string;
  rank_weight: number;
  whyRecommended: string;
}

const R2K_SYSTEM_PROMPT =
  'You are the R2K Kolkata context-aware ranking engine. Score candidate_places from 0.10 to 1.00 based on live telemetry (gps_area, available_time_min, budget_inr, total_budget_inr, travellers_count, interests, weather_condition, distance_km) and output strict JSON with ranked_stops and concise whyRecommended rationales.';

export async function scoreCandidatesWithLocal2B(
  telemetry: LiveContextTelemetry,
  candidates: CandidatePlace[],
  ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434/api/chat'
): Promise<Map<string, RankedStopOutput>> {
  const resultMap = new Map<string, RankedStopOutput>();
  const validIds = new Set(candidates.map((c) => c.place_id));

  // Enforce deterministic INR & distance pre-filter before LLM scoring
  const feasible = candidates.filter((c) => c.est_cost_inr <= telemetry.budget_inr);
  if (feasible.length === 0) return resultMap;

  const remoteKey = process.env.LLM_API_KEY || process.env.HF_TOKEN || process.env.OPENROUTER_API_KEY;
  const remoteUrl =
    process.env.LLM_API_URL ||
    (process.env.HF_TOKEN
      ? 'https://router.huggingface.co/v1/chat/completions'
      : process.env.OPENROUTER_API_KEY
      ? 'https://openrouter.ai/api/v1/chat/completions'
      : '');
  const useRemote = Boolean(remoteKey && remoteUrl);

  const userPayload = JSON.stringify({
    ...telemetry,
    candidate_places: feasible.map(({ place_id, name, category, est_cost_inr, distance_km, tags }) => ({
      place_id,
      name,
      category,
      est_cost_inr,
      distance_km,
      tags: tags ?? [],
    })),
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), useRemote ? 12000 : 35000);

  try {
    const remoteModel =
      process.env.LLM_MODEL || (process.env.HF_TOKEN ? 'Qwen/Qwen2.5-7B-Instruct' : 'google/gemini-2.0-flash-001');
    const fetchRemote = (withResponseFormat: boolean) =>
      fetch(remoteUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${remoteKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: remoteModel,
          ...(withResponseFormat ? { response_format: { type: 'json_object' } } : {}),
          temperature: 0.15,
          max_tokens: 450,
          messages: [
            { role: 'system', content: R2K_SYSTEM_PROMPT },
            { role: 'user', content: userPayload },
          ],
        }),
      });

    let res = useRemote
      ? await fetchRemote(true)
      : await fetch(ollamaUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: 'r2k-kolkata-2b',
            format: 'json',
            stream: false,
            keep_alive: '10m',
            options: { temperature: 0.15, num_predict: 400 },
            messages: [
              { role: 'system', content: R2K_SYSTEM_PROMPT },
              { role: 'user', content: userPayload },
            ],
          }),
        });

    if (useRemote && res.status === 400) {
      res = await fetchRemote(false);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[R2K-LLM] Inference returned ${res.status}: ${errText.slice(0, 200)}`);
      return resultMap;
    }
    const data: any = await res.json();
    const rawContent = String(useRemote ? data?.choices?.[0]?.message?.content ?? '' : data?.message?.content ?? '');
    const cleaned = rawContent
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned || '{}');

    if (Array.isArray(parsed.ranked_stops)) {
      for (const item of parsed.ranked_stops) {
        if (validIds.has(item.place_id) && typeof item.rank_weight === 'number') {
          resultMap.set(item.place_id, {
            place_id: item.place_id,
            rank_weight: Math.max(0.1, Math.min(1.0, item.rank_weight)),
            whyRecommended: String(item.whyRecommended || '').slice(0, 180),
          });
        }
      }
    }
  } catch {
    // Graceful fallback: itineraryEngine.ts continues with deterministic heuristic weights
  } finally {
    clearTimeout(timeout);
  }

  return resultMap;
}

const ENRICHED_CATALOG: EnrichedPlace[] = [
  {
    id: 'gk-sodepur-panihati',
    name: 'Panihati Mahotsav Tala Ghat',
    area: 'Sodepur / Panihati',
    subRegion: 'Greater Kolkata North',
    address: 'Ganga Ghat Rd, Panihati, Sodepur 700114',
    latitude: 22.6942,
    longitude: 88.3672,
    category: 'river',
    classification: ['hidden_gem', 'heritage', 'neighbourhood', 'nature'],
    description: 'Quiet Hooghly riverfront ghat associated with Chaitanya Mahaprabhu and Danda Mahotsav.',
    image: '/places/panihati-ghat.jpg',
    openingHours: '5:30 AM – 8:30 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 60,
    estimatedDurationMin: 50,
    transportAccess: ['walking', 'auto', 'local_train', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'open_air',
    noiseLevel: 'quiet',
    streetCue: 'Enter via Ganga Ghat Rd; quiet brick steps overlooking Hooghly ferries.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
    signatureItems: ['Chira-doi (pressed rice & curd)', 'Evening riverfront tea'],
  },
  {
    id: 'gk-sodepur-khadi',
    name: 'Sodepur Khadi Pratisthan',
    area: 'Sodepur',
    subRegion: 'Greater Kolkata North',
    address: 'BT Road, Sodepur 700110',
    latitude: 22.6978,
    longitude: 88.3788,
    category: 'heritage',
    classification: ['hidden_gem', 'heritage', 'cultural'],
    description: 'Historic ashram campus established in 1925 where Mahatma Gandhi stayed multiple times.',
    image: '/places/asiatic-society.jpg',
    openingHours: '9:00 AM – 5:30 PM (Closed Sun)',
    entryFeeInr: 0,
    estimatedSpendInr: 40,
    estimatedDurationMin: 45,
    transportAccess: ['walking', 'auto', 'bus', 'local_train', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: '8-min walk off BT Rd; shaded courtyard inside the 1925 ashram gate.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
  },
  {
    id: 'gk-sukchar-ghat',
    name: 'Sukchar Kali Bari & Hooghly Ghat',
    area: 'Sukchar / Sodepur',
    subRegion: 'Greater Kolkata North',
    address: 'Sukchar Monument Rd, BT Rd, Sodepur 700115',
    latitude: 22.7072,
    longitude: 88.3685,
    category: 'river',
    classification: ['hidden_gem', 'heritage', 'neighbourhood'],
    description: 'Quiet riverfront temple & Sukchar Monument stop along the WBTC E-32 / S-32 corridor.',
    image: '/places/kalighat-kali-temple.jpg',
    openingHours: '5:30 AM – 8:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 40,
    estimatedDurationMin: 40,
    transportAccess: ['toto', 'walking', 'bus', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: '10-min Toto ride west from Sukchar Monument on BT Rd to the river.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial & WBTC route verification',
    lastVerified: '2026-12-07',
    verified: true,
    signatureItems: ['Evening bhar chai (₹15)', 'Ghat-side ghugni'],
  },
  {
    id: 'gk-sodepur-girja-adda',
    name: 'Sodepur Girja & Amarabati Park Corners',
    area: 'Sodepur',
    subRegion: 'Greater Kolkata North',
    address: 'Sodepur Girja More, BT Rd, Sodepur 700110',
    latitude: 22.7024,
    longitude: 88.3822,
    category: 'food',
    classification: ['local_favourite', 'food', 'neighbourhood'],
    description: 'Historic church-junction neighbourhood known for evening kochuri, fish fry & parar cha.',
    image: '/places/st-olavs-serampore.jpg',
    openingHours: '6:30 AM – 9:30 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 70,
    estimatedDurationMin: 45,
    transportAccess: ['toto', 'walking', 'bus', 'local_train', 'public_transport'],
    crowdLevel: 'moderate',
    shelterType: 'covered_arcade',
    noiseLevel: 'lively',
    streetCue: 'Right at Sodepur Girja bus stop (WBTC C28 / S-32 / AC-20); 6 mins from station.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial & WBTC route verification',
    lastVerified: '2026-12-07',
    verified: true,
    signatureItems: ['Hing kachori (₹35)', 'Bhar ginger chai (₹15)'],
  },
  {
    id: 'gk-ariadaha-ghat',
    name: 'Ariadaha Riverfront & Belghoria Rathtala',
    area: 'Ariadaha / Kamarhati',
    subRegion: 'Greater Kolkata North',
    address: 'Ariadaha Ghat Rd, Kolkata 700057',
    latitude: 22.6718,
    longitude: 88.3598,
    category: 'river',
    classification: ['hidden_gem', 'heritage', 'nature'],
    description: 'Peaceful residential ghat south of Panihati, starting point of WBTC S-17A.',
    image: '/places/mangal-pandey-park.jpg',
    openingHours: '5:30 AM – 8:30 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 50,
    estimatedDurationMin: 45,
    transportAccess: ['toto', 'bus', 'local_train', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: 'Toto from Rathtala / Kamarhati BT Rd; calm riverfront steps.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial & WBTC route verification',
    lastVerified: '2026-12-07',
    verified: true,
  },
  {
    id: 'gk-baranagar-alambazar',
    name: 'Alambazar Math & Baranagar Terracotta',
    area: 'Baranagar',
    subRegion: 'North Kolkata',
    address: 'Alambazar, Baranagar, Kolkata 700035',
    latitude: 22.6462,
    longitude: 88.3652,
    category: 'heritage',
    classification: ['hidden_gem', 'heritage', 'cultural'],
    description: 'Historic Ramakrishna Order monastery & Hooghly jute-mill era terracotta lanes.',
    image: '/places/bishnupur-terracotta.jpg',
    openingHours: '6:30 AM – 12:00 PM, 4:00 PM – 8:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 40,
    estimatedDurationMin: 50,
    transportAccess: ['metro', 'toto', 'bus', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: '4 mins by Toto from Baranagar Metro or Dunlop.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-12-07',
    verified: true,
  },
  {
    id: 'gk-dumdum-clive',
    name: 'Dum Dum Clive House & Nagerbazar Stalls',
    area: 'Dum Dum',
    subRegion: 'Greater Kolkata North',
    address: 'Clive House Rd / Nagerbazar, Kolkata 700028',
    latitude: 22.6228,
    longitude: 88.4125,
    category: 'heritage',
    classification: ['hidden_gem', 'heritage', 'food'],
    description: '18th-century cantonment landmark paired with Nagerbazar fish kabiraji & mishti.',
    image: '/places/tollygunge-club.jpg',
    openingHours: '8:00 AM – 8:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 130,
    estimatedDurationMin: 55,
    transportAccess: ['metro', 'toto', 'bus', 'local_train', 'public_transport'],
    crowdLevel: 'moderate',
    shelterType: 'covered_arcade',
    noiseLevel: 'moderate',
    streetCue: '8 mins by Toto from Dum Dum Metro / Stn via Nagerbazar.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-12-07',
    verified: true,
    signatureItems: ['Nagerbazar Fish Kabiraji (₹110)', 'Nolen gur sandesh'],
  },
  {
    id: 'gk-belur-math',
    name: 'Belur Math Riverside Lawns',
    area: 'Belur',
    subRegion: 'Howrah / Hooghly West',
    address: 'Belur, Howrah 711202',
    latitude: 22.6327,
    longitude: 88.3563,
    category: 'heritage',
    classification: ['heritage', 'nature', 'quiet'],
    description: 'Silent riverside sanctuary across the Hooghly from Dakshineswar via ₹10 ferry.',
    image: '/places/belur-math.jpg',
    openingHours: '6:00 AM – 11:30 AM, 4:00 PM – 7:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 30,
    estimatedDurationMin: 65,
    transportAccess: ['ferry', 'bus', 'local_train', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: '12-min Hooghly ferry from Dakshineswar Ghat (₹10).',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-12-07',
    verified: true,
  },
  {
    id: 'gk-khardah-shyamsundar',
    name: 'Khardah Shyamsundar Temple & Rasmancha',
    area: 'Khardah',
    subRegion: 'Greater Kolkata North',
    address: 'Khardah Ghat Rd, Khardah 700116',
    latitude: 22.7219,
    longitude: 88.3651,
    category: 'temple',
    classification: ['hidden_gem', 'heritage'],
    description: '16th-century Vaishnava temple complex and riverside ghats a short ride north of Sodepur.',
    image: '/places/maddox-square-puja.jpg',
    openingHours: '6:00 AM – 12:30 PM, 4:00 PM – 8:30 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 80,
    estimatedDurationMin: 55,
    transportAccess: ['auto', 'local_train', 'bus', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'covered_arcade',
    noiseLevel: 'quiet',
    streetCue: 'Covered temple verandah off Khardah Ghat Rd; remove shoes at main arch.',
    wheelchairFriendly: false,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
    signatureItems: ['Temple bhog prasad', 'Local sandesh'],
  },
  {
    id: 'gk-barrackpore-gandhighat',
    name: 'Barrackpore Gandhi Ghat & Mangal Pandey Park',
    area: 'Barrackpore',
    subRegion: 'Greater Kolkata North',
    address: 'Riverside Rd, Barrackpore Cantonment 700120',
    latitude: 22.7606,
    longitude: 88.3627,
    category: 'river',
    classification: ['heritage', 'nature', 'local_favourite'],
    description: 'Tree-lined riverside promenade, 1857 memorial park, and calm Hooghly views.',
    image: '/places/gandhi-ghat-barrackpore.jpg',
    openingHours: '6:00 AM – 7:00 PM',
    entryFeeInr: 10,
    estimatedSpendInr: 120,
    estimatedDurationMin: 75,
    transportAccess: ['local_train', 'auto', 'bus', 'ferry', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: 'Banyan-shaded Riverside Rd promenade; ₹10 park gate facing the ghat.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
    signatureItems: ['Riverfront ghugni'],
  },
  {
    id: 'gk-barrackpore-dadaboudi',
    name: 'Barrackpore Station Road Biryani Quarter',
    area: 'Barrackpore',
    subRegion: 'Greater Kolkata North',
    address: '1 SN Banerjee Rd, Barrackpore 700120',
    latitude: 22.7642,
    longitude: 88.3708,
    category: 'food',
    classification: ['food', 'local_favourite'],
    description: 'Famous Greater Kolkata mutton and chicken biryani kitchens right outside Barrackpore station.',
    image: '/places/barrackpore-biryani.jpg',
    openingHours: '11:30 AM – 10:30 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 340,
    estimatedDurationMin: 60,
    transportAccess: ['walking', 'local_train', 'auto', 'public_transport'],
    crowdLevel: 'high',
    shelterType: 'indoor',
    noiseLevel: 'lively',
    streetCue: '2-min walk east of Barrackpore Stn Platform 1 onto SN Banerjee Rd.',
    wheelchairFriendly: true,
    vegetarianFriendly: false,
    source: 'Merchant & community verified',
    lastVerified: '2026-11-20',
    verified: true,
    signatureItems: ['Kolkata Mutton Biryani (₹320–₹380)', 'Chicken Chaap'],
  },
  {
    id: 'gk-dakshineswar',
    name: 'Dakshineswar Kali Temple & Skywalk',
    area: 'Dakshineswar',
    subRegion: 'North Kolkata',
    address: 'Dakshineswar, Kolkata 700076',
    latitude: 22.655,
    longitude: 88.3575,
    category: 'temple',
    classification: ['iconic', 'heritage', 'cultural'],
    description: '1855 navaratna temple complex on the eastern bank of the Hooghly.',
    image: '/places/dakshineswar-kali-temple.jpg',
    openingHours: '6:00 AM – 12:30 PM, 3:00 PM – 8:30 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 90,
    estimatedDurationMin: 75,
    transportAccess: ['metro', 'local_train', 'bus', 'ferry', 'public_transport'],
    crowdLevel: 'high',
    shelterType: 'covered_arcade',
    noiseLevel: 'lively',
    streetCue: 'Use Skywalk from Dakshineswar Metro; Panchavati garden side is calmer.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Official & editorial',
    lastVerified: '2026-11-18',
    verified: true,
  },
  {
    id: 'gk-adyapeath',
    name: 'Adyapeath Temple & Quiet Gardens',
    area: 'Dakshineswar',
    subRegion: 'North Kolkata',
    address: '50 DD Mondal Ghat Rd, Dakshineswar 700076',
    latitude: 22.6584,
    longitude: 88.3638,
    category: 'temple',
    classification: ['hidden_gem', 'neighbourhood', 'nature'],
    description: 'Peaceful temple courtyard and landscaped gardens a 10-minute walk from Dakshineswar.',
    image: '/places/mp-birla-mandir.jpg',
    openingHours: '5:30 AM – 12:00 PM, 4:00 PM – 8:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 50,
    estimatedDurationMin: 45,
    transportAccess: ['walking', 'auto', 'metro', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: '10-min walk north on DD Mondal Ghat Rd past the main market.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
  },
  {
    id: 'gk-kumartuli',
    name: 'Kumartuli Clay Idol Artisans Quarter',
    area: 'Sovabazar',
    subRegion: 'North Kolkata',
    address: 'Kumartuli St, Sovabazar, Kolkata 700005',
    latitude: 22.5998,
    longitude: 88.3612,
    category: 'culture',
    classification: ['hidden_gem', 'cultural', 'seasonal', 'heritage'],
    description: '300-year-old lanes where clay artisans sculpt Durga and Kali idols year-round.',
    image: '/places/kumartuli-idol-makers.jpg',
    openingHours: '8:00 AM – 7:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 80,
    estimatedDurationMin: 60,
    transportAccess: ['metro', 'walking', 'auto', 'tram', 'public_transport'],
    crowdLevel: 'moderate',
    shelterType: 'covered_arcade',
    noiseLevel: 'moderate',
    streetCue: 'Sovabazar Metro Gate 1 → 8-min walk west into covered clay-atelier lanes.',
    wheelchairFriendly: false,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-18',
    verified: true,
  },
  {
    id: 'gk-sobhazabar-rajbari',
    name: 'Sovabazar Rajbari & North Kolkata Lanes',
    area: 'Sovabazar',
    subRegion: 'North Kolkata',
    address: '36 Raja Nabakrishna St, Kolkata 700005',
    latitude: 22.5966,
    longitude: 88.367,
    category: 'heritage',
    classification: ['heritage', 'seasonal', 'hidden_gem'],
    description: '18th-century mansion courtyard famous for traditional Bonedi Bari Durga Puja.',
    image: '/places/bhowanipore-mallick-bari.jpg',
    openingHours: '9:00 AM – 6:00 PM (Courtyard view)',
    entryFeeInr: 0,
    estimatedSpendInr: 100,
    estimatedDurationMin: 50,
    transportAccess: ['metro', 'walking', 'bus', 'tram', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'covered_arcade',
    noiseLevel: 'quiet',
    streetCue: '36 Raja Nabakrishna St; step through the arched thakurdalan gateway.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
  },
  {
    id: 'gk-college-street',
    name: 'College Street Boi Para & Indian Coffee House',
    area: 'College Street',
    subRegion: 'Central Kolkata',
    address: '15 Bankim Chatterjee St, Kolkata 700073',
    latitude: 22.5762,
    longitude: 88.3636,
    category: 'food',
    classification: ['local_favourite', 'heritage', 'food', 'cultural'],
    description: 'Historic book market paired with filter coffee and mutton cutlets at the 1942 Coffee House.',
    image: '/places/college-street-coffee-house.jpg',
    openingHours: '9:00 AM – 9:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 180,
    estimatedDurationMin: 75,
    transportAccess: ['metro', 'tram', 'bus', 'walking', 'public_transport'],
    crowdLevel: 'moderate',
    shelterType: 'indoor',
    noiseLevel: 'lively',
    streetCue: 'Bankim Chatterjee St under covered book arcades; climb stairs to Coffee House.',
    wheelchairFriendly: false,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-20',
    verified: true,
    signatureItems: ['Infusion Coffee (₹35)', 'Veg/Mutton Cutlet (₹90–₹110)'],
  },
  {
    id: 'gk-bow-barracks',
    name: 'Bow Barracks Anglo-Indian Courtyard',
    area: 'Bowbazar',
    subRegion: 'Central Kolkata',
    address: 'Bow St, Bowbazar, Kolkata 700012',
    latitude: 22.5712,
    longitude: 88.3596,
    category: 'offbeat',
    classification: ['hidden_gem', 'neighbourhood', 'heritage'],
    description: 'Red-brick WWI-era residential enclave with quiet courtyards and heritage bakeries.',
    image: '/places/bow-barracks.jpg',
    openingHours: '8:00 AM – 7:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 120,
    estimatedDurationMin: 40,
    transportAccess: ['metro', 'walking', 'bus', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'open_air',
    noiseLevel: 'quiet',
    streetCue: 'Turn off BB Ganguly St into Bow St; red-brick residential courtyard.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-15',
    verified: true,
  },
  {
    id: 'gk-south-park-cemetery',
    name: 'South Park Street Cemetery',
    area: 'Park Street',
    subRegion: 'Central Kolkata',
    address: '52 Mother Teresa Sarani, Kolkata 700016',
    latitude: 22.5469,
    longitude: 88.3602,
    category: 'heritage',
    classification: ['hidden_gem', 'heritage', 'nature'],
    description: '1767 shaded heritage garden cemetery with quiet stone obelisks away from city traffic.',
    image: '/places/south-park-cemetery.jpg',
    openingHours: '10:00 AM – 5:00 PM',
    entryFeeInr: 20,
    estimatedSpendInr: 40,
    estimatedDurationMin: 50,
    transportAccess: ['bus', 'taxi', 'auto', 'walking', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: '52 Mother Teresa Sarani; iron gate opens into shaded 1767 stone avenues.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-18',
    verified: true,
  },
  {
    id: 'gk-princep-ghat',
    name: 'Princep Ghat Riverfront Promenade',
    area: 'Princep Ghat',
    subRegion: 'Central Kolkata',
    address: 'Fort William, Hastings, Kolkata 700021',
    latitude: 22.5586,
    longitude: 88.3326,
    category: 'river',
    classification: ['iconic', 'nature', 'heritage'],
    description: 'Palladian riverside pavilion overlooking Vidyasagar Setu, ideal at sunset.',
    image: '/places/princep-ghat.jpg',
    openingHours: 'Open 24 hours (Best 4:30 – 7:00 PM)',
    entryFeeInr: 0,
    estimatedSpendInr: 100,
    estimatedDurationMin: 60,
    transportAccess: ['local_train', 'bus', 'ferry', 'taxi', 'public_transport'],
    crowdLevel: 'moderate',
    shelterType: 'open_air',
    noiseLevel: 'moderate',
    streetCue: 'Walk 6 mins south of the white pavilion for quieter benches facing the bridge.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-18',
    verified: true,
  },
  {
    id: 'gk-victoria',
    name: 'Victoria Memorial & Maidan Lawns',
    area: 'Maidan',
    subRegion: 'Central Kolkata',
    address: 'Victoria Memorial Hall, 1 Queens Way, Kolkata 700071',
    latitude: 22.5448,
    longitude: 88.3426,
    category: 'heritage',
    classification: ['iconic', 'heritage', 'nature'],
    description: 'Marble museum and 64-acre landscaped gardens at the southern edge of Maidan.',
    image: '/places/victoria-memorial.jpg',
    openingHours: '10:00 AM – 6:00 PM',
    entryFeeInr: 50,
    estimatedSpendInr: 100,
    estimatedDurationMin: 90,
    transportAccess: ['metro', 'bus', 'tram', 'taxi', 'public_transport'],
    crowdLevel: 'high',
    shelterType: 'open_air',
    noiseLevel: 'moderate',
    streetCue: 'Enter via North Gate (Queen’s Way) after 4:15 PM to avoid tour-bus queues.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Official & editorial',
    lastVerified: '2026-11-20',
    verified: true,
  },
  {
    id: 'gk-vivekananda-park',
    name: 'Vivekananda Park & Southern Avenue Stalls',
    area: 'Southern Avenue',
    subRegion: 'South Kolkata',
    address: 'Southern Ave, Lake Terrace, Kolkata 700029',
    latitude: 22.5143,
    longitude: 88.3563,
    category: 'food',
    classification: ['local_favourite', 'food', 'nature'],
    description: 'Shaded neighbourhood park famous for evening phuchka, jhalmuri, and Rabindra Sarobar walks.',
    image: '/places/park-circus-maidan.jpg',
    openingHours: '5:00 AM – 9:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 90,
    estimatedDurationMin: 60,
    transportAccess: ['metro', 'auto', 'bus', 'walking', 'public_transport'],
    crowdLevel: 'moderate',
    shelterType: 'tree_shaded',
    noiseLevel: 'lively',
    streetCue: 'Southern Ave railing; evening phuchka & jhalmuri carts gather after 4:30 PM.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-20',
    verified: true,
    signatureItems: ['Phuchka (₹40–₹60)', 'Churmur & Jhalmuri (₹40)'],
  },
  {
    id: 'gk-rabindra-sarobar',
    name: 'Rabindra Sarobar Lake Trail',
    area: 'Lake Gardens',
    subRegion: 'South Kolkata',
    address: 'Southern Ave, Kolkata 700029',
    latitude: 22.5112,
    longitude: 88.3601,
    category: 'park',
    classification: ['nature', 'local_favourite', 'hidden_gem'],
    description: 'Quiet 73-acre urban lake park with birdwatching, rowing clubs, and shaded walking paths.',
    image: '/places/rabindra-sarobar.jpg',
    openingHours: '5:00 AM – 9:00 AM, 3:00 PM – 7:00 PM',
    entryFeeInr: 0,
    estimatedSpendInr: 40,
    estimatedDurationMin: 60,
    transportAccess: ['metro', 'local_train', 'walking', 'auto', 'public_transport'],
    crowdLevel: 'low',
    shelterType: 'tree_shaded',
    noiseLevel: 'quiet',
    streetCue: 'Rabindra Sarobar Metro → flat paved lakeside path under banyan canopy.',
    wheelchairFriendly: true,
    vegetarianFriendly: true,
    source: 'Editorial verification',
    lastVerified: '2026-11-18',
    verified: true,
  },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatClock(minutesFrom9AM: number): string {
  const total = 9 * 60 + minutesFrom9AM;
  const h24 = Math.floor(total / 60) % 24;
  const mins = total % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

function buildAllPlaces(): EnrichedPlace[] {
  const map = new Map<string, EnrichedPlace>();
  for (const p of [...ENRICHED_CATALOG, ...PHASE_EXTRA_PLACES]) {
    map.set(p.name.toLowerCase(), p);
  }
  for (const p of apiPlaces) {
    const key = p.name.toLowerCase();
    if (map.has(key)) continue;
    map.set(key, {
      id: p.id,
      name: p.name,
      area: p.area,
      subRegion: 'Kolkata',
      address: `${p.area}, Kolkata`,
      latitude: p.latitude,
      longitude: p.longitude,
      category: p.category,
      classification: p.category === 'food' ? ['food', 'local_favourite'] : ['heritage'],
      description: p.description,
      image: p.image,
      openingHours: 'Check local timings',
      entryFeeInr: p.entryFeeInr ?? 0,
      estimatedSpendInr: (p.entryFeeInr ?? 0) + 80,
      estimatedDurationMin: 60,
      transportAccess: ['public_transport', 'metro', 'bus', 'taxi', 'auto'],
      crowdLevel: 'moderate',
      shelterType: 'open_air',
      noiseLevel: 'moderate',
      streetCue: `${p.area}, Kolkata`,
      wheelchairFriendly: true,
      vegetarianFriendly: true,
      source: 'API catalog',
      lastVerified: '2026-11-01',
      verified: p.verified,
    });
  }
  return Array.from(map.values());
}

const WBTC_ROUTE_HINTS: Record<string, string> = {
  Sodepur: 'WBTC AC-20 / C28 / S-11 / S-32 (BT Rd)',
  'Sodepur / Panihati': 'WBTC E-32 / S-11 / S-32 via Panihati',
  Khardah: 'WBTC C28 / S-11 / S-32 via Khardah Bazar',
  Barrackpore: 'WBTC AC-20 / C28 / C29 / S-32',
  Dakshineswar: 'WBTC AC-23A / AC-50A / C23 / S-17A / S-32A',
  Sovabazar: 'WBTC C28 / S-17A via Sovabazar',
  'College Street': 'WBTC C24 / M-24 / MIDI-1 / S-3A',
  Bowbazar: 'WBTC C42 / S-3A / S-3B / S-17A',
  'Park Street': 'WBTC AC-5 / AC-6 / AC-24 / S-5 / S-7 / S-9A',
  Maidan: 'WBTC AC-4 / AC-12D / S-10 / S-17A',
  'Princep Ghat': 'WBTC C7 / C37 / S-3A (Hastings)',
  'Southern Avenue': 'WBTC C2A / S-5 / S-9A',
  'Lake Gardens': 'WBTC AC-31 / AC-43 / S-31',
};

function buildStopRationale(place: EnrichedPlace, distKm: number, req: GenerateItineraryRequest): string {
  const reasons: string[] = [];
  if (distKm <= 4) reasons.push(`only ${distKm.toFixed(1)} km from ${req.origin.area || req.origin.label}`);
  else reasons.push(`${distKm.toFixed(1)} km along your transit corridor`);

  const matchedTags = place.classification.filter((c) => req.interests.includes(c));
  if (matchedTags.length > 0) {
    reasons.push(`matches ${matchedTags.map((t) => t.replace(/_/g, ' ')).join(' & ')}`);
  }
  if (req.crowd_preference === 'less_crowded' && place.crowdLevel === 'low') {
    reasons.push('low-crowd atmosphere');
  }
  if (place.entryFeeInr === 0) {
    reasons.push('free entry fits budget');
  }
  const busHint = WBTC_ROUTE_HINTS[place.area];
  const transitNote = busHint ? ` Reachable via ${busHint}.` : '';
  return `Chosen because it is ${reasons.join(', ')}.${transitNote}`;
}

export async function runHybridItineraryEngine(req: GenerateItineraryRequest) {
  const allPlaces = buildAllPlaces();
  const warnings: string[] = [];
  const liveWeather = await fetchLiveWeatherDetails(req.origin.latitude, req.origin.longitude);
  const resolvedWeather = req.weather_condition || liveWeather.condition;
  const pricingImpact = describeWeatherPricingImpact(resolvedWeather, liveWeather.temperatureC);
  const totalGroupBudget =
    req.budget.scope === 'per_person' ? req.budget.amount * req.travellers : req.budget.amount;

  const hasFastTransit = req.transport.some((t) =>
    ['metro', 'local_train', 'taxi', 'private_vehicle', 'public_transport'].includes(t)
  );
  const maxRadiusKm =
    req.transport.length === 1 && req.transport[0] === 'walking'
      ? Math.min(5, (req.duration_minutes / 60) * 1.8)
      : hasFastTransit
      ? Math.min(26, Math.max(8, (req.duration_minutes / 60) * 4))
      : Math.min(14, (req.duration_minutes / 60) * 2.5);

  const avoidSet = new Set([...(req.avoid_place_ids || []), ...(req.visited_place_ids || [])]);
  const mustSet = new Set(req.must_visit_place_ids || []);

  // Stage 2-3: Geospatial retrieval & constraint filtering
  let candidates = allPlaces
    .filter((p) => !avoidSet.has(p.id))
    .filter((p) => !req.accessibility_required || p.wheelchairFriendly || mustSet.has(p.id))
    .filter((p) => req.food_preference !== 'vegetarian' || p.vegetarianFriendly || mustSet.has(p.id))
    .map((place) => ({
      place,
      distFromOrigin: haversineKm(req.origin.latitude, req.origin.longitude, place.latitude, place.longitude),
    }))
    .filter((c) => c.distFromOrigin <= maxRadiusKm || mustSet.has(c.place.id));

  if (candidates.length === 0) {
    warnings.push(`Expanded search beyond ${maxRadiusKm.toFixed(1)} km to find verified places near ${req.origin.label}.`);
    candidates = allPlaces
      .filter((p) => !avoidSet.has(p.id))
      .map((place) => ({
        place,
        distFromOrigin: haversineKm(req.origin.latitude, req.origin.longitude, place.latitude, place.longitude),
      }))
      .sort((a, b) => a.distFromOrigin - b.distFromOrigin)
      .slice(0, 6);
  }

  // Stage 4: Multi-factor personalised ranking + local 2B neuro-symbolic scoring
  const interestSet = new Set(req.interests);
  const perPersonBudget = totalGroupBudget / Math.max(1, req.travellers);

  const telemetry: LiveContextTelemetry = {
    gps_area: req.origin.area || req.origin.label,
    time_of_day: new Date().toTimeString().slice(0, 5),
    available_time_min: req.duration_minutes,
    weather_condition: resolvedWeather,
    ambient_noise_pref: req.ambient_noise_pref || (req.crowd_preference === 'less_crowded' ? 'quiet' : 'moderate'),
    crowd_tolerance: req.crowd_preference === 'less_crowded' ? 'low' : req.crowd_preference === 'balanced' ? 'medium' : 'high',
    budget_inr: Math.round(perPersonBudget),
    total_budget_inr: Math.round(totalGroupBudget),
    budget_scope: req.budget.scope,
    travellers: req.travellers === 1 ? 'solo' : req.travel_mode === 'pair' ? 'couple' : 'group',
    travellers_count: req.travellers,
    interests: req.interests,
  };

  // Pre-sort candidates by interest, distance, and budget fit before sending top 10 to the 2B model
  const preSortedForLlm = [...candidates].sort((a, b) => {
    const aInterest = a.place.classification.filter((t) => interestSet.has(t)).length + (interestSet.has(a.place.category) ? 1 : 0);
    const bInterest = b.place.classification.filter((t) => interestSet.has(t)).length + (interestSet.has(b.place.category) ? 1 : 0);
    const aScore = aInterest * 25 - a.distFromOrigin * 2 + (a.place.estimatedSpendInr <= perPersonBudget * 0.4 ? 10 : 0) + (mustSet.has(a.place.id) ? 100 : 0);
    const bScore = bInterest * 25 - b.distFromOrigin * 2 + (b.place.estimatedSpendInr <= perPersonBudget * 0.4 ? 10 : 0) + (mustSet.has(b.place.id) ? 100 : 0);
    return bScore - aScore;
  });

  const llmCandidates: CandidatePlace[] = preSortedForLlm.slice(0, 10).map((c) => ({
    place_id: c.place.id,
    name: c.place.name,
    category: c.place.category,
    est_cost_inr: c.place.estimatedSpendInr,
    distance_km: Number(c.distFromOrigin.toFixed(1)),
    tags: c.place.classification,
  }));

  const llmScores = await scoreCandidatesWithLocal2B(telemetry, llmCandidates);

  const scored = candidates
    .map(({ place, distFromOrigin }) => {
      let score = 0;
      for (const tag of place.classification) {
        if (interestSet.has(tag)) score += 30;
      }
      if (interestSet.has(place.category)) score += 20;
      if (req.crowd_preference === 'less_crowded') {
        if (place.crowdLevel === 'low') score += 30;
        if (place.crowdLevel === 'high') score -= 20;
      }
      if (interestSet.has('hidden_gem') && place.classification.includes('hidden_gem')) {
        score += 24;
      }
      if (place.estimatedSpendInr <= perPersonBudget * 0.35) {
        score += 15;
      }
      // Live weather & ambient noise conditioning
      const weather = resolvedWeather;
      if (weather === 'heavy_rain' || weather === 'monsoon_drizzle') {
        if (place.shelterType === 'indoor' || place.shelterType === 'covered_arcade') score += 40;
        else if (place.shelterType === 'open_air') score -= 45;
      } else if (weather === '38C_heat' || weather === 'humid') {
        if (place.shelterType === 'indoor' || place.shelterType === 'tree_shaded') score += 32;
        else if (place.shelterType === 'open_air') score -= 35;
      } else if (place.shelterType === 'open_air' || place.shelterType === 'tree_shaded') {
        score += 15;
      }

      const noisePref = req.ambient_noise_pref || 'moderate';
      if (noisePref === 'quiet' && place.noiseLevel === 'quiet') score += 22;
      if (noisePref === 'quiet' && place.noiseLevel === 'lively') score -= 18;
      if (noisePref === 'lively' && place.noiseLevel === 'lively') score += 16;

      score += Math.max(0, 32 - distFromOrigin * 1.8);
      const llmBoost = llmScores.get(place.id);
      if (llmBoost) {
        score += Math.round(llmBoost.rank_weight * 40);
      }
      if (mustSet.has(place.id)) score += 200;

      return { place, score, distFromOrigin };
    })
    .sort((a, b) => b.score - a.score);

  const minStops = req.duration_minutes <= 150 ? 2 : req.pace === 'relaxed' ? 3 : 4;
  const targetCount =
    req.pace === 'relaxed'
      ? Math.max(minStops, Math.min(5, Math.floor(req.duration_minutes / 70)))
      : req.pace === 'balanced'
      ? Math.max(minStops, Math.min(6, Math.floor(req.duration_minutes / 55)))
      : Math.max(minStops, Math.min(7, Math.floor(req.duration_minutes / 45)));

  const pool = scored.slice(0, Math.min(scored.length, targetCount + 6)).map((s) => s.place);

  // Stage 6: Nearest-neighbour route ordering constrained by available time & budget
  const remaining = [...pool];
  const ordered: EnrichedPlace[] = [];
  let curLat = req.origin.latitude;
  let curLng = req.origin.longitude;
  let accumMinutes = 0;
  let accumGroupSpend = 0;
  const timeCap = req.duration_minutes * 1.15;

  while (remaining.length > 0 && ordered.length < targetCount) {
    remaining.sort(
      (a, b) => haversineKm(curLat, curLng, a.latitude, a.longitude) - haversineKm(curLat, curLng, b.latitude, b.longitude)
    );
    const next = remaining.shift()!;
    const legKm = Math.max(0.4, Number(haversineKm(curLat, curLng, next.latitude, next.longitude).toFixed(1)));
    const estMode =
      legKm <= 1.0 && req.transport.includes('walking')
        ? 'walking'
        : req.transport.includes('toto') && legKm <= 4.5
        ? 'toto'
        : req.transport.filter((m) => next.transportAccess.includes(m))[0] || req.transport[0] || 'public_transport';
    const estUnitLegCost = estimateWeatherAwareLegCostInr(estMode, legKm, resolvedWeather);
    const estLegCost = estMode === 'taxi' || estMode === 'auto' ? estUnitLegCost : estUnitLegCost * req.travellers;
    const estLegMin = Math.max(8, Math.round(legKm * 4.5));
    const applyHydration =
      resolvedWeather === '38C_heat' ||
      (resolvedWeather === 'humid' && (liveWeather.temperatureC == null || liveWeather.temperatureC >= 28));
    const estHydration =
      applyHydration && (next.shelterType === 'open_air' || next.shelterType === 'tree_shaded')
        ? 15 * req.travellers
        : 0;
    const estStopCost = next.entryFeeInr * req.travellers + Math.max(0, next.estimatedSpendInr - next.entryFeeInr) * req.travellers + estLegCost + estHydration;

    if (ordered.length >= 2) {
      if (accumMinutes + estLegMin + next.estimatedDurationMin > timeCap) continue;
      if (accumGroupSpend + estStopCost > totalGroupBudget && !mustSet.has(next.id)) continue;
    }

    ordered.push(next);
    accumMinutes += estLegMin + next.estimatedDurationMin;
    accumGroupSpend += estStopCost;
    curLat = next.latitude;
    curLng = next.longitude;
  }

  // Stage 7-8: Deterministic budget & time validation
  const stops = [];
  let elapsedMin = 0;
  let prevLat = req.origin.latitude;
  let prevLng = req.origin.longitude;
  let prevLabel = req.origin.label;

  let transportTotal = 0;
  let entryTotal = 0;
  let foodTotal = 0;

  for (const place of ordered) {
    const distKm = Math.max(0.4, Number(haversineKm(prevLat, prevLng, place.latitude, place.longitude).toFixed(1)));
    const sharedModes = req.transport.filter((m) => place.transportAccess.includes(m));
    const preferToto = req.transport.includes('toto') && distKm <= 4.5;
    const mode =
      distKm <= 1.0 && req.transport.includes('walking')
        ? 'walking'
        : preferToto
        ? 'toto'
        : sharedModes[0] || req.transport[0] || 'public_transport';
    const speedKmh =
      mode === 'walking' ? 4.5 : mode === 'metro' || mode === 'local_train' ? 28 : mode === 'toto' ? 16 : 18;
    const legMin = Math.max(8, Math.round((distKm / speedKmh) * 60) + (mode === 'walking' ? 0 : 6));
    const unitLegCost = estimateWeatherAwareLegCostInr(mode, distKm, resolvedWeather);
    const legCostForGroup = mode === 'taxi' || mode === 'auto' ? unitLegCost : unitLegCost * req.travellers;

    const visitMinutes =
      req.pace === 'relaxed' ? place.estimatedDurationMin : Math.max(35, Math.round(place.estimatedDurationMin * 0.85));

    if (elapsedMin + legMin + visitMinutes > req.duration_minutes && stops.length >= 2) {
      break;
    }

    const entryCostForGroup = place.entryFeeInr * req.travellers;
    const applyHydration =
      resolvedWeather === '38C_heat' ||
      (resolvedWeather === 'humid' && (liveWeather.temperatureC == null || liveWeather.temperatureC >= 28));
    const hydrationBuffer =
      applyHydration && (place.shelterType === 'open_air' || place.shelterType === 'tree_shaded')
        ? 15 * req.travellers
        : 0;
    const foodCostForGroup =
      Math.max(0, place.estimatedSpendInr - place.entryFeeInr) * req.travellers + hydrationBuffer;
    const stopTotalCost = legCostForGroup + entryCostForGroup + foodCostForGroup;

    if (stops.length >= 2 && transportTotal + entryTotal + foodTotal + stopTotalCost > totalGroupBudget && !mustSet.has(place.id)) {
      continue;
    }

    elapsedMin += legMin;
    const arrivalTime = formatClock(elapsedMin);
    elapsedMin += visitMinutes;
    const departureTime = formatClock(elapsedMin);

    stops.push({
      order: stops.length + 1,
      place,
      arrivalTime,
      departureTime,
      visitMinutes,
      entryFeeInr: entryCostForGroup,
      foodOrActivityInr: foodCostForGroup,
      whyRecommended:
        llmScores.get(place.id)?.whyRecommended ||
        buildStopRationale(
          place,
          haversineKm(req.origin.latitude, req.origin.longitude, place.latitude, place.longitude),
          req
        ),
      notes: place.signatureItems?.length ? `Try: ${place.signatureItems.join(' · ')}` : place.openingHours,
      legFromPrevious: {
        fromLabel: prevLabel,
        toLabel: place.name,
        distanceKm: distKm,
        durationMin: legMin,
        mode,
        estimatedCostInr: legCostForGroup,
      },
    });

    transportTotal += legCostForGroup;
    entryTotal += entryCostForGroup;
    foodTotal += foodCostForGroup;
    prevLat = place.latitude;
    prevLng = place.longitude;
    prevLabel = place.name;
  }

  const totalEstimatedInr = transportTotal + entryTotal + foodTotal;
  const withinBudget = totalEstimatedInr <= totalGroupBudget;

  if (!withinBudget) {
    warnings.push(
      `Estimated group spend (₹${totalEstimatedInr}) exceeds your ₹${totalGroupBudget} limit by ₹${totalEstimatedInr - totalGroupBudget}.`
    );
  }

  const usedIds = new Set(stops.map((s) => s.place.id));
  const alternatives = scored
    .map((s) => s.place)
    .filter((p) => !usedIds.has(p.id))
    .slice(0, 6);

  return {
    id: `itin-${Date.now()}`,
    title: `${req.origin.area || req.origin.label} · ${Math.round(req.duration_minutes / 60)}h ${
      req.travel_mode === 'pair' ? 'Pair' : 'Solo'
    } Journey`,
    detectedWeather: resolvedWeather,
    liveWeather: {
      condition: resolvedWeather,
      temperatureC: liveWeather.temperatureC,
      humidityPercent: liveWeather.humidityPercent,
      source: liveWeather.source,
      pricingImpact,
    },
    llmUsed: llmScores.size > 0,
    createdAt: new Date().toISOString(),
    totalDurationMinutes: elapsedMin,
    stops,
    budget: {
      transportInr: transportTotal,
      entryFeesInr: entryTotal,
      foodAndLocalInr: foodTotal,
      totalEstimatedInr,
      perPersonInr: Math.round(totalEstimatedInr / Math.max(1, req.travellers)),
      withinBudget,
      budgetLimitInr: totalGroupBudget,
    },
    alternatives,
    warnings,
    dataFreshness: 'Verified Kolkata & Greater Kolkata catalog · Nov 2026',
  };
}
