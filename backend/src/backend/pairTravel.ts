import { randomUUID } from 'node:crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { runHybridItineraryEngine } from './itineraryEngine';

export interface TripParticipant {
  userId: string;
  displayName: string;
  role: 'owner' | 'companion';
  status: 'invited' | 'accepted' | 'declined' | 'removed' | 'left';
  individualBudgetInr: number;
  interests: string[];
  foodPreference?: 'any' | 'vegetarian' | 'street_food';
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

export interface SharedTrip {
  id: string;
  title: string;
  ownerId: string;
  originArea: string;
  originLatitude: number;
  originLongitude: number;
  durationMinutes: number;
  budgetModel: 'shared' | 'individual' | 'hybrid';
  sharedBudgetInr: number;
  transport: string[];
  pace: 'relaxed' | 'balanced' | 'packed';
  crowdPreference: 'less_crowded' | 'balanced' | 'popular_ok';
  participants: TripParticipant[];
  stopIds: string[];
  inviteCode?: string;
  proposals: TripProposal[];
  messages: TripChatMessage[];
  budgetConflict?: {
    hasConflict: boolean;
    message: string;
    alternatives: string[];
  };
  status: 'active' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface PublicTravelRequest {
  id: string;
  userId: string;
  displayName: string;
  originArea: string;
  originLatitude: number;
  originLongitude: number;
  dateLabel: string;
  durationMinutes: number;
  budgetMinInr: number;
  budgetMaxInr: number;
  interests: string[];
  transport: string[];
  pace: 'relaxed' | 'balanced' | 'packed';
  crowdPreference: 'less_crowded' | 'balanced' | 'popular_ok';
  visibility: 'public_area_only' | 'hidden';
  status: 'open' | 'matched' | 'expired';
}

interface MatchInteraction {
  requestId: string;
  requesterId: string;
  status: 'requested' | 'accepted' | 'declined' | 'blocked';
  tripId?: string;
}

const trips: SharedTrip[] = [];
const blockedPairs = new Set<string>();
const matchInteractions = new Map<string, MatchInteraction>();

// Seeded compatible travel requests (approximate areas only, no private details)
// Live travel requests published by real signed-in users (starts empty — no demo profiles)
const travelRequests: PublicTravelRequest[] = [];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function evaluateBudgetConflict(participants: TripParticipant[]): SharedTrip['budgetConflict'] {
  const active = participants.filter((p) => p.status === 'accepted' || p.status === 'invited');
  if (active.length < 2) return undefined;
  const budgets = active.map((p) => p.individualBudgetInr).filter((b) => b > 0);
  if (budgets.length < 2) return undefined;

  const minB = Math.min(...budgets);
  const maxB = Math.max(...budgets);
  if (maxB - minB >= 400) {
    const mid = Math.round((minB + maxB) / 2);
    return {
      hasConflict: true,
      message: `Budget difference detected: ₹${minB} vs ₹${maxB} per person.`,
      alternatives: [
        `Economical shared route capped around ₹${minB} per person (public transit & free heritage stops)`,
        `Hybrid split: shared transit capped at ₹${minB}, optional paid food/attractions up to ₹${mid}`,
      ],
    };
  }
  return { hasConflict: false, message: 'Budgets are aligned.', alternatives: [] };
}

function canAccessTrip(trip: SharedTrip, userId: string): boolean {
  const participant = trip.participants.find((p) => p.userId === userId);
  if (participant) {
    return participant.status === 'accepted' || participant.status === 'invited';
  }
  return trip.ownerId === userId;
}

export function registerPairTravelRoutes(
  app: Express,
  requireUser: (req: Request, res: Response, next: NextFunction) => void
) {
  // Stage 1-10 Server-side Hybrid AI & Geospatial Itinerary Generation Endpoint
  app.post('/api/itineraries/generate', async (req, res) => {
    const result = await runHybridItineraryEngine({
      origin: req.body?.origin || { latitude: 22.6986, longitude: 88.3895, label: 'Sodepur', area: 'Sodepur' },
      duration_minutes: Math.max(120, Math.min(720, Number(req.body?.duration_minutes || 360))),
      budget: {
        amount: Math.max(100, Number(req.body?.budget?.amount || 1500)),
        currency: 'INR',
        scope: req.body?.budget?.scope === 'per_person' ? 'per_person' : 'group',
      },
      travellers: Math.max(1, Number(req.body?.travellers || 1)),
      transport: Array.isArray(req.body?.transport) && req.body.transport.length ? req.body.transport : ['public_transport'],
      interests: Array.isArray(req.body?.interests) && req.body.interests.length ? req.body.interests : ['hidden_gem', 'food', 'heritage'],
      crowd_preference: req.body?.crowd_preference || 'less_crowded',
      pace: req.body?.pace || 'relaxed',
      travel_mode: req.body?.travel_mode === 'pair' ? 'pair' : 'solo',
      food_preference: req.body?.food_preference || 'any',
      accessibility_required: Boolean(req.body?.accessibility_required),
      avoid_place_ids: Array.isArray(req.body?.avoid_place_ids) ? req.body.avoid_place_ids : [],
      visited_place_ids: Array.isArray(req.body?.visited_place_ids) ? req.body.visited_place_ids : [],
      must_visit_place_ids: Array.isArray(req.body?.must_visit_place_ids) ? req.body.must_visit_place_ids : [],
      weather_condition: req.body?.weather_condition,
      ambient_noise_pref: req.body?.ambient_noise_pref,
    });
    res.json(result);
  });

  // List user's trips
  app.get('/api/trips', requireUser, (req, res) => {
    const userTrips = trips.filter((t) => canAccessTrip(t, req.user.id) && t.status !== 'cancelled');
    res.json({ data: userTrips, total: userTrips.length });
  });

  // Create a solo or pair trip workspace
  app.post('/api/trips', requireUser, (req, res) => {
    const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : 'Kolkata Journey';
    const sharedBudgetInr = Math.max(100, Number(req.body?.sharedBudgetInr || 1500));
    const stopIds = Array.isArray(req.body?.stopIds) ? req.body.stopIds.map(String) : [];

    const now = new Date().toISOString();
    const trip: SharedTrip = {
      id: `trip-${Date.now()}`,
      title,
      ownerId: req.user.id,
      originArea: String(req.body?.originArea || 'Sodepur'),
      originLatitude: Number(req.body?.originLatitude || 22.6986),
      originLongitude: Number(req.body?.originLongitude || 88.3895),
      durationMinutes: Number(req.body?.durationMinutes || 360),
      budgetModel: req.body?.budgetModel === 'individual' || req.body?.budgetModel === 'hybrid' ? req.body.budgetModel : 'shared',
      sharedBudgetInr,
      transport: Array.isArray(req.body?.transport) ? req.body.transport : ['public_transport'],
      pace: req.body?.pace || 'relaxed',
      crowdPreference: req.body?.crowdPreference || 'less_crowded',
      participants: [
        {
          userId: req.user.id,
          displayName: req.user.name,
          role: 'owner',
          status: 'accepted',
          individualBudgetInr: sharedBudgetInr,
          interests: Array.isArray(req.body?.interests) ? req.body.interests : ['heritage', 'food'],
          latitude: Number(req.body?.originLatitude || 22.5806),
          longitude: Number(req.body?.originLongitude || 88.3741),
          etaMinutes: 0,
          lastSeenAt: now,
        },
      ],
      stopIds,
      proposals: [],
      messages: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    trips.unshift(trip);
    res.status(201).json(trip);
  });

  // Get single trip (ownership/participant check)
  app.get('/api/trips/:id', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!canAccessTrip(trip, req.user.id)) return res.status(403).json({ error: 'Not authorized to view this trip' });
    res.json(trip);
  });

