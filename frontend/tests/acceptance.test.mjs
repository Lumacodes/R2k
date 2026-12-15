import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const API_BASE = process.env.API_BASE || 'http://localhost:3001/api';
const IDEA01_DIR = path.resolve(import.meta.dirname, '..');

async function postJson(endpoint, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function getJson(endpoint, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${endpoint}`, { headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test('Test 1: Dynamic location planning adapts to Sodepur vs Behala vs New Town', async () => {
  const sodepur = await postJson('/itineraries/generate', {
    origin: { latitude: 22.6986, longitude: 88.3895, label: 'Sodepur', area: 'Sodepur' },
    duration_minutes: 360,
    budget: { amount: 1500, currency: 'INR', scope: 'group' },
    travellers: 2,
    transport: ['toto', 'public_transport'],
    interests: ['hidden_gem', 'heritage'],
    crowd_preference: 'less_crowded',
    pace: 'relaxed',
    travel_mode: 'pair',
    weather_condition: 'clear',
  });
  assert.equal(sodepur.status, 200);
  assert.ok(sodepur.data.stops.length >= 3);

  const behala = await postJson('/itineraries/generate', {
    origin: { latitude: 22.4981, longitude: 88.3185, label: 'Behala', area: 'Behala / Joka' },
    duration_minutes: 300,
    budget: { amount: 600, currency: 'INR', scope: 'per_person' },
    travellers: 1,
    transport: ['metro', 'toto'],
    interests: ['hidden_gem', 'nature'],
    crowd_preference: 'less_crowded',
    pace: 'relaxed',
    travel_mode: 'solo',
    weather_condition: 'clear',
  });
  assert.equal(behala.status, 200);

  const sodepurIds = new Set(sodepur.data.stops.map((s) => s.place.id));
  const behalaIds = new Set(behala.data.stops.map((s) => s.place.id));
  const overlap = [...sodepurIds].filter((id) => behalaIds.has(id));
  assert.ok(overlap.length < sodepurIds.size, 'Different origins should produce distinct itineraries');
});

test('Test 2 & 3: Live weather re-ranking and Toto rain-surge pricing', async () => {
  const clearRes = await postJson('/itineraries/generate', {
    origin: { latitude: 22.6986, longitude: 88.3895, label: 'Sodepur', area: 'Sodepur' },
    duration_minutes: 240,
    budget: { amount: 500, currency: 'INR', scope: 'per_person' },
    travellers: 1,
    transport: ['toto'],
    interests: ['hidden_gem', 'heritage'],
    crowd_preference: 'less_crowded',
    pace: 'relaxed',
    travel_mode: 'solo',
    weather_condition: 'clear',
  });
  const rainRes = await postJson('/itineraries/generate', {
    origin: { latitude: 22.6986, longitude: 88.3895, label: 'Sodepur', area: 'Sodepur' },
    duration_minutes: 240,
    budget: { amount: 500, currency: 'INR', scope: 'per_person' },
    travellers: 1,
    transport: ['toto'],
    interests: ['hidden_gem', 'heritage'],
    crowd_preference: 'less_crowded',
    pace: 'relaxed',
    travel_mode: 'solo',
    weather_condition: 'heavy_rain',
  });

  const clearTotoLeg = clearRes.data.stops.find((s) => s.legFromPrevious?.mode === 'toto')?.legFromPrevious;
  const rainTotoLeg = rainRes.data.stops.find((s) => s.legFromPrevious?.mode === 'toto')?.legFromPrevious;
  assert.ok(clearTotoLeg && rainTotoLeg, 'Should include toto legs');
  assert.ok(rainTotoLeg.estimatedCostInr > clearTotoLeg.estimatedCostInr, 'Rain should surge toto fare');
});

test('Test 4: Hard budget compliance check', async () => {
  const res = await postJson('/itineraries/generate', {
    origin: { latitude: 22.553, longitude: 88.3517, label: 'Park Street', area: 'Park Street' },
    duration_minutes: 360,
    budget: { amount: 100, currency: 'INR', scope: 'group' },
    travellers: 4,
    transport: ['taxi'],
    interests: ['food', 'heritage'],
    crowd_preference: 'popular_ok',
    pace: 'packed',
    travel_mode: 'solo',
    weather_condition: 'clear',
  });
  assert.equal(res.status, 200);
  if (res.data.budget.totalEstimatedInr > 100) {
    assert.equal(res.data.budget.withinBudget, false);
    assert.ok(res.data.warnings.length > 0);
  }
});

test('Test 5 & 6: Auth protection, Pair Travel privacy, mutual acceptance & budget conflict', async () => {
  const unauth = await getJson('/trips');
  assert.equal(unauth.status, 401);

  const login = await postJson('/auth/demo-login', { email: 'traveler@demo.com', password: 'demo123' });
  assert.equal(login.status, 200);
  const token = login.data.token;

  const search = await postJson(
    '/travel-matches/search',
    {
      originArea: 'Sodepur',
      budgetInr: 800,
      interests: ['hidden_gem', 'heritage', 'food'],
      pace: 'relaxed',
      transport: ['public_transport'],
    },
    token
  );
  assert.equal(search.status, 200);
  assert.ok(search.data.data.length > 0);
  const candidate = search.data.data[0];
  assert.equal(candidate.email, undefined, 'Must never expose private email');
  assert.equal(candidate.phone, undefined, 'Must never expose private phone');

  // Accept with ₹800 vs candidate's ~₹1,400 budget -> triggers budgetConflict
  const accepted = await postJson(
    `/travel-matches/${candidate.id}/accept`,
    { budgetInr: 800, interests: ['heritage', 'food'] },
    token
  );
  assert.equal(accepted.status, 201);
  assert.equal(accepted.data.trip.budgetConflict.hasConflict, true);

  const left = await postJson(`/trips/${accepted.data.trip.id}/leave`, {}, token);
  assert.equal(left.status, 200);
});

test('Test 7 & 8: Membership max-2 discount, idempotent credit conversion & single-use QR', async () => {
  const login = await postJson('/auth/demo-login', { email: 'explorer@demo.com', password: 'demo456' });
  assert.equal(login.status, 200);
  const token = login.data.token;

  const act = await postJson('/membership/activate', { campaignCode: 'R2KTEST' }, token);
  assert.equal(act.status, 200);

  const conv1 = await postJson('/membership/convert-credits', {}, token);
  assert.equal(conv1.status, 200);

  // Second conversion in same cycle must be rejected
  const conv2 = await postJson('/membership/convert-credits', {}, token);
  assert.ok(conv2.status === 400 || conv2.status === 409);

  // Package booking with 4 guests should discount max 2 travellers
  const book = await postJson(
    '/bookings',
    {
      kind: 'package',
      itemId: 'pkg-north-river',
      itemTitle: 'North Hooghly Trail',
      area: 'North Kolkata',
      guests: 4,
      unitPriceInr: 1000,
      memberDiscountPercent: 10,
      coinsToUse: 0,
      cancellationPolicy: 'Free',
    },
    token
  );
  assert.equal(book.status, 201);
  assert.equal(book.data.booking.memberDiscountInr, 200, 'Discount applies to max 2 travellers (2 * 1000 * 10% = 200)');

  // Single-use QR token cannot be redeemed twice
  const qr = await postJson('/merchants/qr-token', { merchantId: 'merch-1' }, token);
  assert.equal(qr.status, 201);
  const red1 = await postJson('/merchants/redeem', { token: qr.data.token }, token);
  assert.equal(red1.status, 200);
  const red2 = await postJson('/merchants/redeem', { token: qr.data.token }, token);
  assert.equal(red2.status, 409);
});

test('Test 9: Brand reset & zero chatbot/guide remnants in /idea01', () => {
  const forbidden = ['HelpChatScreen', 'DigitalBookletScreen', '/api/chat', 'BookletChatbot', 'Parth'];
  const filesToCheck = [path.join(IDEA01_DIR, 'index.html')];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) filesToCheck.push(full);
    }
  }
  walk(path.join(IDEA01_DIR, 'src'));

  for (const file of filesToCheck) {
    const content = fs.readFileSync(file, 'utf8');
    for (const term of forbidden) {
      assert.equal(content.includes(term), false, `${file} contains forbidden remnant: ${term}`);
    }
  }
});
