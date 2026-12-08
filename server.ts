import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_BANNERS,
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
} from './src/data/seedData.ts';
import type {
  Banner,
  CartItem,
  CatalogPayload,
  Category,
  Coupon,
  InventoryLog,
  NewsletterBroadcast,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  OrderTracking,
  PaymentMethod,
  Product,
  Review,
  SiteSettings,
} from './src/types/store.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_DEV = process.env.npm_lifecycle_event === 'dev' || process.env.NODE_ENV === 'development';
const IS_PROD = !IS_DEV || process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const UPLOADS_DIR = path.resolve(PUBLIC_DIR, 'uploads');
const PUBLIC_CATALOG_PATH = path.resolve(PUBLIC_DIR, 'catalog.json');
const DIST_DIR = path.resolve(__dirname, 'dist');
const DIST_UPLOADS_DIR = path.resolve(DIST_DIR, 'uploads');
const FIREBASE_CONFIG_PATH = path.resolve(__dirname, 'firebase-applet-config.json');

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32);

interface AdminAuthRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface StoreState {
  version: number;
  products: Product[];
  categories: Category[];
  banners: Banner[];
  settings: SiteSettings;
  orders: Order[];
  coupons: Coupon[];
  reviews: Review[];
  newsletter: NewsletterSubscriber[];
  broadcasts: NewsletterBroadcast[];
  inventoryLogs: InventoryLog[];
  adminEmails: string[];
  adminAuth: AdminAuthRecord | null;
}

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfigFile(): FirebaseConfigFile {
  try {
    if (fs.existsSync(FIREBASE_CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8')) as FirebaseConfigFile;
    }
  } catch {
    // ignore
  }
  return {};
}

const FIREBASE_CONFIG = loadFirebaseConfigFile();
const FIREBASE_API_KEY = FIREBASE_CONFIG.apiKey || '';

const DEFAULT_ADMIN_EMAIL = 'sohel901190@gmail.com';
const DEFAULT_ADMIN_AUTH: AdminAuthRecord = {
  salt: 'c31b42b6efd6c22f14d468593aaf86ff',
  hash: '2c3d760371075df8da371c70705b5afab4b0271d40b492d0c213ba553cc7c45af727d8bb021a1654fe1c13e72bf14eb80b68a7d25da8fcf46955ab23aace5b1c',
  updatedAt: '2026-12-08T00:00:00.000Z',
};

function getSessionSecret(): Buffer {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return RUNTIME_SESSION_SECRET;
}

function createInitialStore(): StoreState {
  return {
    version: 1,
    products: structuredClone(DEFAULT_PRODUCTS),
    categories: structuredClone(DEFAULT_CATEGORIES),
    banners: structuredClone(DEFAULT_BANNERS),
    settings: structuredClone(DEFAULT_SETTINGS),
    orders: [],
    coupons: structuredClone(DEFAULT_COUPONS),
    reviews: structuredClone(DEFAULT_REVIEWS),
    newsletter: [],
    broadcasts: [],
    inventoryLogs: [],
    adminEmails: [DEFAULT_ADMIN_EMAIL],
    adminAuth: { ...DEFAULT_ADMIN_AUTH },
  };
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

let storeHadExistingFile = false;

function loadStore(): StoreState {
  ensureDirs();
  try {
    if (fs.existsSync(STORE_PATH)) {
      storeHadExistingFile = true;
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      const base = createInitialStore();
      const mergedPayment = {
        cod: { ...base.settings.paymentConfig.cod, ...(parsed.settings?.paymentConfig?.cod || {}) },
        bkash: { ...base.settings.paymentConfig.bkash, ...(parsed.settings?.paymentConfig?.bkash || {}) },
        nagad: { ...base.settings.paymentConfig.nagad, ...(parsed.settings?.paymentConfig?.nagad || {}) },
        rocket: { ...base.settings.paymentConfig.rocket, ...(parsed.settings?.paymentConfig?.rocket || {}) },
        bank: { ...base.settings.paymentConfig.bank, ...(parsed.settings?.paymentConfig?.bank || {}) },
      };
      const mergedSocial = {
        ...base.settings.socialConfig,
        ...(parsed.settings?.socialConfig || {}),
      };

      let migrated = false;
      // Fix legacy admin email typo sohel901180 -> sohel901190
      const rawEmails = Array.isArray(parsed.adminEmails) && parsed.adminEmails.length > 0
        ? parsed.adminEmails
        : base.adminEmails;
      const normalizedEmails: string[] = [];
      for (const em of rawEmails) {
        const lower = String(em || '').trim().toLowerCase();
        if (!lower) continue;
        const fixed = lower === 'sohel901180@gmail.com' ? DEFAULT_ADMIN_EMAIL : lower;
        if (fixed !== lower) migrated = true;
        if (!normalizedEmails.includes(fixed)) normalizedEmails.push(fixed);
      }
      if (!normalizedEmails.includes(DEFAULT_ADMIN_EMAIL)) {
        normalizedEmails.unshift(DEFAULT_ADMIN_EMAIL);
        migrated = true;
      }

      // Ensure default admin credentials are active if unset
      let adminAuth = parsed.adminAuth || null;
      if (!adminAuth?.hash || !adminAuth?.salt) {
        adminAuth = { ...DEFAULT_ADMIN_AUTH };
        migrated = true;
      }

      // Upgrade untouched placeholder payment/social contacts to live store defaults
      if (mergedPayment.bkash.accountNumber === '01700-000000') {
        mergedPayment.bkash.accountNumber = base.settings.paymentConfig.bkash.accountNumber;
        if (mergedPayment.bkash.accountName === 'SJ Sports Merchant') {
          mergedPayment.bkash.accountName = base.settings.paymentConfig.bkash.accountName;
        }
        migrated = true;
      }
      if (mergedPayment.nagad.accountNumber === '01800-000000') {
        mergedPayment.nagad.accountNumber = base.settings.paymentConfig.nagad.accountNumber;
        migrated = true;
      }
      if (mergedSocial.whatsapp === '8801700000000') {
        mergedSocial.whatsapp = base.settings.socialConfig.whatsapp;
        migrated = true;
      }
      if (mergedSocial.facebook === 'https://facebook.com') {
        mergedSocial.facebook = base.settings.socialConfig.facebook;
        migrated = true;
      }
      if (mergedSocial.tiktok === 'https://tiktok.com') {
        mergedSocial.tiktok = base.settings.socialConfig.tiktok;
        migrated = true;
      }
      if (mergedSocial.youtube === 'https://youtube.com') {
        mergedSocial.youtube = base.settings.socialConfig.youtube;
        migrated = true;
      }

      const loaded: StoreState = {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
          sections: {
            ...base.settings.sections,
            ...(parsed.settings?.sections || {}),
          },
          paymentConfig: mergedPayment,
          socialConfig: mergedSocial,
        },
        adminEmails: normalizedEmails,
        adminAuth,
      };
      if (migrated) {
        persistStore(loaded);
      }
      return loaded;
    }
  } catch (err) {
    console.error('Failed to read store.json, initializing fresh catalog:', err);
  }
  const initial = createInitialStore();
  persistStore(initial);
  return initial;
}

function buildPublicCatalog(state: StoreState): CatalogPayload {
  const publicProducts: Product[] = state.products
    .filter((p) => p.active)
    .map(({ costPrice: _cost, ...rest }) => rest);

  return {
    version: state.version,
    products: publicProducts,
    categories: state.categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    banners: state.banners.filter((b) => b.active).sort((a, b) => a.order - b.order),
    settings: state.settings,
    reviews: state.reviews.filter((r) => r.approved),
    coupons: state.coupons.filter((c) => c.active),
  };
}

function persistStore(state: StoreState): void {
  ensureDirs();
  const tmpStore = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpStore, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpStore, STORE_PATH);

  const publicCatalog = buildPublicCatalog(state);
  const catalogJson = JSON.stringify(publicCatalog);
  const tmpCatalog = `${PUBLIC_CATALOG_PATH}.tmp`;
  fs.writeFileSync(tmpCatalog, catalogJson, 'utf8');
  fs.renameSync(tmpCatalog, PUBLIC_CATALOG_PATH);

  if (fs.existsSync(DIST_DIR)) {
    try {
      fs.writeFileSync(path.resolve(DIST_DIR, 'catalog.json'), catalogJson, 'utf8');
    } catch {
      // ignore if dist is read-only
    }
  }
}

