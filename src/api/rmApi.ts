import type {
  CardCategory,
  RmAdminOverview,
  RmBackupFileInfo,
  RmCashout,
  RmDbSnapshot,
  RmExportBackupResponse,
  RmOrder,
  RmPublicCard,
  RmRestoreResponse,
  RmSellerSubmission,
  RmSettings,
  RmStoreInfo,
  RmUser,
  RmWalletTxn,
} from '../types/rm';

// Tokens remain strictly in JS memory (never localStorage or sessionStorage)
let memoryUserToken: string | null = null;
let memoryAdminToken: string | null = null;

export function setUserToken(token: string | null): void {
  memoryUserToken = token;
}

export function getUserToken(): string | null {
  return memoryUserToken;
}

export function setAdminToken(token: string | null): void {
  memoryAdminToken = token;
}

export function getAdminToken(): string | null {
  return memoryAdminToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  authMode: 'none' | 'user' | 'admin' = 'none'
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authMode === 'user' && memoryUserToken) {
    headers.set('Authorization', `Bearer ${memoryUserToken}`);
  } else if (authMode === 'admin' && memoryAdminToken) {
    headers.set('Authorization', `Bearer ${memoryAdminToken}`);
  }

  const res = await fetch(`/api/rm${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const rmApi = {
  getStoreInfo(): Promise<RmStoreInfo> {
    return apiRequest<RmStoreInfo>('/store-info');
  },

  getCards(params?: { category?: string; sellerOnly?: boolean; q?: string }): Promise<{ cards: RmPublicCard[] }> {
    const sp = new URLSearchParams();
    if (params?.category && params.category !== 'All') sp.set('category', params.category);
    if (params?.sellerOnly) sp.set('seller', '1');
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return apiRequest<{ cards: RmPublicCard[] }>(`/cards${qs ? `?${qs}` : ''}`);
  },

  askAssistant(message: string): Promise<{ answer: string }> {
    return apiRequest<{ answer: string }>('/assistant', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  register(payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
  }): Promise<{ token: string; user: RmUser }> {
    return apiRequest<{ token: string; user: RmUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { identifier: string; password: string }): Promise<{ token: string; user: RmUser }> {
    return apiRequest<{ token: string; user: RmUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe(): Promise<{ user: RmUser }> {
    return apiRequest<{ user: RmUser }>('/auth/me', {}, 'user');
  },

  updateProfile(payload: {
    fullName?: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<{ user: RmUser }> {
    return apiRequest<{ user: RmUser }>(
      '/account/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      'user'
    );
  },

  getWallet(): Promise<{
    walletBalance: number;
    sellerEarnings: number;
    totalCredited: number;
    totalDebited: number;
    transactions: RmWalletTxn[];
    settings: RmSettings;
  }> {
    return apiRequest('/wallet', {}, 'user');
  },

  requestTopup(payload: { amountInr: number; method: 'UPI' | 'USDT (TRC20)'; reference: string }): Promise<{ txn: RmWalletTxn }> {
    return apiRequest(
      '/wallet/topup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'user'
    );
  },

  buyCard(cardId: string): Promise<{ order: RmOrder; user: RmUser }> {
    return apiRequest(
      '/orders/buy',
      {
        method: 'POST',
        body: JSON.stringify({ cardId }),
      },
      'user'
    );
  },

  getMyOrders(): Promise<{ orders: RmOrder[] }> {
    return apiRequest('/orders/my', {}, 'user');
  },

  getCashouts(): Promise<{
    cashouts: RmCashout[];
    sellerEarnings: number;
    walletBalance: number;
    minCashoutInr: number;
  }> {
    return apiRequest('/cashouts', {}, 'user');
  },

  requestCashout(payload: {
    source: 'sellerEarnings' | 'walletBalance';
    method: 'UPI' | 'USDT';
    destination: string;
    amountInr: number;
    note: string;
  }): Promise<{ cashout: RmCashout; user: RmUser }> {
    return apiRequest(
      '/cashouts',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'user'
    );
  },

  getSellerSubmissions(): Promise<{ submissions: RmSellerSubmission[] }> {
    return apiRequest('/seller/submissions', {}, 'user');
  },

  submitSellerCard(payload: {
    title: string;
    brand: string;
    category: CardCategory;
    region: string;
    faceValueInr: number;
    askingPriceInr: number;
    voucherCode: string;
    notes: string;
  }): Promise<{ submission: RmSellerSubmission }> {
    return apiRequest(
      '/seller/submit',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'user'
    );
  },

  // Admin
  getAdminStatus(): Promise<{ configured: boolean; mode: 'env' | 'login' | 'setup'; adminUsername: string }> {
    return apiRequest('/admin/status');
  },

  claimAdmin(payload: { username: string; passcode: string }): Promise<{ token: string; adminUsername: string }> {
    return apiRequest('/admin/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginAdmin(payload: { username?: string; passcode: string }): Promise<{ token: string; adminUsername: string }> {
    return apiRequest('/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminOverview(): Promise<RmAdminOverview> {
    return apiRequest('/admin/overview', {}, 'admin');
  },

  adminCreateCard(payload: {
    title: string;
    brand: string;
    category: CardCategory;
    faceValueInr: number;
    priceInr: number;
    region: string;
    description: string;
    featured: boolean;
    codesText: string;
  }): Promise<{ ok: boolean }> {
    return apiRequest(
      '/admin/cards',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'admin'
    );
  },

  adminUpdateCard(
    id: string,
    payload: Partial<{
      title: string;
      brand: string;
      priceInr: number;
      faceValueInr: number;
      region: string;
      description: string;
      active: boolean;
      featured: boolean;
      appendCodesText: string;
    }>
  ): Promise<{ ok: boolean }> {
    return apiRequest(
      `/admin/cards/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      'admin'
    );
  },

  adminDeleteCard(id: string): Promise<{ ok: boolean }> {
    return apiRequest(
      `/admin/cards/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      'admin'
    );
  },

  adminDecideTopup(id: string, decision: 'Approved' | 'Rejected', adminNote = ''): Promise<{ ok: boolean }> {
    return apiRequest(
      `/admin/topups/${encodeURIComponent(id)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, adminNote }),
      },
      'admin'
    );
  },

  adminDecideCashout(
    id: string,
    status: 'Processing' | 'Paid' | 'Rejected',
    adminNote = ''
  ): Promise<{ ok: boolean }> {
    return apiRequest(
      `/admin/cashouts/${encodeURIComponent(id)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ status, adminNote }),
      },
      'admin'
    );
  },

  adminDecideSellerSub(id: string, decision: 'Approved' | 'Rejected', adminNote = ''): Promise<{ ok: boolean }> {
    return apiRequest(
      `/admin/seller-submissions/${encodeURIComponent(id)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, adminNote }),
      },
      'admin'
    );
  },

  adminAdjustUser(
    id: string,
    payload: { deltaInr?: number; reason?: string; status?: 'active' | 'suspended' }
  ): Promise<{ ok: boolean }> {
    return apiRequest(
      `/admin/users/${encodeURIComponent(id)}/adjust`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      'admin'
    );
  },

  adminUpdateSettings(payload: Partial<RmSettings>): Promise<{ settings: RmSettings }> {
    return apiRequest(
      '/admin/settings',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      'admin'
    );
  },

  adminExportBackup(): Promise<RmExportBackupResponse> {
    return apiRequest<RmExportBackupResponse>('/admin/export-backup', {}, 'admin');
  },

  adminCreateBackup(): Promise<{ ok: boolean; filename: string; backups: RmBackupFileInfo[] }> {
    return apiRequest('/admin/create-backup', { method: 'POST' }, 'admin');
  },

  adminRestoreSnapshot(snapshot: RmDbSnapshot): Promise<RmRestoreResponse> {
    return apiRequest<RmRestoreResponse>(
      '/admin/restore-snapshot',
      {
        method: 'POST',
        body: JSON.stringify({ snapshot }),
      },
      'admin'
    );
  },

  adminRestoreDiskBackup(filename: string): Promise<RmRestoreResponse> {
    return apiRequest<RmRestoreResponse>(
      '/admin/restore-disk-backup',
      {
        method: 'POST',
        body: JSON.stringify({ filename }),
      },
      'admin'
    );
  },
};

