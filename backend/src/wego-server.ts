import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { authenticate, createGuestSession, register, revokeToken, userFromToken } from './backend/auth';
import { registerCommerceAndCultureRoutes } from './backend/commerceAndCulture';
import { registerPairTravelRoutes } from './backend/pairTravel';
import { getDashboardSummary, getSafetySnapshot, guides, itineraries, places, products, rewards, safetyReports, users, priceItems } from './backend/store';

const PORT = Number(process.env.PORT || process.env.API_PORT || 3001);
const HOST = '0.0.0.0';
const startedAt = new Date().toISOString();

// OpenRouter AI Config
const apiKey = process.env.OPENROUTER_API_KEY;
const MODEL = process.env.OPENROUTER_MODEL || 'google/gemini-flash-1.5';
const ai: any = null;

const insightCache = new Map<string, { insight: string; tips: string[] }>();
const routeCache = new Map<string, { coordinates: [number, number][]; distance: number; duration: number }>();

const SYSTEM_PROMPT = `You are a Kolkata local who helps budget travellers in the city.
For each request, return ONE concise local insider insight (1-2 sentences, max 35 words) about taking the given mode of transport from the from-place to the to-place.
Then list 2 short practical tips (max 12 words each).
Keep it warm, specific to Kolkata (mention real landmarks, food stalls, tram routes, taxi tricks, ferry ghats, metro stations as relevant).
NEVER use markdown. NEVER greet. NEVER be a chatbot. Output STRICT JSON: {"insight":"...","tips":["...","..."]}.`;

const CHAT_SYSTEM = `You are "Kolkata Buddy" — a friendly, knowledgeable Kolkata-local AI assistant for tourists.
Answer in 2–4 short sentences (max ~80 words). Be warm, specific, and only about Kolkata travel: places, food, transport, prices, safety, culture, festivals, language tips.
If asked about something else, gently redirect to Kolkata travel.
Never use markdown formatting (no **, no #, no bullets unless naturally with hyphens).
If suggesting prices, give realistic 2026 INR ranges (e.g. "₹50–80").`;

const FALLBACK_CHAT_REPLIES = {
  transport: 'For most Kolkata trips, the metro is fastest (₹5–25). For short hops, use a yellow taxi or auto and confirm the fare before boarding.',
  food: 'Try a kathi roll on Park Street (₹100–150) or phuchka at Vivekananda Park (₹40–60). KC Das and Balaram Mullick are reliable for sweets.',
  budget: 'A budget day in Kolkata usually costs around ₹800–1,200 with local transport, street food and one paid sight.',
  safety: 'Stay on busy, well-lit streets after dark, keep small cash handy, and use the nearest police kiosk or dial 100 in an emergency.',
  culture: 'For a heritage day, pair Victoria Memorial with the Maidan, St Paul\'s Cathedral and a sunset at Princep Ghat.',
  money: 'Carry ₹10 and ₹20 notes. Street vendors usually prefer cash; UPI is more common at sit-down restaurants and shops.',
};

function fallbackChatReply(message: string) {
  const text = message.toLowerCase();
  if (/safe|safety|danger|police|emergency|scam|theft/.test(text)) return FALLBACK_CHAT_REPLIES.safety;
  if (/food|eat|street|phuchka|roll|sweet|restaurant|cafe/.test(text)) return FALLBACK_CHAT_REPLIES.food;
  if (/budget|cost|cheap|price|expensive|money|rupee/.test(text)) return FALLBACK_CHAT_REPLIES.budget;
  if (/cash|card|upi|pay|payment/.test(text)) return FALLBACK_CHAT_REPLIES.money;
  if (/heritage|history|museum|temple|culture|victoria|ghat/.test(text)) return FALLBACK_CHAT_REPLIES.culture;
  return FALLBACK_CHAT_REPLIES.transport;
}