  // Mode A: Generate invite code for a known companion
  app.post('/api/trips/:id/invitations', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (trip.ownerId !== req.user.id) return res.status(403).json({ error: 'Only trip owner can issue invitations' });

    const code = trip.inviteCode || randomUUID().slice(0, 8).toUpperCase();
    trip.inviteCode = code;
    trip.updatedAt = new Date().toISOString();
    res.json({
      tripId: trip.id,
      inviteCode: code,
      preview: {
        title: trip.title,
        originArea: trip.originArea,
        durationMinutes: trip.durationMinutes,
        sharedBudgetInr: trip.sharedBudgetInr,
      },
    });
  });

  // Join trip via invite code
  app.post('/api/trips/:id/join', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id || t.inviteCode === req.body?.inviteCode);
    if (!trip) return res.status(404).json({ error: 'Trip or invitation not found' });
    if (trip.inviteCode && req.body?.inviteCode && req.body.inviteCode !== trip.inviteCode) {
      return res.status(403).json({ error: 'Invalid invitation code' });
    }

    const existing = trip.participants.find((p) => p.userId === req.user.id);
    const individualBudgetInr = Math.max(100, Number(req.body?.individualBudgetInr || trip.sharedBudgetInr));

    if (existing) {
      existing.status = 'accepted';
      existing.individualBudgetInr = individualBudgetInr;
    } else {
      const offsetLat = trip.originLatitude + 0.0085;
      const offsetLng = trip.originLongitude - 0.0075;
      trip.participants.push({
        userId: req.user.id,
        displayName: req.user.name,
        role: 'companion',
        status: 'accepted',
        individualBudgetInr,
        interests: Array.isArray(req.body?.interests) ? req.body.interests : ['food', 'heritage'],
        latitude: Number(req.body?.latitude || offsetLat),
        longitude: Number(req.body?.longitude || offsetLng),
        etaMinutes: 5,
        lastSeenAt: new Date().toISOString(),
      });
    }

