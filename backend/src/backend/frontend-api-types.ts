// src/app/types/api.ts
/**
 * API Types & Data Models for Gamified Travel App Backend
 * This file outlines the database schemas and API contract
 */

// ============ USER TYPES ============
export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  level: number;
  xp: number;
  totalPoints: number;
  tier: 'traveler' | 'explorer' | 'adventurer' | 'legend';
  createdAt: Date;
  stats: UserStats;
  preferences: TravelPreferences;
}

export interface UserStats {
  placesVisited: number;
  reviewsWritten: number;
  photosShared: number;
  badgesEarned: number;
  travelersHelped: number;
}

export interface TravelPreferences {
  languages: string[];
  budgetLevel: 'budget' | 'mid' | 'luxury';
  interests: string[];
  safetyAlertPreferences: {
    notifications: boolean;
    frequencyLevel: 'critical' | 'all';
  };
  favoriteCategories: string[];
}

// ============ GUIDE TYPES ============
export interface Guide {
  id: string;
  userId: string;
  name: string;
  avatar: string;
  category: string;
  bio?: string;
  languages: string[];
  rating: number;
  reviewCount: number;
  experience: string;
  verifiedTours: number;
  trustScore: number;
  priceRange: {
    min: number;
    max: number;
    currency: 'INR';
  };
  specialties: string[];
  rewardPerTour: number;
  location: {
    latitude: number;
    longitude: number;
    city: string;
  };
  tags: GuideTag[];
  verifiedBadge: boolean;
  createdAt: Date;
  reviews?: GuideReview[];
}

export type GuideTag = 'budget-friendly' | 'popular' | 'quick-trip' | 'newly-verified';

export interface GuideReview {
  id: string;
  authorId: string;
  guideId: string;
  rating: number;
  comment: string;
  tourCategory: string;
  createdAt: Date;
}

// ============ PLACE/ATTRACTION TYPES ============
export interface Place {
  id: string;
  name: string;
  category: 'heritage' | 'food' | 'adventure' | 'wellness' | 'shopping';
  description: string;
  image: string;
  latitude: number;
  longitude: number;
  distance?: number;
  rating: number;
  reviewCount: number;
  duration: string;
  verified: boolean;
  timings?: {
    open: string;
    close: string;
    daysOpen: string;
  };
  bookletInfo?: {
    history: string;
    facts: string[];
    funTrivia?: string;
  };
  nearbyFood?: NearbyFood[];
}

export interface NearbyFood {
  id: string;
  name: string;
  type: 'budget' | 'premium';
  distance: string;
  priceRange: string;
  cuisine?: string;
}

// ============ PRICE TRANSPARENCY TYPES ============
export interface PriceData {
  id: string;
  itemName: string;
  category: 'food' | 'transport' | 'guides' | 'souvenirs' | 'activities';
  touristPrice: string;
  verifiedPrice: string;
  savingsPercentage: number;
  reviewCount: number;
  location: string;
  lastUpdated: Date;
  verifiedSources: number;
}

export interface PriceSuggestion {
  id: string;
  itemName: string;
  location: string;
  suggestedPrice: string;
  userRating: number;
  createdAt: Date;
  status: 'pending' | 'approved' | 'rejected';
}

// ============ ITINERARY TYPES ============
export interface Itinerary {
  id: string;
  userId: string;
  title: string;
  startDate: Date;
  endDate: Date;
  city: string;
  stops: ItineraryStop[];
  totalDistance: number;
  estimatedDuration: number;
  estimatedRewards: number;
  isPublic: boolean;
  createdAt: Date;
}

export interface ItineraryStop {
  id: string;
  placeId: string;
  place: Place;
  time: string;
  duration: string;
  notes: string;
  travelTime?: string;
  reward: number;
  images?: string[];
  order: number;
}

// ============ REWARDS TYPES ============
export interface RewardsAccount {
  userId: string;
  totalPoints: number;
  redeemedPoints: number;
  availablePoints: number;
  activeCoupons: Coupon[];
  earnHistory: EarnHistory[];
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
}

export interface Coupon {
  id: string;
  title: string;
  code: string;
  discountType: 'percentage' | 'fixed' | 'free';
  discountValue: number | string;
  category: string;
  expiryDate: Date;
  maxUsageCount: number;
  usageCount: number;
  color: string;
}

export interface EarnHistory {
  id: string;
  userId: string;
  action: string;
  pointsEarned: number;
  date: Date;
  actionType: 'visit' | 'review' | 'photo' | 'helpful' | 'guide_hire';
}

// ============ SAFETY ALERT TYPES ============
export type SafetyStatus = 'safe' | 'unsafe';

export interface SafetyAlert {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'warning' | 'info';
  location: {
    latitude: number;
    longitude: number;
    radius: number; // in meters
  };
  category: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  sourceCount: number; // number of reports
}

// ============ API ENDPOINTS ============
/**
 * Authentication Endpoints:
 * POST   /api/auth/signup
 * POST   /api/auth/login
 * POST   /api/auth/logout
 * POST   /api/auth/refresh-token
 * 
 * User Endpoints:
 * GET    /api/users/:id
 * PUT    /api/users/:id
 * GET    /api/users/:id/stats
 * PUT    /api/users/:id/preferences
 * 
 * Guide Endpoints:
 * GET    /api/guides
 * GET    /api/guides/:id
 * POST   /api/guides/:id/reviews
 * GET    /api/guides/:id/reviews
 * GET    /api/guides/search?q=&location=&radius=
 * 
 * Place Endpoints:
 * GET    /api/places
 * GET    /api/places/:id
 * GET    /api/places/nearby?lat=&lng=&radius=
 * POST   /api/places/:id/reviews
 * 
 * Price Endpoints:
 * GET    /api/prices
 * GET    /api/prices/:id
 * POST   /api/prices/suggestions
 * GET    /api/prices/compare?item=&location=
 * 
 * Itinerary Endpoints:
 * GET    /api/itineraries
 * POST   /api/itineraries
 * GET    /api/itineraries/:id
 * PUT    /api/itineraries/:id
 * DELETE /api/itineraries/:id
 * POST   /api/itineraries/:id/stops
 * 
 * Rewards Endpoints:
 * GET    /api/rewards/balance
 * GET    /api/rewards/coupons
 * POST   /api/rewards/redeem
 * GET    /api/rewards/history
 * 
 * Safety Endpoints:
 * GET    /api/safety/alerts
 * GET    /api/safety/alerts?lat=&lng=&radius=
 * POST   /api/safety/report
 * 
 * Search Endpoints:
 * GET    /api/search?q=&type=place|guide|food
 * GET    /api/trending
 */

// ============ ERROR HANDLING ============
export interface APIError {
  code: string;
  message: string;
  details?: Record<string, any>;
  timestamp: Date;
}

// ============ PAGINATION ============
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
