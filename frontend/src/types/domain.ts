export type NavTab = 'home' | 'plan' | 'discover' | 'bookings' | 'profile';

export interface GeoPoint {
  latitude: number;
  longitude: number;
  label: string;
  area?: string;
}

export type PlaceClassification =
  | 'iconic'
  | 'local_favourite'
  | 'hidden_gem'
  | 'heritage'
  | 'neighbourhood'
  | 'nature'
  | 'food'
  | 'cultural'
  | 'seasonal';

export type TransportMode =
  | 'walking'
  | 'public_transport'
  | 'metro'
  | 'bus'
  | 'local_train'
  | 'tram'
  | 'ferry'
  | 'taxi'
  | 'auto'
  | 'toto'
  | 'private_vehicle';

export type TravelPace = 'relaxed' | 'balanced' | 'packed';
export type CrowdPreference = 'less_crowded' | 'balanced' | 'popular_ok';
export type BudgetScope = 'group' | 'per_person';
export type TravelMode = 'solo' | 'pair' | 'group';
export type WeatherCondition = 'clear' | '38C_heat' | 'monsoon_drizzle' | 'heavy_rain' | 'humid';
export type AmbientNoisePref = 'quiet' | 'moderate' | 'lively';
export type ShelterType = 'indoor' | 'covered_arcade' | 'tree_shaded' | 'open_air';

export interface Place {
  id: string;
  name: string;
  area: string;
  subRegion: string;
  address: string;
  latitude: number;
  longitude: number;
  category: string;
  classification: PlaceClassification[];
  description: string;
  image?: string;
  openingHours: string;
  entryFeeInr: number;
  estimatedSpendInr: number;
  estimatedDurationMin: number;
  transportAccess: TransportMode[];
  crowdLevel: 'low' | 'moderate' | 'high';
  shelterType?: ShelterType;
  noiseLevel?: AmbientNoisePref;
  streetCue?: string;
  source: string;
  lastVerified: string;
  verified: boolean;
  signatureItems?: string[];
}

export interface PriceReference {
  id: string;
  category: 'food' | 'transport' | 'entry' | 'souvenirs' | 'guides';
  itemName: string;
  unit?: string;
  area?: string;
  touristPrice: string;
  verifiedPrice: string;
  source: 'official_tariff' | 'merchant_verified' | 'community_moderated';
  confidence: 'high' | 'medium';
  lastUpdated: string;
  verified: boolean;
}

export interface ItineraryInput {
  origin: GeoPoint;
  durationMinutes: number;
  budgetAmount: number;
  budgetScope: BudgetScope;
  travellers: number;
  transport: TransportMode[];
  interests: string[];
  crowdPreference: CrowdPreference;
  pace: TravelPace;
  travelMode: TravelMode;
  avoidPlaceIds?: string[];
  mustVisitPlaceIds?: string[];
  foodPreference?: 'any' | 'vegetarian' | 'street_food';
  maxDistanceKm?: number;
  weatherCondition?: WeatherCondition;
  ambientNoisePref?: AmbientNoisePref;
}

export interface TravelLeg {
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  durationMin: number;
  mode: TransportMode;
  estimatedCostInr: number;
}

export interface ItineraryStop {
  order: number;
  place: Place;
  arrivalTime: string;
  departureTime: string;
  visitMinutes: number;
  entryFeeInr: number;
  foodOrActivityInr: number;
  whyRecommended?: string;
  notes: string;
  legFromPrevious?: TravelLeg;
}

export interface BudgetBreakdown {
  transportInr: number;
  entryFeesInr: number;
  foodAndLocalInr: number;
  totalEstimatedInr: number;
  perPersonInr: number;
  withinBudget: boolean;
  budgetLimitInr: number;
}

export interface LiveWeatherInfo {
  condition: WeatherCondition;
  temperatureC: number | null;
  humidityPercent: number | null;
  source: 'open-meteo' | 'fallback';
  pricingImpact: string;
}

export interface GeneratedItinerary {
  id: string;
  title: string;
  detectedWeather?: WeatherCondition;
  liveWeather?: LiveWeatherInfo;
  llmUsed?: boolean;
  createdAt: string;
  input: ItineraryInput;
  totalDurationMinutes: number;
  stops: ItineraryStop[];
  budget: BudgetBreakdown;
  alternatives: Place[];
  warnings: string[];
  dataFreshness: string;
}

export interface TravelPreferenceProfile {
  preferredBudgetInr: number;
  pace: TravelPace;
  crowdPreference: CrowdPreference;
  foodPreference: 'any' | 'vegetarian' | 'street_food';
  interests: string[];
  preferredTransport: TransportMode[];
  accessibilityNotes: string;
  discoverableForPair?: boolean;
}

export interface PairTravelRequest {
  id: string;
  displayName: string;
  originArea: string;
  dateLabel: string;
  durationMinutes: number;
  budgetMinInr: number;
  budgetMaxInr: number;
  interests: string[];
  transport: TransportMode[];
  pace: TravelPace;
  crowdPreference: CrowdPreference;
  compatibilityScore: number;
  compatibilityReasons: string[];
  status: 'open' | 'requested' | 'accepted' | 'declined' | 'blocked';
  tripId?: string;
}

export interface TripParticipant {
  userId: string;
  displayName: string;
  role: 'owner' | 'companion';
  status: 'invited' | 'accepted' | 'declined' | 'removed' | 'left';
  individualBudgetInr: number;
  interests: string[];
  latitude?: number;
  longitude?: number;
  etaMinutes?: number;
  lastSeenAt?: string;
}

export interface TripProposal {
  id: string;
  proposedByUserId: string;
  proposedByName: string;
  type: 'add_stop' | 'remove_stop' | 'update_budget';
  summary: string;
  placeId?: string;
  proposedBudgetInr?: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface TripChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SharedTripWorkspace {
  id: string;
  title: string;
  ownerId: string;
  originArea: string;
  originLatitude?: number;
  originLongitude?: number;
  durationMinutes: number;
  budgetModel: 'shared' | 'individual' | 'hybrid';
  sharedBudgetInr: number;
  participants: TripParticipant[];
  stopIds: string[];
  inviteCode?: string;
  proposals: TripProposal[];
  messages?: TripChatMessage[];
  budgetConflict?: {
    hasConflict: boolean;
    message: string;
    alternatives: string[];
  };
  status: 'active' | 'cancelled';
}

export interface HotelListing {
  id: string;
  name: string;
  area: string;
  address: string;
  pricePerNightInr: number;
  memberDiscountPercent: number;
  coinEligible: boolean;
  operatorType: 'direct_partner' | 'external_partner';
  amenities: string[];
  cancellationPolicy: string;
  image: string;
}

export interface TravelPackage {
  id: string;
  title: string;
  area: string;
  durationLabel: string;
  pricePerPersonInr: number;
  maxMemberDiscountedTravellers: 2;
  memberDiscountPercent: number;
  operatorType: 'wego_curated' | 'partner_operated';
  operatorName: string;
  inclusions: string[];
  meetingPoint: string;
  cancellationPolicy: string;
}

export interface UserSession {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    createdAt: string;
  };
}

export interface RewardsSummary {
  userId: string;
  points: number;
  earnHistory: { id: number; action: string; points: number; date: string }[];
}
