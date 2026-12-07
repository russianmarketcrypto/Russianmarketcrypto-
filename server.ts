import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import AdmZip from 'adm-zip';
import { createRussianMarketRouter } from './src/server/russianMarket.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const BACKUP_DIR = path.resolve(DATA_DIR, 'backups');
const DB_FILE = path.resolve(DATA_DIR, 'bread-finance-db.json');

interface AdminCreds {
  user: string;
  pass: string;
  updatedAt: string;
}

interface AdminSecurity {
  logs: Array<Record<string, unknown>>;
  devices: Record<string, unknown>;
  trustedDevices: Record<string, unknown>;
  revokedDevices: Record<string, unknown>;
  deletedClientIds: Record<string, string>;
  forceLogoutAt?: string;
  triggeredByDeviceId?: string;
  updatedAt?: string;
}

interface ChatAttachment {
  kind?: string;
  name?: string;
  mimeType?: string;
  sizeBytes?: number;
  dataUrl?: string;
  type?: string;
  size?: number;
}

interface ChatMessageRecord {
  id: string;
  sender?: string;
  text?: string;
  attachment?: ChatAttachment | null;
  channel?: string;
  sentAt?: string;
  read?: boolean;
  adminRead?: boolean;
  [key: string]: unknown;
}

interface ClientDocEntry {
  name?: string;
  type?: string;
  isVideo?: boolean;
  data?: string;
  thumbData?: string;
  faceVerified?: boolean;
  verifiedAt?: string;
  method?: string;
  isStoredInDocsCol?: boolean;
  [key: string]: unknown;
}

interface ClientRecord {
  id: string;
  fullName?: string;
  email?: string;
  phone?: string;
  dob?: string;
  address?: string;
  aadhaar?: string;
  pan?: string;
  employmentStatus?: string;
  monthlyIncome?: number;
  nomineeName?: string;
  nomineePhone?: string;
  loanAmount?: number;
  tenure?: number;
  bankName?: string;
  bankAcc?: string;
  bankIfsc?: string;
  password?: string;
  appliedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  status?: string;
  walletBalance?: number;
  withdrawalPin?: string;
  withdrawalPinSetByAdmin?: boolean;
  cancellationStatus?: string;
  profilePhoto?: string;
  faceVerificationStatus?: string;
  faceVerifiedAt?: string;
  hasFacePhoto?: boolean;
  docsInSeparateCollection?: boolean;
  documents?: Record<string, ClientDocEntry>;
  withdrawalState?: Record<string, unknown>;
  adminMessages?: ChatMessageRecord[];
  lastChatAt?: string;
  lastChatPreview?: string;
  _deleted?: boolean;
  [key: string]: unknown;
}

interface BreadFinanceDbState {
  version: number;
  updatedAt: string;
  clients: Record<string, ClientRecord>;
  chatMessages: Record<string, ChatMessageRecord[]>;
  deletedIds: Record<string, string>;
  adminCreds: AdminCreds;
  adminSecurity: AdminSecurity;
}

function createDefaultDbState(): BreadFinanceDbState {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    clients: {},
    chatMessages: {},
    deletedIds: {},
    adminCreds: {
      user: 'ramram12',
      pass: 'Ram@123',
      updatedAt: '2025-01-01T00:00:00.000Z',
    },
    adminSecurity: {
      logs: [],
      devices: {},
      trustedDevices: {},
      revokedDevices: {},
      deletedClientIds: {},
      updatedAt: new Date().toISOString(),
    },
  };
}

function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

