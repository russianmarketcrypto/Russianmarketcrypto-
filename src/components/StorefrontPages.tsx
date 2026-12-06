import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  KeyRound,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  Wallet,
} from 'lucide-react';
import { rmApi } from '../api/rmApi';
import type {
  CardCategory,
  RmOrder,
  RmPage,
  RmPublicCard,
  RmSellerSubmission,
  RmStoreInfo,
  RmUser,
} from '../types/rm';
import rmLogoImg from '../assets/images/russian_market_logo_1796588130552.jpg';
import { CardVisual } from './CardVisual';

const CATEGORIES: Array<'All' | CardCategory> = ['All', 'Gaming', 'Retail', 'Streaming', 'Prepaid', 'Cloud'];

interface HomeViewProps {
  cards: RmPublicCard[];
  storeInfo: RmStoreInfo | null;
  user: RmUser | null;
  onNavigate: (page: RmPage) => void;
  onBuyCard: (card: RmPublicCard) => Promise<void>;
  buyingCardId: string | null;
}

export const HomeView: React.FC<HomeViewProps> = ({
  cards,
  storeInfo,
  user,
  onNavigate,
  onBuyCard,
  buyingCardId,
}) => {
  const featured = cards.slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Hero */}
      <section className="rm-hero-surface relative overflow-hidden rounded-lg border border-[#FCD535]/25 p-7 sm:p-12">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-block border border-[#FCD535]/35 bg-[#181A20] px-3 py-1 font-mono-num text-[11px] font-bold tracking-[0.16em] text-[#FCD535] uppercase">
              Verified Gift Card &amp; Seller Network
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-[#EAECEF] sm:text-6xl sm:leading-[1.06]">
              Instant Digital Cards on <span className="text-[#FCD535]">Russian Market</span>
            </h1>
            <p className="mt-5 max-w-2xl font-mono-num text-sm leading-7 text-[#848E9C]">
              &gt; {storeInfo?.settings.announcement || 'Buy discounted gaming, streaming, cloud, and retail prepaid gift vouchers with instant code delivery or resell verified cards for UPI and USDT payouts.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('cards')}
                className="rm-btn-primary inline-flex items-center gap-2 rounded px-6 py-3 font-mono-num text-xs font-bold tracking-wider uppercase"
              >
                <span>Browse Digital Cards</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(user ? 'sell-cards' : 'register')}
                className="inline-flex items-center gap-2 rounded border border-[#FCD535]/35 bg-[#181A20] px-6 py-3 font-mono-num text-xs font-bold tracking-wider text-[#FCD535] uppercase transition hover:border-[#FCD535] hover:bg-[#1E2329]"
              >
                <span>{user ? 'Sell Your Cards' : 'Create Account'}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('wallet')}
                className="inline-flex items-center gap-2 rounded border border-[#FCD535]/30 bg-[#181A20] px-5 py-3 font-mono-num text-xs font-bold tracking-wider text-[#FCD535] uppercase transition hover:border-[#FCD535]"
              >
                <Wallet className="h-4 w-4" />
                <span>Fund Wallet</span>
              </button>
            </div>
          </div>

          <div className="hidden shrink-0 lg:flex lg:flex-col lg:items-center">
            <div className="relative flex h-56 w-56 items-center justify-center overflow-hidden rounded-2xl border border-[#FCD535]/40 bg-[#0B0E11] p-2 shadow-[0_0_40px_rgba(252,213,53,0.14)]">
              <img
                src={rmLogoImg}
                alt="Russian Market Official Emblem"
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-xl object-cover"
              />
            </div>
            <span className="mt-3 font-mono-num text-[10px] tracking-[0.2em] text-[#848E9C] uppercase">
              RM // VERIFIED VAULT
            </span>
          </div>
        </div>

        {/* Clean Key Stats Row */}
        <div className="mt-10 grid grid-cols-2 gap-4 border-t border-[#FCD535]/15 pt-7 sm:grid-cols-4">
          <div className="rounded border border-[#FCD535]/15 bg-[#181A20] p-4">
            <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Active Listings</div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#EAECEF]">
              {storeInfo?.stats.activeListings ?? cards.length}
            </div>
          </div>
          <div className="rounded border border-[#FCD535]/15 bg-[#181A20] p-4">
            <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Voucher Stock</div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#FCD535]">
              {storeInfo?.stats.totalVoucherStock ?? cards.reduce((a, b) => a + b.stockCount, 0)}
            </div>
          </div>
          <div className="rounded border border-[#FCD535]/15 bg-[#181A20] p-4">
            <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Orders Delivered</div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#EAECEF]">
              {storeInfo?.stats.ordersDelivered ?? 0}
            </div>
          </div>
          <div className="rounded border border-[#FCD535]/15 bg-[#181A20] p-4">
            <div className="font-mono-num text-[11px] text-[#848E9C] uppercase">Min Cashout</div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-[#FCD535]">
              ₹{storeInfo?.settings.minCashoutInr ?? 500}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Cards */}
      <section className="mt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-[#EAECEF]">
              <span className="font-mono-num text-[#FCD535]">// </span>Featured Digital Cards
            </h2>
            <p className="mt-1 text-sm text-[#848E9C]">
              Prepaid gaming, retail, streaming, and cloud vouchers with instant delivery.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('cards')}
            className="font-mono-num text-xs font-bold tracking-wider text-[#FCD535] uppercase hover:underline"
          >
            View All Listings &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((card) => (
            <CatalogCardItem
              key={card.id}
              card={card}
              onBuy={onBuyCard}
              buying={buyingCardId === card.id}
            />
          ))}
        </div>
      </section>

      {/* 3-Step Summary */}
      <section className="mt-14 rounded-lg border border-[#FCD535]/15 bg-[#181A20] p-7 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#EAECEF]">
              Buy or Resell in Minutes
            </h2>
            <p className="mt-1 text-sm text-[#848E9C]">
              Zero waiting — wallet credits, instant digital code delivery, and seller UPI/USDT payouts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('how-to-use')}
            className="rounded border border-[#FCD535]/30 px-4 py-2 font-mono-num text-xs font-bold text-[#FCD535] hover:bg-[#1E2329]"
          >
            Read Full Guide
          </button>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded border border-[#FCD535]/12 bg-[#0B0E11] p-5">
            <div className="font-mono-num text-xs font-bold text-[#FCD535]">01 // TOP UP WALLET</div>
            <h3 className="mt-2 font-display text-lg font-bold text-[#EAECEF]">UPI or USDT TRC20</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#848E9C]">
              Add funds via UPI or USDT TRC20 in the Wallet tab and track approval in your live ledger.
            </p>
          </div>
          <div className="rounded border border-[#FCD535]/12 bg-[#0B0E11] p-5">
            <div className="font-mono-num text-xs font-bold text-[#FCD535]">02 // INSTANT DELIVERY</div>
            <h3 className="mt-2 font-display text-lg font-bold text-[#EAECEF]">Download in My Cards</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#848E9C]">
              Purchasing immediately assigns a unique voucher PIN to your My Cards vault ready to copy or export.
            </p>
          </div>
          <div className="rounded border border-[#FCD535]/12 bg-[#0B0E11] p-5">
            <div className="font-mono-num text-xs font-bold text-[#FCD535]">03 // SELLER PAYOUTS</div>
            <h3 className="mt-2 font-display text-lg font-bold text-[#EAECEF]">Sell &amp; Cashout</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#848E9C]">
              Submit unused digital vouchers for admin verification, list on Seller Marketplace, and withdraw earnings.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

interface CatalogCardItemProps {
  card: RmPublicCard;
  onBuy: (card: RmPublicCard) => Promise<void>;
  buying: boolean;
}

const CatalogCardItem: React.FC<CatalogCardItemProps> = ({ card, onBuy, buying }) => {
  const discountPct =
    card.faceValueInr > card.priceInr
      ? Math.round(((card.faceValueInr - card.priceInr) / card.faceValueInr) * 100)
      : 0;

  return (
    <article className="flex flex-col overflow-hidden rounded-md border border-[#FCD535]/18 bg-[#181A20] transition duration-200 hover:-translate-y-1 hover:border-[#FCD535]/45 hover:shadow-[0_0_24px_rgba(0,255,115,0.1)]">
      <CardVisual
        brand={card.brand}
        category={card.category}
        faceValueInr={card.faceValueInr}
        region={card.region}
        sellerType={card.sellerType}
      />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-bold leading-snug text-[#EAECEF]">{card.title}</h3>
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#848E9C]">{card.description}</p>

        <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-4">
          <div>
            <span className="font-mono-num text-2xl font-extrabold text-[#EAECEF]">
              ₹{card.priceInr.toLocaleString('en-IN')}
            </span>
            {discountPct > 0 && (
              <span className="ml-2 font-mono-num text-xs text-[#FCD535]">-{discountPct}%</span>
            )}
          </div>
          <span
            className={`font-mono-num text-xs font-semibold ${
              card.stockCount > 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'
            }`}
          >
            {card.stockCount > 0 ? `${card.stockCount} in stock` : 'Sold out'}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-[#848E9C]">
          <span>Seller: {card.sellerName}</span>
          <span>Instant Code</span>
        </div>

        <button
          type="button"
          disabled={card.stockCount === 0 || buying}
          onClick={() => void onBuy(card)}
          className="rm-btn-primary mt-4 flex w-full items-center justify-center gap-2 rounded px-4 py-2.5 font-mono-num text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          <span>{buying ? 'Processing...' : card.stockCount > 0 ? 'Purchase Card' : 'Out of Stock'}</span>
        </button>
      </div>
    </article>
  );
};

interface CardsCatalogViewProps {
  cards: RmPublicCard[];
  sellerOnly?: boolean;
  onBuyCard: (card: RmPublicCard) => Promise<void>;
  buyingCardId: string | null;
}

export const CardsCatalogView: React.FC<CardsCatalogViewProps> = ({
  cards,
  sellerOnly = false,
  onBuyCard,
  buyingCardId,
}) => {
  const [category, setCategory] = useState<'All' | CardCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards
      .filter((c) => (sellerOnly ? c.sellerType === 'Verified Seller' : true))
      .filter((c) => (category === 'All' ? true : c.category === category))
      .filter((c) =>
        q
          ? c.title.toLowerCase().includes(q) ||
            c.brand.toLowerCase().includes(q) ||
            c.region.toLowerCase().includes(q) ||
            c.sellerName.toLowerCase().includes(q)
          : true
      );
  }, [cards, sellerOnly, category, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl font-extrabold text-[#EAECEF] sm:text-4xl">
          <span className="font-mono-num text-[#FCD535]">// </span>
          {sellerOnly ? 'Seller Marketplace' : 'Digital Gift Cards'}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl font-mono-num text-xs leading-relaxed text-[#848E9C]">
          {sellerOnly
            ? 'Verified peer-submitted digital gift cards reviewed by Russian Market admins before listing.'
            : 'Browse gaming, retail, streaming, and cloud vouchers with instant delivery to My Cards.'}
        </p>
      </div>

      {/* Filters */}
      <div className="mb-8 flex flex-col gap-4 rounded-md border border-[#FCD535]/15 bg-[#181A20] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded border px-3 py-1.5 font-mono-num text-xs font-semibold transition ${
                category === cat
                  ? 'border-[#FCD535] bg-[#FCD535] text-[#0B0E11]'
                  : 'border-[#FCD535]/20 bg-[#0B0E11] text-[#B7BDC6] hover:border-[#FCD535]/50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#848E9C]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, title, region..."
            className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] py-2 pl-9 pr-3 text-sm text-[#EAECEF] placeholder-[#848E9C] focus:border-[#FCD535] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-[#FCD535]/15 bg-[#181A20] p-12 text-center">
          <Store className="mx-auto h-10 w-10 text-[#848E9C]" />
          <p className="mt-3 font-mono-num text-sm text-[#B7BDC6]">
            No matching gift cards found for your current filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((card) => (
            <CatalogCardItem
              key={card.id}
              card={card}
              onBuy={onBuyCard}
              buying={buyingCardId === card.id}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const HowToUseView: React.FC<{ onNavigate: (p: RmPage) => void }> = ({ onNavigate }) => {
  const steps = [
    {
      num: '01',
      title: 'Register Your Account',
      desc: 'Create a Russian Market buyer & seller account in seconds using a username, email, and strong password.',
    },
    {
      num: '02',
      title: 'Top Up Wallet via UPI or USDT',
      desc: 'Navigate to Wallet -> Topup. Send funds to the verified UPI ID or USDT TRC20 address and submit your UTR / TxHash reference for fast admin approval.',
    },
    {
      num: '03',
      title: 'Purchase Gift Card Instantly',
      desc: 'Choose any digital gift card in Cards or Seller Market. Wallet funds deduct atomically and a unique PIN is assigned to your order.',
    },
    {
      num: '04',
      title: 'Copy or Download in My Cards',
      desc: 'Open My Cards anytime to view purchased gift voucher codes, copy them with one click, or download a .txt voucher receipt.',
    },
    {
      num: '05',
      title: 'Resell & Cashout Earnings',
      desc: 'Submit verified unused vouchers via Sell Your Cards. Once approved and sold, request a payout via UPI or USDT on the Cashout page.',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="mb-10 text-center">
        <span className="inline-block border border-[#FCD535]/30 bg-[#181A20] px-3 py-1 font-mono-num text-[11px] font-bold tracking-widest text-[#FCD535] uppercase">
          Operational Guide
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-[#EAECEF] sm:text-5xl">
          How Russian Market Works
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-[#848E9C]">
          End-to-end guide for instant gift card purchases, wallet top-ups, and verified seller cashouts.
        </p>
      </div>

      <div className="space-y-4">
        {steps.map((s) => (
          <div
            key={s.num}
            className="flex flex-col gap-4 rounded-md border border-[#FCD535]/18 bg-[#181A20] p-6 sm:flex-row sm:items-center"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-[#FCD535]/35 bg-[#0B0E11] font-mono-num text-lg font-bold text-[#FCD535]">
              {s.num}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#EAECEF]">{s.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#848E9C]">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('cards')}
          className="rm-btn-primary rounded px-6 py-3 font-mono-num text-xs font-bold uppercase"
        >
          Explore Gift Cards
        </button>
        <button
          type="button"
          onClick={() => onNavigate('wallet')}
          className="rounded border border-[#FCD535]/35 bg-[#181A20] px-6 py-3 font-mono-num text-xs font-bold text-[#FCD535] uppercase"
        >
          Open Wallet
        </button>
      </div>
    </div>
  );
};

interface MyCardsViewProps {
  orders: RmOrder[];
  user: RmUser | null;
  onNavigate: (page: RmPage) => void;
}

export const MyCardsView: React.FC<MyCardsViewProps> = ({ orders, user, onNavigate }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!user) {
    return (
      <AuthRequiredNotice
        title="Sign in to view your delivered cards"
        description="Your purchased gift card codes and downloadable receipts live in your private My Cards vault."
        onNavigate={onNavigate}
      />
    );
  }

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const downloadOrderTxt = (order: RmOrder) => {
    const content = [
      'RUSSIAN MARKET — DIGITAL VOUCHER RECEIPT',
      '========================================',
      `Order ID: ${order.id}`,
      `Card: ${order.cardTitle}`,
      `Brand / Category: ${order.brand} (${order.category})`,
      `Region: ${order.region}`,
      `Face Value: ₹${order.faceValueInr}`,
      `Paid: ₹${order.pricePaidInr}`,
      `Purchased At: ${new Date(order.createdAt).toLocaleString()}`,
      '----------------------------------------',
      `VOUCHER PIN / CODE: ${order.issuedCode}`,
      '========================================',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.id}-${order.brand.toLowerCase().replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#EAECEF]">
            <span className="font-mono-num text-[#FCD535]">// </span>My Cards Vault
          </h1>
          <p className="mt-1 text-sm text-[#848E9C]">
            Instant access to every digital gift voucher PIN purchased on Russian Market.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('cards')}
          className="rm-btn-primary rounded px-4 py-2 font-mono-num text-xs font-bold uppercase"
        >
          Buy Another Card
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-md border border-[#FCD535]/18 bg-[#181A20] p-12 text-center">
          <KeyRound className="mx-auto h-10 w-10 text-[#848E9C]" />
          <h2 className="mt-3 font-display text-xl font-bold text-[#EAECEF]">No Purchased Cards Yet</h2>
          <p className="mt-1 text-sm text-[#848E9C]">
            Fund your wallet and purchase a card from the catalog to receive instant codes here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-md border border-[#FCD535]/22 bg-[#181A20] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono-num text-[11px] text-[#FCD535]">
                    {order.id} · {order.region}
                  </span>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#EAECEF]">
                    {order.cardTitle}
                  </h2>
                </div>
                <span className="rounded bg-[#FCD535]/12 px-2.5 py-1 font-mono-num text-[10px] font-bold text-[#FCD535] uppercase">
                  {order.status}
                </span>
              </div>

              <div className="mt-4 rounded border border-[#FCD535]/30 bg-[#0B0E11] p-3.5">
                <div className="font-mono-num text-[10px] tracking-wider text-[#848E9C] uppercase">
                  Voucher Code / PIN
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="font-mono-num text-sm font-bold tracking-wider text-[#FCD535] break-all">
                    {order.issuedCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyCode(order.id, order.issuedCode)}
                    className="shrink-0 rounded border border-[#FCD535]/30 bg-[#1E2329] px-2.5 py-1.5 font-mono-num text-[11px] font-bold text-[#FCD535] hover:bg-[#FCD535] hover:text-[#0B0E11]"
                  >
                    {copiedId === order.id ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="h-3.5 w-3.5" /> Copied
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-[#848E9C]">
                <span className="font-mono-num">
                  Paid ₹{order.pricePaidInr.toLocaleString('en-IN')} · {new Date(order.createdAt).toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => downloadOrderTxt(order)}
                  className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-[#FCD535] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .txt</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface SellCardsViewProps {
  user: RmUser | null;
  submissions: RmSellerSubmission[];
  onSubmitted: () => Promise<void>;
  onNavigate: (page: RmPage) => void;
}

export const SellCardsView: React.FC<SellCardsViewProps> = ({
  user,
  submissions,
  onSubmitted,
  onNavigate,
}) => {
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<CardCategory>('Gaming');
  const [region, setRegion] = useState('Global');
  const [faceValueInr, setFaceValueInr] = useState('');
  const [askingPriceInr, setAskingPriceInr] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!user) {
    return (
      <AuthRequiredNotice
        title="Sign in to sell gift cards"
        description="Verified members can submit unused prepaid gift cards, list them on Seller Marketplace after approval, and cash out earnings."
        onNavigate={onNavigate}
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      await rmApi.submitSellerCard({
        title,
        brand,
        category,
        region,
        faceValueInr: Number(faceValueInr),
        askingPriceInr: Number(askingPriceInr),
        voucherCode,
        notes,
      });
      setTitle('');
      setBrand('');
      setFaceValueInr('');
      setAskingPriceInr('');
      setVoucherCode('');
      setNotes('');
      setFeedback({
        type: 'ok',
        text: 'Voucher submitted! Admin review will verify and publish it onto Seller Marketplace.',
      });
      await onSubmitted();
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-extrabold text-[#EAECEF]">
          <span className="font-mono-num text-[#FCD535]">// </span>Sell Your Digital Cards
        </h1>
        <p className="mt-1 text-sm text-[#848E9C]">
          Submit unused digital gift vouchers for verification. Once sold, earnings credit to your Cashout balance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-md border border-[#FCD535]/18 bg-[#181A20] p-6 lg:col-span-6"
        >
          <h2 className="font-display text-xl font-bold text-[#EAECEF]">Submit Voucher Listing</h2>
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
            <div className="sm:col-span-2">
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                CARD TITLE *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Steam Global Gift Card ₹2,000"
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">BRAND *</label>
              <input
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Steam, Amazon, PSN..."
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">CATEGORY *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CardCategory)}
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                FACE VALUE (₹) *
              </label>
              <input
                required
                type="number"
                min={50}
                value={faceValueInr}
                onChange={(e) => setFaceValueInr(e.target.value)}
                placeholder="2000"
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                ASKING PRICE (₹) *
              </label>
              <input
                required
                type="number"
                min={50}
                value={askingPriceInr}
                onChange={(e) => setAskingPriceInr(e.target.value)}
                placeholder="1750"
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">REGION *</label>
              <input
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="India / Global"
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                VOUCHER PIN / CODE *
              </label>
              <input
                required
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 font-mono-num text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block font-mono-num text-[11px] text-[#EAECEF]">
                DESCRIPTION / REDEMPTION NOTES
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional redemption rules or expiry details..."
                className="w-full rounded border border-[#FCD535]/20 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white focus:border-[#FCD535] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rm-btn-primary mt-5 flex w-full items-center justify-center gap-2 rounded px-5 py-3 font-mono-num text-xs font-bold uppercase"
          >
            <Send className="h-4 w-4" />
            <span>{busy ? 'Submitting...' : 'Submit Card for Review'}</span>
          </button>
        </form>

        <div className="rounded-md border border-[#FCD535]/18 bg-[#181A20] p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#EAECEF]">Your Seller Submissions</h2>
            <span className="font-mono-num text-xs text-[#FCD535]">
              Earnings: ₹{user.sellerEarnings.toLocaleString('en-IN')}
            </span>
          </div>

          {submissions.length === 0 ? (
            <div className="mt-8 rounded border border-white/10 bg-[#0B0E11] p-8 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-[#848E9C]" />
              <p className="mt-3 text-sm text-[#848E9C]">
                No seller submissions yet. Submit your first verified voucher on the left.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded border border-[#FCD535]/15 bg-[#0B0E11] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num text-[11px] text-[#848E9C]">
                        {sub.id} · {sub.brand}
                      </div>
                      <h3 className="font-display text-base font-bold text-[#EAECEF]">{sub.title}</h3>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                        sub.status === 'Approved' || sub.status === 'Sold'
                          ? 'bg-[#FCD535]/15 text-[#FCD535]'
                          : sub.status === 'Rejected'
                            ? 'bg-[#F6465D]/15 text-[#F6465D]'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {sub.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 font-mono-num text-xs text-[#B7BDC6]">
                    <span>Face: ₹{sub.faceValueInr.toLocaleString('en-IN')}</span>
                    <span>Asking: ₹{sub.askingPriceInr.toLocaleString('en-IN')}</span>
                    <span>Region: {sub.region}</span>
                  </div>
                  {sub.adminNote && (
                    <p className="mt-2 text-xs text-[#848E9C]">Admin note: {sub.adminNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AuthRequiredNotice: React.FC<{
  title: string;
  description: string;
  onNavigate: (page: RmPage) => void;
}> = ({ title, description, onNavigate }) => (
  <div className="mx-auto max-w-xl px-4 py-16 text-center">
    <div className="rounded-lg border border-[#FCD535]/25 bg-[#181A20] p-8">
      <h1 className="font-display text-2xl font-extrabold text-[#EAECEF]">{title}</h1>
      <p className="mt-2 text-sm text-[#848E9C]">{description}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="rm-btn-primary rounded px-5 py-2.5 font-mono-num text-xs font-bold uppercase"
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="rounded border border-[#FCD535]/35 bg-[#0B0E11] px-5 py-2.5 font-mono-num text-xs font-bold text-[#FCD535] uppercase"
        >
          Register
        </button>
      </div>
    </div>
  </div>
);
