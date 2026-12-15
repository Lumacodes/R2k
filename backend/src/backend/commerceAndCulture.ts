import { randomUUID } from 'node:crypto';
import { Express, NextFunction, Request, Response } from 'express';
import { rewards } from './store';

export interface LedgerTransaction {
  id: string;
  userId: string;
  type:
    | 'credits_earned'
    | 'membership_conversion'
    | 'booking_redemption'
    | 'merchant_redemption'
    | 'cancellation_reversal'
    | 'expiry';
  amount: number;
  timestamp: string;
  relatedRef?: string;
  status: 'completed' | 'reversed';
  idempotencyKey: string;
}

export interface MembershipRecord {
  userId: string;
  active: boolean;
  planName: string;
  activatedAt?: string;
  expiresAt?: string;
  eligibleCreditsInr: number;
  convertedThisCycle: boolean;
  maxDiscountedTravellers: 2;
  activationSource: 'direct' | 'campaign_code';
}

export interface BookingRecord {
  id: string;
  userId: string;
  kind: 'hotel' | 'package';
  itemId: string;
  itemTitle: string;
  area: string;
  guests: number;
  baseTotalInr: number;
  memberDiscountInr: number;
  coinsRedeemed: number;
  finalTotalInr: number;
  status: 'confirmed' | 'cancelled';
  cancellationPolicy: string;
  createdAt: string;
}

export interface MerchantPartner {
  id: string;
  name: string;
  category: string;
  area: string;
  address: string;
  offerTitle: string;
  coinCost: number;
  verified: boolean;
  openingHours: string;
}

interface QrRedemptionToken {
  token: string;
  userId: string;
  merchantId: string;
  coinCost: number;
  offerTitle: string;
  expiresAt: number;
  used: boolean;
}

export interface AudioStory {
  id: string;
  title: string;
  area: string;
  category: string;
  durationSec: number;
  languages: ('English' | 'Bengali' | 'Hindi')[];
  editorialAttribution: string;
  transcript: string;
}

const memberships = new Map<string, MembershipRecord>();
const ledger: LedgerTransaction[] = [];
const idempotencyKeys = new Set<string>();
const bookings: BookingRecord[] = [];
const qrTokens = new Map<string, QrRedemptionToken>();

const MERCHANTS: MerchantPartner[] = [
  {
    id: 'merch-1',
    name: 'Nalin Chandra Das & Sons',
    category: 'Sweet Shop',
    area: 'North Kolkata / Shyambazar',
    address: '355 Rabindra Sarani, Kolkata 700006',
    offerTitle: '₹100 off heritage sandesh box (min ₹350)',
    coinCost: 150,
    verified: true,
    openingHours: '8:00 AM – 9:30 PM',
  },
  {
    id: 'merch-2',
    name: 'Kumartuli Terracotta Collective',
    category: 'Artisan Handicrafts',
    area: 'Sovabazar',
    address: '14 Kumartuli St, Kolkata 700005',
    offerTitle: '₹150 off hand-painted clay craft',
    coinCost: 200,
    verified: true,
    openingHours: '10:00 AM – 7:00 PM',
  },
  {
    id: 'merch-3',
    name: 'Flurys / Park Street Heritage Bakery',
    category: 'Café & Bakery',
    area: 'Park Street',
    address: '18 Park St, Kolkata 700071',
    offerTitle: 'Complimentary beverage with breakfast',
    coinCost: 180,
    verified: true,
    openingHours: '7:30 AM – 10:00 PM',
  },
];

const AUDIO_STORIES: AudioStory[] = [
  {
    id: 'aud-1',
    title: 'Kumartuli: Clay from the Hooghly',
    area: 'Sovabazar',
    category: 'Heritage & Artisans',
    durationSec: 210,
    languages: ['English', 'Bengali', 'Hindi'],
    editorialAttribution: 'Kolkata Urban Heritage Archive (Editorial)',
    transcript:
      'Every autumn, alluvial clay from the Hooghly riverbank arrives in Kumartuli lanes. Families of potters shape bamboo frames, straw bindings, and river clay into sculptures using techniques passed down across generations.',
  },
  {
    id: 'aud-2',
    title: 'College Street & the 1942 Coffee House',
    area: 'College Street',
    category: 'Food & Neighbourhoods',
    durationSec: 185,
    languages: ['English', 'Bengali'],
    editorialAttribution: 'City Walking Notes (Editorial)',
    transcript:
      'Albert Hall became the Indian Coffee House in 1942. Around its wooden tables, students, writers, and bookbinders debated cinema, poetry, and politics over infusion coffee and mutton cutlets.',
  },
  {
    id: 'aud-3',
    title: 'Barrackpore Cantonment & Riverfront Ghats',
    area: 'Barrackpore',
    category: 'Historical Locations',
    durationSec: 240,
    languages: ['English', 'Bengali', 'Hindi'],
    editorialAttribution: 'Greater Kolkata Archive (Editorial)',
    transcript:
      'North of Sodepur along the Hooghly lies Barrackpore, where 18th-century cantonment avenues meet quiet riverfront ghats and Mangal Pandey Park.',
  },
];

