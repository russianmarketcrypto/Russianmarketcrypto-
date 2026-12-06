import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response, Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const BACKUP_DIR = path.resolve(DATA_DIR, 'backups');
const RM_DB_FILE = path.resolve(DATA_DIR, 'russian-market-db.json');
const RM_DB_BACKUP_MIRROR = path.resolve(DATA_DIR, 'russian-market-db.latest.bak.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const USER_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export type CardCategory = 'Gaming' | 'Retail' | 'Streaming' | 'Prepaid' | 'Cloud';

export interface RmUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  passwordHash: string;
  walletBalance: number;
  sellerEarnings: number;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface RmCard {
  id: string;
  title: string;
  brand: string;
  category: CardCategory;
  faceValueInr: number;
  priceInr: number;
  region: string;
  sellerType: 'Official Vault' | 'Verified Seller';
  sellerUserId?: string;
  sellerName: string;
  description: string;
  codes: string[];
  active: boolean;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RmOrder {
  id: string;
  userId: string;
  username: string;
  cardId: string;
  cardTitle: string;
  brand: string;
  category: CardCategory;
  region: string;
  faceValueInr: number;
  pricePaidInr: number;
  issuedCode: string;
  sellerUserId?: string;
  status: 'Delivered';
  createdAt: string;
}

export interface RmWalletTxn {
  id: string;
  userId: string;
  username: string;
  type: 'credit' | 'debit';
  kind: 'topup' | 'purchase' | 'seller_payout' | 'admin_adjustment' | 'cashout_refund';
  method: 'UPI' | 'USDT (TRC20)' | 'Wallet' | 'System';
  amountInr: number;
  reference: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Completed';
  description: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RmCashout {
  id: string;
  userId: string;
  username: string;
  source: 'sellerEarnings' | 'walletBalance';
  method: 'UPI' | 'USDT';
  destination: string;
  amountInr: number;
  note: string;
  status: 'Pending' | 'Processing' | 'Paid' | 'Rejected';
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RmSellerSubmission {
  id: string;
  sellerUserId: string;
  sellerUsername: string;
  title: string;
  brand: string;
  category: CardCategory;
  region: string;
  faceValueInr: number;
  askingPriceInr: number;
  voucherCode: string;
  notes: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Sold';
  publishedCardId?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RmSettings {
  minCashoutInr: number;
  platformFeePct: number;
  upiId: string;
  usdtAddress: string;
  upiQrImage?: string;
  usdtQrImage?: string;
  announcement: string;
}

interface RmDbState {
  version: number;
  updatedAt: string;
  users: Record<string, RmUser>;
  cards: Record<string, RmCard>;
  orders: RmOrder[];
  walletTxns: RmWalletTxn[];
  cashouts: RmCashout[];
  sellerSubmissions: RmSellerSubmission[];
  adminAuth: {
    username: string;
    passHash: string;
    updatedAt: string;
  };
  settings: RmSettings;
}

interface TokenPayload {
  sub: string;
  role: 'user' | 'admin';
  username: string;
  exp: number;
}

interface AuthedRequest extends Request {
  rmUser?: RmUser;
  rmAdmin?: { username: string };
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function constantTimeCompare(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    if (!constantTimeCompare(sig, expectedSig)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createInitialSeedCards(nowIso: string): Record<string, RmCard> {
  const items: RmCard[] = [
    {
      id: 'RM-CARD-STEAM-2000',
      title: 'Steam Wallet Digital Gift Card ₹2,000',
      brand: 'Steam',
      category: 'Gaming',
      faceValueInr: 2000,
      priceInr: 1790,
      region: 'India / Global',
      sellerType: 'Official Vault',
      sellerName: 'Russian Market Direct',
      description: 'Instant digital Steam Wallet top-up PIN for PC games, DLC, and community market items.',
      codes: [
        'STM-RM88-4K29-PQ91-ZX10',
        'STM-RM88-7M12-AB44-KL92',
        'STM-RM88-9P04-TR67-MN38',
        'STM-RM88-2C55-UV81-WD05',
      ],
      active: true,
      featured: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-PSN-3000',
      title: 'PlayStation Store Voucher ₹3,000',
      brand: 'PlayStation',
      category: 'Gaming',
      faceValueInr: 3000,
      priceInr: 2740,
      region: 'India PSN',
      sellerType: 'Official Vault',
      sellerName: 'Russian Market Direct',
      description: 'Verified 12-digit PlayStation Network wallet code compatible with PS4 & PS5 Store.',
      codes: ['PSN-9021-4482-7731', 'PSN-5184-6620-3912', 'PSN-7740-1928-6405'],
      active: true,
      featured: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-AMZN-5000',
      title: 'Amazon Pay Shopping Voucher ₹5,000',
      brand: 'Amazon',
      category: 'Retail',
      faceValueInr: 5000,
      priceInr: 4680,
      region: 'India',
      sellerType: 'Official Vault',
      sellerName: 'Russian Market Direct',
      description: 'Digital Amazon Pay gift voucher usable on retail orders, utilities, and Prime subscriptions.',
      codes: ['AMZ-RM99-8210-QW43-1920', 'AMZ-RM99-3391-LP72-6481', 'AMZ-RM99-6104-ZX88-3092'],
      active: true,
      featured: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-APPLE-1500',
      title: 'Apple App Store & iTunes Code ₹1,500',
      brand: 'Apple',
      category: 'Prepaid',
      faceValueInr: 1500,
      priceInr: 1365,
      region: 'India Apple ID',
      sellerType: 'Official Vault',
      sellerName: 'Russian Market Direct',
      description: 'Redeem directly inside App Store or iCloud+ billing with instant code delivery.',
      codes: ['APL-X912-8471-0029-4411', 'APL-K440-2910-8832-7712', 'APL-M229-6501-1184-9032'],
      active: true,
      featured: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-NFLX-1200',
      title: 'Netflix Entertainment Gift PIN ₹1,200',
      brand: 'Netflix',
      category: 'Streaming',
      faceValueInr: 1200,
      priceInr: 1090,
      region: 'Global / INR',
      sellerType: 'Official Vault',
      sellerName: 'Russian Market Direct',
      description: 'Prepaid Netflix balance voucher with zero credit-card binding required.',
      codes: ['NFX-7712-9043-1182', 'NFX-4481-3302-9914', 'NFX-6209-5518-3041'],
      active: true,
      featured: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-RAZER-2500',
      title: 'Razer Gold Global PIN ₹2,500',
      brand: 'Razer Gold',
      category: 'Gaming',
      faceValueInr: 2500,
      priceInr: 2290,
      region: 'Global',
      sellerType: 'Verified Seller',
      sellerName: 'NordicKeys Studio',
      description: 'Verified merchant Razer Gold serial & PIN for instant esports and mobile top-ups.',
      codes: ['RZR-8812-4091-7723-1029', 'RZR-3301-9920-4418-6520'],
      active: true,
      featured: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-AWS-4000',
      title: 'Cloud & SaaS Developer Credit ₹4,000',
      brand: 'CloudVault',
      category: 'Cloud',
      faceValueInr: 4000,
      priceInr: 3550,
      region: 'Global',
      sellerType: 'Verified Seller',
      sellerName: 'DevOps Hub',
      description: 'Prepaid developer hosting & API credit voucher issued via verified partner channel.',
      codes: ['CLD-2094-8810-4421-9001', 'CLD-7710-3329-5501-4420'],
      active: true,
      featured: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'RM-CARD-XBOX-1650',
      title: 'Xbox Game Pass Ultimate 3-Month Code',
      brand: 'Xbox',
      category: 'Gaming',
      faceValueInr: 1650,
      priceInr: 1390,
      region: 'Global',
      sellerType: 'Verified Seller',
      sellerName: 'PixelVault',
      description: '25-character digital Xbox Game Pass Ultimate voucher redeemable on Console & PC.',
      codes: ['XBX92-K4810-PQ991-LM204-ZX881', 'XBX44-M7721-AB110-TR882-KL902'],
      active: true,
      featured: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
  const map: Record<string, RmCard> = {};
  for (const item of items) {
    map[item.id] = item;
  }
  return map;
}

function createDefaultRmDb(): RmDbState {
  const nowIso = new Date().toISOString();
  return {
    version: 1,
    updatedAt: nowIso,
    users: {},
    cards: createInitialSeedCards(nowIso),
    orders: [],
    walletTxns: [],
    cashouts: [],
    sellerSubmissions: [],
    adminAuth: {
      username: '',
      passHash: '',
      updatedAt: '',
    },
    settings: {
      minCashoutInr: 500,
      platformFeePct: 5,
      upiId: 'russianmarket.pay@upi',
      usdtAddress: 'TX8RussianMarketVerifiedTRC20Vault99',
      announcement: 'Instant digital gift card delivery & verified seller marketplace online 24/7.',
    },
  };
}

function normalizeRmDb(parsed: unknown): RmDbState {
  const base = createDefaultRmDb();
  if (!parsed || typeof parsed !== 'object') return base;
  const obj = parsed as Partial<RmDbState>;
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
    users: obj.users && typeof obj.users === 'object' ? obj.users : {},
    cards: obj.cards && typeof obj.cards === 'object' ? obj.cards : base.cards,
    orders: Array.isArray(obj.orders) ? obj.orders : [],
    walletTxns: Array.isArray(obj.walletTxns) ? obj.walletTxns : [],
    cashouts: Array.isArray(obj.cashouts) ? obj.cashouts : [],
    sellerSubmissions: Array.isArray(obj.sellerSubmissions) ? obj.sellerSubmissions : [],
    adminAuth:
      obj.adminAuth && typeof obj.adminAuth === 'object'
        ? {
            username: String(obj.adminAuth.username || ''),
            passHash: String(obj.adminAuth.passHash || ''),
            updatedAt: String(obj.adminAuth.updatedAt || ''),
          }
        : base.adminAuth,
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? {
            minCashoutInr: Number(obj.settings.minCashoutInr) > 0 ? Number(obj.settings.minCashoutInr) : 500,
            platformFeePct:
              typeof obj.settings.platformFeePct === 'number' && obj.settings.platformFeePct >= 0
                ? obj.settings.platformFeePct
                : 5,
            upiId: String(obj.settings.upiId || base.settings.upiId),
            usdtAddress: String(obj.settings.usdtAddress || base.settings.usdtAddress),
            upiQrImage: typeof obj.settings.upiQrImage === 'string' ? obj.settings.upiQrImage.slice(0, 450000) : '',
            usdtQrImage: typeof obj.settings.usdtQrImage === 'string' ? obj.settings.usdtQrImage.slice(0, 450000) : '',
            announcement: String(obj.settings.announcement || base.settings.announcement),
          }
        : base.settings,
  };
}

export interface RmBackupFileInfo {
  filename: string;
  sizeBytes: number;
  modifiedAt: string;
}

const VALID_BACKUP_FILENAME = /^rm-backup-[a-zA-Z0-9_.\-]+\.json$/;

function listBackupFiles(): RmBackupFileInfo[] {
  ensureDirs();
  try {
    return fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => VALID_BACKUP_FILENAME.test(f))
      .map((filename) => {
        const full = path.join(BACKUP_DIR, filename);
        const stat = fs.statSync(full);
        return {
          filename,
          sizeBytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  } catch {
    return [];
  }
}

function loadRmDb(): RmDbState {
  ensureDirs();
  const candidates: string[] = [];
  if (fs.existsSync(RM_DB_FILE)) candidates.push(RM_DB_FILE);
  if (fs.existsSync(RM_DB_BACKUP_MIRROR)) candidates.push(RM_DB_BACKUP_MIRROR);
  try {
    const backups = listBackupFiles().map((b) => path.join(BACKUP_DIR, b.filename));
    candidates.push(...backups);
  } catch {
    // Ignore backup scan error
  }

  for (const fp of candidates) {
    try {
      const raw = fs.readFileSync(fp, 'utf8');
      if (!raw.trim()) continue;
      const normalized = normalizeRmDb(JSON.parse(raw));
      if (fp !== RM_DB_FILE) {
        const tmp = `${RM_DB_FILE}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(normalized, null, 2), 'utf8');
        fs.renameSync(tmp, RM_DB_FILE);
      }
      return normalized;
    } catch (err) {
      console.warn(`[RussianMarket DB] Skipping unreadable file ${fp}:`, err);
    }
  }

  const initial = createDefaultRmDb();
  const initialJson = JSON.stringify(initial, null, 2);
  const tmp = `${RM_DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, initialJson, 'utf8');
  fs.renameSync(tmp, RM_DB_FILE);
  const tmpMirror = `${RM_DB_BACKUP_MIRROR}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpMirror, initialJson, 'utf8');
  fs.renameSync(tmpMirror, RM_DB_BACKUP_MIRROR);
  return initial;
}

let rmDb: RmDbState = loadRmDb();
let lastRmBackupHourKey = '';
let rmWriteChain: Promise<void> = Promise.resolve();

function writeBackupSnapshotSync(prefix: string, payload: string): string {
  ensureDirs();
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `rm-backup-${safePrefix ? `${safePrefix}-` : ''}${stamp}.json`;
  const backupPath = path.join(BACKUP_DIR, filename);
  const tmpBackup = `${backupPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpBackup, payload, 'utf8');
  fs.renameSync(tmpBackup, backupPath);

  try {
    const files = listBackupFiles();
    while (files.length > 36) {
      const oldest = files.pop();
      if (oldest) {
        fs.unlinkSync(path.join(BACKUP_DIR, oldest.filename));
      }
    }
  } catch {
    // Ignore retention cleanup error
  }
  return filename;
}

function persistRmDb(createSnapshot = false, snapshotPrefix = ''): Promise<void> {
  rmDb.updatedAt = new Date().toISOString();
  const payload = JSON.stringify(rmDb, null, 2);
  const hourKey = new Date().toISOString().slice(0, 13).replace(/[:T]/g, '-');

  rmWriteChain = rmWriteChain
    .then(() => {
      ensureDirs();
      const tmp = `${RM_DB_FILE}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, payload, 'utf8');
      fs.renameSync(tmp, RM_DB_FILE);

      const tmpMirror = `${RM_DB_BACKUP_MIRROR}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpMirror, payload, 'utf8');
      fs.renameSync(tmpMirror, RM_DB_BACKUP_MIRROR);

      if (createSnapshot || hourKey !== lastRmBackupHourKey) {
        lastRmBackupHourKey = hourKey;
        if (snapshotPrefix) {
          writeBackupSnapshotSync(snapshotPrefix, payload);
        } else {
          const backupPath = path.join(BACKUP_DIR, `rm-backup-${hourKey}.json`);
          const tmpBackup = `${backupPath}.${process.pid}.tmp`;
          fs.writeFileSync(tmpBackup, payload, 'utf8');
          fs.renameSync(tmpBackup, backupPath);

          try {
            const files = listBackupFiles();
            while (files.length > 36) {
              const oldest = files.pop();
              if (oldest) fs.unlinkSync(path.join(BACKUP_DIR, oldest.filename));
            }
          } catch {
            // Ignore retention cleanup error
          }
        }
      }
    })
    .catch((err) => {
      console.error('[RussianMarket DB] Persist failure:', err);
    });

  return rmWriteChain;
}

function sanitizeUser(u: RmUser) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    walletBalance: Number(u.walletBalance) || 0,
    sellerEarnings: Number(u.sellerEarnings) || 0,
    status: u.status,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function sanitizePublicCard(c: RmCard) {
  return {
    id: c.id,
    title: c.title,
    brand: c.brand,
    category: c.category,
    faceValueInr: c.faceValueInr,
    priceInr: c.priceInr,
    region: c.region,
    sellerType: c.sellerType,
    sellerUserId: c.sellerUserId,
    sellerName: c.sellerName,
    description: c.description,
    stockCount: Array.isArray(c.codes) ? c.codes.length : 0,
    active: c.active,
    featured: c.featured,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireRmUser(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ ok: false, error: 'Authentication required' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'user') {
    res.status(401).json({ ok: false, error: 'Invalid or expired user session' });
    return;
  }
  const user = rmDb.users[payload.sub];
  if (!user) {
    res.status(401).json({ ok: false, error: 'Account no longer exists' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ ok: false, error: 'Account is suspended by administrator' });
    return;
  }
  req.rmUser = user;
  next();
}

function requireRmAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ ok: false, error: 'Admin authentication required' });
    return;
  }
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ ok: false, error: 'Invalid or expired admin session' });
    return;
  }
  req.rmAdmin = { username: payload.username };
  next();
}

function buildAssistantAnswer(questionRaw: string): string {
  const q = questionRaw.trim().toLowerCase();
  if (q.includes('payment') || q.includes('method') || q.includes('upi') || q.includes('usdt')) {
    return `Russian Market supports instant wallet top-ups via UPI (${rmDb.settings.upiId}) and USDT TRC20 (${rmDb.settings.usdtAddress}). Once your payment reference is verified by an admin, funds credit directly to your Wallet balance.`;
  }
  if (q.includes('fund') || q.includes('add') || q.includes('topup') || q.includes('deposit') || q.includes('wallet')) {
    return `To add funds, open the Wallet page, enter the INR amount, choose UPI or USDT (TRC20), send payment to our verified vault address, and submit your UTR / TxHash reference. Approved top-ups appear in your transaction ledger right away.`;
  }
  if (q.includes('buy') || q.includes('purchase') || q.includes('gift') || q.includes('card')) {
    const activeCount = Object.values(rmDb.cards).filter((c) => c.active && c.codes.length > 0).length;
    return `Browse ${activeCount} live digital gift cards in Cards or Seller Marketplace. Click Purchase Card to deduct from your Wallet balance—your unique gift voucher PIN is delivered immediately inside My Cards where you can copy or download it.`;
  }
  if (q.includes('free') || q.includes('demo') || q.includes('trial')) {
    return `We do not distribute free or demo gift card codes. Every listing on Russian Market is a paid, verified prepaid digital voucher backed by real merchant inventory.`;
  }
  if (q.includes('sell') || q.includes('cashout') || q.includes('withdraw') || q.includes('payout')) {
    return `Have unused gift vouchers? Submit them under Sell Your Cards. After admin verification, they list in the Seller Marketplace. Once sold, your earnings unlock for payout via UPI or USDT starting at ₹${rmDb.settings.minCashoutInr} on the Cashout page.`;
  }
  return `Welcome to Russian Market! You can ask about Payment Methods (UPI / USDT), Adding Funds, Buying Digital Gift Cards, Selling Unused Vouchers, or Seller Cashouts (min ₹${rmDb.settings.minCashoutInr}).`;
}

export function createRussianMarketRouter(): Router {
  const router = express.Router();

  // ==================== PUBLIC STORE & SETTINGS ====================

  router.get('/store-info', (_req: Request, res: Response) => {
    const allCards = Object.values(rmDb.cards).filter((c) => c.active);
    const totalStock = allCards.reduce((acc, c) => acc + c.codes.length, 0);
    res.json({
      ok: true,
      brandName: 'Russian Market',
      settings: rmDb.settings,
      stats: {
        activeListings: allCards.length,
        totalVoucherStock: totalStock,
        ordersDelivered: rmDb.orders.length,
        verifiedSellers: new Set(
          allCards.filter((c) => c.sellerType === 'Verified Seller').map((c) => c.sellerName)
        ).size + 1,
      },
    });
  });

  router.get('/cards', (req: Request, res: Response) => {
    const category = String(req.query.category || '').trim();
    const sellerOnly = req.query.seller === '1';
    const search = String(req.query.q || '').trim().toLowerCase();

    const list = Object.values(rmDb.cards)
      .filter((c) => c.active)
      .filter((c) => (sellerOnly ? c.sellerType === 'Verified Seller' : true))
      .filter((c) => (category && category !== 'All' ? c.category === category : true))
      .filter((c) =>
        search
          ? c.title.toLowerCase().includes(search) ||
            c.brand.toLowerCase().includes(search) ||
            c.region.toLowerCase().includes(search)
          : true
      )
      .sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt))
      .map(sanitizePublicCard);

    res.json({ ok: true, cards: list });
  });

  router.post('/assistant', (req: Request, res: Response) => {
    const message = String(req.body?.message || '').trim();
    if (!message || message.length > 500) {
      res.status(400).json({ ok: false, error: 'Please enter a valid question under 500 characters.' });
      return;
    }
    res.json({ ok: true, answer: buildAssistantAnswer(message) });
  });

  // ==================== USER AUTH ====================

  router.post('/auth/register', async (req: Request, res: Response) => {
    const username = String(req.body?.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || '').trim();
    const password = String(req.body?.password || '');

    if (username.length < 3 || username.length > 32) {
      res.status(400).json({ ok: false, error: 'Username must be 3 to 32 alphanumeric characters.' });
      return;
    }
    if (!email || !email.includes('@') || email.length > 120) {
      res.status(400).json({ ok: false, error: 'Valid email address is required.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Password must be at least 6 characters.' });
      return;
    }

    const exists = Object.values(rmDb.users).find(
      (u) => u.username === username || u.email === email
    );
    if (exists) {
      res.status(409).json({ ok: false, error: 'Username or email is already registered.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const id = `RM-USR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const user: RmUser = {
      id,
      username,
      email,
      fullName: fullName || username,
      passwordHash: hashPassword(password),
      walletBalance: 0,
      sellerEarnings: 0,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    rmDb.users[id] = user;
    await persistRmDb(true);

    const token = signToken({
      sub: user.id,
      role: 'user',
      username: user.username,
      exp: Date.now() + USER_TOKEN_TTL_MS,
    });

    res.status(201).json({ ok: true, token, user: sanitizeUser(user) });
  });

  router.post('/auth/login', (req: Request, res: Response) => {
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ ok: false, error: 'Username/email and password are required.' });
      return;
    }

    const user = Object.values(rmDb.users).find(
      (u) => u.username === identifier || u.email === identifier
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ ok: false, error: 'Invalid credentials.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ ok: false, error: 'Account is suspended. Contact administrator.' });
      return;
    }

    const token = signToken({
      sub: user.id,
      role: 'user',
      username: user.username,
      exp: Date.now() + USER_TOKEN_TTL_MS,
    });

    res.json({ ok: true, token, user: sanitizeUser(user) });
  });

  router.get('/auth/me', requireRmUser, (req: AuthedRequest, res: Response) => {
    res.json({ ok: true, user: sanitizeUser(req.rmUser!) });
  });

  router.patch('/account/profile', requireRmUser, async (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const fullName = String(req.body?.fullName || '').trim();
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (fullName) {
      user.fullName = fullName.slice(0, 80);
    }
    if (newPassword) {
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        res.status(400).json({ ok: false, error: 'Current password does not match.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ ok: false, error: 'New password must be at least 6 characters.' });
        return;
      }
      user.passwordHash = hashPassword(newPassword);
    }
    user.updatedAt = new Date().toISOString();
    await persistRmDb(false);
    res.json({ ok: true, user: sanitizeUser(user) });
  });

  // ==================== USER WALLET, ORDERS, CASHOUTS & SELLER ====================

  router.get('/wallet', requireRmUser, (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const txns = rmDb.walletTxns
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const totalCredited = txns
      .filter((t) => t.type === 'credit' && (t.status === 'Approved' || t.status === 'Completed'))
      .reduce((sum, t) => sum + t.amountInr, 0);
    const totalDebited = txns
      .filter((t) => t.type === 'debit' && (t.status === 'Approved' || t.status === 'Completed'))
      .reduce((sum, t) => sum + t.amountInr, 0);

    res.json({
      ok: true,
      walletBalance: user.walletBalance,
      sellerEarnings: user.sellerEarnings,
      totalCredited,
      totalDebited,
      transactions: txns,
      settings: rmDb.settings,
    });
  });

  router.post('/wallet/topup', requireRmUser, async (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const amountInr = Math.round(Number(req.body?.amountInr || 0));
    const method = req.body?.method === 'USDT (TRC20)' ? 'USDT (TRC20)' : 'UPI';
    const reference = String(req.body?.reference || '').trim();

    if (!Number.isFinite(amountInr) || amountInr < 100 || amountInr > 500000) {
      res.status(400).json({ ok: false, error: 'Top-up amount must be between ₹100 and ₹500,000.' });
      return;
    }
    if (reference.length < 4 || reference.length > 100) {
      res.status(400).json({ ok: false, error: 'Please enter a valid UTR / TxHash reference.' });
      return;
    }

    const dupRef = rmDb.walletTxns.find(
      (t) =>
        t.kind === 'topup' &&
        t.status !== 'Rejected' &&
        t.reference.trim().toLowerCase() === reference.toLowerCase()
    );
    if (dupRef) {
      res.status(409).json({
        ok: false,
        error: 'This UTR / TxHash reference has already been submitted. Wait for admin review.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const txn: RmWalletTxn = {
      id: `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      username: user.username,
      type: 'credit',
      kind: 'topup',
      method,
      amountInr,
      reference,
      status: 'Pending',
      description: `Wallet top-up request via ${method} (Ref: ${reference})`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    rmDb.walletTxns.unshift(txn);
    await persistRmDb(true);
    res.status(201).json({ ok: true, txn });
  });

  router.post('/orders/buy', requireRmUser, async (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const cardId = String(req.body?.cardId || '').trim();
    const card = rmDb.cards[cardId];

    if (!card || !card.active) {
      res.status(404).json({ ok: false, error: 'Selected digital card is unavailable.' });
      return;
    }
    if (!Array.isArray(card.codes) || card.codes.length === 0) {
      res.status(409).json({ ok: false, error: 'This gift card is currently out of stock.' });
      return;
    }
    if (user.walletBalance < card.priceInr) {
      res.status(402).json({
        ok: false,
        error: `Insufficient wallet balance. Need ₹${card.priceInr.toLocaleString('en-IN')}, available ₹${user.walletBalance.toLocaleString('en-IN')}.`,
      });
      return;
    }

    const issuedCode = card.codes.shift()!;
    const nowIso = new Date().toISOString();

    user.walletBalance = Math.round((user.walletBalance - card.priceInr) * 100) / 100;
    user.updatedAt = nowIso;
    card.updatedAt = nowIso;

    const order: RmOrder = {
      id: `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      username: user.username,
      cardId: card.id,
      cardTitle: card.title,
      brand: card.brand,
      category: card.category,
      region: card.region,
      faceValueInr: card.faceValueInr,
      pricePaidInr: card.priceInr,
      issuedCode,
      sellerUserId: card.sellerUserId,
      status: 'Delivered',
      createdAt: nowIso,
    };
    rmDb.orders.unshift(order);

    const debitTxn: RmWalletTxn = {
      id: `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      username: user.username,
      type: 'debit',
      kind: 'purchase',
      method: 'Wallet',
      amountInr: card.priceInr,
      reference: order.id,
      status: 'Completed',
      description: `Purchased ${card.title}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    rmDb.walletTxns.unshift(debitTxn);

    // Credit verified seller earnings if this card belongs to a marketplace seller
    if (card.sellerUserId && rmDb.users[card.sellerUserId]) {
      const seller = rmDb.users[card.sellerUserId];
      const feeFactor = 1 - (rmDb.settings.platformFeePct || 0) / 100;
      const sellerNet = Math.max(1, Math.round(card.priceInr * feeFactor));
      seller.sellerEarnings = Math.round((seller.sellerEarnings + sellerNet) * 100) / 100;
      seller.updatedAt = nowIso;

      const sub = rmDb.sellerSubmissions.find((s) => s.publishedCardId === card.id);
      if (sub && card.codes.length === 0) {
        sub.status = 'Sold';
        sub.updatedAt = nowIso;
      }
    }

    await persistRmDb(true);
    res.status(201).json({
      ok: true,
      order,
      user: sanitizeUser(user),
    });
  });

  router.get('/orders/my', requireRmUser, (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const myOrders = rmDb.orders
      .filter((o) => o.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ ok: true, orders: myOrders });
  });

  router.get('/cashouts', requireRmUser, (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const list = rmDb.cashouts
      .filter((c) => c.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({
      ok: true,
      cashouts: list,
      sellerEarnings: user.sellerEarnings,
      walletBalance: user.walletBalance,
      minCashoutInr: rmDb.settings.minCashoutInr,
    });
  });

  router.post('/cashouts', requireRmUser, async (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const source = req.body?.source === 'walletBalance' ? 'walletBalance' : 'sellerEarnings';
    const method = req.body?.method === 'USDT' ? 'USDT' : 'UPI';
    const destination = String(req.body?.destination || '').trim();
    const note = String(req.body?.note || '').trim().slice(0, 240);
    const amountInr = Math.round(Number(req.body?.amountInr || 0));
    const min = rmDb.settings.minCashoutInr;

    if (!Number.isFinite(amountInr) || amountInr < min) {
      res.status(400).json({ ok: false, error: `Minimum payout threshold is ₹${min}.` });
      return;
    }
    if (destination.length < 4 || destination.length > 140) {
      res.status(400).json({ ok: false, error: `Valid ${method} destination address is required.` });
      return;
    }

    const available = source === 'walletBalance' ? user.walletBalance : user.sellerEarnings;
    if (available < amountInr) {
      res.status(400).json({ ok: false, error: `Insufficient ${source === 'walletBalance' ? 'wallet' : 'seller earnings'} balance.` });
      return;
    }

    const nowIso = new Date().toISOString();
    if (source === 'walletBalance') {
      user.walletBalance = Math.round((user.walletBalance - amountInr) * 100) / 100;
    } else {
      user.sellerEarnings = Math.round((user.sellerEarnings - amountInr) * 100) / 100;
    }
    user.updatedAt = nowIso;

    const cashout: RmCashout = {
      id: `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      userId: user.id,
      username: user.username,
      source,
      method,
      destination,
      amountInr,
      note,
      status: 'Pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    rmDb.cashouts.unshift(cashout);

    if (source === 'walletBalance') {
      rmDb.walletTxns.unshift({
        id: `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        userId: user.id,
        username: user.username,
        type: 'debit',
        kind: 'seller_payout',
        method: method === 'USDT' ? 'USDT (TRC20)' : 'UPI',
        amountInr,
        reference: cashout.id,
        status: 'Completed',
        description: `Cashout escrow via ${method} to ${destination}`,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    await persistRmDb(true);
    res.status(201).json({ ok: true, cashout, user: sanitizeUser(user) });
  });

  router.get('/seller/submissions', requireRmUser, (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const list = rmDb.sellerSubmissions
      .filter((s) => s.sellerUserId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ ok: true, submissions: list });
  });

  router.post('/seller/submit', requireRmUser, async (req: AuthedRequest, res: Response) => {
    const user = req.rmUser!;
    const title = String(req.body?.title || '').trim();
    const brand = String(req.body?.brand || '').trim();
    const category = (['Gaming', 'Retail', 'Streaming', 'Prepaid', 'Cloud'].includes(String(req.body?.category))
      ? req.body.category
      : 'Gaming') as CardCategory;
    const region = String(req.body?.region || 'Global').trim().slice(0, 40);
    const faceValueInr = Math.round(Number(req.body?.faceValueInr || 0));
    const askingPriceInr = Math.round(Number(req.body?.askingPriceInr || 0));
    const voucherCode = String(req.body?.voucherCode || '').trim();
    const notes = String(req.body?.notes || '').trim().slice(0, 300);

    if (title.length < 3 || brand.length < 2) {
      res.status(400).json({ ok: false, error: 'Card title and brand are required.' });
      return;
    }
    if (!Number.isFinite(faceValueInr) || faceValueInr < 50 || !Number.isFinite(askingPriceInr) || askingPriceInr < 50) {
      res.status(400).json({ ok: false, error: 'Valid face value and asking price (min ₹50) are required.' });
      return;
    }
    if (voucherCode.length < 6 || voucherCode.length > 80) {
      res.status(400).json({ ok: false, error: 'Valid gift voucher PIN / code is required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const sub: RmSellerSubmission = {
      id: `SUB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      sellerUserId: user.id,
      sellerUsername: user.username,
      title: title.slice(0, 100),
      brand: brand.slice(0, 50),
      category,
      region,
      faceValueInr,
      askingPriceInr,
      voucherCode,
      notes,
      status: 'Pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    rmDb.sellerSubmissions.unshift(sub);
    await persistRmDb(true);
    res.status(201).json({ ok: true, submission: sub });
  });

  // ==================== ADMIN AUTH (NO HARDCODED PASSCODES) ====================

  router.get('/admin/status', (_req: Request, res: Response) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      res.json({ ok: true, configured: true, mode: 'env', adminUsername: 'admin' });
      return;
    }
    const configured = Boolean(rmDb.adminAuth?.passHash);
    res.json({
      ok: true,
      configured,
      mode: configured ? 'login' : 'setup',
      adminUsername: rmDb.adminAuth?.username || '',
    });
  });

  router.post('/admin/claim', async (req: Request, res: Response) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(409).json({ ok: false, error: 'Admin passcode is managed via server environment.' });
      return;
    }
    if (rmDb.adminAuth?.passHash) {
      res.status(409).json({ ok: false, error: 'Admin console is already configured. Please sign in.' });
      return;
    }

    const username = String(req.body?.username || 'admin')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '') || 'admin';
    const passcode = String(req.body?.passcode || '');

    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ ok: false, error: 'Admin passcode must be at least 8 characters.' });
      return;
    }

    const nowIso = new Date().toISOString();
    rmDb.adminAuth = {
      username,
      passHash: hashPassword(passcode),
      updatedAt: nowIso,
    };
    await persistRmDb(true);

    const token = signToken({
      sub: 'ADMIN',
      role: 'admin',
      username,
      exp: Date.now() + ADMIN_TOKEN_TTL_MS,
    });
    res.status(201).json({ ok: true, token, adminUsername: username });
  });

  router.post('/admin/login', (req: Request, res: Response) => {
    const passcode = String(req.body?.passcode || '');
    const envPass = process.env.ADMIN_PASSCODE?.trim();

    if (envPass) {
      if (!passcode || !constantTimeCompare(passcode, envPass)) {
        res.status(401).json({ ok: false, error: 'Invalid admin passcode.' });
        return;
      }
      const token = signToken({
        sub: 'ADMIN',
        role: 'admin',
        username: 'admin',
        exp: Date.now() + ADMIN_TOKEN_TTL_MS,
      });
      res.json({ ok: true, token, adminUsername: 'admin' });
      return;
    }

    if (!rmDb.adminAuth?.passHash) {
      res.status(412).json({ ok: false, error: 'Admin console not set up yet.' });
      return;
    }

    const usernameInput = String(req.body?.username || '').trim().toLowerCase();
    if (usernameInput && usernameInput !== rmDb.adminAuth.username) {
      res.status(401).json({ ok: false, error: 'Invalid admin credentials.' });
      return;
    }
    if (!verifyPassword(passcode, rmDb.adminAuth.passHash)) {
      res.status(401).json({ ok: false, error: 'Invalid admin credentials.' });
      return;
    }

    const token = signToken({
      sub: 'ADMIN',
      role: 'admin',
      username: rmDb.adminAuth.username,
      exp: Date.now() + ADMIN_TOKEN_TTL_MS,
    });
    res.json({ ok: true, token, adminUsername: rmDb.adminAuth.username });
  });

  // ==================== ADMIN MANAGEMENT CONSOLE ====================

  router.get('/admin/overview', requireRmAdmin, (_req: AuthedRequest, res: Response) => {
    const cards = Object.values(rmDb.cards).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const users = Object.values(rmDb.users)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(sanitizeUser);
    const totalRevenue = rmDb.orders.reduce((sum, o) => sum + o.pricePaidInr, 0);

    res.json({
      ok: true,
      metrics: {
        totalUsers: users.length,
        totalCards: cards.length,
        totalStock: cards.reduce((sum, c) => sum + c.codes.length, 0),
        totalOrders: rmDb.orders.length,
        totalRevenueInr: totalRevenue,
        pendingTopups: rmDb.walletTxns.filter((t) => t.kind === 'topup' && t.status === 'Pending').length,
        pendingCashouts: rmDb.cashouts.filter((c) => c.status === 'Pending' || c.status === 'Processing').length,
        pendingSellerSubs: rmDb.sellerSubmissions.filter((s) => s.status === 'Pending').length,
      },
      cards: cards.map((c) => ({ ...c, stockCount: c.codes.length })),
      users,
      orders: rmDb.orders,
      walletTxns: rmDb.walletTxns,
      cashouts: rmDb.cashouts,
      sellerSubmissions: rmDb.sellerSubmissions,
      settings: rmDb.settings,
    });
  });

  router.post('/admin/cards', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const title = String(req.body?.title || '').trim();
    const brand = String(req.body?.brand || '').trim();
    const category = (['Gaming', 'Retail', 'Streaming', 'Prepaid', 'Cloud'].includes(String(req.body?.category))
      ? req.body.category
      : 'Gaming') as CardCategory;
    const faceValueInr = Math.round(Number(req.body?.faceValueInr || 0));
    const priceInr = Math.round(Number(req.body?.priceInr || 0));
    const region = String(req.body?.region || 'Global').trim().slice(0, 50);
    const description = String(req.body?.description || '').trim().slice(0, 400);
    const featured = Boolean(req.body?.featured);
    const rawCodes = Array.isArray(req.body?.codes)
      ? req.body.codes.map((x: unknown) => String(x || '').trim()).filter(Boolean)
      : String(req.body?.codesText || '')
          .split(/\r?\n|,/)
          .map((s) => s.trim())
          .filter(Boolean);

    if (title.length < 3 || brand.length < 2 || faceValueInr <= 0 || priceInr <= 0) {
      res.status(400).json({ ok: false, error: 'Title, brand, face value, and price are required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const id = `RM-CARD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const card: RmCard = {
      id,
      title,
      brand,
      category,
      faceValueInr,
      priceInr,
      region,
      sellerType: 'Official Vault',
      sellerName: 'Russian Market Direct',
      description: description || `${brand} digital gift card with instant delivery.`,
      codes: rawCodes,
      active: true,
      featured,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    rmDb.cards[id] = card;
    await persistRmDb(true);
    res.status(201).json({ ok: true, card });
  });

  router.patch('/admin/cards/:id', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const card = rmDb.cards[id];
    if (!card) {
      res.status(404).json({ ok: false, error: 'Card not found' });
      return;
    }

    if (typeof req.body?.title === 'string' && req.body.title.trim()) card.title = req.body.title.trim();
    if (typeof req.body?.brand === 'string' && req.body.brand.trim()) card.brand = req.body.brand.trim();
    if (typeof req.body?.priceInr === 'number' && req.body.priceInr > 0) card.priceInr = Math.round(req.body.priceInr);
    if (typeof req.body?.faceValueInr === 'number' && req.body.faceValueInr > 0)
      card.faceValueInr = Math.round(req.body.faceValueInr);
    if (typeof req.body?.region === 'string') card.region = req.body.region.trim();
    if (typeof req.body?.description === 'string') card.description = req.body.description.trim();
    if (typeof req.body?.active === 'boolean') card.active = req.body.active;
    if (typeof req.body?.featured === 'boolean') card.featured = req.body.featured;

    if (typeof req.body?.appendCodesText === 'string' && req.body.appendCodesText.trim()) {
      const added = req.body.appendCodesText
        .split(/\r?\n|,/)
        .map((s: string) => s.trim())
        .filter(Boolean);
      card.codes.push(...added);
    }
    card.updatedAt = new Date().toISOString();
    await persistRmDb(false);
    res.json({ ok: true, card });
  });

  router.delete('/admin/cards/:id', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!rmDb.cards[id]) {
      res.status(404).json({ ok: false, error: 'Card not found' });
      return;
    }
    delete rmDb.cards[id];
    await persistRmDb(true);
    res.json({ ok: true });
  });

  router.post('/admin/topups/:id/decision', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const decision = req.body?.decision === 'Approved' ? 'Approved' : 'Rejected';
    const adminNote = String(req.body?.adminNote || '').trim().slice(0, 200);
    const txn = rmDb.walletTxns.find((t) => t.id === id && t.kind === 'topup');

    if (!txn) {
      res.status(404).json({ ok: false, error: 'Top-up request not found' });
      return;
    }
    if (txn.status !== 'Pending') {
      res.status(409).json({ ok: false, error: `Top-up already ${txn.status}` });
      return;
    }

    const nowIso = new Date().toISOString();
    txn.status = decision;
    txn.adminNote = adminNote;
    txn.updatedAt = nowIso;

    if (decision === 'Approved') {
      const user = rmDb.users[txn.userId];
      if (user) {
        user.walletBalance = Math.round((user.walletBalance + txn.amountInr) * 100) / 100;
        user.updatedAt = nowIso;
      }
    }

    await persistRmDb(true);
    res.json({ ok: true, txn });
  });

  router.post('/admin/cashouts/:id/decision', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const nextStatus = (['Processing', 'Paid', 'Rejected'].includes(String(req.body?.status))
      ? req.body.status
      : 'Paid') as RmCashout['status'];
    const adminNote = String(req.body?.adminNote || '').trim().slice(0, 240);

    const cashout = rmDb.cashouts.find((c) => c.id === id);
    if (!cashout) {
      res.status(404).json({ ok: false, error: 'Cashout request not found' });
      return;
    }
    if (cashout.status === 'Paid' || cashout.status === 'Rejected') {
      res.status(409).json({ ok: false, error: `Cashout is already finalized (${cashout.status})` });
      return;
    }

    const nowIso = new Date().toISOString();
    cashout.status = nextStatus;
    cashout.adminNote = adminNote;
    cashout.updatedAt = nowIso;

    if (nextStatus === 'Rejected') {
      const user = rmDb.users[cashout.userId];
      if (user) {
        if (cashout.source === 'walletBalance') {
          user.walletBalance = Math.round((user.walletBalance + cashout.amountInr) * 100) / 100;
          rmDb.walletTxns.unshift({
            id: `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            userId: user.id,
            username: user.username,
            type: 'credit',
            kind: 'cashout_refund',
            method: 'System',
            amountInr: cashout.amountInr,
            reference: cashout.id,
            status: 'Completed',
            description: `Refund for rejected cashout ${cashout.id}`,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        } else {
          user.sellerEarnings = Math.round((user.sellerEarnings + cashout.amountInr) * 100) / 100;
        }
        user.updatedAt = nowIso;
      }
    }

    await persistRmDb(true);
    res.json({ ok: true, cashout });
  });

  router.post('/admin/seller-submissions/:id/decision', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const decision = req.body?.decision === 'Approved' ? 'Approved' : 'Rejected';
    const adminNote = String(req.body?.adminNote || '').trim().slice(0, 240);

    const sub = rmDb.sellerSubmissions.find((s) => s.id === id);
    if (!sub) {
      res.status(404).json({ ok: false, error: 'Submission not found' });
      return;
    }
    if (sub.status !== 'Pending') {
      res.status(409).json({ ok: false, error: `Submission already ${sub.status}` });
      return;
    }

    const nowIso = new Date().toISOString();
    sub.status = decision;
    sub.adminNote = adminNote;
    sub.updatedAt = nowIso;

    if (decision === 'Approved') {
      const cardId = `RM-CARD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const newCard: RmCard = {
        id: cardId,
        title: sub.title,
        brand: sub.brand,
        category: sub.category,
        faceValueInr: sub.faceValueInr,
        priceInr: sub.askingPriceInr,
        region: sub.region,
        sellerType: 'Verified Seller',
        sellerUserId: sub.sellerUserId,
        sellerName: `@${sub.sellerUsername}`,
        description: sub.notes || `Seller-submitted verified ${sub.brand} gift voucher.`,
        codes: [sub.voucherCode],
        active: true,
        featured: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      rmDb.cards[cardId] = newCard;
      sub.publishedCardId = cardId;
    }

    await persistRmDb(true);
    res.json({ ok: true, submission: sub });
  });

  router.post('/admin/users/:id/adjust', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    const user = rmDb.users[id];
    if (!user) {
      res.status(404).json({ ok: false, error: 'User not found' });
      return;
    }

    const nowIso = new Date().toISOString();
    if (req.body?.status === 'active' || req.body?.status === 'suspended') {
      user.status = req.body.status;
    }

    const deltaInr = Math.round(Number(req.body?.deltaInr || 0));
    if (deltaInr !== 0 && Number.isFinite(deltaInr)) {
      const nextBal = Math.round((user.walletBalance + deltaInr) * 100) / 100;
      if (nextBal < 0) {
        res.status(400).json({ ok: false, error: 'Resulting wallet balance cannot be negative.' });
        return;
      }
      user.walletBalance = nextBal;
      rmDb.walletTxns.unshift({
        id: `TXN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        userId: user.id,
        username: user.username,
        type: deltaInr > 0 ? 'credit' : 'debit',
        kind: 'admin_adjustment',
        method: 'System',
        amountInr: Math.abs(deltaInr),
        reference: `ADM-${Date.now()}`,
        status: 'Completed',
        description: String(req.body?.reason || `Admin wallet adjustment (${deltaInr > 0 ? '+' : ''}₹${deltaInr})`),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    user.updatedAt = nowIso;
    await persistRmDb(true);
    res.json({ ok: true, user: sanitizeUser(user) });
  });

  router.patch('/admin/settings', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const minCashout = Number(req.body?.minCashoutInr);
    const feePct = Number(req.body?.platformFeePct);
    if (Number.isFinite(minCashout) && minCashout >= 50) {
      rmDb.settings.minCashoutInr = Math.round(minCashout);
    }
    if (Number.isFinite(feePct) && feePct >= 0 && feePct <= 30) {
      rmDb.settings.platformFeePct = Math.round(feePct * 10) / 10;
    }
    if (typeof req.body?.upiId === 'string' && req.body.upiId.trim()) {
      rmDb.settings.upiId = req.body.upiId.trim().slice(0, 100);
    }
    if (typeof req.body?.usdtAddress === 'string' && req.body.usdtAddress.trim()) {
      rmDb.settings.usdtAddress = req.body.usdtAddress.trim().slice(0, 120);
    }
    if (typeof req.body?.upiQrImage === 'string') {
      const val = req.body.upiQrImage.trim();
      if (val === '' || (val.startsWith('data:image/') && val.length <= 400000)) {
        rmDb.settings.upiQrImage = val;
      }
    }
    if (typeof req.body?.usdtQrImage === 'string') {
      const val = req.body.usdtQrImage.trim();
      if (val === '' || (val.startsWith('data:image/') && val.length <= 400000)) {
        rmDb.settings.usdtQrImage = val;
      }
    }
    if (typeof req.body?.announcement === 'string') {
      rmDb.settings.announcement = req.body.announcement.trim().slice(0, 220);
    }
    await persistRmDb(true);
    res.json({ ok: true, settings: rmDb.settings });
  });

  // ==================== DURABILITY: BACKUPS & SNAPSHOT RESTORE ====================

  router.get('/admin/export-backup', requireRmAdmin, (_req: AuthedRequest, res: Response) => {
    res.json({
      ok: true,
      snapshot: rmDb,
      backups: listBackupFiles(),
    });
  });

  router.post('/admin/create-backup', requireRmAdmin, async (_req: AuthedRequest, res: Response) => {
    await persistRmDb(false);
    const filename = writeBackupSnapshotSync('manual', JSON.stringify(rmDb, null, 2));
    res.json({
      ok: true,
      filename,
      backups: listBackupFiles(),
    });
  });

  router.post('/admin/restore-snapshot', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const incomingRaw = req.body?.snapshot;
    if (!incomingRaw || typeof incomingRaw !== 'object') {
      res.status(400).json({ ok: false, error: 'Valid snapshot payload is required.' });
      return;
    }

    const obj = incomingRaw as Partial<RmDbState>;
    if (!obj.cards || typeof obj.cards !== 'object' || !obj.users || typeof obj.users !== 'object') {
      res.status(400).json({ ok: false, error: 'Snapshot is missing required cards or users structures.' });
      return;
    }

    // Preserve pre-restore server snapshot before applying restored state
    writeBackupSnapshotSync('prerestore', JSON.stringify(rmDb, null, 2));

    const currentAdminAuth = rmDb.adminAuth;
    const normalized = normalizeRmDb(incomingRaw);
    if (!normalized.adminAuth?.passHash && currentAdminAuth?.passHash) {
      normalized.adminAuth = currentAdminAuth;
    }

    rmDb = normalized;
    await persistRmDb(true, 'restored');

    res.json({
      ok: true,
      restored: {
        users: Object.keys(rmDb.users).length,
        cards: Object.keys(rmDb.cards).length,
        orders: rmDb.orders.length,
        walletTxns: rmDb.walletTxns.length,
        cashouts: rmDb.cashouts.length,
        sellerSubmissions: rmDb.sellerSubmissions.length,
      },
      backups: listBackupFiles(),
    });
  });

  router.post('/admin/restore-disk-backup', requireRmAdmin, async (req: AuthedRequest, res: Response) => {
    const rawName = String(req.body?.filename || '').trim();
    const safeName = path.basename(rawName);
    if (!safeName || safeName !== rawName || !VALID_BACKUP_FILENAME.test(safeName)) {
      res.status(400).json({ ok: false, error: 'Invalid backup filename.' });
      return;
    }

    const fullPath = path.resolve(BACKUP_DIR, safeName);
    if (!fullPath.startsWith(BACKUP_DIR + path.sep) || !fs.existsSync(fullPath)) {
      res.status(404).json({ ok: false, error: 'Backup file not found.' });
      return;
    }

    try {
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as Partial<RmDbState>;
      writeBackupSnapshotSync('prerestore', JSON.stringify(rmDb, null, 2));

      const currentAdminAuth = rmDb.adminAuth;
      const normalized = normalizeRmDb(parsed);
      if (!normalized.adminAuth?.passHash && currentAdminAuth?.passHash) {
        normalized.adminAuth = currentAdminAuth;
      }

      rmDb = normalized;
      await persistRmDb(true, 'restored');

      res.json({
        ok: true,
        filename: safeName,
        restored: {
          users: Object.keys(rmDb.users).length,
          cards: Object.keys(rmDb.cards).length,
          orders: rmDb.orders.length,
          walletTxns: rmDb.walletTxns.length,
          cashouts: rmDb.cashouts.length,
          sellerSubmissions: rmDb.sellerSubmissions.length,
        },
        backups: listBackupFiles(),
      });
    } catch (err) {
      res.status(400).json({ ok: false, error: `Could not read backup: ${(err as Error).message}` });
    }
  });

  return router;
}