let store: StoreState = loadStore();

// Decode Firestore REST Value into JS value
function decodeFsValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] })?.values;
    return Array.isArray(arr) ? arr.map(decodeFsValue) : [];
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = decodeFsValue(fv);
    }
    return out;
  }
  return undefined;
}

function decodeFsDocument(doc: { fields?: Record<string, unknown> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!doc?.fields) return out;
  for (const [k, fv] of Object.entries(doc.fields)) {
    out[k] = decodeFsValue(fv);
  }
  return out;
}

// Single startup hydration from Firestore REST API (0 reads per visitor!)
async function hydrateStoreFromFirestoreOnce(force = false): Promise<boolean> {
  if (!force && storeHadExistingFile) return false;
  const projectId = FIREBASE_CONFIG.projectId;
  const databaseId = FIREBASE_CONFIG.firestoreDatabaseId || '(default)';
  if (!projectId) return false;

  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
  const fetchCollection = async (name: string): Promise<Array<Record<string, unknown>>> => {
    const resp = await fetch(`${baseUrl}/${encodeURIComponent(name)}?pageSize=100`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!resp.ok) return [];
    const json = (await resp.json()) as { documents?: Array<{ fields?: Record<string, unknown> }> };
    return Array.isArray(json.documents) ? json.documents.map(decodeFsDocument) : [];
  };

  try {
    const [fsProducts, fsCategories, fsBanners, settingsResp] = await Promise.all([
      fetchCollection('products'),
      fetchCollection('categories'),
      fetchCollection('banners'),
      fetch(`${baseUrl}/site_settings/main`, { signal: AbortSignal.timeout(4500) }).catch(() => null),
    ]);

    let changed = false;
    if (fsProducts.length > 0) {
      store.products = fsProducts as unknown as Product[];
      changed = true;
    }
    if (fsCategories.length > 0) {
      store.categories = fsCategories as unknown as Category[];
      changed = true;
    }
    if (fsBanners.length > 0) {
      store.banners = fsBanners as unknown as Banner[];
      changed = true;
    }
    if (settingsResp && settingsResp.ok) {
      const sDoc = (await settingsResp.json()) as { fields?: Record<string, unknown> };
      const decoded = decodeFsDocument(sDoc);
      if (decoded && decoded.brandName) {
        store.settings = {
          ...store.settings,
          ...decoded,
          sections: { ...store.settings.sections, ...((decoded.sections as Record<string, boolean>) || {}) },
          paymentConfig: {
            ...store.settings.paymentConfig,
            ...((decoded.paymentConfig as SiteSettings['paymentConfig']) || {}),
          },
          socialConfig: {
            ...store.settings.socialConfig,
            ...((decoded.socialConfig as SiteSettings['socialConfig']) || {}),
          },
        };
        changed = true;
      }
    }
    if (changed) {
      commitCatalogChange('firestore_startup_hydration');
    }
    return changed;
  } catch {
    return false;
  }
}

// SSE Clients for instant cross-device real-time updates
const sseClients = new Set<Response>();

function broadcastEvent(event: 'catalog_updated' | 'orders_updated', payload: Record<string, unknown>): void {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function commitCatalogChange(reason = 'catalog'): void {
  store.version += 1;
  persistStore(store);
  broadcastEvent('catalog_updated', { version: store.version, reason, updatedAt: new Date().toISOString() });
}

function commitOrdersChange(orderId: string): void {
  store.version += 1;
  persistStore(store);
  broadcastEvent('orders_updated', { version: store.version, orderId, updatedAt: new Date().toISOString() });
}

// Crypto & Token Helpers
function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasswordAgainstEnvOrHash(password: string): boolean {
  const envPass = process.env.ADMIN_PASSCODE;
  if (envPass && envPass.length > 0) {
    const digA = crypto.createHash('sha256').update(password).digest('hex');
    const digB = crypto.createHash('sha256').update(envPass).digest('hex');
    return safeEqualHex(digA, digB);
  }
  if (store.adminAuth) {
    const computed = hashPassword(password, store.adminAuth.salt);
    return safeEqualHex(computed.hash, store.adminAuth.hash);
  }
  return false;
}

interface AdminTokenPayload {
  sub: string;
  role: 'admin';
  method: 'password' | 'google';
  exp: number;
}

function signAdminToken(payload: AdminTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
    if (!safeEqualHex(sig, expectedSig)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (payload.role !== 'admin' || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  if (!FIREBASE_API_KEY || !idToken || idToken.length < 20) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email) return null;
    return {
      uid: user.localId,
      email: user.email.toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

interface AdminRequest extends Request {
  admin?: AdminTokenPayload;
}

function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired admin session' });
    return;
  }
  req.admin = payload;
  next();
}

function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').replace(/-+/g, '-').slice(0, 100);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function sanitizeImageUrl(raw: unknown, fallback = ''): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return fallback;
  if (s.startsWith('/src/assets/images/')) {
    return s.replace('/src/assets/images/', '/images/');
  }
  if (s === 'https://imgur.com/ZV2ww0p.png' || s === 'http://imgur.com/ZV2ww0p.png') {
    return 'https://i.imgur.com/ZV2ww0p.png';
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= 750000) {
    return s;
  }
  if (s.startsWith('/') && !s.startsWith('//')) return s.slice(0, 1000);
  if (/^https?:\/\//i.test(s)) return s.slice(0, 1000);
  return fallback;
}

function isSafeHttpsWorkerUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host)
    ) {
      return false;
    }
    return host.endsWith('.workers.dev') || host.includes('.');
  } catch {
    return false;
  }
}