function normalizeLoadedState(parsed: unknown): BreadFinanceDbState {
  const base = createDefaultDbState();
  if (!parsed || typeof parsed !== 'object') return base;
  const obj = parsed as Partial<BreadFinanceDbState>;
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
    clients: obj.clients && typeof obj.clients === 'object' ? obj.clients : {},
    chatMessages: obj.chatMessages && typeof obj.chatMessages === 'object' ? obj.chatMessages : {},
    deletedIds: obj.deletedIds && typeof obj.deletedIds === 'object' ? obj.deletedIds : {},
    adminCreds:
      obj.adminCreds && typeof obj.adminCreds === 'object' && obj.adminCreds.user && obj.adminCreds.pass
        ? obj.adminCreds
        : base.adminCreds,
    adminSecurity:
      obj.adminSecurity && typeof obj.adminSecurity === 'object'
        ? {
            logs: Array.isArray(obj.adminSecurity.logs) ? obj.adminSecurity.logs : [],
            devices: obj.adminSecurity.devices && typeof obj.adminSecurity.devices === 'object' ? obj.adminSecurity.devices : {},
            trustedDevices:
              obj.adminSecurity.trustedDevices && typeof obj.adminSecurity.trustedDevices === 'object'
                ? obj.adminSecurity.trustedDevices
                : {},
            revokedDevices:
              obj.adminSecurity.revokedDevices && typeof obj.adminSecurity.revokedDevices === 'object'
                ? obj.adminSecurity.revokedDevices
                : {},
            deletedClientIds:
              obj.adminSecurity.deletedClientIds && typeof obj.adminSecurity.deletedClientIds === 'object'
                ? obj.adminSecurity.deletedClientIds
                : {},
            forceLogoutAt: obj.adminSecurity.forceLogoutAt,
            triggeredByDeviceId: obj.adminSecurity.triggeredByDeviceId,
            updatedAt: obj.adminSecurity.updatedAt,
          }
        : base.adminSecurity,
  };
}

function loadDbFromDisk(): BreadFinanceDbState {
  ensureStorageDirs();
  const candidates: string[] = [];
  if (fs.existsSync(DB_FILE)) {
    candidates.push(DB_FILE);
  }
  try {
    const backups = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .reverse()
      .map((f) => path.join(BACKUP_DIR, f));
    candidates.push(...backups);
  } catch {
    // Ignore backup scan error
  }

  for (const filePath of candidates) {
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      if (!raw || !raw.trim()) continue;
      const parsed = JSON.parse(raw);
      return normalizeLoadedState(parsed);
    } catch (err) {
      console.warn(`[BreadFinance DB] Skipping unreadable file ${filePath}:`, err);
    }
  }
  const initial = createDefaultDbState();
  atomicWriteJson(DB_FILE, initial);
  return initial;
}

function atomicWriteJson(targetPath: string, data: unknown): void {
  ensureStorageDirs();
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

let dbState: BreadFinanceDbState = loadDbFromDisk();
let lastBackupHourKey = '';
let writeChain: Promise<void> = Promise.resolve();

function persistDbState(createSnapshot = false): Promise<void> {
  dbState.updatedAt = new Date().toISOString();
  const snapshotPayload = JSON.stringify(dbState, null, 2);
  const hourKey = new Date().toISOString().slice(0, 13).replace(/[:T]/g, '-');

  writeChain = writeChain
    .then(() => {
      ensureStorageDirs();
      const tmpPath = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, snapshotPayload, 'utf8');
      fs.renameSync(tmpPath, DB_FILE);

      if (createSnapshot || hourKey !== lastBackupHourKey) {
        lastBackupHourKey = hourKey;
        const backupPath = path.join(BACKUP_DIR, `bf-backup-${hourKey}.json`);
        const tmpBackup = `${backupPath}.${process.pid}.tmp`;
        fs.writeFileSync(tmpBackup, snapshotPayload, 'utf8');
        fs.renameSync(tmpBackup, backupPath);

        // Retain latest 24 hourly snapshots
        try {
          const files = fs
            .readdirSync(BACKUP_DIR)
            .filter((f) => f.startsWith('bf-backup-') && f.endsWith('.json'))
            .sort();
          while (files.length > 24) {
            const oldest = files.shift();
            if (oldest) {
              fs.unlinkSync(path.join(BACKUP_DIR, oldest));
            }
          }
        } catch {
          // Ignore retention cleanup error
        }
      }
    })
    .catch((err) => {
      console.error('[BreadFinance DB] Failed to persist state:', err);
    });

  return writeChain;
}

function hasUsableDocBinary(entry?: ClientDocEntry | null): boolean {
  if (!entry || typeof entry !== 'object') return false;
  return (
    (typeof entry.data === 'string' && entry.data.length > 100) ||
    (typeof entry.thumbData === 'string' && entry.thumbData.length > 100)
  );
}

