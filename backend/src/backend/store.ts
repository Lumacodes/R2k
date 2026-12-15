import { DashboardSummary, PlaceRecord, SafetyReport, SafetySnapshot } from './contracts';
import { KOLKATA_PLACES } from '../data/places';
import { GUIDES } from '../data/guides';
import { PRODUCTS } from '../data/products';

export interface BackendUser {
  id: string;
  email: string;
  name: string;
  role: 'traveler' | 'guide' | 'moderator' | 'admin';
  password: string;
  createdAt: string;
}

export interface BackendItinerary {
  id: string;
  userId: string;
  title: string;
  city: string;
  stops: { placeId: string; placeName: string; time: string; order: number }[];
  createdAt: string;
}

export interface RewardsRecord {
  userId: string;
  points: number;
  earnHistory: { id: number; action: string; points: number; date: string }[];
}

export interface ManagedGuide {
  id: string;
  name: string;
  category: string;
  bio: string;
  hourlyRate: number;
  verified: boolean;
  image?: string;
}

export interface ManagedProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  vendor: string;
  description: string;
  active: boolean;
  image?: string;
  area?: string;
  rating?: number;
  reviews?: number;
}

export interface ManagedPriceItem {
  id: string;
  category: 'food' | 'transport' | 'guides' | 'souvenirs' | 'entry';
  itemName: string;
  touristPrice: string;
  verifiedPrice: string;
  reviewCount: number;
  lastUpdated: string;
  verified?: boolean;
}

const now = () => new Date().toISOString();

export const users: BackendUser[] = [
  { id: 'user-traveler', email: 'traveler@demo.com', name: 'Traveler', role: 'traveler', password: 'demo123', createdAt: now() },
  { id: 'user-explorer', email: 'explorer@demo.com', name: 'Explorer', role: 'traveler', password: 'demo456', createdAt: now() },
  { id: 'user-foodie', email: 'foodie@demo.com', name: 'Foodie', role: 'traveler', password: 'demo789', createdAt: now() },
  { id: 'user-admin', email: 'admin@demo.com', name: 'WeGo Admin', role: 'admin', password: 'admin123', createdAt: now() },
];

export const places: PlaceRecord[] = KOLKATA_PLACES.map((place) => ({
  id: place.id,
  name: place.name,
  area: place.area,
  category: place.category,
  description: place.description,
  latitude: place.latLng.lat,
  longitude: place.latLng.lng,
  entryFeeInr: place.entryFee,
  verified: true,
  image: place.image,
}));

export const safetyReports: SafetyReport[] = [
  {
    id: 'rep-1',
    title: 'Kalighat Mandir Priest VIP Darshan Scam',
    description: 'Unauthorized priest guides demand ₹500–2,000 claiming general queues are closed. General entry is 100% free.',
    category: 'scam',
    severity: 'critical',
    latitude: 22.5197,
    longitude: 88.3422,
    reportedAt: new Date(Date.now() - 3600000).toISOString(),
    status: 'verified',
  },
  {
    id: 'rep-2',
    title: 'Strand Road Heavy Monsoon Waterlogging',
    description: 'Heavy rainfall has flooded Strand Road approach near Howrah Bridge. Traffic delayed 35–45 minutes.',
    category: 'hazard',
    severity: 'warning',
    latitude: 22.5851,
    longitude: 88.3468,
    reportedAt: new Date(Date.now() - 7200000).toISOString(),
    status: 'verified',
  },
  {
    id: 'rep-3',
    title: 'Auto Meter Refusal & Overcharging',
    description: 'Auto rickshaw drivers outside Howrah Station refuse meter fares and demand ₹200 flat rates.',
    category: 'overcharge',
    severity: 'warning',
    latitude: 22.5808,
    longitude: 88.3464,
    reportedAt: new Date(Date.now() - 10800000).toISOString(),
    status: 'verified',
  },
  {
    id: 'rep-4',
    title: 'New Market Shopping Middlemen Scam',
    description: 'Touts near Lindsay St offer fake silk discounts while charging 300% markup on handicrafts.',
    category: 'scam',
    severity: 'warning',
    latitude: 22.5638,
    longitude: 88.3517,
    reportedAt: new Date(Date.now() - 14400000).toISOString(),
    status: 'verified',
  },
];
export const itineraries: BackendItinerary[] = [];
export const rewards = new Map<string, RewardsRecord>([
  ['user-traveler', { userId: 'user-traveler', points: 1247, earnHistory: [] }],
  ['user-explorer', { userId: 'user-explorer', points: 1247, earnHistory: [] }],
  ['user-foodie', { userId: 'user-foodie', points: 1247, earnHistory: [] }],
  ['user-admin', { userId: 'user-admin', points: 0, earnHistory: [] }],
]);
export const guides: ManagedGuide[] = GUIDES.map((guide) => ({
  id: guide.id,
  name: guide.name,
  category: guide.category,
  bio: guide.bio,
  hourlyRate: guide.hourlyRate,
  verified: true,
  image: guide.avatar,
}));
export const products: ManagedProduct[] = PRODUCTS.map((product) => ({
  id: product.id,
  name: product.name,
  category: product.category,
  price: product.price,
  vendor: product.vendor,
  description: product.description,
  active: true,
  image: product.image,
  area: product.area,
  rating: product.rating,
  reviews: product.reviews,
}));

