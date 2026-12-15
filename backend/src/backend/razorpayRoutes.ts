import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import Razorpay from 'razorpay';

/**
 * Populate process.env from a local .env file if keys are not already provided
 * by the host environment (e.g., Render or Docker runtime env vars).
 */
function loadLocalEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend/.env'),
  ];
  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  loadLocalEnv();
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

/**
 * Registers Razorpay Standard Checkout order creation & signature verification routes.
 */
export function registerRazorpayRoutes(app: Express): void {
  app.post('/api/create-order', async (req: Request, res: Response) => {
    const creds = getRazorpayCredentials();
    if (!creds) {
      return res.status(401).json({ error: 'Razorpay credentials are not configured on the server.' });
    }

    const rawAmount = Number(req.body?.amount);
    if (!Number.isFinite(rawAmount) || Math.round(rawAmount) < 100) {
      return res.status(400).json({ error: 'Amount must be at least 100 paise (₹1).' });
    }

    const amount = Math.round(rawAmount);
    const currency = typeof req.body?.currency === 'string' && req.body.currency.trim()
      ? req.body.currency.trim().toUpperCase()
      : 'INR';
    const rawReceipt = typeof req.body?.receipt === 'string' && req.body.receipt.trim()
      ? req.body.receipt.trim()
      : `r2k_${Date.now()}`;
    const receipt = rawReceipt.slice(0, 40);

    try {
      const razorpay = new Razorpay({
        key_id: creds.keyId,
        key_secret: creds.keySecret,
      });

      const order = await razorpay.orders.create({
        amount,
        currency,
        receipt,
      });

      return res.json({
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: creds.keyId,
      });
    } catch (err: any) {
      const status = err?.statusCode === 401 ? 401 : 500;
      const message = err?.error?.description || err?.message || 'Failed to create Razorpay order.';
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/verify-payment', (req: Request, res: Response) => {
    const creds = getRazorpayCredentials();
    if (!creds) {
      return res.status(401).json({ error: 'Razorpay credentials are not configured on the server.' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
    if (
      typeof razorpay_order_id !== 'string' || !razorpay_order_id.trim() ||
      typeof razorpay_payment_id !== 'string' || !razorpay_payment_id.trim() ||
      typeof razorpay_signature !== 'string' || !razorpay_signature.trim()
    ) {
      return res.status(400).json({ verified: false, error: 'Missing required payment verification fields.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    const receivedBuf = Buffer.from(razorpay_signature.trim(), 'utf8');

    if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
      return res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    }

    return res.json({
      verified: true,
      order_id: razorpay_order_id,
      payment_id: razorpay_payment_id,
    });
  });
}
