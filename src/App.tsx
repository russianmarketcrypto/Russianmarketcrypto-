import React, { useCallback, useEffect, useState } from 'react';
import { getUserToken, rmApi, setUserToken } from './api/rmApi';
import { AdminPanelPage } from './components/AdminPanelPage';
import { AssistantWidget } from './components/AssistantWidget';
import { AccountView, AuthView } from './components/AuthAccountPages';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import rmLogoImg from './assets/images/russian_market_logo_1796588130552.jpg';
import {
  CardsCatalogView,
  HomeView,
  HowToUseView,
  MyCardsView,
  SellCardsView,
} from './components/StorefrontPages';
import { CashoutView, WalletView } from './components/WalletCashoutPages';
import type {
  RmCashout,
  RmOrder,
  RmPage,
  RmPublicCard,
  RmSellerSubmission,
  RmSettings,
  RmStoreInfo,
  RmUser,
  RmWalletTxn,
} from './types/rm';

function isAdminHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash.toLowerCase().startsWith('#admin');
}

export default function App() {
  const [page, setPage] = useState<RmPage>(() => (isAdminHash() ? 'admin' : 'home'));
  const [user, setUser] = useState<RmUser | null>(null);

  const [storeInfo, setStoreInfo] = useState<RmStoreInfo | null>(null);
  const [cards, setCards] = useState<RmPublicCard[]>([]);

  // Authenticated user data
  const [walletTxns, setWalletTxns] = useState<RmWalletTxn[]>([]);
  const [totalCredited, setTotalCredited] = useState(0);
  const [totalDebited, setTotalDebited] = useState(0);
  const [walletSettings, setWalletSettings] = useState<RmSettings | null>(null);
  const [orders, setOrders] = useState<RmOrder[]>([]);
  const [cashouts, setCashouts] = useState<RmCashout[]>([]);
  const [submissions, setSubmissions] = useState<RmSellerSubmission[]>([]);

  const [buyingCardId, setBuyingCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const refreshPublicStore = useCallback(async () => {
    try {
      const [info, catalog] = await Promise.all([rmApi.getStoreInfo(), rmApi.getCards()]);
      setStoreInfo(info);
      setCards(catalog.cards);
    } catch {
      // Ignore transient startup fetch issues
    }
  }, []);

  const refreshUserPortal = useCallback(async () => {
    if (!getUserToken()) return;
    try {
      const [meRes, walletRes, ordersRes, cashoutsRes, subsRes] = await Promise.all([
        rmApi.getMe(),
        rmApi.getWallet(),
        rmApi.getMyOrders(),
        rmApi.getCashouts(),
        rmApi.getSellerSubmissions(),
      ]);
      setUser(meRes.user);
      setWalletTxns(walletRes.transactions);
      setTotalCredited(walletRes.totalCredited);
      setTotalDebited(walletRes.totalDebited);
      setWalletSettings(walletRes.settings);
      setOrders(ordersRes.orders);
      setCashouts(cashoutsRes.cashouts);
      setSubmissions(subsRes.submissions);
    } catch {
      setUserToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void refreshPublicStore();
  }, [refreshPublicStore]);

  useEffect(() => {
    const onHashChange = () => {
      if (isAdminHash()) {
        setPage('admin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setPage((prev) => (prev === 'admin' ? 'home' : prev));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleAuthSuccess = async (token: string, loggedUser: RmUser) => {
    setUserToken(token);
    setUser(loggedUser);
    await refreshUserPortal();
    setPage('wallet');
    showToast('ok', `Signed in as @${loggedUser.username}`);
  };

  const handleBuyCard = async (card: RmPublicCard) => {
    if (!user) {
      showToast('err', 'Please login or register first to purchase gift cards.');
      setPage('login');
      return;
    }
    setBuyingCardId(card.id);
    try {
      const res = await rmApi.buyCard(card.id);
      setUser(res.user);
      await Promise.all([refreshPublicStore(), refreshUserPortal()]);
      showToast('ok', `Purchased ${card.title}! Voucher PIN delivered to My Cards.`);
      setPage('my-cards');
    } catch (err) {
      showToast('err', (err as Error).message);
    } finally {
      setBuyingCardId(null);
    }
  };

  const navigate = (nextPage: RmPage) => {
    if (nextPage === 'admin') {
      if (!isAdminHash()) {
        window.location.hash = '#admin';
      }
    } else if (isAdminHash()) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="rm-grid-backdrop flex min-h-screen flex-col bg-[#0B0E11] text-[#EAECEF]">
      <Navbar
        currentPage={page}
        onNavigate={navigate}
        user={user}
      />

      {toast && (
        <div className="fixed right-5 top-20 z-50 max-w-sm">
          <div
            className={`rounded-lg border px-4 py-3 font-mono-num text-xs shadow-xl backdrop-blur-md ${
              toast.type === 'ok'
                ? 'border-[#FCD535]/45 bg-[#181A20]/95 text-[#0ECB81]'
                : 'border-[#F6465D]/45 bg-[#2A1216]/95 text-[#F6465D]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="flex-1">
        {page === 'home' && (
          <HomeView
            cards={cards}
            storeInfo={storeInfo}
            user={user}
            onNavigate={navigate}
            onBuyCard={handleBuyCard}
            buyingCardId={buyingCardId}
          />
        )}

        {page === 'cards' && (
          <CardsCatalogView
            cards={cards}
            onBuyCard={handleBuyCard}
            buyingCardId={buyingCardId}
          />
        )}

        {page === 'seller-marketplace' && (
          <CardsCatalogView
            cards={cards}
            sellerOnly
            onBuyCard={handleBuyCard}
            buyingCardId={buyingCardId}
          />
        )}

        {page === 'how-to-use' && <HowToUseView onNavigate={navigate} />}

        {page === 'my-cards' && (
          <MyCardsView orders={orders} user={user} onNavigate={navigate} />
        )}

        {page === 'sell-cards' && (
          <SellCardsView
            user={user}
            submissions={submissions}
            onSubmitted={refreshUserPortal}
            onNavigate={navigate}
          />
        )}

        {page === 'wallet' && (
          <WalletView
            user={user}
            transactions={walletTxns}
            totalCredited={totalCredited}
            totalDebited={totalDebited}
            settings={walletSettings || storeInfo?.settings || null}
            onRefresh={refreshUserPortal}
            onNavigate={navigate}
          />
        )}

        {page === 'cashout' && (
          <CashoutView
            user={user}
            cashouts={cashouts}
            minCashoutInr={storeInfo?.settings.minCashoutInr ?? 500}
            onRefresh={async () => {
              await refreshUserPortal();
            }}
            onNavigate={navigate}
          />
        )}

        {(page === 'login' || page === 'register') && (
          <AuthView
            mode={page}
            onSuccess={handleAuthSuccess}
            onNavigate={navigate}
          />
        )}

        {page === 'account' &&
          (user ? (
            <AccountView
              user={user}
              onUserUpdated={(updated) => setUser(updated)}
              onLogout={() => {
                setUser(null);
                setOrders([]);
                setWalletTxns([]);
                setCashouts([]);
                setSubmissions([]);
                setPage('home');
              }}
              onNavigate={navigate}
            />
          ) : (
            <AuthView
              mode="login"
              onSuccess={handleAuthSuccess}
              onNavigate={navigate}
            />
          ))}

        {page === 'admin' && (
          <ErrorBoundary>
            <AdminPanelPage
              onStoreChanged={async () => {
                await refreshPublicStore();
                await refreshUserPortal();
              }}
              onAdminSessionChange={() => {}}
            />
          </ErrorBoundary>
        )}
      </main>

      <footer className="border-t border-[#FCD535]/15 bg-[#0B0E11] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#848E9C] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5 font-mono-num">
            <img
              src={rmLogoImg}
              alt="Russian Market"
              referrerPolicy="no-referrer"
              className="h-6 w-6 rounded border border-[#FCD535]/40 object-cover"
            />
            <span>RUSSIAN MARKET // Digital Gift Card &amp; Seller Network</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono-num">
            <button type="button" onClick={() => navigate('cards')} className="hover:text-[#FCD535]">
              Cards
            </button>
            <button type="button" onClick={() => navigate('how-to-use')} className="hover:text-[#FCD535]">
              How to Use
            </button>
            <button type="button" onClick={() => navigate('seller-marketplace')} className="hover:text-[#FCD535]">
              Seller Market
            </button>
          </div>
        </div>
      </footer>

      <AssistantWidget />
    </div>
  );
}
