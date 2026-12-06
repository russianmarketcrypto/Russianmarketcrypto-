import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  RmAdminCard,
  RmCashout,
  RmDbSnapshot,
  RmOrder,
  RmSellerSubmission,
  RmSettings,
  RmUserFull,
  RmWalletTxn,
} from '../types/rm';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const rmFirebaseAuth = getAuth(app);
export const rmFirestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const RM_VAULT_COLLECTION = 'rm_vault';
const RM_VAULT_DOC_ID = 'primary';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: rmFirebaseAuth.currentUser?.uid,
      email: rmFirebaseAuth.currentUser?.email,
      emailVerified: rmFirebaseAuth.currentUser?.emailVerified,
      isAnonymous: rmFirebaseAuth.currentUser?.isAnonymous,
      tenantId: rmFirebaseAuth.currentUser?.tenantId,
      providerInfo:
        rmFirebaseAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(rmFirestore, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function arrayToIdMap<T extends { id: string }>(items: T[]): Record<string, T> {
  const map: Record<string, T> = {};
  for (const item of items) {
    if (item && typeof item.id === 'string' && item.id) {
      map[item.id] = stripUndefinedDeep(item);
    }
  }
  return map;
}

function mapToSortedArray<T extends { createdAt?: string }>(
  mapObj: Record<string, T> | undefined
): T[] {
  if (!mapObj || typeof mapObj !== 'object') return [];
  return Object.values(mapObj).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

export interface RmCloudVaultSummary {
  exists: boolean;
  sourceUpdatedAt?: string;
  cloudUpdatedAtIso?: string;
  counts?: {
    users: number;
    cards: number;
    orders: number;
    walletTxns: number;
    cashouts: number;
    sellerSubmissions: number;
  };
  snapshot?: RmDbSnapshot;
}

export function subscribeCloudAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(rmFirebaseAuth, cb);
}

export async function signInCloudAdmin(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(rmFirebaseAuth, provider);
  return cred.user;
}

export async function signOutCloudAdmin(): Promise<void> {
  await signOut(rmFirebaseAuth);
}

export async function loadVaultFromCloud(): Promise<RmCloudVaultSummary> {
  const uid = rmFirebaseAuth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with Google Admin account first to read Cloud Vault.');
  }

  const vaultPath = `${RM_VAULT_COLLECTION}/${RM_VAULT_DOC_ID}`;
  try {
    const snap = await getDoc(doc(rmFirestore, RM_VAULT_COLLECTION, RM_VAULT_DOC_ID));
    if (!snap.exists()) {
      return { exists: false };
    }

    const data = snap.data() as {
      version?: number;
      sourceUpdatedAt?: string;
      settings?: RmSettings;
      adminAuth?: { username: string; passHash: string; updatedAt: string };
      cardsMap?: Record<string, RmAdminCard>;
      usersMap?: Record<string, RmUserFull>;
      ordersMap?: Record<string, RmOrder>;
      walletTxnsMap?: Record<string, RmWalletTxn>;
      cashoutsMap?: Record<string, RmCashout>;
      sellerSubmissionsMap?: Record<string, RmSellerSubmission>;
      updatedAt?: Timestamp;
    };

    const users = data.usersMap || {};
    const cards = data.cardsMap || {};
    const orders = mapToSortedArray(data.ordersMap);
    const walletTxns = mapToSortedArray(data.walletTxnsMap);
    const cashouts = mapToSortedArray(data.cashoutsMap);
    const sellerSubmissions = mapToSortedArray(data.sellerSubmissionsMap);

    const snapshot: RmDbSnapshot = {
      version: typeof data.version === 'number' ? data.version : 1,
      updatedAt: String(data.sourceUpdatedAt || new Date().toISOString()),
      users,
      cards,
      orders,
      walletTxns,
      cashouts,
      sellerSubmissions,
      adminAuth: data.adminAuth || { username: '', passHash: '', updatedAt: '' },
      settings: data.settings || {
        minCashoutInr: 500,
        platformFeePct: 5,
        upiId: 'russianmarket.pay@upi',
        usdtAddress: 'TX8RussianMarketVerifiedTRC20Vault99',
        announcement: 'Instant digital gift card delivery & verified seller marketplace online 24/7.',
      },
    };

    const cloudUpdatedAtIso =
      data.updatedAt && typeof data.updatedAt.toDate === 'function'
        ? data.updatedAt.toDate().toISOString()
        : undefined;

    return {
      exists: true,
      sourceUpdatedAt: snapshot.updatedAt,
      cloudUpdatedAtIso,
      counts: {
        users: Object.keys(users).length,
        cards: Object.keys(cards).length,
        orders: orders.length,
        walletTxns: walletTxns.length,
        cashouts: cashouts.length,
        sellerSubmissions: sellerSubmissions.length,
      },
      snapshot,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, vaultPath);
  }
}

export async function syncVaultToCloud(snapshot: RmDbSnapshot): Promise<{ syncedAtIso: string }> {
  const uid = rmFirebaseAuth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with Google Admin account first to sync to Cloud Vault.');
  }

  const vaultPath = `${RM_VAULT_COLLECTION}/${RM_VAULT_DOC_ID}`;
  const docRef = doc(rmFirestore, RM_VAULT_COLLECTION, RM_VAULT_DOC_ID);

  let existingCreatedAt: unknown = null;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      existingCreatedAt = existingSnap.data()?.createdAt ?? null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, vaultPath);
  }

  const payload = {
    id: RM_VAULT_DOC_ID,
    version: Math.max(1, Math.min(1000, Math.round(snapshot.version || 1))),
    sourceUpdatedAt: String(snapshot.updatedAt || new Date().toISOString()).slice(0, 64),
    settings: stripUndefinedDeep(snapshot.settings),
    adminAuth: stripUndefinedDeep(snapshot.adminAuth || { username: '', passHash: '', updatedAt: '' }),
    cardsMap: stripUndefinedDeep(snapshot.cards || {}),
    usersMap: stripUndefinedDeep(snapshot.users || {}),
    ordersMap: arrayToIdMap(snapshot.orders || []),
    walletTxnsMap: arrayToIdMap(snapshot.walletTxns || []),
    cashoutsMap: arrayToIdMap(snapshot.cashouts || []),
    sellerSubmissionsMap: arrayToIdMap(snapshot.sellerSubmissions || []),
    updatedByUid: uid,
    createdAt: existingCreatedAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
    return { syncedAtIso: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, existingCreatedAt ? OperationType.UPDATE : OperationType.CREATE, vaultPath);
  }
}