function getOrCreateMembership(userId: string): MembershipRecord {
  let m = memberships.get(userId);
  if (!m) {
    m = {
      userId,
      active: false,
      planName: 'City Travel Pass',
      eligibleCreditsInr: 0,
      convertedThisCycle: false,
      maxDiscountedTravellers: 2,
      activationSource: 'direct',
    };
    memberships.set(userId, m);
  }
  return m;
}

function getBalance(userId: string): number {
  return rewards.get(userId)?.points ?? 0;
}

function recordLedger(tx: Omit<LedgerTransaction, 'id' | 'timestamp'>): { ok: boolean; error?: string; entry?: LedgerTransaction } {
  if (idempotencyKeys.has(tx.idempotencyKey)) {
    return { ok: false, error: 'Duplicate transaction prevented (idempotency key already used)' };
  }

  const current = getBalance(tx.userId);
  if (tx.amount < 0 && current + tx.amount < 0) {
    return { ok: false, error: 'Insufficient travel coin balance' };
  }

  idempotencyKeys.add(tx.idempotencyKey);
  const entry: LedgerTransaction = {
    ...tx,
    id: `tx-${Date.now()}-${randomUUID().slice(0, 4)}`,
    timestamp: new Date().toISOString(),
  };
  ledger.unshift(entry);

  const existing = rewards.get(tx.userId) || { userId: tx.userId, points: 0, earnHistory: [] };
  existing.points = current + tx.amount;
  existing.earnHistory.unshift({
    id: Date.now(),
    action: `${tx.type.replace(/_/g, ' ')}${tx.relatedRef ? ` (${tx.relatedRef})` : ''}`,
    points: tx.amount,
    date: new Date().toLocaleDateString(),
  });
  rewards.set(tx.userId, existing);

  return { ok: true, entry };
}