function mergeChatArrays(
  existingList: ChatMessageRecord[] = [],
  incomingList: ChatMessageRecord[] = []
): ChatMessageRecord[] {
  const byId = new Map<string, ChatMessageRecord>();
  for (const item of [...existingList, ...incomingList]) {
    if (!item || !item.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
    } else {
      const mergedAtt =
        item.attachment && item.attachment.dataUrl
          ? item.attachment
          : prev.attachment && prev.attachment.dataUrl
            ? prev.attachment
            : item.attachment || prev.attachment || null;
      byId.set(item.id, {
        ...prev,
        ...item,
        attachment: mergedAtt,
        read: Boolean(prev.read || item.read),
        adminRead: Boolean(prev.adminRead || item.adminRead),
      });
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(String(b.sentAt || 0)).getTime() - new Date(String(a.sentAt || 0)).getTime()
  );
}

function mergeClientRecord(existing: ClientRecord | undefined, incoming: ClientRecord): ClientRecord {
  const nowIso = new Date().toISOString();
  const prevDocs = existing?.documents && typeof existing.documents === 'object' ? existing.documents : {};
  const nextDocs = incoming.documents && typeof incoming.documents === 'object' ? incoming.documents : {};
  const mergedDocs: Record<string, ClientDocEntry> = { ...prevDocs };

  for (const key of Object.keys(nextDocs)) {
    const incomingDoc = nextDocs[key];
    const existingDoc = prevDocs[key];
    if (!incomingDoc || typeof incomingDoc !== 'object') continue;
    if (hasUsableDocBinary(incomingDoc)) {
      mergedDocs[key] = { ...(existingDoc || {}), ...incomingDoc };
    } else if (hasUsableDocBinary(existingDoc)) {
      // Preserve existing KYC binary data if incoming payload only carried lightweight metadata
      mergedDocs[key] = { ...incomingDoc, ...existingDoc };
    } else {
      mergedDocs[key] = { ...(existingDoc || {}), ...incomingDoc };
    }
  }

  const resolvedProfilePhoto =
    typeof incoming.profilePhoto === 'string' && incoming.profilePhoto.length > 100
      ? incoming.profilePhoto
      : typeof existing?.profilePhoto === 'string' && existing.profilePhoto.length > 100
        ? existing.profilePhoto
        : incoming.profilePhoto || existing?.profilePhoto || '';

  const mergedMessages = mergeChatArrays(
    Array.isArray(existing?.adminMessages) ? existing.adminMessages : [],
    Array.isArray(incoming.adminMessages) ? incoming.adminMessages : []
  ).slice(0, 40);

  return {
    ...(existing || {}),
    ...incoming,
    id: String(incoming.id).trim(),
    walletBalance: Number(incoming.walletBalance ?? existing?.walletBalance ?? 0) || 0,
    loanAmount: Number(incoming.loanAmount ?? existing?.loanAmount ?? 0) || 0,
    tenure: Number(incoming.tenure ?? existing?.tenure ?? 12) || 12,
    monthlyIncome: Number(incoming.monthlyIncome ?? existing?.monthlyIncome ?? 0) || 0,
    profilePhoto: resolvedProfilePhoto,
    documents: mergedDocs,
    adminMessages: mergedMessages,
    appliedAt: incoming.appliedAt || existing?.appliedAt || nowIso,
    createdAt: existing?.createdAt || incoming.createdAt || incoming.appliedAt || nowIso,
    updatedAt: nowIso,
    _deleted: false,
  };
}

function getSortedActiveClients(): ClientRecord[] {
  const deletedKeys = new Set([
    ...Object.keys(dbState.deletedIds || {}),
    ...Object.keys(dbState.adminSecurity?.deletedClientIds || {}),
  ]);
  return Object.values(dbState.clients)
    .filter((c) => c && c.id && c._deleted !== true && !deletedKeys.has(c.id) && c.id !== 'BF-4821')
    .sort((a, b) => {
      const ta = Date.parse(String(a.appliedAt || a.createdAt || '')) || 0;
      const tb = Date.parse(String(b.appliedAt || b.createdAt || '')) || 0;
      return tb - ta;
    });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.use('/api/rm', createRussianMarketRouter());

  // ==================== API ROUTES ====================

  app.get('/api/health', (_req: Request, res: Response) => {
    const active = getSortedActiveClients();
    res.json({
      ok: true,
      storage: 'atomic-disk',
      clientCount: active.length,
      updatedAt: dbState.updatedAt,
    });
  });

  app.get('/api/clients', (req: Request, res: Response) => {
    const list = getSortedActiveClients();
    if (req.query.light === '1') {
      const light = list.map((c) => ({
        ...c,
        profilePhoto: c.profilePhoto && c.profilePhoto.length > 200 ? '' : c.profilePhoto || '',
        hasFacePhoto: Boolean(c.hasFacePhoto || (c.profilePhoto && c.profilePhoto.length > 200)),
      }));
      res.json(light);
      return;
    }
    res.json(list);
  });

  app.get('/api/clients/lookup', (req: Request, res: Response) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) {
      res.status(400).json({ ok: false, error: 'Email is required' });
      return;
    }
    const found = getSortedActiveClients().find(
      (c) => typeof c.email === 'string' && c.email.trim().toLowerCase() === email
    );
    if (!found) {
      res.status(404).json({ ok: false, client: null });
      return;
    }
    res.json({ ok: true, client: found });
  });

  app.get('/api/clients/:id', (req: Request, res: Response) => {
    const clientId = String(req.params.id || '').trim();
    if (!clientId || dbState.deletedIds[clientId]) {
      res.status(404).json({ ok: false, error: 'Client not found' });
      return;
    }
    const client = dbState.clients[clientId];
    if (!client || client._deleted) {
      res.status(404).json({ ok: false, error: 'Client not found' });
      return;
    }
    res.json(client);
  });

  app.post('/api/clients', async (req: Request, res: Response) => {
    try {
      const payload = req.body as ClientRecord & { restore?: boolean };
      if (!payload || typeof payload !== 'object' || !payload.id) {
        res.status(400).json({ ok: false, error: 'Invalid client payload: id required' });
        return;
      }
      const cid = String(payload.id).trim();
      if (cid.length < 3 || cid.length > 64) {
        res.status(400).json({ ok: false, error: 'Invalid client id length' });
        return;
      }

      if (payload.restore) {
        delete dbState.deletedIds[cid];
        if (dbState.adminSecurity?.deletedClientIds) {
          delete dbState.adminSecurity.deletedClientIds[cid];
        }
      } else if (dbState.deletedIds[cid]) {
        res.status(410).json({ ok: false, error: 'Client was permanently deleted' });
        return;
      }

      const existing = dbState.clients[cid];
      const merged = mergeClientRecord(existing, payload);
      dbState.clients[cid] = merged;
      await persistDbState(!existing);

      res.json({ ok: true, client: merged });
    } catch (err) {
      console.error('[POST /api/clients] Error:', err);
      res.status(500).json({ ok: false, error: 'Server failed to save client record' });
    }
  });

  app.post('/api/clients/batch', async (req: Request, res: Response) => {
    try {
      const body = req.body as { clients?: ClientRecord[]; restore?: boolean };
      const list = Array.isArray(body?.clients) ? body.clients : Array.isArray(req.body) ? (req.body as ClientRecord[]) : [];
      if (list.length === 0) {
        res.json({ ok: true, count: 0 });
        return;
      }
      let savedCount = 0;
      for (const item of list) {
        if (!item || !item.id || item._deleted) continue;
        const cid = String(item.id).trim();
        if (!cid || cid === 'BF-4821') continue;
        if (body?.restore) {
          delete dbState.deletedIds[cid];
          if (dbState.adminSecurity?.deletedClientIds) {
            delete dbState.adminSecurity.deletedClientIds[cid];
          }
        } else if (dbState.deletedIds[cid]) {
          continue;
        }
        dbState.clients[cid] = mergeClientRecord(dbState.clients[cid], item);
        savedCount++;
      }
      await persistDbState(true);
      res.json({ ok: true, count: savedCount });
    } catch (err) {
      console.error('[POST /api/clients/batch] Error:', err);
      res.status(500).json({ ok: false, error: 'Batch save failed' });
    }
  });

  app.delete('/api/clients/:id', async (req: Request, res: Response) => {
    try {
      const cid = String(req.params.id || '').trim();
      if (!cid) {
        res.status(400).json({ ok: false, error: 'Missing client id' });
        return;
      }
      const nowIso = new Date().toISOString();
      delete dbState.clients[cid];
      delete dbState.chatMessages[cid];
      dbState.deletedIds[cid] = nowIso;
      dbState.adminSecurity.deletedClientIds = {
        ...(dbState.adminSecurity.deletedClientIds || {}),
        [cid]: nowIso,
      };
      await persistDbState(true);
      res.json({ ok: true, id: cid });
    } catch (err) {
      console.error('[DELETE /api/clients/:id] Error:', err);
      res.status(500).json({ ok: false, error: 'Delete failed' });
    }
  });

  app.get('/api/clients/:id/chat', (req: Request, res: Response) => {
    const cid = String(req.params.id || '').trim();
    const client = dbState.clients[cid];
    const subMsgs = Array.isArray(dbState.chatMessages[cid]) ? dbState.chatMessages[cid] : [];
    const inlineMsgs = Array.isArray(client?.adminMessages) ? client.adminMessages : [];
    res.json(mergeChatArrays(inlineMsgs, subMsgs));
  });

  app.post('/api/clients/:id/chat', async (req: Request, res: Response) => {
    try {
      const cid = String(req.params.id || '').trim();
      const msg = req.body as ChatMessageRecord;
      if (!cid || !msg || !msg.id) {
        res.status(400).json({ ok: false, error: 'Invalid chat message payload' });
        return;
      }
      const existingSub = Array.isArray(dbState.chatMessages[cid]) ? dbState.chatMessages[cid] : [];
      dbState.chatMessages[cid] = mergeChatArrays(existingSub, [msg]);

      const client = dbState.clients[cid];
      if (client) {
        const inlineCopy: ChatMessageRecord =
          msg.attachment && msg.attachment.dataUrl && msg.attachment.dataUrl.length > 8000
            ? {
                ...msg,
                attachment: {
                  kind: msg.attachment.kind,
                  name: msg.attachment.name,
                  mimeType: msg.attachment.mimeType,
                  sizeBytes: msg.attachment.sizeBytes,
                },
              }
            : msg;
        client.adminMessages = mergeChatArrays(client.adminMessages || [], [inlineCopy]).slice(0, 30);
        client.lastChatAt = String(msg.sentAt || new Date().toISOString());
        client.lastChatPreview =
          String(msg.text || '').trim() ||
          (msg.attachment ? `[${String(msg.attachment.kind || 'FILE').toUpperCase()}: ${msg.attachment.name || 'attachment'}]` : '');
        client.updatedAt = new Date().toISOString();
      }
      await persistDbState(false);
      res.json({ ok: true, messages: dbState.chatMessages[cid] });
    } catch (err) {
      console.error('[POST /api/clients/:id/chat] Error:', err);
      res.status(500).json({ ok: false, error: 'Chat message save failed' });
    }
  });

  app.delete('/api/clients/:id/chat/:msgId', async (req: Request, res: Response) => {
    try {
      const cid = String(req.params.id || '').trim();
      const msgId = String(req.params.msgId || '').trim();
      if (Array.isArray(dbState.chatMessages[cid])) {
        dbState.chatMessages[cid] = dbState.chatMessages[cid].filter((m) => m && m.id !== msgId);
      }
      if (dbState.clients[cid] && Array.isArray(dbState.clients[cid].adminMessages)) {
        dbState.clients[cid].adminMessages = dbState.clients[cid].adminMessages!.filter((m) => m && m.id !== msgId);
      }
      await persistDbState(false);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to delete chat message' });
    }
  });

  app.get('/api/admin-creds', (_req: Request, res: Response) => {
    res.json(dbState.adminCreds);
  });

  app.post('/api/admin-creds', async (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<AdminCreds>;
      if (!body || !body.user || !body.pass) {
        res.status(400).json({ ok: false, error: 'Username and password required' });
        return;
      }
      dbState.adminCreds = {
        user: String(body.user).trim(),
        pass: String(body.pass),
        updatedAt: String(body.updatedAt || new Date().toISOString()),
      };
      await persistDbState(true);
      res.json({ ok: true, creds: dbState.adminCreds });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to save admin credentials' });
    }
  });

  app.get('/api/admin-security', (_req: Request, res: Response) => {
    res.json({
      ...dbState.adminSecurity,
      deletedClientIds: {
        ...(dbState.deletedIds || {}),
        ...(dbState.adminSecurity?.deletedClientIds || {}),
      },
    });
  });

  app.post('/api/admin-security', async (req: Request, res: Response) => {
    try {
      const patch = req.body as Partial<AdminSecurity> & { removeDeviceId?: string; unrevokeDeviceId?: string };
      if (!patch || typeof patch !== 'object') {
        res.status(400).json({ ok: false, error: 'Invalid security payload' });
        return;
      }
      const nextDevices =
        patch.devices && typeof patch.devices === 'object'
          ? { ...dbState.adminSecurity.devices, ...patch.devices }
          : { ...dbState.adminSecurity.devices };
      const nextTrusted =
        patch.trustedDevices && typeof patch.trustedDevices === 'object'
          ? { ...patch.trustedDevices }
          : { ...dbState.adminSecurity.trustedDevices };
      const nextRevoked =
        patch.revokedDevices && typeof patch.revokedDevices === 'object'
          ? { ...dbState.adminSecurity.revokedDevices, ...patch.revokedDevices }
          : { ...dbState.adminSecurity.revokedDevices };

      if (patch.removeDeviceId) {
        delete nextDevices[patch.removeDeviceId];
        delete nextTrusted[patch.removeDeviceId];
      }
      if (patch.unrevokeDeviceId) {
        delete nextRevoked[patch.unrevokeDeviceId];
      }

      dbState.adminSecurity = {
        ...dbState.adminSecurity,
        logs: Array.isArray(patch.logs) ? patch.logs.slice(0, 100) : dbState.adminSecurity.logs,
        devices: nextDevices,
        trustedDevices: nextTrusted,
        revokedDevices: nextRevoked,
        deletedClientIds:
          patch.deletedClientIds && typeof patch.deletedClientIds === 'object'
            ? { ...dbState.adminSecurity.deletedClientIds, ...patch.deletedClientIds }
            : dbState.adminSecurity.deletedClientIds,
        forceLogoutAt: patch.forceLogoutAt ?? dbState.adminSecurity.forceLogoutAt,
        triggeredByDeviceId: patch.triggeredByDeviceId ?? dbState.adminSecurity.triggeredByDeviceId,
        updatedAt: new Date().toISOString(),
      };
      await persistDbState(false);
      res.json({ ok: true, adminSecurity: dbState.adminSecurity });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to update admin security' });
    }
  });

  app.get('/api/export/site-zip', (_req: Request, res: Response) => {
    try {
      const zip = new AdmZip();
      const indexHtmlPath = path.resolve(__dirname, 'index.html');
      if (fs.existsSync(indexHtmlPath)) {
        zip.addLocalFile(indexHtmlPath);
      }
      const publicDir = path.resolve(__dirname, 'public');
      for (const fileName of ['manifest.webmanifest', 'sw.js', 'icon.svg', 'admin-chat.html']) {
        const fp = path.join(publicDir, fileName);
        if (fs.existsSync(fp)) {
          zip.addLocalFile(fp);
        }
      }
      const imgDir = path.resolve(__dirname, 'src/assets/images');
      if (fs.existsSync(imgDir)) {
        zip.addLocalFolder(imgDir, 'src/assets/images');
      }
      const zipBuffer = zip.toBuffer();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="bread-finance-website.zip"');
      res.send(zipBuffer);
    } catch (err) {
      console.error('[GET /api/export/site-zip] Error:', err);
      res.status(500).json({ ok: false, error: 'Failed to build website ZIP' });
    }
  });

  // ==================== VITE / STATIC SERVING ====================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bread Finance server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Bread Finance server:', err);
  process.exit(1);
});
