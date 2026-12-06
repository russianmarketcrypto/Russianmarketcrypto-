import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  PlusCircle,
  QrCode,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { rmApi } from '../api/rmApi';
import type { RmCashout, RmPage, RmSettings, RmUser, RmWalletTxn } from '../types/rm';
import { QrCodeBox } from './QrCodeBox';
import { AuthRequiredNotice } from './StorefrontPages';

interface WalletViewProps {
  user: RmUser | null;
  transactions: RmWalletTxn[];
  totalCredited: number;
  totalDebited: number;
  settings: RmSettings | null;
  onRefresh: () => Promise<void>;
  onNavigate: (page: RmPage) => void;
}

export const WalletView: React.FC<WalletViewProps> = ({
  user,
  transactions,
  totalCredited,
  totalDebited,
  settings,
  onRefresh,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'topup' | 'transactions'>('topup');
  const [method, setMethod] = useState<'UPI' | 'USDT (TRC20)'>('UPI');
  const [amountInr, setAmountInr] = useState('1000');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredTxns = useMemo(() => {
    return transactions.filter((t) => {
      const ts = t.createdAt.slice(0, 10);
      if (fromDate && ts < fromDate) return false;
      if (toDate && ts > toDate) return false;
      return true;
    });
  }, [transactions, fromDate, toDate]);

  const pendingTopups = useMemo(
    () => transactions.filter((t) => t.kind === 'topup' && t.status === 'Pending'),
    [transactions]
  );

  const pendingTopupTotal = useMemo(
    () => pendingTopups.reduce((sum, t) => sum + t.amountInr, 0),
    [pendingTopups]
  );

  useEffect(() => {
    if (!user || pendingTopups.length === 0) return;
    const timer = window.setInterval(() => {
      void onRefresh();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [user, pendingTopups.length, onRefresh]);

  if (!user) {
    return (
      <AuthRequiredNotice
        title="Sign in to access Russian Market Wallet"
        description="Top up your wallet via UPI or USDT TRC20, track approvals, and review your complete transaction ledger."
        onNavigate={onNavigate}
      />
    );
  }

  const copyAddr = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const submitTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      await rmApi.requestTopup({
        amountInr: Number(amountInr),
        method,
        reference,
      });
      setReference('');
      setMsg({
        type: 'ok',
        text: 'UTR / TxHash submitted! Status is Pending — balance will credit to your wallet once Admin accepts it.',
      });
      await onRefresh();
    } catch (err) {
      setMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const upiId = settings?.upiId || 'russianmarket.pay@upi';
  const usdtAddress = settings?.usdtAddress || 'TX8RussianMarketVerifiedTRC20Vault99';
  const paymentDest = method === 'UPI' ? upiId : usdtAddress;
  const customQrImage = method === 'UPI' ? settings?.upiQrImage : settings?.usdtQrImage;
  const numericAmt = Math.round(Number(amountInr || 0));
  const qrPayload =
    method === 'UPI'
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent('Russian Market')}&cu=INR${
          numericAmt > 0 ? `&am=${numericAmt}` : ''
        }`
      : usdtAddress;

  return (
    <div className="min-h-[75vh] bg-[#0B0E11] py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Banner Card */}
        <div className="rm-wallet-banner rounded-2xl p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-mono-num text-xs font-bold tracking-[0.16em] text-[#FCD535] uppercase">
                Total Wallet Balance
              </h3>
              <p className="mt-2 font-mono-num text-4xl font-extrabold text-white">
                ₹{user.walletBalance.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('cards')}
                className="rm-btn-cyan rounded-xl px-4 py-2.5 text-xs tracking-wide uppercase"
              >
                Buy Cards Now
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cashout')}
                className="rounded-xl border border-white/20 bg-[#181A20]/70 px-4 py-2.5 text-xs font-bold text-[#FCD535] uppercase hover:border-[#FCD535]"
              >
                Cashout Center
              </button>
            </div>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#2B3139] bg-[#181A20] p-5">
            <div className="flex items-center justify-between text-xs text-[#848E9C]">
              <span>Available Balance</span>
              <Wallet className="h-4 w-4 text-[#FCD535]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-white">
              ₹{user.walletBalance.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#FCD535]/25 bg-[#181A20] p-5">
            <div className="flex items-center justify-between text-xs text-[#848E9C]">
              <span>Pending Verification</span>
              <Clock className="h-4 w-4 text-[#FCD535]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-[#FCD535]">
              ₹{pendingTopupTotal.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#2B3139] bg-[#181A20] p-5">
            <div className="flex items-center justify-between text-xs text-[#848E9C]">
              <span>Total Credited</span>
              <ArrowDownLeft className="h-4 w-4 text-[#0ECB81]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-[#0ECB81]">
              ₹{totalCredited.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#2B3139] bg-[#181A20] p-5">
            <div className="flex items-center justify-between text-xs text-[#848E9C]">
              <span>Total Debited</span>
              <ArrowUpRight className="h-4 w-4 text-[#F6465D]" />
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-[#F6465D]">
              ₹{totalDebited.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Wallet Tabs */}
        <div className="mt-6 flex gap-2 rounded-xl border border-[#2B3139] bg-[#181A20] p-1.5">
          <button
            type="button"
            onClick={() => setTab('topup')}
            className={`flex-1 rounded-lg px-4 py-2.5 text-xs font-bold tracking-wide uppercase transition ${
              tab === 'topup'
                ? 'rm-btn-cyan shadow-[0_0_18px_rgba(0,255,179,0.2)]'
                : 'text-[#848E9C] hover:bg-[#1E2329] hover:text-white'
            }`}
          >
            Wallet Topup
          </button>
          <button
            type="button"
            onClick={() => setTab('transactions')}
            className={`flex-1 rounded-lg px-4 py-2.5 text-xs font-bold tracking-wide uppercase transition ${
              tab === 'transactions'
                ? 'rm-btn-cyan shadow-[0_0_18px_rgba(0,255,179,0.2)]'
                : 'text-[#848E9C] hover:bg-[#1E2329] hover:text-white'
            }`}
          >
            Transaction Ledger ({transactions.length})
          </button>
        </div>

        {/* Main Content Area */}
        <div className="mt-5 rounded-2xl border border-[#FCD535]/45 bg-[#0B0E11] p-6">
          {tab === 'topup' ? (
            <form onSubmit={(e) => void submitTopup(e)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <h2 className="font-display text-xl font-bold text-white">Add Funds to Wallet</h2>
                {msg && (
                  <div
                    className={`rounded-xl border px-4 py-3 text-xs ${
                      msg.type === 'ok'
                        ? 'border-[#FCD535]/40 bg-[#FCD535]/10 text-[#FCD535]'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {msg.text}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#B7BDC6]">
                    Select Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {(['UPI', 'USDT (TRC20)'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        className={`rounded-xl border px-4 py-3 text-xs font-bold transition ${
                          method === m
                            ? 'border-[#FCD535] bg-[#FCD535]/12 text-[#FCD535]'
                            : 'border-[#2B3139] bg-[#181A20] text-[#848E9C] hover:text-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#B7BDC6]">
                    Enter Amount (INR)
                  </label>
                  <input
                    required
                    type="number"
                    min={100}
                    max={500000}
                    value={amountInr}
                    onChange={(e) => setAmountInr(e.target.value)}
                    className="w-full rounded-xl border border-[#2B3139] bg-[#181A20] px-4 py-3 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#B7BDC6]">
                    Payment Reference (UTR / TxHash)
                  </label>
                  <input
                    required
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder={method === 'UPI' ? 'e.g., 432918273645' : 'e.g., 0x9ab...TRC20Hash'}
                    className="w-full rounded-xl border border-[#2B3139] bg-[#181A20] px-4 py-3 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="rm-btn-cyan flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs uppercase"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{busy ? 'Submitting Request...' : 'Submit Topup Request'}</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#2B3139] bg-[#181A20] p-5 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-bold tracking-wider text-[#FCD535] uppercase">
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Verified {method} Payment</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded border border-[#0ECB81]/35 bg-[#0ECB81]/10 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#0ECB81]">
                    <ShieldCheck className="h-3 w-3" /> VERIFIED
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#848E9C]">
                  Scan the QR code or transfer <strong className="text-white">₹{Number(amountInr || 0).toLocaleString('en-IN')}</strong> via {method}, then enter your UTR / TxHash. Funds appear in your wallet after Admin approval.
                </p>

                <div className="mt-4 flex justify-center rounded-xl border border-[#2B3139] bg-[#0B0E11] py-4">
                  <QrCodeBox
                    value={qrPayload}
                    customImage={customQrImage}
                    label={`${method} Scan & Pay`}
                  />
                </div>

                <div className="mt-4 rounded-xl border border-[#FCD535]/25 bg-[#0B0E11] p-4">
                  <div className="text-[11px] text-[#848E9C] uppercase">
                    {method === 'UPI' ? 'Verified UPI ID' : 'Verified USDT (TRC20) Address'}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <code className="font-mono-num text-xs font-bold text-white break-all">
                      {paymentDest}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyAddr('dest', paymentDest)}
                      className="shrink-0 rounded-lg border border-[#FCD535]/30 px-2.5 py-1 text-[11px] font-bold text-[#FCD535] hover:bg-[#FCD535]/10"
                    >
                      {copiedKey === 'dest' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-[#2B3139] pt-4 text-xs text-[#848E9C]">
                  <div>• Minimum top-up: ₹100</div>
                  <div>• Submit UTR / TxHash to queue for Admin acceptance</div>
                  <div>• Wallet credits automatically once Admin approves</div>
                </div>
              </div>

              {transactions.filter((t) => t.kind === 'topup').length > 0 && (
                <div className="border-t border-[#2B3139] pt-5 lg:col-span-12">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-mono-num text-xs font-bold tracking-wider text-[#FCD535] uppercase">
                      Recent Top-Up Verification Status
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('transactions')}
                      className="font-mono-num text-[11px] text-[#848E9C] hover:text-[#FCD535]"
                    >
                      View Full Ledger →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {transactions
                      .filter((t) => t.kind === 'topup')
                      .slice(0, 3)
                      .map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl border border-[#2B3139] bg-[#181A20] p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-num font-bold text-white">
                              ₹{t.amountInr.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                                t.status === 'Approved'
                                  ? 'bg-[#0ECB81]/15 text-[#0ECB81]'
                                  : t.status === 'Rejected'
                                    ? 'bg-[#F6465D]/15 text-[#F6465D]'
                                    : 'bg-[#F0B90B]/15 text-[#FCD535]'
                              }`}
                            >
                              {t.status === 'Pending' ? 'Pending Admin' : t.status}
                            </span>
                          </div>
                          <div className="mt-1.5 font-mono-num text-[11px] text-[#848E9C] truncate">
                            {t.method} · Ref: {t.reference}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </form>
          ) : (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-white">Wallet Transaction History</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="rounded-lg border border-[#FCD535]/25 bg-[#181A20] px-3 py-1.5 text-xs text-white focus:border-[#FCD535] focus:outline-none"
                  />
                  <span className="text-xs text-[#848E9C]">to</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="rounded-lg border border-[#FCD535]/25 bg-[#181A20] px-3 py-1.5 text-xs text-white focus:border-[#FCD535] focus:outline-none"
                  />
                  {(fromDate || toDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFromDate('');
                        setToDate('');
                      }}
                      className="rounded-lg border border-rose-500/30 bg-[#181A20] px-2.5 py-1.5 text-xs text-rose-400"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {filteredTxns.length === 0 ? (
                <div className="rounded-xl border border-[#2B3139] bg-[#181A20] p-8 text-center text-sm text-[#848E9C]">
                  No wallet transactions recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#2B3139] bg-[#181A20]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#1E2329] text-[#848E9C]">
                      <tr>
                        <th className="px-4 py-3 font-semibold uppercase">ID / Date</th>
                        <th className="px-4 py-3 font-semibold uppercase">Details</th>
                        <th className="px-4 py-3 font-semibold uppercase">Method</th>
                        <th className="px-4 py-3 font-semibold uppercase">Status</th>
                        <th className="px-4 py-3 text-right font-semibold uppercase">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B3139]">
                      {filteredTxns.map((t) => (
                        <tr key={t.id} className="hover:bg-[#1E2329]">
                          <td className="px-4 py-3 font-mono-num text-[#848E9C]">
                            <div className="text-white">{t.id}</div>
                            <div>{new Date(t.createdAt).toLocaleDateString()}</div>
                          </td>
                          <td className="px-4 py-3 text-[#EAECEF]">
                            <div>{t.description}</div>
                            {t.adminNote && <div className="text-[11px] text-[#848E9C]">Note: {t.adminNote}</div>}
                          </td>
                          <td className="px-4 py-3 font-mono-num text-[#B7BDC6]">{t.method}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                                t.status === 'Approved' || t.status === 'Completed'
                                  ? 'bg-[#0ECB81]/15 text-[#0ECB81]'
                                  : t.status === 'Rejected'
                                    ? 'bg-[#F6465D]/15 text-[#F6465D]'
                                    : 'bg-[#F0B90B]/15 text-[#FCD535]'
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono-num font-bold ${
                              t.type === 'credit' ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                            }`}
                          >
                            {t.type === 'credit' ? '+' : '-'}₹{t.amountInr.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CashoutViewProps {
  user: RmUser | null;
  cashouts: RmCashout[];
  minCashoutInr: number;
  onRefresh: () => Promise<void>;
  onNavigate: (page: RmPage) => void;
}

export const CashoutView: React.FC<CashoutViewProps> = ({
  user,
  cashouts,
  minCashoutInr,
  onRefresh,
  onNavigate,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [source, setSource] = useState<'sellerEarnings' | 'walletBalance'>('sellerEarnings');
  const [method, setMethod] = useState<'UPI' | 'USDT'>('UPI');
  const [destination, setDestination] = useState('');
  const [amountInr, setAmountInr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!user) {
    return (
      <AuthRequiredNotice
        title="Sign in to access Withdrawal Center"
        description="Withdraw your seller earnings or available wallet funds directly via UPI or USDT."
        onNavigate={onNavigate}
      />
    );
  }

  const totalAvailable = user.sellerEarnings + user.walletBalance;
  const progressPct = Math.min(100, Math.round((totalAvailable / Math.max(1, minCashoutInr)) * 100));

  const submitCashout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await rmApi.requestCashout({
        source,
        method,
        destination,
        amountInr: Number(amountInr),
        note,
      });
      setModalOpen(false);
      setDestination('');
      setAmountInr('');
      setNote('');
      setSuccessMsg('Payout request submitted into processing queue.');
      await onRefresh();
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {successMsg && (
        <div className="mb-5 rounded border border-[#FCD535]/30 bg-[#FCD535]/10 px-4 py-3 font-mono-num text-xs text-[#0ECB81]">
          {successMsg}
        </div>
      )}

      {/* Withdraw Earnings Panel */}
      <div className="rm-withdraw-card overflow-hidden rounded-2xl">
        <div className="flex flex-col justify-between gap-5 border-b border-[#FCD535]/15 bg-gradient-to-r from-[#FCD535]/10 via-[#FCD535]/5 to-transparent p-7 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FCD535] to-[#F0B90B] font-display text-2xl font-black text-[#0B0E11] shadow-[0_0_24px_rgba(0,255,115,0.28)]">
              ₹
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#EAECEF]">
                Withdrawal Center
              </h1>
              <p className="mt-1 font-mono-num text-xs text-[#848E9C]">
                RUSSIAN MARKET // SELLER &amp; WALLET PAYOUTS
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#FCD535]/25 bg-black/30 px-5 py-3.5 text-left sm:text-right">
            <small className="block font-mono-num text-[10px] tracking-widest text-[#848E9C] uppercase">
              Total Withdrawable
            </small>
            <strong className="mt-1 block font-mono-num text-3xl font-extrabold text-[#FCD535]">
              ₹{totalAvailable.toLocaleString('en-IN')}
            </strong>
          </div>
        </div>

        <div className="p-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#FCD535]/15 bg-[#0B0E11]/80 p-4">
              <span className="block font-mono-num text-[10px] tracking-wider text-[#848E9C] uppercase">
                Seller Sales Earnings
              </span>
              <b className="mt-1.5 block font-mono-num text-xl text-[#EAECEF]">
                ₹{user.sellerEarnings.toLocaleString('en-IN')}
              </b>
            </div>
            <div className="rounded-xl border border-[#FCD535]/15 bg-[#0B0E11]/80 p-4">
              <span className="block font-mono-num text-[10px] tracking-wider text-[#848E9C] uppercase">
                Wallet Balance
              </span>
              <b className="mt-1.5 block font-mono-num text-xl text-[#EAECEF]">
                ₹{user.walletBalance.toLocaleString('en-IN')}
              </b>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between font-mono-num text-[11px] text-[#848E9C]">
              <span>Minimum Threshold Progress</span>
              <span className="text-[#FCD535]">
                {progressPct}% (Min ₹{minCashoutInr})
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#FCD535]/15 bg-[#1E2329]">
              <div
                className="rm-withdraw-progress-bar h-full rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[#FCD535]/12 pt-5 sm:flex-row sm:items-center">
            <div className="font-mono-num text-xs text-[#848E9C]">
              Instant payout requests via <strong className="text-[#EAECEF]">UPI</strong> or{' '}
              <strong className="text-[#EAECEF]">USDT (TRC20)</strong>.
            </div>
            <button
              type="button"
              disabled={totalAvailable < minCashoutInr}
              onClick={() => {
                setErr(null);
                setSource(user.sellerEarnings >= minCashoutInr ? 'sellerEarnings' : 'walletBalance');
                setAmountInr(String(minCashoutInr));
                setModalOpen(true);
              }}
              className="rm-btn-primary rounded-lg px-6 py-3 font-mono-num text-xs font-bold uppercase disabled:cursor-not-allowed disabled:opacity-45"
            >
              Request Payout
            </button>
          </div>
        </div>
      </div>

      {/* Payout History */}
      <div className="mt-10">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold text-[#EAECEF]">Payout History</h2>
          <span className="font-mono-num text-xs text-[#848E9C]">{cashouts.length} requests</span>
        </div>

        {cashouts.length === 0 ? (
          <div className="rounded-md border border-[#FCD535]/15 bg-[#181A20] p-8 text-center font-mono-num text-xs text-[#848E9C]">
            No cashout requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-[#FCD535]/15 bg-[#181A20]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[#FCD535]/12 text-[#FCD535]">
                <tr>
                  <th className="px-4 py-3 font-mono-num uppercase">Payout ID</th>
                  <th className="px-4 py-3 font-mono-num uppercase">Source</th>
                  <th className="px-4 py-3 font-mono-num uppercase">Method / Dest</th>
                  <th className="px-4 py-3 font-mono-num uppercase">Status</th>
                  <th className="px-4 py-3 text-right font-mono-num uppercase">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCD535]/10">
                {cashouts.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono-num text-[#B7BDC6]">
                      <div>{c.id}</div>
                      <div className="text-[11px] text-[#848E9C]">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#B7BDC6]">
                      {c.source === 'sellerEarnings' ? 'Seller Earnings' : 'Wallet Balance'}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-[#B7BDC6]">
                      <div>{c.method}</div>
                      <div className="text-[11px] text-[#848E9C]">{c.destination}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                          c.status === 'Paid'
                            ? 'bg-[#FCD535]/15 text-[#FCD535]'
                            : c.status === 'Rejected'
                              ? 'bg-[#F6465D]/15 text-[#F6465D]'
                              : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#EAECEF]">
                      ₹{c.amountInr.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cashout Popup Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E11]/85 p-4 backdrop-blur-md">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#FCD535]/30 bg-gradient-to-br from-[#181A20] via-[#181A20] to-[#0B0E11] p-7 shadow-2xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#848E9C] hover:text-[#FCD535]"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="inline-block rounded border border-[#FCD535]/20 bg-[#FCD535]/5 px-2.5 py-1 font-mono-num text-[10px] font-bold tracking-widest text-[#FCD535] uppercase">
              RUSSIAN MARKET // PAYOUT_REQUEST
            </span>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-white">
              Submit Withdrawal
            </h2>
            <p className="mt-1 text-xs text-[#848E9C]">
              Minimum payout is ₹{minCashoutInr}. Funds move to escrow until processed by an administrator.
            </p>

            {err && (
              <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {err}
              </div>
            )}

            <form onSubmit={(e) => void submitCashout(e)} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block font-mono-num text-[10px] font-bold tracking-wider text-[#848E9C] uppercase">
                  Payout Source
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as 'sellerEarnings' | 'walletBalance')}
                  className="w-full rounded-lg border border-white/10 bg-[#181A20] px-3.5 py-3 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                >
                  <option value="sellerEarnings">
                    Seller Earnings (₹{user.sellerEarnings.toLocaleString('en-IN')})
                  </option>
                  <option value="walletBalance">
                    Wallet Balance (₹{user.walletBalance.toLocaleString('en-IN')})
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block font-mono-num text-[10px] font-bold tracking-wider text-[#848E9C] uppercase">
                  Method
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['UPI', 'USDT'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`rounded-lg border py-3 font-mono-num text-xs font-extrabold tracking-wider transition ${
                        method === m
                          ? 'border-[#FCD535] bg-[#FCD535]/15 text-[#FCD535]'
                          : 'border-[#FCD535]/20 bg-[#FCD535]/5 text-[#848E9C]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-mono-num text-[10px] font-bold tracking-wider text-[#848E9C] uppercase">
                  {method === 'UPI' ? 'UPI ID' : 'USDT TRC20 Wallet Address'}
                </label>
                <input
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder={method === 'UPI' ? 'name@okaxis' : 'T...TRC20Address'}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-3 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono-num text-[10px] font-bold tracking-wider text-[#848E9C] uppercase">
                  Amount (INR)
                </label>
                <input
                  required
                  type="number"
                  min={minCashoutInr}
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-3 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block font-mono-num text-[10px] font-bold tracking-wider text-[#848E9C] uppercase">
                  Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional instructions..."
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="rm-btn-cyan w-full rounded-lg py-3.5 text-xs tracking-wider uppercase"
              >
                {busy ? 'Submitting...' : 'Confirm Cashout Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
