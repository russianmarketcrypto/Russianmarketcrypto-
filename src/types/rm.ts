export type RmPage =
  | 'home'
  | 'cards'
  | 'how-to-use'
  | 'wallet'
  | 'my-cards'
  | 'cashout'
  | 'sell-cards'
  | 'seller-marketplace'
  | 'account'
  | 'login'
  | 'register'
  | 'admin';

export type CardCategory = 'Gaming' | 'Retail' | 'Streaming' | 'Prepaid' | 'Cloud';

export interface RmUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  walletBalance: number;
  sellerEarnings: number;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface RmPublicCard {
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
  stockCount: number;
  active: boolean;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RmAdminCard extends RmPublicCard {
  codes: string[];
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

export interface RmStoreInfo {
  brandName: string;
  settings: RmSettings;
  stats: {
    activeListings: number;
    totalVoucherStock: number;
    ordersDelivered: number;
    verifiedSellers: number;
  };
}

export interface RmAdminOverview {
  metrics: {
    totalUsers: number;
    totalCards: number;
    totalStock: number;
    totalOrders: number;
    totalRevenueInr: number;
    pendingTopups: number;
    pendingCashouts: number;
    pendingSellerSubs: number;
  };
  cards: RmAdminCard[];
  users: RmUser[];
  orders: RmOrder[];
  walletTxns: RmWalletTxn[];
  cashouts: RmCashout[];
  sellerSubmissions: RmSellerSubmission[];
  settings: RmSettings;
}

export interface RmUserFull extends RmUser {
  passwordHash: string;
}

export interface RmDbSnapshot {
  version: number;
  updatedAt: string;
  users: Record<string, RmUserFull>;
  cards: Record<string, RmAdminCard>;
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

export interface RmBackupFileInfo {
  filename: string;
  sizeBytes: number;
  modifiedAt: string;
}

export interface RmExportBackupResponse {
  ok: boolean;
  snapshot: RmDbSnapshot;
  backups: RmBackupFileInfo[];
}

export interface RmRestoreResponse {
  ok: boolean;
  filename?: string;
  restored: {
    users: number;
    cards: number;
    orders: number;
    walletTxns: number;
    cashouts: number;
    sellerSubmissions: number;
  };
  backups: RmBackupFileInfo[];
}