function toOrderTracking(order: Order): OrderTracking {
  const itemCount = order.items.reduce((sum, item) => sum + item.qty, 0);
  return {
    orderId: order.orderId,
    status: order.status,
    district: order.district,
    courier: order.consignmentId ? 'Steadfast Courier' : 'SJ Express',
    trackingCode: order.trackingCode || '',
    consignmentId: order.consignmentId || '',
    courierStatus: order.courierStatus || '',
    itemCount,
    total: order.total,
    updatedAt: order.updatedAt,
  };
}

function getDeliveryCharge(district: string): number {
  const key = district.trim().toLowerCase();
  const custom = store.settings.districtCharges?.[key];
  if (typeof custom === 'number' && custom >= 0) return custom;
  if (key === 'dhaka') return store.settings.dhakaDeliveryCharge;
  return store.settings.outsideDhakaCharge;
}

interface SteadfastDispatchResult {
  ok: boolean;
  consignmentId?: string;
  trackingCode?: string;
  courierStatus?: string;
  error?: string;
}

async function dispatchToSteadfast(order: Order): Promise<SteadfastDispatchResult> {
  const apiKey = process.env.STEADFAST_API_KEY || '';
  const secretKey = process.env.STEADFAST_SECRET_KEY || '';
  const workerUrl = store.settings.cloudflareWorkerUrl || process.env.STEADFAST_WORKER_URL || '';

  const payload = {
    invoice: order.orderId,
    recipient_name: order.customerName.slice(0, 100),
    recipient_phone: order.phone.replace(/\s+/g, '').slice(0, 20),
    recipient_address: `${order.address}, ${order.district}`.slice(0, 250),
    cod_amount: order.paymentMethod === 'cod' ? Math.round(order.total) : 0,
    note: order.note || `SJ Sports Order (${order.items.length} items)`,
  };

  if (workerUrl && isSafeHttpsWorkerUrl(workerUrl)) {
    try {
      const resp = await fetch(`${workerUrl.replace(/\/$/, '')}/create_order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as {
        status?: number;
        message?: string;
        consignment?: { consignment_id?: number | string; tracking_code?: string; status?: string };
      };
      if (resp.ok && json.consignment?.consignment_id) {
        return {
          ok: true,
          consignmentId: String(json.consignment.consignment_id),
          trackingCode: String(json.consignment.tracking_code || ''),
          courierStatus: String(json.consignment.status || 'in_review'),
        };
      }
      return { ok: false, error: json.message || 'Worker relay returned an error' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Worker request failed' };
    }
  }

  if (!apiKey || !secretKey) {
    return {
      ok: false,
      error: 'Steadfast API credentials not configured in server environment (STEADFAST_API_KEY / STEADFAST_SECRET_KEY) or Cloudflare Worker URL.',
    };
  }

  try {
    const resp = await fetch('https://portal.packzy.com/api/v1/create_order', {
      method: 'POST',
      headers: {
        'Api-Key': apiKey,
        'Secret-Key': secretKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const json = (await resp.json()) as {
      status?: number;
      message?: string;
      consignment?: { consignment_id?: number | string; tracking_code?: string; status?: string };
    };
    if (resp.ok && json.consignment?.consignment_id) {
      return {
        ok: true,
        consignmentId: String(json.consignment.consignment_id),
        trackingCode: String(json.consignment.tracking_code || ''),
        courierStatus: String(json.consignment.status || 'in_review'),
      };
    }
    return { ok: false, error: json.message || `Steadfast API error (${resp.status})` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Steadfast request failed' };
  }
}

async function checkSteadfastStatus(order: Order): Promise<SteadfastDispatchResult> {
  const apiKey = process.env.STEADFAST_API_KEY || '';
  const secretKey = process.env.STEADFAST_SECRET_KEY || '';
  const workerUrl = store.settings.cloudflareWorkerUrl || process.env.STEADFAST_WORKER_URL || '';

  if (!order.consignmentId && !order.trackingCode) {
    return { ok: false, error: 'Order has no Steadfast consignment ID or tracking code yet.' };
  }

  const endpointPath = order.consignmentId
    ? `/status_by_cid/${encodeURIComponent(order.consignmentId)}`
    : `/status_by_trackingcode/${encodeURIComponent(order.trackingCode)}`;

  if (workerUrl && isSafeHttpsWorkerUrl(workerUrl)) {
    try {
      const resp = await fetch(`${workerUrl.replace(/\/$/, '')}${endpointPath}`);
      const json = (await resp.json()) as { delivery_status?: string; status?: number; message?: string };
      if (resp.ok && json.delivery_status) {
        return { ok: true, courierStatus: json.delivery_status };
      }
      return { ok: false, error: json.message || 'Unable to fetch courier status from Worker' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Worker status request failed' };
    }
  }

  if (!apiKey || !secretKey) {
    return { ok: false, error: 'Steadfast API keys are not configured on the server.' };
  }

  try {
    const resp = await fetch(`https://portal.packzy.com/api/v1${endpointPath}`, {
      headers: {
        'Api-Key': apiKey,
        'Secret-Key': secretKey,
        'Content-Type': 'application/json',
      },
    });
    const json = (await resp.json()) as { delivery_status?: string; message?: string };
    if (resp.ok && json.delivery_status) {
      return { ok: true, courierStatus: json.delivery_status };
    }
    return { ok: false, error: json.message || `Steadfast status error (${resp.status})` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Steadfast status check failed' };
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // SSE endpoint for zero-latency cross-device sync
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(`event: connected\ndata: ${JSON.stringify({ version: store.version })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Public Catalog (Zero-Read RAM Cache)
  app.get('/api/catalog', (_req: Request, res: Response) => {
    res.json(buildPublicCatalog(store));
  });

  app.get('/catalog.json', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json(buildPublicCatalog(store));
  });

  // Validate Coupon
  app.post('/api/coupons/validate', (req: Request, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotal = Number(req.body?.subtotal || 0);
    const district = typeof req.body?.district === 'string' ? req.body.district : 'dhaka';
    const coupon = store.coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!coupon) {
      res.status(404).json({ error: 'Invalid or inactive coupon code' });
      return;
    }
    if (subtotal < coupon.minOrder) {
      res.status(400).json({ error: `Minimum order of ৳${coupon.minOrder} required`, minOrder: coupon.minOrder });
      return;
    }
    let discount = 0;
    let freeDelivery = false;
    if (coupon.type === 'percent') {
      discount = Math.round((subtotal * coupon.value) / 100);
    } else if (coupon.type === 'fixed') {
      discount = Math.min(subtotal, Math.round(coupon.value));
    } else if (coupon.type === 'free_delivery') {
      freeDelivery = true;
      discount = getDeliveryCharge(district);
    }
    res.json({ coupon, discount, freeDelivery });
  });

  // Create Customer Order (Guest or Signed-in)
  app.post('/api/orders', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const district = typeof body.district === 'string' ? body.district.trim().slice(0, 80) : '';
    const address = typeof body.address === 'string' ? body.address.trim().slice(0, 400) : '';
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
    const paymentMethodRaw = typeof body.paymentMethod === 'string' ? body.paymentMethod : 'cod';
    const trxId = typeof body.trxId === 'string' ? body.trxId.trim().slice(0, 100) : '';
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase().slice(0, 40) : '';
    const rawItems = Array.isArray(body.items) ? (body.items as CartItem[]) : [];

    if (!customerName || phone.length < 6 || !district || address.length < 3 || rawItems.length === 0) {
      res.status(400).json({ error: 'Please provide name, phone, district, address, and at least one item.' });
      return;
    }

    const allowedMethods: PaymentMethod[] = ['cod', 'bkash', 'nagad', 'rocket', 'bank'];
    const paymentMethod: PaymentMethod = allowedMethods.includes(paymentMethodRaw as PaymentMethod)
      ? (paymentMethodRaw as PaymentMethod)
      : 'cod';

    // Check optional Firebase ID token to attach verified uid
    let verifiedUid = 'guest';
    let customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 200) : '';
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const fbUser = await verifyFirebaseIdToken(authHeader.slice(7).trim());
      if (fbUser) {
        verifiedUid = fbUser.uid;
        customerEmail = fbUser.email;
      }
    }

    // Recompute authoritative item prices from catalog
    const verifiedItems: CartItem[] = [];
    let subtotal = 0;
    for (const item of rawItems.slice(0, 50)) {
      const prod = store.products.find((p) => p.id === item.productId && p.active);
      if (!prod) continue;
      const qty = Math.max(1, Math.min(99, Math.floor(Number(item.qty) || 1)));
      const unitPrice = prod.salePrice > 0 ? prod.salePrice : prod.regularPrice;
      subtotal += unitPrice * qty;
      verifiedItems.push({
        id: sanitizeId(`${prod.id}-${item.colorName || 'default'}-${item.size || 'free'}`),
        productId: prod.id,
        nameBn: prod.nameBn,
        nameEn: prod.nameEn,
        image: item.image || prod.images[0]?.url || '',
        colorName: String(item.colorName || prod.colors[0] || 'Standard').slice(0, 60),
        size: String(item.size || prod.sizes[0] || 'Free').slice(0, 20),
        qty,
        unitPrice,
        regularPrice: prod.regularPrice,
        sku: prod.sku,
      });
    }

    if (verifiedItems.length === 0) {
      res.status(400).json({ error: 'No valid products found in order.' });
      return;
    }

    if (subtotal < store.settings.minOrderAmount) {
      res.status(400).json({ error: `Minimum order amount is ৳${store.settings.minOrderAmount}` });
      return;
    }

    let deliveryCharge =
      store.settings.freeDeliveryThreshold > 0 && subtotal >= store.settings.freeDeliveryThreshold
        ? 0
        : getDeliveryCharge(district);

    let discount = 0;
    let appliedCoupon = '';
    if (couponCode) {
      const coupon = store.coupons.find((c) => c.code.toUpperCase() === couponCode && c.active);
      if (coupon && subtotal >= coupon.minOrder) {
        appliedCoupon = coupon.code;
        if (coupon.type === 'percent') {
          discount = Math.round((subtotal * coupon.value) / 100);
        } else if (coupon.type === 'fixed') {
          discount = Math.min(subtotal, Math.round(coupon.value));
        } else if (coupon.type === 'free_delivery') {
          deliveryCharge = 0;
        }
      }
    }

    const total = Math.max(0, subtotal - discount + deliveryCharge);
    const now = new Date().toISOString();
    const orderId = `SJ-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const newOrder: Order = {
      orderId,
      userId: verifiedUid,
      customerName,
      customerEmail,
      phone,
      district,
      address,
      note,
      items: verifiedItems,
      subtotal,
      deliveryCharge,
      discount,
      total,
      couponCode: appliedCoupon,
      paymentMethod,
      trxId,
      paymentVerified: false,
      status: 'pending',
      consignmentId: '',
      trackingCode: '',
      courierStatus: '',
      createdAt: now,
      updatedAt: now,
    };

    // Deduct stock and record inventory logs
    for (const item of verifiedItems) {
      const prod = store.products.find((p) => p.id === item.productId);
      if (prod) {
        prod.stock = Math.max(0, prod.stock - item.qty);
        prod.updatedAt = now;
        store.inventoryLogs.unshift({
          id: `log-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          productId: prod.id,
          productName: prod.nameEn,
          delta: -item.qty,
          newStock: prod.stock,
          reason: `Order ${orderId} (${item.colorName} / ${item.size})`,
          createdAt: now,
        });
      }
    }
    store.inventoryLogs = store.inventoryLogs.slice(0, 200);

    // Optional Auto-Dispatch to Steadfast
    if (store.settings.autoDispatchSteadfast) {
      const dispatchRes = await dispatchToSteadfast(newOrder);
      if (dispatchRes.ok) {
        newOrder.consignmentId = dispatchRes.consignmentId || '';
        newOrder.trackingCode = dispatchRes.trackingCode || '';
        newOrder.courierStatus = dispatchRes.courierStatus || 'in_review';
        newOrder.status = 'confirmed';
      }
    }

    store.orders.unshift(newOrder);
    commitOrdersChange(orderId);

    res.status(201).json({ order: newOrder, tracking: toOrderTracking(newOrder) });
  });

  // Public Non-PII Order Tracking
  app.get('/api/orders/track/:orderId', (req: Request, res: Response) => {
    const id = String(req.params.orderId || '').trim().toUpperCase();
    const order = store.orders.find((o) => o.orderId.toUpperCase() === id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    res.json(toOrderTracking(order));
  });

  // Authenticated Customer Orders
  app.get('/api/orders/my', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    const fbUser = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (!fbUser) {
      res.status(401).json({ error: 'Invalid session' });
      return;
    }
    const orders = store.orders.filter(
      (o) => o.userId === fbUser.uid || (fbUser.email && o.customerEmail.toLowerCase() === fbUser.email)
    );
    res.json({ orders });
  });

  // Customer Order Cancel (pending only)
  app.post('/api/orders/:orderId/cancel', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    const fbUser = await verifyFirebaseIdToken(authHeader.slice(7).trim());
    if (!fbUser) {
      res.status(401).json({ error: 'Invalid session' });
      return;
    }
    const order = store.orders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if (order.userId !== fbUser.uid && order.customerEmail.toLowerCase() !== fbUser.email) {
      res.status(403).json({ error: 'Not authorized to cancel this order' });
      return;
    }
    if (order.status !== 'pending') {
      res.status(400).json({ error: 'Only pending orders can be cancelled' });
      return;
    }
    order.status = 'cancelled';
    order.updatedAt = new Date().toISOString();
    commitOrdersChange(order.orderId);
    res.json({ order });
  });

  // Submit Review
  app.post('/api/reviews', (req: Request, res: Response) => {
    const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
    const authorName = typeof req.body?.authorName === 'string' ? req.body.authorName.trim().slice(0, 100) : '';
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 1000) : '';
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating || 5))));
    const userId = typeof req.body?.userId === 'string' ? sanitizeId(req.body.userId) : 'customer';

    if (!productId || !authorName || !comment) {
      res.status(400).json({ error: 'Product, name, and comment are required.' });
      return;
    }
    const review: Review = {
      id: `rev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      productId,
      userId,
      authorName,
      rating,
      comment,
      approved: false,
      createdAt: new Date().toISOString(),
    };
    store.reviews.unshift(review);
    persistStore(store);
    res.status(201).json({ review });
  });

  // Newsletter Subscribe
  app.post('/api/newsletter', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 200) : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const exists = store.newsletter.some((s) => s.email === email);
    if (!exists) {
      store.newsletter.unshift({
        id: `sub-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        email,
        createdAt: new Date().toISOString(),
      });
      persistStore(store);
    }
    res.status(201).json({ subscribed: true });
  });

  // --- Admin Authentication Routes ---
  app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0);
    const hasClaimedPassword = Boolean(store.adminAuth?.hash);
    res.json({
      envConfigured,
      hasClaimedPassword,
      requiresSetup: !envConfigured && !hasClaimedPassword,
      emailRequired: true,
    });
  });

  app.post('/api/admin/bootstrap', (_req: Request, res: Response) => {
    res.status(403).json({ error: 'Default admin credentials are already configured. Sign in with your admin email and password.' });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Both admin email and password are required.' });
      return;
    }
    const allowed = store.adminEmails.some((e) => e.trim().toLowerCase() === email);
    if (!allowed) {
      res.status(403).json({ error: 'This email is not authorized as an admin.' });
      return;
    }
    if (!verifyPasswordAgainstEnvOrHash(password)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    const token = signAdminToken({
      sub: email,
      role: 'admin',
      method: 'password',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ token, email, method: 'password' });
  });

  app.post('/api/admin/email-login', (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Both admin email and password are required.' });
      return;
    }
    const allowed = store.adminEmails.some((e) => e.trim().toLowerCase() === email);
    if (!allowed) {
      res.status(403).json({ error: 'This email is not authorized as an admin.' });
      return;
    }
    if (!verifyPasswordAgainstEnvOrHash(password)) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }
    const token = signAdminToken({
      sub: email,
      role: 'admin',
      method: 'password',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ token, email, method: 'password' });
  });

  app.post('/api/admin/google-session', async (req: Request, res: Response) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    const fbUser = await verifyFirebaseIdToken(idToken);
    if (!fbUser || !fbUser.emailVerified) {
      res.status(401).json({ error: 'Verified Google account required.' });
      return;
    }
    const allowed = store.adminEmails.some((e) => e.trim().toLowerCase() === fbUser.email.toLowerCase());
    if (!allowed) {
      res.status(403).json({ error: 'Your Google account is not authorized as an admin.' });
      return;
    }
    const token = signAdminToken({
      sub: fbUser.email,
      role: 'admin',
      method: 'google',
      exp: Date.now() + 24 * 60 * 60 * 1000,
    });
    res.json({ token, email: fbUser.email, method: 'google' });
  });

  app.post('/api/admin/change-password', requireAdmin, (req: AdminRequest, res: Response) => {
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 4-128 characters.' });
      return;
    }
    const hashed = hashPassword(newPassword);
    store.adminAuth = {
      salt: hashed.salt,
      hash: hashed.hash,
      updatedAt: new Date().toISOString(),
    };
    persistStore(store);
    res.json({
      updated: true,
      envOverrideActive: Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0),
    });
  });

  // --- Protected Admin Dashboard Endpoints ---
  app.get('/api/admin/dashboard', requireAdmin, (_req: AdminRequest, res: Response) => {
    res.json({
      version: store.version,
      products: store.products,
      categories: store.categories.sort((a, b) => a.order - b.order),
      banners: store.banners.sort((a, b) => a.order - b.order),
      settings: store.settings,
      orders: store.orders,
      coupons: store.coupons,
      reviews: store.reviews,
      newsletter: store.newsletter,
      broadcasts: store.broadcasts,
      inventoryLogs: store.inventoryLogs,
      adminEmails: store.adminEmails,
      steadfastConfigured: Boolean(
        (process.env.STEADFAST_API_KEY && process.env.STEADFAST_SECRET_KEY) ||
          (store.settings.cloudflareWorkerUrl && isSafeHttpsWorkerUrl(store.settings.cloudflareWorkerUrl))
      ),
    });
  });

  // Admin Image Upload (saves locally in public/uploads & dist/uploads and returns short /uploads/... URL)
  app.post('/api/admin/upload', requireAdmin, (req: AdminRequest, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
    const m = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!m) {
      res.status(400).json({ error: 'Only PNG, JPEG, WEBP, or GIF images are supported.' });
      return;
    }
    const extRaw = m[1].toLowerCase();
    const ext = extRaw === 'jpeg' ? 'jpg' : extRaw;
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be between 1 byte and 5 MB.' });
      return;
    }
    ensureDirs();
    const filename = `sj-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const filePath = path.resolve(UPLOADS_DIR, filename);
    fs.writeFileSync(filePath, buf);
    if (fs.existsSync(DIST_DIR)) {
      try {
        if (!fs.existsSync(DIST_UPLOADS_DIR)) fs.mkdirSync(DIST_UPLOADS_DIR, { recursive: true });
        fs.writeFileSync(path.resolve(DIST_UPLOADS_DIR, filename), buf);
      } catch {
        // ignore if dist is read-only
      }
    }
    res.status(201).json({ url: `/uploads/${filename}`, size: buf.length });
  });

  // Admin Products CRUD
  app.post('/api/admin/products', requireAdmin, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<Product>;
    const nameBn = String(body.nameBn || '').trim().slice(0, 200);
    const nameEn = String(body.nameEn || '').trim().slice(0, 200);
    const categorySlug = String(body.categorySlug || '').trim().slice(0, 100);
    const regularPrice = Math.max(0, Number(body.regularPrice || 0));
    const salePrice = Math.max(0, Number(body.salePrice ?? 0));
    const rawImages = Array.isArray(body.images) ? body.images : [];
    const cleanImages = rawImages
      .slice(0, 15)
      .map((im) => ({
        url: sanitizeImageUrl(im?.url, ''),
        colorName: String(im?.colorName || '').trim().slice(0, 60) || 'Standard',
        colorHex: String(im?.colorHex || '#111827').slice(0, 20),
      }))
      .filter((im) => Boolean(im.url));

    if (!nameBn && !nameEn) {
      res.status(400).json({ error: 'Product name (Bangla or English) is required.' });
      return;
    }
    if (!categorySlug) {
      res.status(400).json({ error: 'Please select a product category.' });
      return;
    }
    if (regularPrice <= 0) {
      res.status(400).json({ error: 'Regular price must be greater than 0.' });
      return;
    }
    if (cleanImages.length === 0) {
      res.status(400).json({ error: 'Please upload or provide at least one product image.' });
      return;
    }

    const now = new Date().toISOString();
    const id = body.id ? sanitizeId(body.id, 'prod') : sanitizeId(nameEn || nameBn || `sj-${Date.now()}`, 'prod');
    const effectiveSale = salePrice > 0 ? salePrice : regularPrice;
    const discountPercent =
      body.discountPercent !== undefined
        ? Math.max(0, Number(body.discountPercent))
        : regularPrice > 0 && effectiveSale < regularPrice
          ? Math.round(((regularPrice - effectiveSale) / regularPrice) * 100)
          : 0;

    const existingIdx = store.products.findIndex((p) => p.id === id);
    const product: Product = {
      id,
      nameBn: nameBn || nameEn,
      nameEn: nameEn || nameBn,
      descriptionBn: String(body.descriptionBn || '').slice(0, 4000),
      descriptionEn: String(body.descriptionEn || '').slice(0, 4000),
      categorySlug,
      regularPrice,
      salePrice,
      wholesalePrice: Math.max(0, Number(body.wholesalePrice || 0)),
      costPrice: Math.max(0, Number(body.costPrice || 0)),
      discountPercent,
      stock: Math.max(0, Math.floor(Number(body.stock ?? 0))),
      sizes: Array.isArray(body.sizes) ? body.sizes.slice(0, 20).map((s) => String(s).trim()).filter(Boolean) : [],
      colors: Array.isArray(body.colors) && body.colors.length > 0
        ? body.colors.slice(0, 20).map((c) => String(c).trim()).filter(Boolean)
        : cleanImages.map((im) => im.colorName),
      images: cleanImages,
      youtubeUrl: String(body.youtubeUrl || '').slice(0, 500),
      sections: Array.isArray(body.sections) ? body.sections.slice(0, 15) : [],
      sku: String(body.sku || '').trim().slice(0, 64),
      active: body.active !== undefined ? Boolean(body.active) : true,
      createdAt: existingIdx >= 0 ? store.products[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      store.products[existingIdx] = product;
    } else {
      store.products.unshift(product);
    }
    commitCatalogChange('product_saved');
    res.json({ product });
  });

  app.post('/api/admin/products/:id/duplicate', requireAdmin, (req: AdminRequest, res: Response) => {
    const source = store.products.find((p) => p.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const now = new Date().toISOString();
    const copy: Product = {
      ...structuredClone(source),
      id: sanitizeId(`${source.id}-copy-${Date.now().toString().slice(-4)}`),
      nameEn: `${source.nameEn} (Copy)`,
      nameBn: `${source.nameBn} (কপি)`,
      sku: `${source.sku}-C`,
      createdAt: now,
      updatedAt: now,
    };
    store.products.unshift(copy);
    commitCatalogChange('product_duplicated');
    res.json({ product: copy });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req: AdminRequest, res: Response) => {
    store.products = store.products.filter((p) => p.id !== req.params.id);
    commitCatalogChange('product_deleted');
    res.json({ deleted: true });
  });

  // Categories
  app.post('/api/admin/categories', requireAdmin, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<Category>;
    const slug = sanitizeId(body.slug || body.nameEn || `cat-${Date.now()}`, 'cat');
    const cat: Category = {
      slug,
      nameBn: String(body.nameBn || body.nameEn || 'ক্যাটাগরি').slice(0, 120),
      nameEn: String(body.nameEn || body.nameBn || 'Category').slice(0, 120),
      image: sanitizeImageUrl(body.image, '/images/product_tech_jersey_1796726595985.jpg'),
      order: Number(body.order ?? store.categories.length + 1),
      active: body.active !== undefined ? Boolean(body.active) : true,
      updatedAt: new Date().toISOString(),
    };
    const idx = store.categories.findIndex((c) => c.slug === slug);
    if (idx >= 0) store.categories[idx] = cat;
    else store.categories.push(cat);
    commitCatalogChange('category_saved');
    res.json({ category: cat });
  });

  app.delete('/api/admin/categories/:slug', requireAdmin, (req: AdminRequest, res: Response) => {
    store.categories = store.categories.filter((c) => c.slug !== req.params.slug);
    commitCatalogChange('category_deleted');
    res.json({ deleted: true });
  });

  app.post('/api/admin/categories/seed', requireAdmin, (_req: AdminRequest, res: Response) => {
    for (const def of DEFAULT_CATEGORIES) {
      if (!store.categories.some((c) => c.slug === def.slug)) {
        store.categories.push(structuredClone(def));
      }
    }
    commitCatalogChange('categories_seeded');
    res.json({ categories: store.categories });
  });

  // Banners
  app.post('/api/admin/banners', requireAdmin, (req: AdminRequest, res: Response) => {
    const body = req.body as Partial<Banner>;
    const id = sanitizeId(body.id || `banner-${Date.now()}`, 'banner');
    const banner: Banner = {
      id,
      titleBn: String(body.titleBn || 'ব্যানার').slice(0, 200),
      titleEn: String(body.titleEn || 'Banner').slice(0, 200),
      subtitleBn: String(body.subtitleBn || '').slice(0, 400),
      subtitleEn: String(body.subtitleEn || '').slice(0, 400),
      ctaBn: String(body.ctaBn || 'কিনুন').slice(0, 80),
      ctaEn: String(body.ctaEn || 'Shop Now').slice(0, 80),
      ctaLink: String(body.ctaLink || 'shop').slice(0, 200),
      image: sanitizeImageUrl(body.image, '/images/hero_athletic_editorial_1796726595281.jpg'),
      order: Number(body.order ?? store.banners.length + 1),
      active: body.active !== undefined ? Boolean(body.active) : true,
      updatedAt: new Date().toISOString(),
    };
    const idx = store.banners.findIndex((b) => b.id === id);
    if (idx >= 0) store.banners[idx] = banner;
    else store.banners.push(banner);
    commitCatalogChange('banner_saved');
    res.json({ banner });
  });

  app.delete('/api/admin/banners/:id', requireAdmin, (req: AdminRequest, res: Response) => {
    store.banners = store.banners.filter((b) => b.id !== req.params.id);
    commitCatalogChange('banner_deleted');
    res.json({ deleted: true });
  });

  // Orders Update & Steadfast Dispatch
  app.put('/api/admin/orders/:orderId', requireAdmin, (req: AdminRequest, res: Response) => {
    const order = store.orders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const allowedStatuses: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (typeof req.body?.status === 'string' && allowedStatuses.includes(req.body.status as OrderStatus)) {
      order.status = req.body.status as OrderStatus;
    }
    if (typeof req.body?.paymentVerified === 'boolean') {
      order.paymentVerified = req.body.paymentVerified;
    }
    if (typeof req.body?.note === 'string') {
      order.note = req.body.note.slice(0, 500);
    }
    order.updatedAt = new Date().toISOString();
    commitOrdersChange(order.orderId);
    res.json({ order });
  });

  app.delete('/api/admin/orders/:orderId', requireAdmin, (req: AdminRequest, res: Response) => {
    store.orders = store.orders.filter((o) => o.orderId !== req.params.orderId);
    commitOrdersChange(String(req.params.orderId));
    res.json({ deleted: true });
  });

  app.post('/api/admin/orders/:orderId/steadfast', requireAdmin, async (req: AdminRequest, res: Response) => {
    const order = store.orders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const result = await dispatchToSteadfast(order);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Steadfast booking failed' });
      return;
    }
    order.consignmentId = result.consignmentId || '';
    order.trackingCode = result.trackingCode || '';
    order.courierStatus = result.courierStatus || 'in_review';
    order.status = 'shipped';
    order.updatedAt = new Date().toISOString();
    commitOrdersChange(order.orderId);
    res.json({ order, result });
  });

  app.post('/api/admin/orders/:orderId/steadfast-status', requireAdmin, async (req: AdminRequest, res: Response) => {
    const order = store.orders.find((o) => o.orderId === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const result = await checkSteadfastStatus(order);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Status check failed' });
      return;
    }
    order.courierStatus = result.courierStatus || order.courierStatus;
    if (result.courierStatus === 'delivered') {
      order.status = 'delivered';
    } else if (result.courierStatus === 'cancelled') {
      order.status = 'cancelled';
    }
    order.updatedAt = new Date().toISOString();
    commitOrdersChange(order.orderId);
    res.json({ order, result });
  });

  // Inventory Adjust
  app.post('/api/admin/inventory/adjust', requireAdmin, (req: AdminRequest, res: Response) => {
    const productId = String(req.body?.productId || '');
    const delta = Math.round(Number(req.body?.delta || 0));
    const reason = String(req.body?.reason || 'Manual stock adjustment').slice(0, 200);
    const prod = store.products.find((p) => p.id === productId);
    if (!prod) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    prod.stock = Math.max(0, prod.stock + delta);
    prod.updatedAt = new Date().toISOString();
    const log: InventoryLog = {
      id: `inv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      productId: prod.id,
      productName: prod.nameEn,
      delta,
      newStock: prod.stock,
      reason,
      actorEmail: req.admin?.sub || 'admin',
      createdAt: prod.updatedAt,
    };
    store.inventoryLogs.unshift(log);
    store.inventoryLogs = store.inventoryLogs.slice(0, 300);
    commitCatalogChange('inventory_adjusted');
    res.json({ product: prod, log });
  });

  // Coupons
  app.post('/api/admin/coupons', requireAdmin, (req: AdminRequest, res: Response) => {
    const code = sanitizeId(String(req.body?.code || '').toUpperCase(), 'COUPON');
    const type = ['percent', 'fixed', 'free_delivery'].includes(req.body?.type) ? req.body.type : 'percent';
    const coupon: Coupon = {
      code,
      type,
      value: Math.max(0, Number(req.body?.value || 0)),
      minOrder: Math.max(0, Number(req.body?.minOrder || 0)),
      active: req.body?.active !== undefined ? Boolean(req.body.active) : true,
      updatedAt: new Date().toISOString(),
    };
    const idx = store.coupons.findIndex((c) => c.code === code);
    if (idx >= 0) store.coupons[idx] = coupon;
    else store.coupons.unshift(coupon);
    commitCatalogChange('coupon_saved');
    res.json({ coupon });
  });

  app.delete('/api/admin/coupons/:code', requireAdmin, (req: AdminRequest, res: Response) => {
    store.coupons = store.coupons.filter((c) => c.code !== req.params.code);
    commitCatalogChange('coupon_deleted');
    res.json({ deleted: true });
  });

  // Reviews
  app.put('/api/admin/reviews/:id', requireAdmin, (req: AdminRequest, res: Response) => {
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      res.status(404).json({ error: 'Review not found' });
      return;
    }
    if (typeof req.body?.approved === 'boolean') {
      review.approved = req.body.approved;
    }
    commitCatalogChange('review_updated');
    res.json({ review });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req: AdminRequest, res: Response) => {
    store.reviews = store.reviews.filter((r) => r.id !== req.params.id);
    commitCatalogChange('review_deleted');
    res.json({ deleted: true });
  });

  // Settings
  app.put('/api/admin/settings', requireAdmin, (req: AdminRequest, res: Response) => {
    const incoming = req.body as Partial<SiteSettings>;
    if (incoming.cloudflareWorkerUrl && !isSafeHttpsWorkerUrl(incoming.cloudflareWorkerUrl)) {
      res.status(400).json({ error: 'Cloudflare Worker URL must be a valid public HTTPS URL.' });
      return;
    }
    store.settings = {
      ...store.settings,
      ...incoming,
      id: 'main',
      logoUrl: incoming.logoUrl !== undefined ? sanitizeImageUrl(incoming.logoUrl, store.settings.logoUrl) : store.settings.logoUrl,
      faviconUrl: incoming.faviconUrl !== undefined ? sanitizeImageUrl(incoming.faviconUrl, store.settings.faviconUrl) : store.settings.faviconUrl,
      socialPosts: Array.isArray(incoming.socialPosts)
        ? incoming.socialPosts.slice(0, 20).map((sp) => ({
            id: sanitizeId(String(sp?.id || `soc-${Date.now()}`), 'soc'),
            platform: ['instagram', 'tiktok', 'facebook', 'youtube'].includes(String(sp?.platform)) ? sp.platform : 'instagram',
            titleBn: String(sp?.titleBn || '').slice(0, 160),
            titleEn: String(sp?.titleEn || '').slice(0, 160),
            image: sanitizeImageUrl(sp?.image, '/images/hero_athletic_editorial_1796726595281.jpg'),
            link: sanitizeImageUrl(sp?.link, '#'),
          }))
        : store.settings.socialPosts,
      sections: {
        ...store.settings.sections,
        ...(incoming.sections || {}),
      },
      paymentConfig: {
        ...store.settings.paymentConfig,
        ...(incoming.paymentConfig || {}),
      },
      socialConfig: {
        ...store.settings.socialConfig,
        ...(incoming.socialConfig || {}),
      },
      updatedAt: new Date().toISOString(),
    };
    commitCatalogChange('settings_updated');
    res.json({ settings: store.settings });
  });

  // Newsletter Broadcast & Delete
  app.post('/api/admin/newsletter/broadcast', requireAdmin, (req: AdminRequest, res: Response) => {
    const subject = String(req.body?.subject || '').trim().slice(0, 200);
    const body = String(req.body?.body || '').trim().slice(0, 4000);
    if (!subject || !body) {
      res.status(400).json({ error: 'Subject and message body are required.' });
      return;
    }
    const broadcast: NewsletterBroadcast = {
      id: `bc-${Date.now()}`,
      subject,
      body,
      recipientCount: store.newsletter.length,
      createdAt: new Date().toISOString(),
    };
    store.broadcasts.unshift(broadcast);
    persistStore(store);
    res.json({ broadcast });
  });

  app.delete('/api/admin/newsletter/:id', requireAdmin, (req: AdminRequest, res: Response) => {
    store.newsletter = store.newsletter.filter((n) => n.id !== req.params.id);
    persistStore(store);
    res.json({ deleted: true });
  });

  // Admin Google Emails Management
  app.post('/api/admin/admins', requireAdmin, (req: AdminRequest, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    if (!store.adminEmails.includes(email)) {
      store.adminEmails.push(email);
      persistStore(store);
    }
    res.json({ adminEmails: store.adminEmails });
  });

  app.delete('/api/admin/admins/:email', requireAdmin, (req: AdminRequest, res: Response) => {
    const email = decodeURIComponent(String(req.params.email || '')).toLowerCase();
    if (store.adminEmails.length <= 1) {
      res.status(400).json({ error: 'At least one admin email must remain.' });
      return;
    }
    store.adminEmails = store.adminEmails.filter((e) => e !== email);
    persistStore(store);
    res.json({ adminEmails: store.adminEmails });
  });

  // Backup Export / Import & DB Refresh
  app.get('/api/admin/backup/export', requireAdmin, (_req: AdminRequest, res: Response) => {
    const { adminAuth: _auth, ...safeBackup } = store;
    res.json(safeBackup);
  });

  app.post('/api/admin/backup/import', requireAdmin, (req: AdminRequest, res: Response) => {
    const incoming = req.body as Partial<StoreState>;
    if (!Array.isArray(incoming.products) || !Array.isArray(incoming.categories)) {
      res.status(400).json({ error: 'Invalid backup file structure.' });
      return;
    }
    store = {
      ...store,
      products: incoming.products,
      categories: incoming.categories,
      banners: Array.isArray(incoming.banners) ? incoming.banners : store.banners,
      settings: incoming.settings ? { ...store.settings, ...incoming.settings } : store.settings,
      coupons: Array.isArray(incoming.coupons) ? incoming.coupons : store.coupons,
      reviews: Array.isArray(incoming.reviews) ? incoming.reviews : store.reviews,
      orders: Array.isArray(incoming.orders) ? incoming.orders : store.orders,
    };
    commitCatalogChange('backup_imported');
    res.json({ imported: true, version: store.version });
  });

  app.post('/api/admin/refresh-cache', requireAdmin, (_req: AdminRequest, res: Response) => {
    commitCatalogChange('manual_refresh');
    res.json({ version: store.version, refreshedAt: new Date().toISOString() });
  });

  app.post('/api/admin/sync-firestore', requireAdmin, async (_req: AdminRequest, res: Response) => {
    const synced = await hydrateStoreFromFirestoreOnce(true);
    res.json({ synced, version: store.version });
  });

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d' }));
  app.use('/images', express.static(path.resolve(PUBLIC_DIR, 'images'), { maxAge: '7d' }));
  app.use(express.static(PUBLIC_DIR));
  app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));

  // Vite dev middleware or production static serving
  const distIndex = path.resolve(DIST_DIR, 'index.html');
  if (IS_PROD && fs.existsSync(distIndex)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(distIndex);
    });
  } else if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'index.html'));
    });
  }

  await hydrateStoreFromFirestoreOnce(false);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SJ Sports server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
