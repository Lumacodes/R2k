import {
  GeneratedItinerary,
  ItineraryInput,
  PairTravelRequest,
  PriceReference,
  RewardsSummary,
  SharedTripWorkspace,
  TripChatMessage,
  TripProposal,
  UserSession,
} from '@/types/domain';

const TOKEN_KEY = 'idea01_auth_token';

export function getStoredToken(): string | null {
  return typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers,
    });
  } catch (networkErr) {
    // Retry once in case of a transient proxy hiccup or Render free-tier cold start
    await new Promise((r) => setTimeout(r, 1000));
    try {
      res = await fetch(`/api${path}`, {
        ...init,
        headers,
      });
    } catch {
      throw new Error(
        networkErr instanceof Error && networkErr.message !== 'Failed to fetch'
          ? networkErr.message
          : 'Unable to reach the server. If it is waking up, please wait a few seconds and try again.'
      );
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export interface ApiPlaceRecord {
  id: string;
  name: string;
  area: string;
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  entryFeeInr: number;
  verified: boolean;
  image?: string;
}

export const api = {
  health: () => requestJson<{ ok: boolean; service: string }>('/health'),

  guestSession: (guestId?: string, name?: string) =>
    requestJson<UserSession>('/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ guestId, name }),
    }),

  login: (email: string, password: string) =>
    requestJson<UserSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  signup: (name: string, email: string, password: string) =>
    requestJson<UserSession>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  logout: () => requestJson<void>('/auth/logout', { method: 'POST' }),

  me: () => requestJson<{ user: UserSession['user'] }>('/me'),

  getPlaces: () => requestJson<{ data: ApiPlaceRecord[]; total: number }>('/places'),

  generateItinerary: (input: ItineraryInput) =>
    requestJson<Omit<GeneratedItinerary, 'input'>>('/itineraries/generate', {
      method: 'POST',
      body: JSON.stringify({
        origin: input.origin,
        duration_minutes: input.durationMinutes,
        budget: {
          amount: input.budgetAmount,
          currency: 'INR',
          scope: input.budgetScope,
        },
        travellers: input.travellers,
        transport: input.transport,
        interests: input.interests,
        crowd_preference: input.crowdPreference,
        pace: input.pace,
        travel_mode: input.travelMode,
        food_preference: input.foodPreference,
        avoid_place_ids: input.avoidPlaceIds,
        must_visit_place_ids: input.mustVisitPlaceIds,
        weather_condition: input.weatherCondition,
        ambient_noise_pref: input.ambientNoisePref,
      }),
    }),

  getPrices: () =>
    requestJson<{
      data: Array<{
        id: string;
        category: PriceReference['category'];
        itemName: string;
        touristPrice: string;
        verifiedPrice: string;
        reviewCount: number;
        lastUpdated: string;
        verified?: boolean;
      }>;
      total: number;
    }>('/prices'),

  getRewardsMe: () => requestJson<RewardsSummary>('/rewards/me'),

  // Pair Travel & Shared Trip Workspace
  createTrip: (payload: {
    title: string;
    originArea: string;
    originLatitude: number;
    originLongitude: number;
    durationMinutes: number;
    sharedBudgetInr: number;
    budgetModel?: 'shared' | 'individual' | 'hybrid';
    stopIds: string[];
    interests: string[];
    transport: string[];
    pace: string;
  }) =>
    requestJson<SharedTripWorkspace>('/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTrips: () => requestJson<{ data: SharedTripWorkspace[]; total: number }>('/trips'),

  createInvite: (tripId: string) =>
    requestJson<{ tripId: string; inviteCode: string }>(`/trips/${tripId}/invitations`, {
      method: 'POST',
    }),

  joinTripByCode: (tripIdOrCode: string, inviteCode: string, individualBudgetInr?: number) =>
    requestJson<SharedTripWorkspace>(`/trips/${tripIdOrCode}/join`, {
      method: 'POST',
      body: JSON.stringify({ inviteCode, individualBudgetInr }),
    }),

  leaveTrip: (tripId: string) =>
    requestJson<{ ok: boolean }>(`/trips/${tripId}/leave`, { method: 'POST' }),

  recalculateTrip: (tripId: string, individualBudgetInr: number) =>
    requestJson<SharedTripWorkspace>(`/trips/${tripId}/recalculate`, {
      method: 'POST',
      body: JSON.stringify({ individualBudgetInr }),
    }),

  proposeTripChange: (
    tripId: string,
    payload: { type: TripProposal['type']; summary: string; proposedBudgetInr?: number }
  ) =>
    requestJson<TripProposal>(`/trips/${tripId}/proposals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  respondToProposal: (tripId: string, proposalId: string, decision: 'approved' | 'rejected') =>
    requestJson<TripProposal>(`/trips/${tripId}/proposals/${proposalId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),

  getTrip: (tripId: string) => requestJson<SharedTripWorkspace>(`/trips/${tripId}`),

  sendTripMessage: (tripId: string, text: string) =>
    requestJson<TripChatMessage>(`/trips/${tripId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  publishTravelRequest: (payload: {
    originArea: string;
    originLatitude: number;
    originLongitude: number;
    durationMinutes: number;
    budgetInr: number;
    interests: string[];
    pace: string;
    transport: string[];
  }) =>
    requestJson<{ published: boolean }>('/travel-matches/publish', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  unpublishTravelRequest: () =>
    requestJson<{ published: boolean }>('/travel-matches/publish', { method: 'DELETE' }),

  searchMatches: (payload: {
    originArea: string;
    originLatitude?: number;
    originLongitude?: number;
    budgetInr: number;
    interests: string[];
    pace: string;
    transport: string[];
  }) =>
    requestJson<{ data: PairTravelRequest[]; total: number }>('/travel-matches/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  requestMatch: (matchId: string) =>
    requestJson<{ status: string }>(`/travel-matches/${matchId}/request`, { method: 'POST' }),

  acceptMatch: (
    matchId: string,
    budgetInr: number,
    interests: string[],
    extra?: { tripId?: string; originArea?: string; originLatitude?: number; originLongitude?: number }
  ) =>
    requestJson<{ status: string; trip: SharedTripWorkspace }>(`/travel-matches/${matchId}/accept`, {
      method: 'POST',
      body: JSON.stringify({ budgetInr, interests, ...extra }),
    }),

  updateTripLocation: (
    tripId: string,
    payload: { latitude?: number; longitude?: number; simulateCompanions?: boolean }
  ) =>
    requestJson<SharedTripWorkspace>(`/trips/${tripId}/location`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  declineMatch: (matchId: string) =>
    requestJson<{ status: string }>(`/travel-matches/${matchId}/decline`, { method: 'POST' }),

  blockMatch: (matchId: string) =>
    requestJson<{ status: string }>(`/travel-matches/${matchId}/block`, { method: 'POST' }),

  // Bookings, Membership, Merchants & Audio
  getMembership: () =>
    requestJson<{
      membership: {
        active: boolean;
        planName: string;
        eligibleCreditsInr: number;
        convertedThisCycle: boolean;
        maxDiscountedTravellers: 2;
        expiresAt?: string;
      };
      balance: number;
      ledger: Array<{
        id: string;
        type: string;
        amount: number;
        timestamp: string;
        relatedRef?: string;
        status: string;
      }>;
    }>('/membership'),

  activateMembership: (campaignCode?: string) =>
    requestJson<{ membership: { active: boolean; planName: string; eligibleCreditsInr: number } }>(
      '/membership/activate',
      {
        method: 'POST',
        body: JSON.stringify({ campaignCode }),
      }
    ),

  convertMembershipCredits: () =>
    requestJson<{ balance: number; transaction: { id: string; amount: number } }>(
      '/membership/convert-credits',
      { method: 'POST' }
    ),

  getBookings: () =>
    requestJson<{
      data: Array<{
        id: string;
        kind: 'hotel' | 'package';
        itemTitle: string;
        area: string;
        guests: number;
        memberDiscountInr: number;
        coinsRedeemed: number;
        finalTotalInr: number;
        status: 'confirmed' | 'cancelled';
        cancellationPolicy: string;
      }>;
    }>('/bookings'),

  createRazorpayOrder: (payload: { amount: number; currency?: string; receipt?: string }) =>
    requestJson<{ order_id: string; amount: number; currency: string; key_id?: string }>(
      '/create-order',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  verifyRazorpayPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    requestJson<{ verified: boolean; order_id: string; payment_id: string }>('/verify-payment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createBooking: (payload: {
    kind: 'hotel' | 'package';
    itemId: string;
    itemTitle: string;
    area: string;
    guests: number;
    unitPriceInr: number;
    memberDiscountPercent: number;
    coinsToUse: number;
    cancellationPolicy: string;
  }) =>
    requestJson<{ booking: { id: string; finalTotalInr: number }; balance: number }>('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (id: string) =>
    requestJson<{ booking: { id: string; status: string }; balance: number }>(
      `/bookings/${id}/cancel`,
      { method: 'POST' }
    ),

  getMerchants: () =>
    requestJson<{
      data: Array<{
        id: string;
        name: string;
        category: string;
        area: string;
        address: string;
        offerTitle: string;
        coinCost: number;
        verified: boolean;
        openingHours: string;
      }>;
    }>('/merchants'),

  createMerchantQrToken: (merchantId: string) =>
    requestJson<{
      token: string;
      merchantName: string;
      offerTitle: string;
      coinCost: number;
      expiresInSeconds: number;
    }>('/merchants/qr-token', {
      method: 'POST',
      body: JSON.stringify({ merchantId }),
    }),

  redeemMerchantToken: (token: string) =>
    requestJson<{ ok: boolean; balance: number }>('/merchants/redeem', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  getAudioStories: () =>
    requestJson<{
      data: Array<{
        id: string;
        title: string;
        area: string;
        category: string;
        durationSec: number;
        languages: string[];
        editorialAttribution: string;
        transcript: string;
      }>;
    }>('/audio'),
};