    trip.budgetConflict = evaluateBudgetConflict(trip.participants);
    trip.updatedAt = new Date().toISOString();
    res.json(trip);
  });

  // Live Ola/Uber-style companion location sharing & ETA updates
  app.post('/api/trips/:id/location', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!canAccessTrip(trip, req.user.id)) return res.status(403).json({ error: 'Not authorized' });

    const now = new Date().toISOString();
    const me = trip.participants.find((p) => p.userId === req.user.id);
    if (me && typeof req.body?.latitude === 'number' && typeof req.body?.longitude === 'number') {
      const lat = req.body.latitude;
      const lng = req.body.longitude;
      me.latitude = lat;
      me.longitude = lng;
      const myDist = haversineKm(lat, lng, trip.originLatitude, trip.originLongitude);
      me.etaMinutes = myDist < 0.08 ? 0 : Math.max(1, Math.round(myDist * 4));
      me.lastSeenAt = now;
    }



    trip.updatedAt = now;
    res.json(trip);
  });

  // Leave trip cleanly without corrupting other participant's itinerary
  app.post('/api/trips/:id/leave', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    const participant = trip.participants.find((p) => p.userId === req.user.id);
    if (!participant) return res.status(403).json({ error: 'Not a participant of this trip' });

    participant.status = 'left';
    trip.budgetConflict = evaluateBudgetConflict(trip.participants);
    trip.updatedAt = new Date().toISOString();
    res.json({ ok: true, tripId: trip.id });
  });

  // Joint recalculation & budget conflict resolution
  app.post('/api/trips/:id/recalculate', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!canAccessTrip(trip, req.user.id)) return res.status(403).json({ error: 'Forbidden' });

    if (typeof req.body?.individualBudgetInr === 'number') {
      const me = trip.participants.find((p) => p.userId === req.user.id);
      if (me) me.individualBudgetInr = Math.max(100, req.body.individualBudgetInr);
    }

    trip.budgetConflict = evaluateBudgetConflict(trip.participants);
    trip.updatedAt = new Date().toISOString();
    res.json(trip);
  });

  // Structured trip proposals (no general-purpose chat)
  app.post('/api/trips/:id/proposals', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!canAccessTrip(trip, req.user.id)) return res.status(403).json({ error: 'Forbidden' });

    const proposal: TripProposal = {
      id: `prop-${Date.now()}`,
      proposedByUserId: req.user.id,
      proposedByName: req.user.name,
      type: req.body?.type || 'add_stop',
      summary: String(req.body?.summary || 'Update itinerary'),
      placeId: req.body?.placeId,
      proposedBudgetInr: typeof req.body?.proposedBudgetInr === 'number' ? req.body.proposedBudgetInr : undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    trip.proposals.unshift(proposal);
    trip.updatedAt = new Date().toISOString();
    res.status(201).json(proposal);
  });

  app.post('/api/trips/:id/proposals/:proposalId/respond', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!canAccessTrip(trip, req.user.id)) return res.status(403).json({ error: 'Forbidden' });

    const proposal = trip.proposals.find((p) => p.id === req.params.proposalId);
    if (!proposal) return res.status(404).json({ error: 'Proposal not found' });
    const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
    proposal.status = decision;
    trip.updatedAt = new Date().toISOString();
    res.json(proposal);
  });

  // Companion trip chat messages (scoped to accepted/invited trip participants)
  app.post('/api/trips/:id/messages', requireUser, (req, res) => {
    const trip = trips.find((t) => t.id === req.params.id);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!canAccessTrip(trip, req.user.id)) return res.status(403).json({ error: 'Forbidden' });

    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 500) : '';
    if (!text) return res.status(400).json({ error: 'Message text is required' });

    const now = new Date().toISOString();
    const message: TripChatMessage = {
      id: `msg-${Date.now()}-${randomUUID().slice(0, 6)}`,
      senderId: req.user.id,
      senderName: req.user.name,
      text,
      createdAt: now,
    };
    if (!Array.isArray(trip.messages)) trip.messages = [];
    trip.messages.push(message);
    if (trip.messages.length > 100) {
      trip.messages = trip.messages.slice(-100);
    }
    trip.updatedAt = now;
    res.status(201).json(message);
  });

  // Publish or withdraw the current user's real travel request so nearby users can find them
  app.post('/api/travel-matches/publish', requireUser, (req, res) => {
    const originArea = String(req.body?.originArea || 'Kolkata');
    const originLatitude = Number(req.body?.originLatitude || 22.5806);
    const originLongitude = Number(req.body?.originLongitude || 88.3741);
    const budgetInr = Math.max(100, Number(req.body?.budgetInr || 500));
    const existingIdx = travelRequests.findIndex((r) => r.userId === req.user.id);
    const entry: PublicTravelRequest = {
      id: existingIdx >= 0 ? travelRequests[existingIdx].id : `req-${req.user.id}-${Date.now()}`,
      userId: req.user.id,
      displayName: req.user.name,
      originArea,
      originLatitude,
      originLongitude,
      dateLabel: 'Live Now',
      durationMinutes: Math.max(60, Number(req.body?.durationMinutes || 240)),
      budgetMinInr: Math.max(100, Math.round(budgetInr * 0.75)),
      budgetMaxInr: Math.round(budgetInr * 1.3),
      interests: Array.isArray(req.body?.interests) ? req.body.interests : ['heritage', 'food'],
      transport: Array.isArray(req.body?.transport) ? req.body.transport : ['walking', 'public_transport'],
      pace: req.body?.pace || 'balanced',
      crowdPreference: req.body?.crowdPreference || 'balanced',
      visibility: 'public_area_only',
      status: 'open',
    };
    if (existingIdx >= 0) travelRequests[existingIdx] = entry;
    else travelRequests.unshift(entry);
    res.json({ published: true, request: entry });
  });

  app.delete('/api/travel-matches/publish', requireUser, (req, res) => {
    const idx = travelRequests.findIndex((r) => r.userId === req.user.id);
    if (idx >= 0) travelRequests.splice(idx, 1);
    res.json({ published: false });
  });

  // Mode B: Compatibility Engine Search (approximate areas only, explainable reasons)
  app.post('/api/travel-matches/search', requireUser, (req, res) => {
    const originArea = String(req.body?.originArea || '').toLowerCase();
    const originLat = Number(req.body?.originLatitude || 22.6986);
    const originLng = Number(req.body?.originLongitude || 88.3895);
    const budgetInr = Number(req.body?.budgetInr || 1500);
    const interests: string[] = Array.isArray(req.body?.interests) ? req.body.interests : [];
    const pace = String(req.body?.pace || 'relaxed');
    const transport: string[] = Array.isArray(req.body?.transport) ? req.body.transport : [];

    const results = travelRequests
      .filter((r) => r.userId !== req.user.id && r.visibility === 'public_area_only' && r.status === 'open')
      .filter((r) => !blockedPairs.has(`${req.user.id}:${r.userId}`))
      .filter((r) => {
        const interaction = matchInteractions.get(`${req.user.id}:${r.id}`);
        return !interaction || (interaction.status !== 'declined' && interaction.status !== 'blocked');
      })
      .filter((r) => haversineKm(originLat, originLng, r.originLatitude, r.originLongitude) <= 12)
      .map((r) => {
        const reasons: string[] = [];
        let score = 0;

        const dist = haversineKm(originLat, originLng, r.originLatitude, r.originLongitude);
        if (originArea && r.originArea.toLowerCase().includes(originArea)) {
          score += 35;
          reasons.push(`Same starting area (${r.originArea})`);
        } else if (dist <= 8) {
          score += 22;
          reasons.push(`Nearby starting area (${r.originArea})`);
        }

        if (budgetInr >= r.budgetMinInr - 200 && budgetInr <= r.budgetMaxInr + 300) {
          score += 25;
          reasons.push(`Compatible budget (₹${r.budgetMinInr}–₹${r.budgetMaxInr})`);
        } else {
          reasons.push(`Budget difference: partner ₹${r.budgetMinInr}–₹${r.budgetMaxInr}`);
        }

        const sharedInterests = r.interests.filter((i) => interests.includes(i));
        if (sharedInterests.length > 0) {
          score += sharedInterests.length * 12;
          reasons.push(`Shared interests: ${sharedInterests.join(', ').replace(/_/g, ' ')}`);
        }

        if (r.pace === pace) {
          score += 12;
          reasons.push(`Both prefer ${pace} pace`);
        }

        const sharedTransport = r.transport.filter((t) => transport.includes(t));
        if (sharedTransport.length > 0) {
          score += 10;
          reasons.push(`Compatible transport (${sharedTransport[0].replace(/_/g, ' ')})`);
        }

        const interaction = matchInteractions.get(`${req.user.id}:${r.id}`);
        return {
          id: r.id,
          displayName: r.displayName,
          originArea: r.originArea,
          dateLabel: r.dateLabel,
          durationMinutes: r.durationMinutes,
          budgetMinInr: r.budgetMinInr,
          budgetMaxInr: r.budgetMaxInr,
          interests: r.interests,
          transport: r.transport,
          pace: r.pace,
          crowdPreference: r.crowdPreference,
          compatibilityScore: Math.min(99, score),
          compatibilityReasons: reasons,
          status: interaction?.status || 'open',
          tripId: interaction?.tripId,
        };
      })
      .sort((a, b) => b.compatibilityScore - a.compatibilityScore);

    res.json({ data: results, total: results.length });
  });

  app.post('/api/travel-matches/:id/request', requireUser, (req, res) => {
    const reqItem = travelRequests.find((r) => r.id === req.params.id);
    if (!reqItem) return res.status(404).json({ error: 'Travel request not found' });

    const key = `${req.user.id}:${reqItem.id}`;
    const interaction: MatchInteraction = {
      requestId: reqItem.id,
      requesterId: req.user.id,
      status: 'requested',
    };
    matchInteractions.set(key, interaction);
    res.json(interaction);
  });

  // Mutual acceptance creates or appends to a shared pair/group trip workspace
  app.post('/api/travel-matches/:id/accept', requireUser, (req, res) => {
    const reqItem = travelRequests.find((r) => r.id === req.params.id);
    if (!reqItem) return res.status(404).json({ error: 'Travel request not found' });

    const now = new Date().toISOString();
    const userBudget = Number(req.body?.budgetInr || 1500);
    const partnerBudget = Math.round((reqItem.budgetMinInr + reqItem.budgetMaxInr) / 2);
    const existingTrip = req.body?.tripId ? trips.find((t) => t.id === req.body.tripId) : undefined;

    if (existingTrip && canAccessTrip(existingTrip, req.user.id)) {
      if (!existingTrip.participants.some((p) => p.userId === reqItem.userId)) {
        const dist = haversineKm(reqItem.originLatitude, reqItem.originLongitude, existingTrip.originLatitude, existingTrip.originLongitude);
        existingTrip.participants.push({
          userId: reqItem.userId,
          displayName: reqItem.displayName,
          role: 'companion',
          status: 'accepted',
          individualBudgetInr: partnerBudget,
          interests: reqItem.interests,
          latitude: reqItem.originLatitude,
          longitude: reqItem.originLongitude,
          etaMinutes: Math.max(2, Math.round(dist * 4)),
          lastSeenAt: now,
        });
        existingTrip.sharedBudgetInr += partnerBudget;
        existingTrip.budgetConflict = evaluateBudgetConflict(existingTrip.participants);
        existingTrip.updatedAt = now;
      }
      matchInteractions.set(`${req.user.id}:${reqItem.id}`, {
        requestId: reqItem.id,
        requesterId: req.user.id,
        status: 'accepted',
        tripId: existingTrip.id,
      });
      return res.status(200).json({ status: 'accepted', trip: existingTrip });
    }

    const meetLat = Number(req.body?.originLatitude || reqItem.originLatitude);
    const meetLng = Number(req.body?.originLongitude || reqItem.originLongitude);
    const meetArea = String(req.body?.originArea || reqItem.originArea);
    const partnerDist = haversineKm(reqItem.originLatitude, reqItem.originLongitude, meetLat, meetLng);

    const participants: TripParticipant[] = [
      {
        userId: req.user.id,
        displayName: req.user.name,
        role: 'owner',
        status: 'accepted',
        individualBudgetInr: userBudget,
        interests: Array.isArray(req.body?.interests) ? req.body.interests : ['heritage', 'food'],
        latitude: meetLat,
        longitude: meetLng,
        etaMinutes: 0,
        lastSeenAt: now,
      },
      {
        userId: reqItem.userId,
        displayName: reqItem.displayName,
        role: 'companion',
        status: 'accepted',
        individualBudgetInr: partnerBudget,
        interests: reqItem.interests,
        latitude: reqItem.originLatitude,
        longitude: reqItem.originLongitude,
        etaMinutes: Math.max(2, Math.round(partnerDist * 4)),
        lastSeenAt: now,
      },
    ];

    const sharedTrip: SharedTrip = {
      id: `trip-pair-${Date.now()}`,
      title: `${meetArea} · Shared Journey`,
      ownerId: req.user.id,
      originArea: meetArea,
      originLatitude: meetLat,
      originLongitude: meetLng,
      durationMinutes: reqItem.durationMinutes,
      budgetModel: 'hybrid',
      sharedBudgetInr: userBudget + partnerBudget,
      transport: reqItem.transport,
      pace: reqItem.pace,
      crowdPreference: reqItem.crowdPreference,
      participants,
      stopIds: [],
      proposals: [],
      messages: [],
      budgetConflict: evaluateBudgetConflict(participants),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    trips.unshift(sharedTrip);
    const key = `${req.user.id}:${reqItem.id}`;
    matchInteractions.set(key, {
      requestId: reqItem.id,
      requesterId: req.user.id,
      status: 'accepted',
      tripId: sharedTrip.id,
    });

    res.status(201).json({ status: 'accepted', trip: sharedTrip });
  });

  app.post('/api/travel-matches/:id/decline', requireUser, (req, res) => {
    const requestId = String(req.params.id);
    const key = `${req.user.id}:${requestId}`;
    matchInteractions.set(key, {
      requestId,
      requesterId: req.user.id,
      status: 'declined',
    });
    res.json({ status: 'declined' });
  });

  app.post('/api/travel-matches/:id/block', requireUser, (req, res) => {
    const reqItem = travelRequests.find((r) => r.id === req.params.id);
    if (reqItem) {
      blockedPairs.add(`${req.user.id}:${reqItem.userId}`);
    }
    const requestId = String(req.params.id);
    const key = `${req.user.id}:${requestId}`;
    matchInteractions.set(key, {
      requestId,
      requesterId: req.user.id,
      status: 'blocked',
    });
    res.json({ status: 'blocked' });
  });
}