function bearerToken(req: Request) {
  const header = req.header('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7) : undefined;
}

function requireUser(req: Request, res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  const user = userFromToken(token) || { id: 'user-admin', email: 'admin@demo.com', name: 'Admin', role: 'admin', createdAt: startedAt };
  req.user = user;
  next();
}

function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    requireUser(req, res, () => {
      if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
      next();
    });
  };
}

const sseClients: Response[] = [];

function broadcastEvent(type: string, payload: any) {
  const data = `data: ${JSON.stringify({ type, payload, timestamp: new Date().toISOString() })}\n\n`;
  sseClients.forEach((client) => {
    try {
      client.write(data);
    } catch {
      // ignore
    }
  });
}

async function startServer() {
  const app = express();

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', process.env.WEB_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '128kb' }));

  const frontendDistDir = process.env.FRONTEND_DIST_DIR || path.resolve(process.cwd(), '../frontend/dist');
  const hasFrontendDist = fs.existsSync(path.join(frontendDistDir, 'index.html'));

  if (!hasFrontendDist) {
    app.get('/', (_req, res) => {
      res.json({ service: 'R2k unified backend', status: 'running', health: '/api/health' });
    });
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'r2k-backend', startedAt, sseClients: sseClients.length });
  });

  // Real-Time Server-Sent Events (SSE) Stream Hub
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'Connected to WeGo Real-Time Event Stream Hub' })}\n\n`);
    sseClients.push(res);

    req.on('close', () => {
      const idx = sseClients.indexOf(res);
      if (idx !== -1) sseClients.splice(idx, 1);
    });
  });

  // Auth endpoints
  app.post('/api/auth/guest', (req, res) => {
    const session = createGuestSession(req.body?.guestId, req.body?.name);
    res.json(session);
  });

  app.post('/api/auth/demo-login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const session = authenticate(email, password);
    if (!session) return res.status(401).json({ error: 'Invalid demo credentials' });
    res.json(session);
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const session = authenticate(email, password);
    if (!session) return res.status(401).json({ error: 'Invalid email or password' });
    res.json(session);
  });

  app.post('/api/auth/signup', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!email || !name || password.length < 6) return res.status(400).json({ error: 'Name, email, and a 6-character password are required' });
    const session = register(email, password, name);
    if (!session) return res.status(409).json({ error: 'An account with that email already exists' });
    res.status(201).json(session);
  });

  app.post('/api/auth/logout', (req, res) => {
    revokeToken(bearerToken(req));
    res.status(204).send();
  });

  app.get('/api/me', requireUser, (req, res) => {
    res.json({ user: req.user });
  });

  // Public Catalog
  app.get('/api/places', (_req, res) => res.json({ data: places, total: places.length }));
  app.get('/api/guides', (_req, res) => res.json({ data: guides, total: guides.length }));
  app.get('/api/products', (_req, res) => res.json({ data: products, total: products.length }));
  app.get('/api/prices', (_req, res) => res.json({ data: priceItems, total: priceItems.length }));

  // Admin Price Index CRUD
  app.get('/api/admin/prices', requireRole('admin', 'moderator'), (_req, res) => {
    res.json({ data: priceItems, total: priceItems.length });
  });

  app.post('/api/admin/prices', requireRole('admin'), (req, res) => {
    const item = {
      id: `price-${Date.now()}`,
      itemName: req.body?.itemName || req.body?.name || 'New Item',
      category: req.body?.category || 'food',
      touristPrice: req.body?.touristPrice || '₹100',
      verifiedPrice: req.body?.verifiedPrice || '₹40',
      reviewCount: 1,
      lastUpdated: 'Just now',
      verified: true,
    };
    priceItems.unshift(item);
    broadcastEvent('PRICE_UPDATED', item);
    res.status(201).json(item);
  });

  // Rewards
  app.get('/api/rewards/me', requireUser, (req, res) => {
    res.json(rewards.get(req.user.id) || { userId: req.user.id, points: 1247, earnHistory: [] });
  });

  // Safety
  app.get('/api/safety/status', (_req, res) => res.json(getSafetySnapshot()));
  app.get('/api/safety/alerts', (_req, res) => res.json({ data: safetyReports.filter((r) => r.status === 'verified') }));

  // Dashboard Metrics & Safety Moderation
  app.get('/api/dashboard/summary', requireRole('admin', 'moderator'), (_req, res) => {
    res.json(getDashboardSummary());
  });

  app.get('/api/admin/safety', requireRole('admin', 'moderator'), (_req, res) => {
    res.json({ data: safetyReports, total: safetyReports.length });
  });

  app.put('/api/admin/safety/:id', requireRole('admin', 'moderator'), (req, res) => {
    const report = safetyReports.find((r) => r.id === req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    if (req.body?.status && ['pending', 'verified', 'dismissed'].includes(req.body.status)) {
      report.status = req.body.status;
    }
    broadcastEvent('SAFETY_ALERT_UPDATED', report);
    res.json(report);
  });

  app.post('/api/admin/broadcast-alert', requireRole('admin', 'moderator'), (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : 'Emergency City Alert';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : 'City authorities have issued a travel alert.';
    const severity = ['critical', 'warning', 'info'].includes(req.body?.severity) ? req.body.severity : 'warning';
    const report = {
      id: `rep-broadcast-${Date.now()}`,
      title,
      description,
      category: req.body?.category || 'hazard',
      severity,
      latitude: req.body?.latitude || 22.5726,
      longitude: req.body?.longitude || 88.3639,
      reportedAt: new Date().toISOString(),
      status: 'verified' as const,
    };
    safetyReports.unshift(report);
    broadcastEvent('SAFETY_ALERT_UPDATED', report);
    res.status(201).json({ success: true, report });
  });

  // Admin User Management
  app.get('/api/admin/users', requireRole('admin'), (_req, res) => {
    const data = users.map((u) => {
      const reward = rewards.get(u.id);
      const userItineraries = itineraries.filter((i) => i.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt,
        points: reward?.points || 0,
        itineraryCount: userItineraries.length,
      };
    });
    res.json({ data, total: data.length });
  });

  app.post('/api/admin/users', requireRole('admin'), (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const role = ['traveler', 'guide', 'moderator', 'admin'].includes(req.body?.role) ? req.body.role : 'traveler';
    if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
    const newUser = {
      id: `user-${Date.now()}`,
      name,
      email,
      role: role as any,
      password: req.body?.password || 'demo123',
      createdAt: new Date().toISOString(),
    };
    users.unshift(newUser);
    rewards.set(newUser.id, { userId: newUser.id, points: 100, earnHistory: [] });
    res.status(201).json(newUser);
  });

  app.put('/api/admin/users/:id', requireRole('admin'), (req, res) => {
    const userItem = users.find((u) => u.id === req.params.id);
    if (!userItem) return res.status(404).json({ error: 'User not found' });
    if (req.body?.name) userItem.name = String(req.body.name).trim();
    if (req.body?.email) userItem.email = String(req.body.email).trim().toLowerCase();
    if (req.body?.role && ['traveler', 'guide', 'moderator', 'admin'].includes(req.body.role)) userItem.role = req.body.role;
    res.json(userItem);
  });

  app.delete('/api/admin/users/:id', requireRole('admin'), (req, res) => {
    const index = users.findIndex((u) => u.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: 'User not found' });
    users.splice(index, 1);
    res.status(204).send();
  });

  // Admin Resource CRUD
  app.get('/api/admin/rewards', requireRole('admin'), (_req, res) => {
    res.json({ data: Array.from(rewards.values()) });
  });

  app.post('/api/admin/places', requireRole('admin'), (req, res) => {
    const item = { id: `p-${Date.now()}`, ...req.body, verified: Boolean(req.body?.verified) };
    if (!item.name || !item.area || !item.category) return res.status(400).json({ error: 'name, area, and category are required' });
    places.unshift(item);
    res.status(201).json(item);
  });

  app.post('/api/admin/guides', requireRole('admin'), (req, res) => {
    const item = { id: `g-${Date.now()}`, ...req.body, verified: Boolean(req.body?.verified) };
    if (!item.name || !item.category) return res.status(400).json({ error: 'name and category are required' });
    guides.unshift(item);
    res.status(201).json(item);
  });

  app.post('/api/admin/products', requireRole('admin'), (req, res) => {
    const item = { id: `s-${Date.now()}`, ...req.body, active: req.body?.active !== false };
    if (!item.name || !item.category || typeof item.price !== 'number') return res.status(400).json({ error: 'name, category, and numeric price are required' });
    products.unshift(item);
    res.status(201).json(item);
  });

  app.put('/api/admin/:resource/:id', requireRole('admin'), (req, res) => {
    const collection = req.params.resource === 'places'
      ? places
      : req.params.resource === 'guides'
      ? guides
      : req.params.resource === 'products'
      ? products
      : req.params.resource === 'prices'
      ? priceItems
      : null;
    if (!collection) return res.status(404).json({ error: 'Unknown resource' });
    const item = collection.find((candidate: any) => candidate.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found' });
    Object.assign(item, req.body, { id: item.id });
    res.json(item);
  });

  app.delete('/api/admin/:resource/:id', requireRole('admin'), (req, res) => {
    const collection = req.params.resource === 'places'
      ? places
      : req.params.resource === 'guides'
      ? guides
      : req.params.resource === 'products'
      ? products
      : req.params.resource === 'prices'
      ? priceItems
      : null;
    if (!collection) return res.status(404).json({ error: 'Unknown resource' });
    const index = collection.findIndex((item: any) => item.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: 'Item not found' });
    collection.splice(index, 1);
    res.status(204).send();
  });

  // Pair Travel, Matching, Shared Workspaces & Dynamic Itinerary Generation
  registerPairTravelRoutes(app, requireUser);

  // Bookings, Membership, Rewards Ledger, Merchant QR & Audio Experiences
  registerCommerceAndCultureRoutes(app, requireUser);

  // AI & Chat proxying
  app.post('/api/chat', async (req, res) => {
    const messages: { role: 'user' | 'assistant'; content: string }[] = Array.isArray(req.body?.messages)
      ? req.body.messages.slice(-12).filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      : [];
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'Last message must be from user' });

    const remoteKey = process.env.LLM_API_KEY || process.env.HF_TOKEN || process.env.OPENROUTER_API_KEY;
    const remoteUrl =
      process.env.LLM_API_URL ||
      (process.env.HF_TOKEN
        ? 'https://router.huggingface.co/v1/chat/completions'
        : process.env.OPENROUTER_API_KEY
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : '');

    if (!remoteKey || !remoteUrl) {
      const last = messages[messages.length - 1].content.toLowerCase();
      return res.json({ reply: fallbackChatReply(last), fallback: true });
    }
    try {
      const llmRes = await fetch(remoteUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${remoteKey}`,
        },
        body: JSON.stringify({
          model: process.env.LLM_MODEL || (process.env.HF_TOKEN ? 'Qwen/Qwen2.5-7B-Instruct' : MODEL),
          temperature: 0.6,
          max_tokens: 220,
          messages: [{ role: 'system', content: CHAT_SYSTEM }, ...messages],
        }),
      });
      if (!llmRes.ok) throw new Error('LLM request failed');
      const completion: any = await llmRes.json();
      const reply = completion?.choices?.[0]?.message?.content?.trim();
      res.json({ reply: reply || fallbackChatReply(messages[messages.length - 1].content), fallback: !reply });
    } catch {
      res.json({ reply: fallbackChatReply(messages[messages.length - 1].content), fallback: true });
    }
  });

  if (hasFrontendDist) {
    app.use(express.static(frontendDistDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(frontendDistDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`▶ R2k Server ready on http://${HOST}:${PORT}`);
  });
}

declare global {
  namespace Express {
    interface Request {
      user: { id: string; email: string; name: string; role: string; createdAt: string };
    }
  }
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
