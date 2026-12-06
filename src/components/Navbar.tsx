import React, { useState } from 'react';
import { Menu, User as UserIcon, Wallet, X } from 'lucide-react';
import rmLogoImg from '../assets/images/russian_market_logo_1796588130552.jpg';
import type { RmPage, RmUser } from '../types/rm';

interface NavbarProps {
  currentPage: RmPage;
  onNavigate: (page: RmPage) => void;
  user: RmUser | null;
}

const PRIMARY_NAV: Array<{ page: RmPage; label: string }> = [
  { page: 'home', label: 'Home' },
  { page: 'cards', label: 'Cards' },
  { page: 'seller-marketplace', label: 'Seller Market' },
  { page: 'sell-cards', label: 'Sell Cards' },
  { page: 'wallet', label: 'Wallet' },
  { page: 'my-cards', label: 'My Cards' },
  { page: 'how-to-use', label: 'How to Use' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onNavigate,
  user,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (page: RmPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#FCD535]/15 bg-[#0B0E11]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => go('home')}
          className="flex shrink-0 items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#FCD535]/50 bg-[#0B0E11] shadow-[0_0_16px_rgba(252,213,53,0.18)]">
            <img
              src={rmLogoImg}
              alt="Russian Market Logo"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-extrabold tracking-tight text-[#EAECEF]">
              RUSSIAN <span className="text-[#FCD535]">MARKET</span>
            </span>
            <span className="font-mono-num text-[10px] tracking-[0.16em] text-[#848E9C] uppercase">
              Digital Card Network
            </span>
          </span>
        </button>

        {/* Center: Primary Navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {PRIMARY_NAV.map((item) => {
            const active = currentPage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => go(item.page)}
                className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-[#FCD535]/12 text-[#FCD535] border border-[#FCD535]/30'
                    : 'text-[#B7BDC6] border border-transparent hover:bg-[#1E2329] hover:text-[#EAECEF]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Wallet / Account / Admin Actions */}
        <div className="hidden items-center gap-2 lg:flex shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => go('wallet')}
                className="flex items-center gap-1.5 whitespace-nowrap rounded border border-[#FCD535]/25 bg-[#181A20] px-3 py-1.5 text-xs font-semibold text-[#FCD535] transition hover:border-[#FCD535]/55"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span className="font-mono-num">₹{user.walletBalance.toLocaleString('en-IN')}</span>
              </button>
              <button
                type="button"
                onClick={() => go('cashout')}
                className={`whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold transition ${
                  currentPage === 'cashout'
                    ? 'border-[#FCD535] bg-[#FCD535]/15 text-[#FCD535]'
                    : 'border-[#FCD535]/25 bg-[#181A20] text-[#EAECEF] hover:border-[#FCD535]/50'
                }`}
              >
                Cashout
              </button>
              <button
                type="button"
                onClick={() => go('account')}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold transition ${
                  currentPage === 'account'
                    ? 'border-[#FCD535] bg-[#FCD535]/15 text-[#FCD535]'
                    : 'border-[#FCD535]/25 bg-[#181A20] text-[#EAECEF] hover:border-[#FCD535]/50'
                }`}
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>@{user.username}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go('login')}
                className={`whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold transition ${
                  currentPage === 'login'
                    ? 'border-[#FCD535] bg-[#FCD535]/15 text-[#FCD535]'
                    : 'border-[#FCD535]/25 bg-[#181A20] text-[#EAECEF] hover:border-[#FCD535]/50'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => go('register')}
                className="rm-btn-primary whitespace-nowrap rounded px-3.5 py-1.5 text-xs font-bold"
              >
                Register
              </button>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-2 lg:hidden">
          {user && (
            <button
              type="button"
              onClick={() => go('wallet')}
              className="flex items-center gap-1 rounded border border-[#FCD535]/30 bg-[#181A20] px-2.5 py-1 text-xs font-semibold text-[#FCD535]"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span className="font-mono-num">₹{user.walletBalance.toLocaleString('en-IN')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded border border-[#FCD535]/30 bg-[#181A20] text-[#FCD535]"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#FCD535]/15 bg-[#181A20] px-4 py-4 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {PRIMARY_NAV.map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => go(item.page)}
                className={`rounded border px-3 py-2 text-left text-sm font-medium ${
                  currentPage === item.page
                    ? 'border-[#FCD535] bg-[#FCD535]/12 text-[#FCD535]'
                    : 'border-[#FCD535]/12 bg-[#0B0E11] text-[#EAECEF]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => go('cashout')}
              className={`rounded border px-3 py-2 text-left text-sm font-medium ${
                currentPage === 'cashout'
                  ? 'border-[#FCD535] bg-[#FCD535]/12 text-[#FCD535]'
                  : 'border-[#FCD535]/12 bg-[#0B0E11] text-[#EAECEF]'
              }`}
            >
              Cashout
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => go('account')}
                className="rounded border border-[#FCD535]/25 bg-[#0B0E11] px-3 py-2 text-left text-sm font-medium text-[#FCD535]"
              >
                My Account (@{user.username})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => go('login')}
                  className="rounded border border-[#FCD535]/25 bg-[#0B0E11] px-3 py-2 text-left text-sm font-medium text-[#EAECEF]"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => go('register')}
                  className="rounded border border-[#FCD535] bg-[#FCD535] px-3 py-2 text-left text-sm font-bold text-[#0B0E11]"
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
