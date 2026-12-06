import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  CloudUpload,
  CreditCard,
  Database,
  Download,
  HardDrive,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { getAdminToken, rmApi, setAdminToken } from '../api/rmApi';
import {
  loadVaultFromCloud,
  signInCloudAdmin,
  signOutCloudAdmin,
  subscribeCloudAuth,
  syncVaultToCloud,
  type RmCloudVaultSummary,
} from '../lib/rmCloudVault';
import { QrCodeBox, compressQrImageFile } from './QrCodeBox';
import type {
  CardCategory,
  RmAdminOverview,
  RmBackupFileInfo,
  RmDbSnapshot,
} from '../types/rm';

type AdminTab =
  | 'overview'
  | 'cards'
  | 'topups'
  | 'cashouts'
  | 'sellers'
  | 'users'
  | 'orders'
  | 'backups'
  | 'settings';

interface AdminPanelPageProps {
  onStoreChanged: () => Promise<void>;
  onAdminSessionChange: (active: boolean) => void;
}

export const AdminPanelPage: React.FC<AdminPanelPageProps> = ({
  onStoreChanged,
  onAdminSessionChange,
}) => {
  const [statusMode, setStatusMode] = useState<'loading' | 'setup' | 'login' | 'env'>('loading');
  const [adminUserLabel, setAdminUserLabel] = useState('');
  const [authed, setAuthed] = useState(Boolean(getAdminToken()));

  // Setup / Login form state
  const [username, setUsername] = useState('admin');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<RmAdminOverview | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New card form
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardBrand, setNewCardBrand] = useState('');
  const [newCardCat, setNewCardCat] = useState<CardCategory>('Gaming');
  const [newCardFace, setNewCardFace] = useState('1000');
  const [newCardPrice, setNewCardPrice] = useState('890');
  const [newCardRegion, setNewCardRegion] = useState('India / Global');
  const [newCardDesc, setNewCardDesc] = useState('');
  const [newCardCodes, setNewCardCodes] = useState('');
  const [newCardFeatured, setNewCardFeatured] = useState(true);

  // Append codes modal/inline
  const [appendTargetId, setAppendTargetId] = useState<string | null>(null);
  const [appendCodesText, setAppendCodesText] = useState('');

  // User wallet adjustment
  const [adjustUserId, setAdjustUserId] = useState<string | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('500');
  const [adjustReason, setAdjustReason] = useState('');

  // Store settings form
  const [setMinCashout, setSetMinCashout] = useState('500');
  const [setFeePct, setSetFeePct] = useState('5');
  const [setUpi, setSetUpi] = useState('');
  const [setUsdt, setSetUsdt] = useState('');
  const [setUpiQrImage, setSetUpiQrImage] = useState('');
  const [setUsdtQrImage, setSetUsdtQrImage] = useState('');
  const [setAnnouncement, setSetAnnouncement] = useState('');

  // Cloud Vault & Disk Backup state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSummary, setCloudSummary] = useState<RmCloudVaultSummary | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [autoCloudSync, setAutoCloudSync] = useState(true);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [diskBackups, setDiskBackups] = useState<RmBackupFileInfo[]>([]);
  const [backupBusy, setBackupBusy] = useState(false);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshBackupInventory = useCallback(async () => {
    if (!getAdminToken()) return;
    try {
      const exported = await rmApi.adminExportBackup();
      setDiskBackups(exported.backups || []);
    } catch {
      // Ignore transient backup fetch errors
    }
  }, []);

  const refreshCloudVaultState = useCallback(async (userOverride?: User | null) => {
    const activeUser = userOverride !== undefined ? userOverride : cloudUser;
    if (!activeUser) {
      setCloudSummary(null);
      return;
    }
    try {
      const summary = await loadVaultFromCloud();
      setCloudSummary(summary);
    } catch (err) {
      setActionMsg({ type: 'err', text: formatCloudError(err) });
    }
  }, [cloudUser]);

  const fetchOverview = async () => {
    setLoadingData(true);
    try {
      const data = await rmApi.getAdminOverview();
      setOverview(data);
      setSetMinCashout(String(data.settings.minCashoutInr));
      setSetFeePct(String(data.settings.platformFeePct));
      setSetUpi(data.settings.upiId);
      setSetUsdt(data.settings.usdtAddress);
      setSetUpiQrImage(data.settings.upiQrImage || '');
      setSetUsdtQrImage(data.settings.usdtQrImage || '');
      setSetAnnouncement(data.settings.announcement);
      setAuthed(true);
      onAdminSessionChange(true);
      await refreshBackupInventory();
    } catch (err) {
      setAdminToken(null);
      setAuthed(false);
      onAdminSessionChange(false);
      setAuthError((err as Error).message);
    } finally {
      setLoadingData(false);
    }
  };

  const loadStatusAndData = async () => {
    try {
      const st = await rmApi.getAdminStatus();
      setStatusMode(st.mode);
      if (st.adminUsername) {
        setAdminUserLabel(st.adminUsername);
        setUsername(st.adminUsername);
      }
      if (getAdminToken()) {
        await fetchOverview();
      }
    } catch (err) {
      setAuthError((err as Error).message);
      setStatusMode('login');
    }
  };

  useEffect(() => {
    void loadStatusAndData();
    const unsub = subscribeCloudAuth((user) => {
      setCloudUser(user);
      if (user) {
        void refreshCloudVaultState(user);
      } else {
        setCloudSummary(null);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncServerToCloudNow = async (silent = false) => {
    if (!cloudUser) {
      if (!silent) {
        setActionMsg({ type: 'err', text: 'Sign in with Google Admin account first to sync to Firestore Cloud Vault.' });
      }
      return;
    }
    setCloudBusy(true);
    try {
      const exported = await rmApi.adminExportBackup();
      setDiskBackups(exported.backups || []);
      const res = await syncVaultToCloud(exported.snapshot);
      setLastCloudSyncAt(res.syncedAtIso);
      const summary = await loadVaultFromCloud();
      setCloudSummary(summary);
      if (!silent) {
        setActionMsg({
          type: 'ok',
          text: `Cloud Vault synced cleanly (${Object.keys(exported.snapshot.users).length} users, ${exported.snapshot.orders.length} orders, ${Object.keys(exported.snapshot.cards).length} cards).`,
        });
      }
    } catch (err) {
      setActionMsg({ type: 'err', text: formatCloudError(err) });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleRestoreFromCloudVault = async () => {
    if (!cloudUser) {
      setActionMsg({ type: 'err', text: 'Please sign in with Google Admin first.' });
      return;
    }
    setCloudBusy(true);
    setActionMsg(null);
    try {
      const summary = await loadVaultFromCloud();
      if (!summary.exists || !summary.snapshot) {
        throw new Error('No Cloud Vault backup found in Firestore yet.');
      }
      const res = await rmApi.adminRestoreSnapshot(summary.snapshot);
      setDiskBackups(res.backups || []);
      await fetchOverview();
      await onStoreChanged();
      setCloudSummary(summary);
      setActionMsg({
        type: 'ok',
        text: `Restored from Firestore Cloud Vault: ${res.restored.users} users, ${res.restored.cards} cards, ${res.restored.orders} orders.`,
      });
    } catch (err) {
      setActionMsg({ type: 'err', text: formatCloudError(err) });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleDownloadJsonBackup = async () => {
    setBackupBusy(true);
    setActionMsg(null);
    try {
      const exported = await rmApi.adminExportBackup();
      setDiskBackups(exported.backups || []);
      const blob = new Blob([JSON.stringify(exported.snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      link.href = url;
      link.download = `russian-market-backup-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setActionMsg({ type: 'ok', text: 'Full admin database backup downloaded as JSON.' });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleUploadJsonRestore = async (file: File) => {
    setBackupBusy(true);
    setActionMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as RmDbSnapshot;
      const res = await rmApi.adminRestoreSnapshot(parsed);
      setDiskBackups(res.backups || []);
      await fetchOverview();
      await onStoreChanged();
      if (cloudUser && autoCloudSync) {
        await syncServerToCloudNow(true);
      }
      setActionMsg({
        type: 'ok',
        text: `JSON backup restored (${res.restored.users} users, ${res.restored.cards} cards, ${res.restored.orders} orders).`,
      });
    } catch (err) {
      setActionMsg({ type: 'err', text: `Restore failed: ${(err as Error).message}` });
    } finally {
      setBackupBusy(false);
      if (jsonFileInputRef.current) jsonFileInputRef.current.value = '';
    }
  };

  const handleCreateDiskBackup = async () => {
    setBackupBusy(true);
    setActionMsg(null);
    try {
      const res = await rmApi.adminCreateBackup();
      setDiskBackups(res.backups || []);
      setActionMsg({ type: 'ok', text: `Server disk snapshot saved: ${res.filename}` });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreDiskBackup = async (filename: string) => {
    setBackupBusy(true);
    setActionMsg(null);
    try {
      const res = await rmApi.adminRestoreDiskBackup(filename);
      setDiskBackups(res.backups || []);
      await fetchOverview();
      await onStoreChanged();
      if (cloudUser && autoCloudSync) {
        await syncServerToCloudNow(true);
      }
      setActionMsg({
        type: 'ok',
        text: `Restored server snapshot ${filename} (${res.restored.users} users, ${res.restored.orders} orders).`,
      });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBackupBusy(false);
    }
  };

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (statusMode === 'setup') {
        if (passcode !== confirmPasscode) {
          throw new Error('Passcodes do not match.');
        }
        const res = await rmApi.claimAdmin({ username, passcode });
        setAdminToken(res.token);
        setAdminUserLabel(res.adminUsername);
      } else {
        const res = await rmApi.loginAdmin({ username, passcode });
        setAdminToken(res.token);
        setAdminUserLabel(res.adminUsername);
      }
      setPasscode('');
      setConfirmPasscode('');
      setAuthed(true);
      onAdminSessionChange(true);
      await fetchOverview();
      if (cloudUser) {
        await refreshCloudVaultState(cloudUser);
      }
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogout = () => {
    setAdminToken(null);
    setAuthed(false);
    setOverview(null);
    onAdminSessionChange(false);
  };

  const runAdminAction = async (fn: () => Promise<unknown>, okText: string) => {
    setActionMsg(null);
    try {
      await fn();
      await fetchOverview();
      await onStoreChanged();
      let cloudSuffix = '';
      if (cloudUser && autoCloudSync) {
        try {
          const exported = await rmApi.adminExportBackup();
          const res = await syncVaultToCloud(exported.snapshot);
          setLastCloudSyncAt(res.syncedAtIso);
          setDiskBackups(exported.backups || []);
          const summary = await loadVaultFromCloud();
          setCloudSummary(summary);
          cloudSuffix = ' · Synced to Firestore Cloud Vault';
        } catch {
          cloudSuffix = ' · (Local saved; Cloud sync needs attention)';
        }
      }
      setActionMsg({ type: 'ok', text: `${okText}${cloudSuffix}` });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  if (!authed) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-xl border border-[#FCD535]/30 bg-[#181A20] p-7 shadow-2xl">
          <div className="flex items-center gap-2.5 text-[#FCD535]">
            <ShieldCheck className="h-6 w-6" />
            <span className="font-mono-num text-[11px] font-bold tracking-[0.18em] uppercase">
              {statusMode === 'setup' ? 'FIRST-RUN ADMIN SETUP' : 'ADMIN CONSOLE AUTH'}
            </span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-extrabold text-white">
            {statusMode === 'setup' ? 'Claim Admin Access' : 'Russian Market Admin'}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#848E9C]">
            {statusMode === 'setup'
              ? 'No admin passcode is configured yet. Create your administrator username and passcode below to lock and unlock the console.'
              : 'Enter your administrator passcode to manage cards, wallet topups, cashouts, seller listings, and users.'}
          </p>

          {authError && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {authError}
            </div>
          )}

          {statusMode === 'loading' ? (
            <div className="py-10 text-center font-mono-num text-xs text-[#848E9C]">
              Checking console security status...
            </div>
          ) : (
            <form onSubmit={(e) => void handleClaimOrLogin(e)} className="mt-6 space-y-4">
              {statusMode !== 'env' && (
                <div>
                  <label className="mb-1.5 block font-mono-num text-[11px] text-[#B7BDC6]">
                    ADMIN USERNAME
                  </label>
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="mb-1.5 block font-mono-num text-[11px] text-[#B7BDC6]">
                  PASSCODE {statusMode === 'setup' ? '(MIN 8 CHARS)' : ''}
                </label>
                <input
                  required
                  type="password"
                  minLength={statusMode === 'setup' ? 8 : 1}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>

              {statusMode === 'setup' && (
                <div>
                  <label className="mb-1.5 block font-mono-num text-[11px] text-[#B7BDC6]">
                    CONFIRM PASSCODE
                  </label>
                  <input
                    required
                    type="password"
                    minLength={8}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Repeat admin passcode"
                    className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="rm-btn-cyan w-full rounded-lg py-3 text-xs uppercase"
              >
                {authBusy
                  ? 'Verifying...'
                  : statusMode === 'setup'
                    ? 'Claim & Open Admin Panel'
                    : 'Unlock Admin Panel'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const m = overview?.metrics;

  const NAV_ITEMS: Array<{ id: AdminTab; label: string; badge?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'cards', label: 'Cards & Stock' },
    { id: 'topups', label: 'Wallet Topups', badge: m?.pendingTopups },
    { id: 'cashouts', label: 'Cashout Payouts', badge: m?.pendingCashouts },
    { id: 'sellers', label: 'Seller Queue', badge: m?.pendingSellerSubs },
    { id: 'users', label: 'Users' },
    { id: 'orders', label: 'Orders' },
    { id: 'backups', label: 'Backups & Cloud' },
    { id: 'settings', label: 'Settings' },
  ];

  const showCloudRecoveryBanner =
    Boolean(overview) &&
    overview!.metrics.totalUsers === 0 &&
    overview!.metrics.totalOrders === 0 &&
    Boolean(cloudSummary?.exists) &&
    ((cloudSummary?.counts?.users || 0) > 0 || (cloudSummary?.counts?.orders || 0) > 0);

  return (
    <div className="min-h-[80vh] bg-[#0B0E11] py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Top Bar Contract */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#2B3139] bg-[#181A20] px-5 py-4">
          <div>
            <div className="font-mono-num text-[11px] text-[#FCD535]">
              RUSSIAN MARKET / ADMIN CONSOLE / @{adminUserLabel || 'admin'}
            </div>
            <h1 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              Operations &amp; Marketplace Control
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
              {cloudUser ? (
                <button
                  type="button"
                  onClick={() => setTab('backups')}
                  className="inline-flex items-center gap-1.5 rounded border border-[#0ECB81]/40 bg-[#0ECB81]/10 px-2.5 py-0.5 text-[#0ECB81]"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>
                    Cloud Vault Linked ({cloudUser.email})
                    {lastCloudSyncAt ? ` · Synced ${new Date(lastCloudSyncAt).toLocaleTimeString()}` : ''}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('backups')}
                  className="inline-flex items-center gap-1.5 rounded border border-[#FCD535]/40 bg-[#FCD535]/10 px-2.5 py-0.5 text-[#FCD535] hover:bg-[#FCD535]/20"
                >
                  <CloudOff className="h-3.5 w-3.5" />
                  <span>Link Google Cloud Vault to prevent data loss</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchOverview()}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2 text-xs font-semibold text-[#B7BDC6] hover:border-[#FCD535]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Console</span>
            </button>
          </div>
        </div>

        {showCloudRecoveryBanner && cloudSummary?.counts && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#FCD535]/50 bg-[#FCD535]/10 px-5 py-4">
            <div>
              <div className="font-mono-num text-xs font-bold text-[#FCD535] uppercase">
                Firestore Cloud Vault Backup Detected
              </div>
              <p className="mt-1 text-xs text-[#EAECEF]">
                Local server storage looks freshly initialized, but your Firestore Cloud Vault holds{' '}
                <strong className="text-[#FCD535]">{cloudSummary.counts.users} users</strong>,{' '}
                <strong className="text-[#FCD535]">{cloudSummary.counts.cards} cards</strong>, and{' '}
                <strong className="text-[#FCD535]">{cloudSummary.counts.orders} orders</strong>.
              </p>
            </div>
            <button
              type="button"
              disabled={cloudBusy}
              onClick={() => void handleRestoreFromCloudVault()}
              className="rm-btn-cyan inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs uppercase"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{cloudBusy ? 'Restoring...' : 'Restore All Data from Cloud'}</span>
            </button>
          </div>
        )}

        {actionMsg && (
          <div
            className={`mb-5 rounded-xl border px-4 py-3 font-mono-num text-xs ${
              actionMsg.type === 'ok'
                ? 'border-[#FCD535]/40 bg-[#FCD535]/10 text-[#FCD535]'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            {actionMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="rounded-xl border border-[#2B3139] bg-[#181A20] p-3 lg:col-span-3 lg:self-start">
            <nav className="flex flex-wrap gap-1.5 lg:flex-col">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-xs font-bold transition ${
                    tab === item.id
                      ? 'rm-btn-cyan'
                      : 'text-[#848E9C] hover:bg-[#1E2329] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`ml-2 rounded px-1.5 py-0.5 font-mono-num text-[10px] ${
                        tab === item.id ? 'bg-[#0B0E11] text-[#FCD535]' : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              ))}
            </nav>
          </aside>

          {/* Main Admin Viewport */}
          <div className="space-y-6 lg:col-span-9">
            {tab === 'overview' && overview && (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <StatBox label="Total Revenue" value={`₹${overview.metrics.totalRevenueInr.toLocaleString('en-IN')}`} accent />
                  <StatBox label="Orders Delivered" value={String(overview.metrics.totalOrders)} />
                  <StatBox label="Registered Users" value={String(overview.metrics.totalUsers)} />
                  <StatBox label="Voucher Codes Stock" value={String(overview.metrics.totalStock)} />
                  <StatBox
                    label="Pending Topups"
                    value={String(overview.metrics.pendingTopups)}
                    warn={overview.metrics.pendingTopups > 0}
                  />
                  <StatBox
                    label="Pending Cashouts"
                    value={String(overview.metrics.pendingCashouts)}
                    warn={overview.metrics.pendingCashouts > 0}
                  />
                  <StatBox
                    label="Seller Submissions"
                    value={String(overview.metrics.pendingSellerSubs)}
                    warn={overview.metrics.pendingSellerSubs > 0}
                  />
                  <StatBox label="Active Card SKUs" value={String(overview.metrics.totalCards)} />
                </div>

                <div className="rounded-xl border border-[#2B3139] bg-[#181A20] p-6">
                  <h2 className="font-display text-lg font-bold text-white">Action Queues</h2>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => setTab('topups')}
                      className="rounded-xl border border-[#2B3139] bg-[#0B0E11] p-4 text-left hover:border-[#FCD535]"
                    >
                      <Wallet className="h-5 w-5 text-[#FCD535]" />
                      <div className="mt-2 font-bold text-white">Review Topups</div>
                      <div className="mt-0.5 font-mono-num text-xs text-[#848E9C]">
                        {overview.metrics.pendingTopups} waiting verification
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('cashouts')}
                      className="rounded-xl border border-[#2B3139] bg-[#0B0E11] p-4 text-left hover:border-[#FCD535]"
                    >
                      <CreditCard className="h-5 w-5 text-[#FCD535]" />
                      <div className="mt-2 font-bold text-white">Process Cashouts</div>
                      <div className="mt-0.5 font-mono-num text-xs text-[#848E9C]">
                        {overview.metrics.pendingCashouts} pending payouts
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('sellers')}
                      className="rounded-xl border border-[#2B3139] bg-[#0B0E11] p-4 text-left hover:border-[#FCD535]"
                    >
                      <Store className="h-5 w-5 text-[#FCD535]" />
                      <div className="mt-2 font-bold text-white">Seller Cards Queue</div>
                      <div className="mt-0.5 font-mono-num text-xs text-[#848E9C]">
                        {overview.metrics.pendingSellerSubs} waiting review
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}

            {tab === 'cards' && overview && (
              <div className="space-y-6">
                {/* Create Card Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAdminAction(async () => {
                      await rmApi.adminCreateCard({
                        title: newCardTitle,
                        brand: newCardBrand,
                        category: newCardCat,
                        faceValueInr: Number(newCardFace),
                        priceInr: Number(newCardPrice),
                        region: newCardRegion,
                        description: newCardDesc,
                        featured: newCardFeatured,
                        codesText: newCardCodes,
                      });
                      setNewCardTitle('');
                      setNewCardBrand('');
                      setNewCardDesc('');
                      setNewCardCodes('');
                    }, 'New gift card SKU created and added to catalog.');
                  }}
                  className="rounded-xl border border-[#2B3139] bg-[#181A20] p-6"
                >
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <Plus className="h-5 w-5 text-[#FCD535]" />
                    <span>Add Gift Card SKU</span>
                  </h2>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">TITLE *</label>
                      <input
                        required
                        value={newCardTitle}
                        onChange={(e) => setNewCardTitle(e.target.value)}
                        placeholder="PlayStation Network Card ₹2,000"
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">BRAND *</label>
                      <input
                        required
                        value={newCardBrand}
                        onChange={(e) => setNewCardBrand(e.target.value)}
                        placeholder="PlayStation"
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">CATEGORY</label>
                      <select
                        value={newCardCat}
                        onChange={(e) => setNewCardCat(e.target.value as CardCategory)}
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      >
                        {(['Gaming', 'Retail', 'Streaming', 'Prepaid', 'Cloud'] as const).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">FACE VALUE (₹)</label>
                      <input
                        required
                        type="number"
                        min={50}
                        value={newCardFace}
                        onChange={(e) => setNewCardFace(e.target.value)}
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">SALE PRICE (₹)</label>
                      <input
                        required
                        type="number"
                        min={50}
                        value={newCardPrice}
                        onChange={(e) => setNewCardPrice(e.target.value)}
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">REGION</label>
                      <input
                        value={newCardRegion}
                        onChange={(e) => setNewCardRegion(e.target.value)}
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">DESCRIPTION</label>
                      <input
                        value={newCardDesc}
                        onChange={(e) => setNewCardDesc(e.target.value)}
                        placeholder="Instant 12-digit PSN code delivery"
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-semibold text-[#848E9C]">
                        VOUCHER CODES (ONE PER LINE)
                      </label>
                      <textarea
                        rows={3}
                        value={newCardCodes}
                        onChange={(e) => setNewCardCodes(e.target.value)}
                        placeholder={'RM-CODE-1111-2222\nRM-CODE-3333-4444'}
                        className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3 py-2 font-mono-num text-xs text-white focus:border-[#FCD535] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-[#B7BDC6]">
                      <input
                        type="checkbox"
                        checked={newCardFeatured}
                        onChange={(e) => setNewCardFeatured(e.target.checked)}
                      />
                      <span>Feature on Storefront Home</span>
                    </label>
                    <button type="submit" className="rm-btn-cyan rounded-lg px-5 py-2.5 text-xs uppercase">
                      Create Card SKU
                    </button>
                  </div>
                </form>

                {/* Inventory Table */}
                <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#1E2329] text-[#848E9C]">
                      <tr>
                        <th className="px-4 py-3 uppercase">Card</th>
                        <th className="px-4 py-3 uppercase">Price / Face</th>
                        <th className="px-4 py-3 uppercase">Stock</th>
                        <th className="px-4 py-3 uppercase">Status</th>
                        <th className="px-4 py-3 text-right uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B3139]">
                      {overview.cards.map((c) => (
                        <React.Fragment key={c.id}>
                          <tr className="hover:bg-[#1E2329]">
                            <td className="px-4 py-3">
                              <div className="font-bold text-white">{c.title}</div>
                              <div className="font-mono-num text-[11px] text-[#848E9C]">
                                {c.brand} · {c.category} · {c.sellerType}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono-num text-white">
                              ₹{c.priceInr.toLocaleString('en-IN')}{' '}
                              <span className="text-[#848E9C]">/ ₹{c.faceValueInr.toLocaleString('en-IN')}</span>
                            </td>
                            <td className="px-4 py-3 font-mono-num font-bold text-[#FCD535]">
                              {c.stockCount} codes
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  void runAdminAction(
                                    () => rmApi.adminUpdateCard(c.id, { active: !c.active }),
                                    `Card ${c.active ? 'paused' : 'activated'}.`
                                  )
                                }
                                className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                                  c.active
                                    ? 'bg-[#FCD535]/15 text-[#FCD535]'
                                    : 'bg-white/10 text-[#848E9C]'
                                }`}
                              >
                                {c.active ? 'Active' : 'Paused'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAppendTargetId(appendTargetId === c.id ? null : c.id);
                                    setAppendCodesText('');
                                  }}
                                  className="rounded border border-[#FCD535]/30 px-2.5 py-1 text-[11px] font-semibold text-[#FCD535] hover:bg-[#FCD535]/10"
                                >
                                  + Add Codes
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void runAdminAction(
                                      () => rmApi.adminDeleteCard(c.id),
                                      'Card SKU deleted.'
                                    )
                                  }
                                  className="rounded border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                                  aria-label="Delete card"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                          {appendTargetId === c.id && (
                            <tr className="bg-[#0B0E11]">
                              <td colSpan={5} className="px-4 py-3">
                                <div className="flex flex-col gap-2 sm:flex-row">
                                  <textarea
                                    rows={2}
                                    value={appendCodesText}
                                    onChange={(e) => setAppendCodesText(e.target.value)}
                                    placeholder="Paste new voucher codes (one per line)..."
                                    className="flex-1 rounded-lg border border-[#FCD535]/30 bg-[#181A20] px-3 py-2 font-mono-num text-xs text-white focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void runAdminAction(async () => {
                                        await rmApi.adminUpdateCard(c.id, { appendCodesText });
                                        setAppendTargetId(null);
                                        setAppendCodesText('');
                                      }, 'Stock codes appended.')
                                    }
                                    className="rm-btn-cyan shrink-0 rounded-lg px-4 py-2 text-xs uppercase"
                                  >
                                    Save Codes
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'topups' && overview && (
              <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#1E2329] text-[#848E9C]">
                    <tr>
                      <th className="px-4 py-3 uppercase">User / Date</th>
                      <th className="px-4 py-3 uppercase">Method &amp; UTR/Hash</th>
                      <th className="px-4 py-3 uppercase">Amount</th>
                      <th className="px-4 py-3 uppercase">Status</th>
                      <th className="px-4 py-3 text-right uppercase">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]">
                    {overview.walletTxns
                      .filter((t) => t.kind === 'topup')
                      .sort((a, b) => Number(b.status === 'Pending') - Number(a.status === 'Pending'))
                      .map((t) => (
                        <tr key={t.id} className="hover:bg-[#1E2329]">
                          <td className="px-4 py-3">
                            <div className="font-bold text-white">@{t.username}</div>
                            <div className="font-mono-num text-[11px] text-[#848E9C]">
                              {t.id} · {new Date(t.createdAt).toLocaleString()}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#B7BDC6]">
                            <div>{t.method}</div>
                            <div className="text-[11px] font-bold text-[#FCD535]">UTR/Hash: {t.reference}</div>
                          </td>
                          <td className="px-4 py-3 font-mono-num font-bold text-white">
                            ₹{t.amountInr.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={t.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            {t.status === 'Pending' ? (
                              <div className="inline-flex gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void runAdminAction(
                                      () => rmApi.adminDecideTopup(t.id, 'Approved'),
                                      `Accepted UTR/Hash ${t.reference} and credited ₹${t.amountInr} to @${t.username}.`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-[#0ECB81] px-3 py-1 font-bold text-[#0B0E11] hover:bg-[#0ECB81]/90"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Accept &amp; Credit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void runAdminAction(
                                      () => rmApi.adminDecideTopup(t.id, 'Rejected'),
                                      `Rejected top-up ${t.id}.`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-rose-500/40 px-2.5 py-1 font-bold text-rose-300"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                              </div>
                            ) : (
                              <span className="font-mono-num text-[11px] text-[#848E9C]">Finalized</span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {overview.walletTxns.filter((t) => t.kind === 'topup').length === 0 && (
                  <div className="p-8 text-center text-xs text-[#848E9C]">No top-up requests found.</div>
                )}
              </div>
            )}

            {tab === 'cashouts' && overview && (
              <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#1E2329] text-[#848E9C]">
                    <tr>
                      <th className="px-4 py-3 uppercase">User / Payout</th>
                      <th className="px-4 py-3 uppercase">Destination</th>
                      <th className="px-4 py-3 uppercase">Amount</th>
                      <th className="px-4 py-3 uppercase">Status</th>
                      <th className="px-4 py-3 text-right uppercase">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]">
                    {overview.cashouts.map((c) => (
                      <tr key={c.id} className="hover:bg-[#1E2329]">
                        <td className="px-4 py-3">
                          <div className="font-bold text-white">@{c.username}</div>
                          <div className="font-mono-num text-[11px] text-[#848E9C]">
                            {c.id} · {c.source === 'sellerEarnings' ? 'Seller Earnings' : 'Wallet'}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-[#B7BDC6]">
                          <div>{c.method}</div>
                          <div className="text-[11px] text-[#FCD535]">{c.destination}</div>
                        </td>
                        <td className="px-4 py-3 font-mono-num font-bold text-white">
                          ₹{c.amountInr.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {c.status === 'Pending' || c.status === 'Processing' ? (
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void runAdminAction(
                                    () => rmApi.adminDecideCashout(c.id, 'Paid'),
                                    `Marked cashout ${c.id} as Paid.`
                                  )
                                }
                                className="rounded bg-[#FCD535] px-2.5 py-1 font-bold text-[#0B0E11]"
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAdminAction(
                                    () => rmApi.adminDecideCashout(c.id, 'Rejected'),
                                    `Rejected cashout ${c.id} and refunded balance.`
                                  )
                                }
                                className="rounded border border-rose-500/40 px-2.5 py-1 font-bold text-rose-300"
                              >
                                Reject &amp; Refund
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono-num text-[11px] text-[#848E9C]">Finalized</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {overview.cashouts.length === 0 && (
                  <div className="p-8 text-center text-xs text-[#848E9C]">No cashout requests yet.</div>
                )}
              </div>
            )}

            {tab === 'sellers' && overview && (
              <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#1E2329] text-[#848E9C]">
                    <tr>
                      <th className="px-4 py-3 uppercase">Seller &amp; Card</th>
                      <th className="px-4 py-3 uppercase">Voucher PIN</th>
                      <th className="px-4 py-3 uppercase">Asking / Face</th>
                      <th className="px-4 py-3 uppercase">Status</th>
                      <th className="px-4 py-3 text-right uppercase">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]">
                    {overview.sellerSubmissions.map((s) => (
                      <tr key={s.id} className="hover:bg-[#1E2329]">
                        <td className="px-4 py-3">
                          <div className="font-bold text-white">{s.title}</div>
                          <div className="font-mono-num text-[11px] text-[#848E9C]">
                            @{s.sellerUsername} · {s.brand} · {s.category}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono-num text-xs text-[#FCD535]">
                          {s.voucherCode}
                        </td>
                        <td className="px-4 py-3 font-mono-num text-white">
                          ₹{s.askingPriceInr} <span className="text-[#848E9C]">/ ₹{s.faceValueInr}</span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={s.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {s.status === 'Pending' ? (
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void runAdminAction(
                                    () => rmApi.adminDecideSellerSub(s.id, 'Approved'),
                                    `Published seller card "${s.title}" to Seller Marketplace.`
                                  )
                                }
                                className="rounded bg-[#FCD535] px-2.5 py-1 font-bold text-[#0B0E11]"
                              >
                                Approve &amp; Publish
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAdminAction(
                                    () => rmApi.adminDecideSellerSub(s.id, 'Rejected'),
                                    `Rejected submission ${s.id}.`
                                  )
                                }
                                className="rounded border border-rose-500/40 px-2.5 py-1 font-bold text-rose-300"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="font-mono-num text-[11px] text-[#848E9C]">Reviewed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {overview.sellerSubmissions.length === 0 && (
                  <div className="p-8 text-center text-xs text-[#848E9C]">No seller submissions yet.</div>
                )}
              </div>
            )}

            {tab === 'users' && overview && (
              <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#1E2329] text-[#848E9C]">
                    <tr>
                      <th className="px-4 py-3 uppercase">Member</th>
                      <th className="px-4 py-3 uppercase">Wallet</th>
                      <th className="px-4 py-3 uppercase">Earnings</th>
                      <th className="px-4 py-3 uppercase">Status</th>
                      <th className="px-4 py-3 text-right uppercase">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]">
                    {overview.users.map((u) => (
                      <React.Fragment key={u.id}>
                        <tr className="hover:bg-[#1E2329]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2 font-bold text-white">
                              <Users className="h-3.5 w-3.5 text-[#FCD535]" />@{u.username}
                            </div>
                            <div className="font-mono-num text-[11px] text-[#848E9C]">{u.email}</div>
                          </td>
                          <td className="px-4 py-3 font-mono-num font-bold text-[#FCD535]">
                            ₹{u.walletBalance.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-white">
                            ₹{u.sellerEarnings.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={u.status === 'active' ? 'Approved' : 'Rejected'} label={u.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                onClick={() => setAdjustUserId(adjustUserId === u.id ? null : u.id)}
                                className="rounded border border-[#FCD535]/30 px-2.5 py-1 font-semibold text-[#FCD535]"
                              >
                                Adjust Wallet
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void runAdminAction(
                                    () =>
                                      rmApi.adminAdjustUser(u.id, {
                                        status: u.status === 'active' ? 'suspended' : 'active',
                                      }),
                                    `User @${u.username} ${u.status === 'active' ? 'suspended' : 'reactivated'}.`
                                  )
                                }
                                className="rounded border border-white/15 px-2.5 py-1 text-[#B7BDC6]"
                              >
                                {u.status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {adjustUserId === u.id && (
                          <tr className="bg-[#0B0E11]">
                            <td colSpan={5} className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="number"
                                  value={adjustDelta}
                                  onChange={(e) => setAdjustDelta(e.target.value)}
                                  placeholder="Delta INR (e.g. 500 or -200)"
                                  className="w-40 rounded-lg border border-[#2B3139] bg-[#181A20] px-3 py-1.5 font-mono-num text-xs text-white"
                                />
                                <input
                                  value={adjustReason}
                                  onChange={(e) => setAdjustReason(e.target.value)}
                                  placeholder="Audit reason..."
                                  className="flex-1 rounded-lg border border-[#2B3139] bg-[#181A20] px-3 py-1.5 text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    void runAdminAction(async () => {
                                      await rmApi.adminAdjustUser(u.id, {
                                        deltaInr: Number(adjustDelta),
                                        reason: adjustReason || 'Admin adjustment',
                                      });
                                      setAdjustUserId(null);
                                      setAdjustReason('');
                                    }, `Updated wallet balance for @${u.username}.`)
                                  }
                                  className="rm-btn-cyan rounded-lg px-4 py-1.5 text-xs uppercase"
                                >
                                  Apply Delta
                                </button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
                {overview.users.length === 0 && (
                  <div className="p-8 text-center text-xs text-[#848E9C]">No registered users yet.</div>
                )}
              </div>
            )}

            {tab === 'orders' && overview && (
              <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#1E2329] text-[#848E9C]">
                    <tr>
                      <th className="px-4 py-3 uppercase">Order / Buyer</th>
                      <th className="px-4 py-3 uppercase">Gift Card</th>
                      <th className="px-4 py-3 uppercase">Issued PIN</th>
                      <th className="px-4 py-3 text-right uppercase">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2B3139]">
                    {overview.orders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#1E2329]">
                        <td className="px-4 py-3 font-mono-num">
                          <div className="font-bold text-white">{o.id}</div>
                          <div className="text-[11px] text-[#848E9C]">
                            @{o.username} · {new Date(o.createdAt).toLocaleString()}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-white">{o.cardTitle}</td>
                        <td className="px-4 py-3 font-mono-num text-[#FCD535]">
                          <span className="inline-flex items-center gap-1">
                            <KeyRound className="h-3 w-3" /> {o.issuedCode}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-bold text-white">
                          ₹{o.pricePaidInr.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {overview.orders.length === 0 && (
                  <div className="p-8 text-center text-xs text-[#848E9C]">No orders delivered yet.</div>
                )}
              </div>
            )}

            {tab === 'backups' && overview && (
              <div className="space-y-6">
                {/* Google Firestore Cloud Vault Card */}
                <div className="rounded-xl border border-[#FCD535]/35 bg-[#181A20] p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
                        <Cloud className="h-5 w-5 text-[#FCD535]" />
                        <span>Google Firestore Cloud Vault (Permanent Storage)</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#848E9C]">
                        Mirror all cards, stock PINs, registered users, wallet balances, orders, cashouts, and settings into your encrypted Firestore project (<code className="text-[#EAECEF]">rm_vault/primary</code>) so admin data survives any server restart or rebuild.
                      </p>
                    </div>

                    {cloudUser ? (
                      <button
                        type="button"
                        onClick={() => void signOutCloudAdmin()}
                        className="rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2 text-xs font-semibold text-[#B7BDC6] hover:border-[#F6465D] hover:text-[#F6465D]"
                      >
                        Disconnect Google
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          void signInCloudAdmin().catch((err) =>
                            setActionMsg({ type: 'err', text: formatCloudError(err) })
                          )
                        }
                        className="rm-btn-cyan inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs uppercase"
                      >
                        <CloudUpload className="h-4 w-4" />
                        <span>Connect Google Admin Account</span>
                      </button>
                    )}
                  </div>

                  {cloudUser && (
                    <div className="mt-5 space-y-4 border-t border-[#2B3139] pt-5">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-4">
                          <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">
                            Authenticated Cloud Admin
                          </div>
                          <div className="mt-1 font-mono-num text-sm font-bold text-[#0ECB81]">
                            {cloudUser.email}
                          </div>
                          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-[#EAECEF]">
                            <input
                              type="checkbox"
                              checked={autoCloudSync}
                              onChange={(e) => setAutoCloudSync(e.target.checked)}
                            />
                            <span>Auto-sync every admin mutation to Firestore</span>
                          </label>
                        </div>

                        <div className="rounded-lg border border-[#2B3139] bg-[#0B0E11] p-4">
                          <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">
                            Cloud Vault Status
                          </div>
                          {cloudSummary?.exists && cloudSummary.counts ? (
                            <div className="mt-1 space-y-1 font-mono-num text-xs text-[#EAECEF]">
                              <div className="text-[#FCD535] font-bold">
                                {cloudSummary.counts.cards} cards · {cloudSummary.counts.users} users · {cloudSummary.counts.orders} orders
                              </div>
                              <div className="text-[11px] text-[#848E9C]">
                                Topups/Txns: {cloudSummary.counts.walletTxns} · Cashouts: {cloudSummary.counts.cashouts}
                              </div>
                              {cloudSummary.cloudUpdatedAtIso && (
                                <div className="text-[11px] text-[#848E9C]">
                                  Last Cloud Save: {new Date(cloudSummary.cloudUpdatedAtIso).toLocaleString()}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="mt-1 font-mono-num text-xs text-[#848E9C]">
                              No Cloud Vault backup saved yet. Click Sync to Cloud Now below.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => void syncServerToCloudNow(false)}
                          className="rm-btn-cyan inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs uppercase"
                        >
                          <CloudUpload className="h-4 w-4" />
                          <span>{cloudBusy ? 'Syncing...' : 'Sync Server DB to Cloud Now'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={cloudBusy || !cloudSummary?.exists}
                          onClick={() => void handleRestoreFromCloudVault()}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#0ECB81]/45 bg-[#0ECB81]/10 px-4 py-2.5 text-xs font-bold text-[#0ECB81] hover:bg-[#0ECB81]/20 disabled:opacity-40"
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span>Restore Server DB from Cloud Vault</span>
                        </button>

                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => void refreshCloudVaultState()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 text-xs font-semibold text-[#B7BDC6] hover:border-[#FCD535]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Check Cloud</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Local JSON Export / Import */}
                <div className="rounded-xl border border-[#2B3139] bg-[#181A20] p-6">
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <Database className="h-5 w-5 text-[#FCD535]" />
                    <span>Offline JSON Backup &amp; Portable Restore</span>
                  </div>
                  <p className="mt-1 text-xs text-[#848E9C]">
                    Download a complete portable JSON copy of your entire database (including card PIN stock, user balances, orders, and settings) or restore from any previously downloaded backup file.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={backupBusy}
                      onClick={() => void handleDownloadJsonBackup()}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#FCD535]/40 bg-[#FCD535]/10 px-4 py-2.5 text-xs font-bold text-[#FCD535] hover:bg-[#FCD535]/20"
                    >
                      <Download className="h-4 w-4" />
                      <span>Download Full .JSON Backup</span>
                    </button>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-4 py-2.5 text-xs font-bold text-[#EAECEF] hover:border-[#FCD535]">
                      <Upload className="h-4 w-4 text-[#FCD535]" />
                      <span>Upload &amp; Restore .JSON Backup</span>
                      <input
                        ref={jsonFileInputRef}
                        type="file"
                        accept=".json,application/json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadJsonRestore(file);
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={backupBusy}
                      onClick={() => void handleCreateDiskBackup()}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#2B3139] bg-[#0B0E11] px-4 py-2.5 text-xs font-semibold text-[#B7BDC6] hover:border-[#FCD535]"
                    >
                      <HardDrive className="h-4 w-4 text-[#0ECB81]" />
                      <span>Create Server Snapshot Now</span>
                    </button>
                  </div>
                </div>

                {/* Server Rolling Snapshots */}
                <div className="overflow-x-auto rounded-xl border border-[#2B3139] bg-[#181A20]">
                  <div className="flex items-center justify-between border-b border-[#2B3139] px-5 py-3.5">
                    <div className="font-display text-sm font-bold text-white">
                      Server Disk Snapshots ({diskBackups.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => void refreshBackupInventory()}
                      className="font-mono-num text-[11px] text-[#FCD535] hover:underline"
                    >
                      Refresh List
                    </button>
                  </div>
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#1E2329] text-[#848E9C]">
                      <tr>
                        <th className="px-4 py-3 uppercase">Snapshot File</th>
                        <th className="px-4 py-3 uppercase">Size</th>
                        <th className="px-4 py-3 uppercase">Saved At</th>
                        <th className="px-4 py-3 text-right uppercase">Restore</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B3139]">
                      {diskBackups.map((b) => (
                        <tr key={b.filename} className="hover:bg-[#1E2329]">
                          <td className="px-4 py-3 font-mono-num font-semibold text-white">
                            {b.filename}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#848E9C]">
                            {(b.sizeBytes / 1024).toFixed(1)} KB
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#B7BDC6]">
                            {new Date(b.modifiedAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={backupBusy}
                              onClick={() => void handleRestoreDiskBackup(b.filename)}
                              className="inline-flex items-center gap-1 rounded border border-[#FCD535]/35 px-3 py-1 font-bold text-[#FCD535] hover:bg-[#FCD535]/15"
                            >
                              <RotateCcw className="h-3 w-3" /> Restore
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {diskBackups.length === 0 && (
                    <div className="p-8 text-center text-xs text-[#848E9C]">
                      No server disk snapshots recorded yet.
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'settings' && overview && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAdminAction(async () => {
                    await rmApi.adminUpdateSettings({
                      minCashoutInr: Number(setMinCashout),
                      platformFeePct: Number(setFeePct),
                      upiId: setUpi,
                      usdtAddress: setUsdt,
                      upiQrImage: setUpiQrImage,
                      usdtQrImage: setUsdtQrImage,
                      announcement: setAnnouncement,
                    });
                  }, 'Store payment IDs, QR codes & settings saved.');
                }}
                className="rounded-xl border border-[#2B3139] bg-[#181A20] p-6"
              >
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <Settings className="h-5 w-5 text-[#FCD535]" />
                  <span>Russian Market Payment IDs, QR Codes &amp; Settings</span>
                </h2>

                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7BDC6]">
                      Minimum Cashout (INR)
                    </label>
                    <input
                      type="number"
                      min={50}
                      value={setMinCashout}
                      onChange={(e) => setSetMinCashout(e.target.value)}
                      className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7BDC6]">
                      Seller Platform Fee (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={setFeePct}
                      onChange={(e) => setSetFeePct(e.target.value)}
                      className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7BDC6]">
                      Verified Store UPI ID
                    </label>
                    <input
                      value={setUpi}
                      onChange={(e) => setSetUpi(e.target.value)}
                      placeholder="merchant@okaxis"
                      className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#B7BDC6]">
                      Verified USDT TRC20 Address
                    </label>
                    <input
                      value={setUsdt}
                      onChange={(e) => setSetUsdt(e.target.value)}
                      placeholder="T...TRC20Address"
                      className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white"
                    />
                  </div>

                  {/* UPI QR Code Card */}
                  <div className="rounded-xl border border-[#2B3139] bg-[#0B0E11] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#FCD535] uppercase">
                        UPI Payment QR Code
                      </span>
                      {setUpiQrImage && (
                        <button
                          type="button"
                          onClick={() => setSetUpiQrImage('')}
                          className="text-[11px] font-semibold text-[#F6465D] hover:underline"
                        >
                          Use Auto QR
                        </button>
                      )}
                    </div>
                    <div className="mt-3 flex flex-col items-center gap-3">
                      <QrCodeBox
                        value={`upi://pay?pa=${encodeURIComponent(setUpi || 'russianmarket.pay@upi')}&pn=${encodeURIComponent('Russian Market')}&cu=INR`}
                        customImage={setUpiQrImage || undefined}
                        label="UPI QR"
                        sizeClass="h-36 w-36"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#FCD535]/35 bg-[#181A20] px-3.5 py-2 text-xs font-bold text-[#FCD535] hover:bg-[#FCD535]/10">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Custom UPI QR Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            void compressQrImageFile(f)
                              .then((img) => setSetUpiQrImage(img))
                              .catch((err) => setActionMsg({ type: 'err', text: (err as Error).message }));
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* USDT QR Code Card */}
                  <div className="rounded-xl border border-[#2B3139] bg-[#0B0E11] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#FCD535] uppercase">
                        USDT TRC20 QR Code
                      </span>
                      {setUsdtQrImage && (
                        <button
                          type="button"
                          onClick={() => setSetUsdtQrImage('')}
                          className="text-[11px] font-semibold text-[#F6465D] hover:underline"
                        >
                          Use Auto QR
                        </button>
                      )}
                    </div>
                    <div className="mt-3 flex flex-col items-center gap-3">
                      <QrCodeBox
                        value={setUsdt || 'TX8RussianMarketVerifiedTRC20Vault99'}
                        customImage={setUsdtQrImage || undefined}
                        label="USDT TRC20 QR"
                        sizeClass="h-36 w-36"
                      />
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#FCD535]/35 bg-[#181A20] px-3.5 py-2 text-xs font-bold text-[#FCD535] hover:bg-[#FCD535]/10">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Custom USDT QR Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            void compressQrImageFile(f)
                              .then((img) => setSetUsdtQrImage(img))
                              .catch((err) => setActionMsg({ type: 'err', text: (err as Error).message }));
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#B7BDC6]">
                      Storefront Announcement
                    </label>
                    <input
                      value={setAnnouncement}
                      onChange={(e) => setSetAnnouncement(e.target.value)}
                      className="w-full rounded-lg border border-[#2B3139] bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                <button type="submit" className="rm-btn-cyan mt-5 rounded-lg px-6 py-2.5 text-xs uppercase">
                  Save Store Settings &amp; QR Codes
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

function formatCloudError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && parsed.error) {
      return `Cloud Vault (${parsed.operationType || 'op'} @ ${parsed.path || 'rm_vault'}): ${parsed.error}`;
    }
  } catch {
    // Plain error message
  }
  return raw;
}

const StatBox: React.FC<{ label: string; value: string; accent?: boolean; warn?: boolean }> = ({
  label,
  value,
  accent,
  warn,
}) => (
  <div className="rounded-xl border border-[#2B3139] bg-[#181A20] p-4">
    <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">{label}</div>
    <div
      className={`mt-1.5 font-mono-num text-2xl font-extrabold ${
        warn ? 'text-amber-300' : accent ? 'text-[#FCD535]' : 'text-white'
      }`}
    >
      {value}
    </div>
  </div>
);

const StatusBadge: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const cls =
    status === 'Approved' || status === 'Completed' || status === 'Paid' || status === 'Sold'
      ? 'bg-[#0ECB81]/15 text-[#0ECB81]'
      : status === 'Rejected'
        ? 'bg-[#F6465D]/15 text-[#F6465D]'
        : 'bg-[#F0B90B]/15 text-[#FCD535]';
  return (
    <span className={`inline-block rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${cls}`}>
      {label || status}
    </span>
  );
};