export const priceItems: ManagedPriceItem[] = [
  { id: 'price-1', category: 'food', itemName: 'Puchka (plate of 6)', touristPrice: '₹100–150', verifiedPrice: '₹40–60', reviewCount: 234, lastUpdated: 'Just now', verified: true },
  { id: 'price-2', category: 'transport', itemName: 'Auto Rickshaw (5km)', touristPrice: '₹200', verifiedPrice: '₹80–100', reviewCount: 456, lastUpdated: '10 mins ago', verified: true },
  { id: 'price-3', category: 'guides', itemName: 'Tour Guide (per hour)', touristPrice: '₹2,000', verifiedPrice: '₹500', reviewCount: 89, lastUpdated: '1 hour ago', verified: true },
  { id: 'price-4', category: 'souvenirs', itemName: 'Kumartuli Clay Idol', touristPrice: '₹1,200', verifiedPrice: '₹400–600', reviewCount: 67, lastUpdated: '2 hours ago', verified: true },
  { id: 'price-5', category: 'food', itemName: 'Kathi Roll (Chicken, Park St)', touristPrice: '₹220', verifiedPrice: '₹90–120', reviewCount: 198, lastUpdated: '30 mins ago', verified: true },
  { id: 'price-6', category: 'transport', itemName: 'Yellow Taxi (10km)', touristPrice: '₹450', verifiedPrice: '₹180–220', reviewCount: 312, lastUpdated: '15 mins ago', verified: true },
  { id: 'price-7', category: 'transport', itemName: 'Hooghly Ferry (one way)', touristPrice: '₹20', verifiedPrice: '₹6–8', reviewCount: 142, lastUpdated: '1 hour ago', verified: true },
  { id: 'price-8', category: 'food', itemName: 'Kulhad Masala Chai', touristPrice: '₹40–50', verifiedPrice: '₹10–20', reviewCount: 521, lastUpdated: '5 mins ago', verified: true },
];

export function getSafetySnapshot(): SafetySnapshot {
  const activeReports = safetyReports.filter((report) => report.status === 'verified');
  return {
    status: activeReports.some((report) => report.severity === 'critical') ? 'unsafe' : 'safe',
    message: activeReports.length > 0
      ? 'Recent reports are being monitored. Stay in busy, well-lit areas.'
      : 'Kolkata is currently marked as a safe traveler zone.',
    activeAlertCount: activeReports.length,
    updatedAt: now(),
  };
}

export function getDashboardSummary(): DashboardSummary {
  const verifiedReports = safetyReports.filter((report) => report.status === 'verified');
  return {
    activeUsers: users.filter((user) => user.role === 'traveler').length,
    places: places.length,
    pendingReports: safetyReports.filter((report) => report.status === 'pending').length,
    activeSafetyAlerts: verifiedReports.length,
    pointsIssuedToday: Array.from(rewards.values()).reduce((sum, reward) => sum + reward.points, 0),
    updatedAt: now(),
  };
}