export function registerCommerceAndCultureRoutes(
  app: Express,
  requireUser: (req: Request, res: Response, next: NextFunction) => void
) {
  // Membership
  app.get('/api/membership', requireUser, (req, res) => {
    const m = getOrCreateMembership(req.user.id);
    const userLedger = ledger.filter((l) => l.userId === req.user.id);
    res.json({ membership: m, balance: getBalance(req.user.id), ledger: userLedger });
  });

  app.post('/api/membership/activate', requireUser, (req, res) => {
    const code = typeof req.body?.campaignCode === 'string' ? req.body.campaignCode.trim().toUpperCase() : '';
    const m = getOrCreateMembership(req.user.id);
    m.active = true;
    m.activatedAt = new Date().toISOString();
    m.expiresAt = new Date(Date.now() + 90 * 86400000).toISOString();
    m.eligibleCreditsInr = 400;
    m.convertedThisCycle = false;
    m.activationSource = code ? 'campaign_code' : 'direct';
    m.planName = code ? `City Travel Pass (${code})` : 'City Travel Pass (Quarterly)';
    res.json({ membership: m });
  });

  // Idempotent conversion of unused eligible membership credits to travel coins
  app.post('/api/membership/convert-credits', requireUser, (req, res) => {
    const m = getOrCreateMembership(req.user.id);
    if (!m.active || m.eligibleCreditsInr <= 0) {
      return res.status(400).json({ error: 'No eligible unused credits available for conversion' });
    }
    if (m.convertedThisCycle) {
      return res.status(409).json({ error: 'Eligible credits already converted for this cycle' });
    }

    const coinsToCredit = m.eligibleCreditsInr; // 1 INR eligible credit = 1 travel coin (published rule)
    const key = `convert-${req.user.id}-${m.activatedAt || 'cycle'}`;
    const result = recordLedger({
      userId: req.user.id,
      type: 'membership_conversion',
      amount: coinsToCredit,
      relatedRef: m.planName,
      status: 'completed',
      idempotencyKey: key,
    });

    if (!result.ok) {
      return res.status(409).json({ error: result.error });
    }

    m.eligibleCreditsInr = 0;
    m.convertedThisCycle = true;
    res.json({ membership: m, balance: getBalance(req.user.id), transaction: result.entry });
  });

  // Bookings (Hotels & Curated Packages)
  app.get('/api/bookings', requireUser, (req, res) => {
    const list = bookings.filter((b) => b.userId === req.user.id);
    res.json({ data: list, total: list.length });
  });

  app.post('/api/bookings', requireUser, (req, res) => {
    const kind = req.body?.kind === 'package' ? 'package' : 'hotel';
    const itemId = String(req.body?.itemId || '');
    const itemTitle = String(req.body?.itemTitle || 'Booking');
    const area = String(req.body?.area || 'Kolkata');
    const guests = Math.max(1, Number(req.body?.guests || 1));
    const unitPriceInr = Math.max(100, Number(req.body?.unitPriceInr || 1000));
    const memberDiscountPercent = Math.max(0, Math.min(25, Number(req.body?.memberDiscountPercent || 0)));
    const coinsToUse = Math.max(0, Math.floor(Number(req.body?.coinsToUse || 0)));
    const cancellationPolicy = String(req.body?.cancellationPolicy || 'Standard cancellation terms apply');

    if (!itemId) return res.status(400).json({ error: 'itemId is required' });

    const m = getOrCreateMembership(req.user.id);
    const baseTotalInr = unitPriceInr * (kind === 'package' ? guests : 1);

    // Enforce max 2 discounted travellers for membership
    const discountedTravellers = m.active ? Math.min(guests, m.maxDiscountedTravellers) : 0;
    const memberDiscountInr =
      kind === 'package'
        ? Math.round(discountedTravellers * unitPriceInr * (memberDiscountPercent / 100))
        : m.active
        ? Math.round(unitPriceInr * (memberDiscountPercent / 100))
        : 0;

    let coinsRedeemed = 0;
    if (coinsToUse > 0) {
      const maxRedeemable = Math.max(0, baseTotalInr - memberDiscountInr);
      const actualCoins = Math.min(coinsToUse, maxRedeemable);
      const tx = recordLedger({
        userId: req.user.id,
        type: 'booking_redemption',
        amount: -actualCoins,
        relatedRef: itemTitle,
        status: 'completed',
        idempotencyKey: String(req.body?.idempotencyKey || `book-${req.user.id}-${Date.now()}`),
      });
      if (!tx.ok) {
        return res.status(400).json({ error: tx.error });
      }
      coinsRedeemed = actualCoins;
    }

    const finalTotalInr = Math.max(0, baseTotalInr - memberDiscountInr - coinsRedeemed);
    const record: BookingRecord = {
      id: `bk-${Date.now()}`,
      userId: req.user.id,
      kind,
      itemId,
      itemTitle,
      area,
      guests,
      baseTotalInr,
      memberDiscountInr,
      coinsRedeemed,
      finalTotalInr,
      status: 'confirmed',
      cancellationPolicy,
      createdAt: new Date().toISOString(),
    };

    bookings.unshift(record);
    res.status(201).json({ booking: record, balance: getBalance(req.user.id) });
  });

  app.post('/api/bookings/:id/cancel', requireUser, (req, res) => {
    const record = bookings.find((b) => b.id === req.params.id && b.userId === req.user.id);
    if (!record) return res.status(404).json({ error: 'Booking not found' });
    if (record.status === 'cancelled') return res.status(409).json({ error: 'Booking already cancelled' });

    record.status = 'cancelled';
    if (record.coinsRedeemed > 0) {
      recordLedger({
        userId: req.user.id,
        type: 'cancellation_reversal',
        amount: record.coinsRedeemed,
        relatedRef: record.id,
        status: 'completed',
        idempotencyKey: `cancel-${record.id}`,
      });
    }

    res.json({ booking: record, balance: getBalance(req.user.id) });
  });

  // Merchant Network & Server-side Single-Use QR Redemption
  app.get('/api/merchants', (_req, res) => {
    res.json({ data: MERCHANTS, total: MERCHANTS.length });
  });

  app.post('/api/merchants/qr-token', requireUser, (req, res) => {
    const merchant = MERCHANTS.find((m) => m.id === req.body?.merchantId);
    if (!merchant) return res.status(404).json({ error: 'Merchant not found' });
    const balance = getBalance(req.user.id);
    if (balance < merchant.coinCost) {
      return res.status(400).json({ error: `Need ${merchant.coinCost} coins (you have ${balance})` });
    }

    const token = `QR-${randomUUID().slice(0, 8).toUpperCase()}`;
    qrTokens.set(token, {
      token,
      userId: req.user.id,
      merchantId: merchant.id,
      coinCost: merchant.coinCost,
      offerTitle: merchant.offerTitle,
      expiresAt: Date.now() + 10 * 60 * 1000,
      used: false,
    });

    // Never encode wallet balance in the token
    res.status(201).json({
      token,
      merchantName: merchant.name,
      offerTitle: merchant.offerTitle,
      coinCost: merchant.coinCost,
      expiresInSeconds: 600,
    });
  });

  app.post('/api/merchants/redeem', requireUser, (req, res) => {
    const tokenStr = typeof req.body?.token === 'string' ? req.body.token.trim().toUpperCase() : '';
    const qr = qrTokens.get(tokenStr);
    if (!qr) return res.status(404).json({ error: 'Invalid redemption token' });
    if (qr.used) return res.status(409).json({ error: 'Redemption token already used' });
    if (Date.now() > qr.expiresAt) return res.status(410).json({ error: 'Redemption token expired' });

    const tx = recordLedger({
      userId: qr.userId,
      type: 'merchant_redemption',
      amount: -qr.coinCost,
      relatedRef: qr.offerTitle,
      status: 'completed',
      idempotencyKey: `qr-${qr.token}`,
    });

    if (!tx.ok) {
      return res.status(400).json({ error: tx.error });
    }

    qr.used = true;
    res.json({ ok: true, transaction: tx.entry, balance: getBalance(qr.userId) });
  });

  // Cultural Audio Experiences (no chatbot or guide rental)
  app.get('/api/audio', (_req, res) => {
    res.json({ data: AUDIO_STORIES, total: AUDIO_STORIES.length });
  });
}
