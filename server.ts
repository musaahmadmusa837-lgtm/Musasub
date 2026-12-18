import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import {
  CABLE_BOUQUETS,
  DATA_PLANS,
  DISCOS,
  EXAM_PRODUCTS,
  NETWORKS,
  normalizeNigerianPhone,
} from './src/data/catalog.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function hasLiveVtpassConfig(): boolean {
  return Boolean(
    process.env.VTPASS_API_KEY &&
      process.env.VTPASS_PUBLIC_KEY &&
      process.env.VTPASS_SECRET_KEY &&
      process.env.VTU_PROVIDER === 'vtpass'
  );
}

function generateReference(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

function generateElectricityToken(): string {
  const groups: string[] = [];
  for (let i = 0; i < 5; i += 1) {
    const val = crypto.randomInt(1000, 9999);
    groups.push(String(val));
  }
  return groups.join('-');
}

function generateExamPin(board: string): string {
  const digits = Array.from({ length: 12 }, () => String(crypto.randomInt(0, 9))).join('');
  const serial = `${board}${crypto.randomInt(100000, 999999)}`;
  return `PIN: ${digits} | Serial: ${serial}`;
}

function deriveCustomerName(identifier: string, serviceType: string): string {
  const names = [
    'Musa Ahmad Ibrahim',
    'Amina Yusuf Bello',
    'Chinedu Okafor',
    'Tunde Adeyemi',
    'Fatima Abdullahi',
    'Zainab Danjuma',
  ];
  const hash = crypto.createHash('sha256').update(`${serviceType}:${identifier}`).digest();
  return names[hash[0] % names.length];
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'musasub-data-api',
      vtuMode: hasLiveVtpassConfig() ? 'live' : 'sandbox',
      gateways: {
        paystack: Boolean(process.env.PAYSTACK_SECRET_KEY),
        monnify: Boolean(process.env.MONNIFY_API_KEY && process.env.MONNIFY_SECRET_KEY),
        flutterwave: Boolean(process.env.FLUTTERWAVE_SECRET_KEY),
      },
    });
  });

  app.get('/api/catalog', (_req: Request, res: Response) => {
    res.json({
      networks: NETWORKS,
      dataPlans: DATA_PLANS,
      cableBouquets: CABLE_BOUQUETS,
      discos: DISCOS,
      examProducts: EXAM_PRODUCTS,
    });
  });

  app.post('/api/vtu/verify-customer', async (req: Request, res: Response) => {
    try {
      const { serviceCategory, providerCode, billNumber, meterType } = req.body ?? {};
      if (typeof serviceCategory !== 'string' || typeof providerCode !== 'string' || typeof billNumber !== 'string') {
        res.status(400).json({ error: 'Invalid verification request parameters.' });
        return;
      }
      const cleanNumber = billNumber.replace(/\s+/g, '');
      if (!/^\d{8,15}$/.test(cleanNumber)) {
        res.status(400).json({ error: 'Enter a valid 8 to 15 digit meter or smartcard/IUC number.' });
        return;
      }

      if (hasLiveVtpassConfig()) {
        const vtpassRes = await fetch(`${process.env.VTPASS_BASE_URL || 'https://vtpass.com/api'}/merchant-verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': process.env.VTPASS_API_KEY || '',
            'secret-key': process.env.VTPASS_SECRET_KEY || '',
          },
          body: JSON.stringify({
            billersCode: cleanNumber,
            serviceID: providerCode.toLowerCase(),
            type: meterType || undefined,
          }),
        });
        const vtpassJson = (await vtpassRes.json()) as {
          code?: string;
          content?: { Customer_Name?: string; Address?: string; error?: string };
        };
        if (vtpassJson?.content?.Customer_Name) {
          res.json({
            verified: true,
            customerName: vtpassJson.content.Customer_Name,
            address: vtpassJson.content.Address || 'Verified Meter / Smartcard Address',
            mode: 'live',
          });
          return;
        }
        res.status(400).json({
          error: vtpassJson?.content?.error || 'Could not verify number with VTU provider.',
        });
        return;
      }

      const customerName = deriveCustomerName(cleanNumber, serviceCategory);
      res.json({
        verified: true,
        customerName,
        address:
          serviceCategory === 'electricity'
            ? 'Plot 14, Ahmadu Bello Way, Kano / Abuja Corridor'
            : `${providerCode.toUpperCase()} Active Decoder`,
        meterType: meterType || 'prepaid',
        mode: 'sandbox',
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify customer details right now.' });
    }
  });

  app.post('/api/vtu/purchase', async (req: Request, res: Response) => {
    try {
      const { type, provider, planId, recipient, amount, customerName, meterType } = req.body ?? {};
      const allowedTypes = ['data', 'airtime', 'cable', 'electricity', 'exam', 'airtime_to_cash', 'bulk_sms'];
      if (!allowedTypes.includes(type)) {
        res.status(400).json({ error: 'Unsupported VTU service type.' });
        return;
      }
      if (typeof provider !== 'string' || typeof recipient !== 'string' || recipient.trim().length < 3) {
        res.status(400).json({ error: 'Recipient and provider are required.' });
        return;
      }

      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 5000000) {
        res.status(400).json({ error: 'Amount must be greater than ₦0 and within transaction limits.' });
        return;
      }

      let planName = String(provider);
      let finalAmount = numericAmount;
      let discount = 0;

      if (type === 'data') {
        const cleanPhone = normalizeNigerianPhone(recipient);
        if (!/^0\d{10}$/.test(cleanPhone)) {
          res.status(400).json({ error: 'Enter a valid 11-digit Nigerian phone number (e.g. 08031234567).' });
          return;
        }
        const plan = DATA_PLANS.find((p) => p.id === planId);
        if (!plan) {
          res.status(400).json({ error: 'Selected data plan was not found.' });
          return;
        }
        planName = `${plan.name} (${plan.validity})`;
        finalAmount = plan.price;
      } else if (type === 'airtime') {
        const cleanPhone = normalizeNigerianPhone(recipient);
        if (!/^0\d{10}$/.test(cleanPhone)) {
          res.status(400).json({ error: 'Enter a valid 11-digit Nigerian phone number.' });
          return;
        }
        if (numericAmount < 50 || numericAmount > 50000) {
          res.status(400).json({ error: 'Airtime amount must be between ₦50 and ₦50,000.' });
          return;
        }
        const netConfig = NETWORKS.find((n) => n.id === provider);
        const pct = netConfig ? netConfig.airtimeDiscountPct : 2;
        discount = Math.round((numericAmount * pct) / 100);
        finalAmount = numericAmount;
        planName = `${provider} VTU Airtime`;
      } else if (type === 'cable') {
        const bouquet = CABLE_BOUQUETS.find((b) => b.id === planId);
        if (!bouquet) {
          res.status(400).json({ error: 'Selected Cable TV bouquet was not found.' });
          return;
        }
        planName = `${bouquet.name} (${bouquet.validity})`;
        finalAmount = bouquet.price;
      } else if (type === 'electricity') {
        const disco = DISCOS.find((d) => d.id === provider || d.code === provider);
        if (!disco) {
          res.status(400).json({ error: 'Selected electricity DisCo was not found.' });
          return;
        }
        if (numericAmount < disco.minAmount) {
          res.status(400).json({ error: `Minimum electricity vend for ${disco.shortName} is ₦${disco.minAmount}.` });
          return;
        }
        planName = `${disco.shortName} ${meterType === 'postpaid' ? 'Postpaid' : 'Prepaid'} Token`;
      } else if (type === 'exam') {
        const exam = EXAM_PRODUCTS.find((e) => e.id === provider);
        if (!exam) {
          res.status(400).json({ error: 'Selected exam board was not found.' });
          return;
        }
        const qty = Math.max(1, Math.min(10, Math.round(numericAmount / exam.price)));
        planName = `${exam.name} × ${qty}`;
        finalAmount = exam.price * qty;
      } else if (type === 'airtime_to_cash') {
        const netConfig = NETWORKS.find((n) => n.id === provider);
        const rate = netConfig ? netConfig.cashConversionRatePct : 75;
        finalAmount = Math.round((numericAmount * rate) / 100);
        planName = `${provider} Airtime to Cash (${rate}%)`;
      } else if (type === 'bulk_sms') {
        planName = `Bulk SMS Campaign`;
      }

      const reference = generateReference('MSB');
      let tokenOrPin = '';
      if (type === 'electricity') {
        tokenOrPin = `Token: ${generateElectricityToken()} | Units: ${(finalAmount / 68.5).toFixed(1)} kWh`;
      } else if (type === 'exam') {
        tokenOrPin = generateExamPin(String(provider));
      } else if (type === 'cable') {
        tokenOrPin = `Decoder Renewed (${customerName || 'Verified'})`;
      }

      if (hasLiveVtpassConfig()) {
        // Production hook for VTpass API fulfillment
        const requestId = reference;
        const vtpassRes = await fetch(`${process.env.VTPASS_BASE_URL || 'https://vtpass.com/api'}/pay`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': process.env.VTPASS_API_KEY || '',
            'secret-key': process.env.VTPASS_SECRET_KEY || '',
          },
          body: JSON.stringify({
            request_id: requestId,
            serviceID: String(provider).toLowerCase(),
            billersCode: recipient,
            variation_code: planId,
            amount: finalAmount,
            phone: normalizeNigerianPhone(recipient),
          }),
        });
        const vtpassJson = (await vtpassRes.json()) as {
          code?: string;
          purchased_code?: string;
          response_description?: string;
        };
        if (vtpassJson.code !== '000') {
          res.status(400).json({
            error: vtpassJson.response_description || 'VTU gateway rejected the transaction.',
          });
          return;
        }
        tokenOrPin = vtpassJson.purchased_code || tokenOrPin;
      }

      const netAmount = Math.max(0, finalAmount - discount);

      res.json({
        status: 'success',
        reference,
        planName,
        amount: finalAmount,
        discount,
        netAmount,
        tokenOrPin,
        mode: hasLiveVtpassConfig() ? 'live' : 'sandbox',
      });
    } catch {
      res.status(500).json({ error: 'Transaction processing failed. Please try again.' });
    }
  });

  app.post('/api/payments/initialize', async (req: Request, res: Response) => {
    try {
      const { method, amount, email } = req.body ?? {};
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount < 100 || numericAmount > 5000000) {
        res.status(400).json({ error: 'Funding amount must be between ₦100 and ₦5,000,000.' });
        return;
      }
      if (typeof email !== 'string' || !email.includes('@')) {
        res.status(400).json({ error: 'Valid account email is required.' });
        return;
      }

      const reference = generateReference('PAY');

      if (method === 'paystack' && process.env.PAYSTACK_SECRET_KEY) {
        const psRes = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            amount: Math.round(numericAmount * 100),
            reference,
            callback_url: process.env.APP_URL || undefined,
          }),
        });
        const psJson = (await psRes.json()) as {
          status?: boolean;
          message?: string;
          data?: { authorization_url?: string; reference?: string };
        };
        if (psJson.status && psJson.data?.authorization_url) {
          res.json({
            status: 'initialized',
            gateway: 'paystack',
            reference: psJson.data.reference || reference,
            authorizationUrl: psJson.data.authorization_url,
            fee: numericAmount >= 2500 ? Math.min(2000, Math.round(numericAmount * 0.015) + 100) : Math.round(numericAmount * 0.015),
            mode: 'live',
          });
          return;
        }
      }

      const fee = method === 'bank_transfer' ? 0 : Math.min(2000, Math.round(numericAmount * 0.015));
      res.json({
        status: 'success',
        gateway: method || 'bank_transfer',
        reference,
        amount: numericAmount,
        fee,
        creditedAmount: numericAmount,
        mode: 'sandbox',
      });
    } catch {
      res.status(500).json({ error: 'Unable to initialize payment gateway.' });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Musasub Data server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
