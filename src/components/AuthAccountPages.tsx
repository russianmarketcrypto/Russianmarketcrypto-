import React, { useState } from 'react';
import { LogOut, UserCheck } from 'lucide-react';
import { rmApi, setUserToken } from '../api/rmApi';
import type { RmPage, RmUser } from '../types/rm';

interface AuthViewProps {
  mode: 'login' | 'register';
  onSuccess: (token: string, user: RmUser) => Promise<void>;
  onNavigate: (page: RmPage) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ mode, onSuccess, onNavigate }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await rmApi.register({ username, email, fullName, password });
        await onSuccess(res.token, res.user);
      } else {
        const res = await rmApi.login({ identifier, password });
        await onSuccess(res.token, res.user);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-lg border border-[#FCD535]/25 bg-[#181A20] p-7 shadow-[0_0_30px_rgba(0,255,115,0.06)]">
        <span className="font-mono-num text-[10px] font-bold tracking-[0.2em] text-[#FCD535] uppercase">
          RUSSIAN MARKET // {mode === 'login' ? 'USER_LOGIN' : 'NEW_MEMBER'}
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-[#EAECEF]">
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </h1>
        <p className="mt-1 text-xs text-[#848E9C]">
          {mode === 'login'
            ? 'Access your wallet balance, My Cards vault, and seller payouts.'
            : 'Register to buy instant digital gift cards or resell your vouchers.'}
        </p>

        {error && (
          <div className="mt-4 rounded border border-[#F6465D]/35 bg-[#F6465D]/10 px-3.5 py-2.5 font-mono-num text-xs text-[#F6465D]">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          {mode === 'register' ? (
            <>
              <div>
                <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                  USERNAME *
                </label>
                <input
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="alex_vault"
                  className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                  EMAIL ADDRESS *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                  FULL NAME
                </label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Display name"
                  className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                USERNAME OR E-MAIL *
              </label>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Username or email"
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
              PASSWORD *
            </label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rm-btn-primary w-full rounded py-3 font-mono-num text-xs font-bold tracking-wider uppercase"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Login' : 'Create Account'}
          </button>
        </form>

        <div className="mt-5 border-t border-white/10 pt-4 text-center font-mono-num text-xs text-[#848E9C]">
          {mode === 'login' ? (
            <>
              New to Russian Market?{' '}
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="text-[#FCD535] hover:underline"
              >
                Register here
              </button>
            </>
          ) : (
            <>
              Already registered?{' '}
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="text-[#FCD535] hover:underline"
              >
                Login here
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface AccountViewProps {
  user: RmUser;
  onUserUpdated: (user: RmUser) => void;
  onLogout: () => void;
  onNavigate: (page: RmPage) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  onUserUpdated,
  onLogout,
  onNavigate,
}) => {
  const [fullName, setFullName] = useState(user.fullName);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await rmApi.updateProfile({
        fullName,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setFeedback({ type: 'ok', text: 'Account profile saved.' });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#EAECEF]">
            <span className="font-mono-num text-[#FCD535]">// </span>My Account
          </h1>
          <p className="mt-1 font-mono-num text-xs text-[#848E9C]">
            @{user.username} · {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setUserToken(null);
            onLogout();
          }}
          className="inline-flex items-center gap-2 rounded border border-[#F6465D]/40 bg-[#111] px-4 py-2 font-mono-num text-xs font-bold text-[#F6465D] hover:border-[#F6465D]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded border border-[#FCD535]/18 bg-[#181A20] p-5">
          <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Wallet Balance</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#FCD535]">
            ₹{user.walletBalance.toLocaleString('en-IN')}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('wallet')}
            className="mt-2 font-mono-num text-xs text-[#FCD535] hover:underline"
          >
            Manage Wallet &rarr;
          </button>
        </div>
        <div className="rounded border border-[#FCD535]/18 bg-[#181A20] p-5">
          <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Seller Earnings</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#FCD535]">
            ₹{user.sellerEarnings.toLocaleString('en-IN')}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cashout')}
            className="mt-2 font-mono-num text-xs text-[#FCD535] hover:underline"
          >
            Request Cashout &rarr;
          </button>
        </div>
        <div className="rounded border border-[#FCD535]/18 bg-[#181A20] p-5">
          <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Member Since</div>
          <div className="mt-1 font-mono-num text-lg font-bold text-[#EAECEF]">
            {new Date(user.createdAt).toLocaleDateString()}
          </div>
          <span className="mt-2 inline-flex items-center gap-1 font-mono-num text-xs text-[#FCD535]">
            <UserCheck className="h-3.5 w-3.5" /> Verified Member
          </span>
        </div>
      </div>

      <form
        onSubmit={(e) => void saveProfile(e)}
        className="rounded-md border border-[#FCD535]/18 bg-[#181A20] p-6"
      >
        <h2 className="font-display text-xl font-bold text-[#EAECEF]">Account Settings</h2>
        {feedback && (
          <div
            className={`mt-4 rounded border px-4 py-3 font-mono-num text-xs ${
              feedback.type === 'ok'
                ? 'border-[#FCD535]/30 bg-[#FCD535]/10 text-[#0ECB81]'
                : 'border-[#F6465D]/35 bg-[#F6465D]/10 text-[#F6465D]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">FULL NAME</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
              EMAIL (LOCKED)
            </label>
            <input
              readOnly
              value={user.email}
              className="w-full rounded border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-[#848E9C]"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
              CURRENT PASSWORD (OPTIONAL)
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Required only to change password"
              className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
              NEW PASSWORD (OPTIONAL)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="rm-btn-primary mt-5 rounded px-6 py-2.5 font-mono-num text-xs font-bold uppercase"
        >
          {busy ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
};
