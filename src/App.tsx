import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  Bell,
  Clock,
  Grid2x2,
  Home,
  Loader2,
  Moon,
  Plus,
  Sun,
  UserCircle2,
} from 'lucide-react';
import { AccountAndSupportView } from './components/AccountAndSupportView';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FundWalletModal } from './components/FundWalletModal';
import { HistoryView } from './components/HistoryView';
import { HomeDashboard } from './components/HomeDashboard';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { ReceiptModal } from './components/ReceiptModal';
import { ServicesView } from './components/ServicesView';
import type { ServiceTab } from './components/ServicesView';
import { auth } from './lib/firebase';
import { ensureUserBootstrap, subscribeUserData } from './lib/firestoreService';
import type {
  NotificationItem,
  ReferralRecord,
  TransactionRecord,
  UserAccount,
  UserPrivateProfile,
  WalletSummary,
} from './types';

type NavTab = 'home' | 'services' | 'history' | 'account';

function MusasubApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signupMeta, setSignupMeta] = useState<{ fullName: string; phone: string; referredBy?: string } | undefined>();
  const [bootstrapping, setBootstrapping] = useState(false);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserPrivateProfile | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [activeService, setActiveService] = useState<ServiceTab>('data');
  const [fundModalOpen, setFundModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<TransactionRecord | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('musasub_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('musasub_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isVerifiedUser = Boolean(user && user.emailVerified);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setAccount(null);
      setProfile(null);
      setWallet(null);
      setTransactions([]);
      setNotifications([]);
      setReferrals([]);
      return;
    }

    let cancelled = false;
    let unsubData: (() => void) | undefined;

    (async () => {
      setBootstrapping(true);
      try {
        await ensureUserBootstrap(user, signupMeta);
        if (cancelled) return;
        unsubData = subscribeUserData(user.uid, {
          onAccount: setAccount,
          onProfile: setProfile,
          onWallet: setWallet,
          onTransactions: setTransactions,
          onNotifications: setNotifications,
          onReferrals: setReferrals,
        });
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();

    return () => {
      cancelled = true;
      if (unsubData) unsubData();
    };
  }, [authReady, user, isVerifiedUser]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070B14]">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <AuthScreen
        unverifiedUser={user && !user.emailVerified ? user : null}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((prev) => !prev)}
        onSignupMetadata={setSignupMeta}
        onRefreshVerification={async () => {
          if (!auth.currentUser) return;
          await auth.currentUser.reload();
          setUser({ ...auth.currentUser } as User);
        }}
      />
    );
  }

  if (bootstrapping || !account || !profile || !wallet) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-[#070B14]">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Securing your Musasub Data wallet...
        </p>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'services', label: 'Services', icon: Grid2x2 },
    { id: 'history', label: 'History', icon: Clock },
    { id: 'account', label: 'Account', icon: UserCircle2 },
  ];

  const handleLaunchService = (svc: ServiceTab) => {
    setActiveService(svc);
    setActiveTab('services');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-6 justify-between no-print">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-extrabold text-base">
              M
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Musasub Data
            </span>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{profile.fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{profile.email}</div>
          <button
            type="button"
            onClick={() => setFundModalOpen(true)}
            className="mt-2 w-full min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Fund Wallet
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Top Bar (<= 56px) */}
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-extrabold text-sm">
              M
            </div>
            <span className="text-base font-bold text-slate-900 dark:text-white whitespace-nowrap">
              Musasub Data
            </span>
          </div>

          <div className="hidden lg:block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Welcome back, {account.displayName}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label="Toggle Light or Dark mode"
              className="min-w-[42px] min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
              className="relative min-w-[42px] min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
          {activeTab === 'home' && (
            <HomeDashboard
              account={account}
              profile={profile}
              wallet={wallet}
              transactions={transactions}
              onFundWallet={() => setFundModalOpen(true)}
              onLaunchService={handleLaunchService}
              onViewHistory={() => setActiveTab('history')}
              onSelectTransaction={setSelectedReceipt}
            />
          )}

          {activeTab === 'services' && (
            <ServicesView
              activeService={activeService}
              onSelectService={setActiveService}
              uid={user.uid}
              profile={profile}
              wallet={wallet}
              onOpenFundWallet={() => setFundModalOpen(true)}
              onPurchaseSuccess={(tx) => setSelectedReceipt(tx)}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              transactions={transactions}
              loading={false}
              onSelectTransaction={setSelectedReceipt}
            />
          )}

          {activeTab === 'account' && (
            <AccountAndSupportView
              uid={user.uid}
              account={account}
              profile={profile}
              wallet={wallet}
              referrals={referrals}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid grid-cols-4 items-center no-print">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <FundWalletModal
        open={fundModalOpen}
        uid={user.uid}
        profile={profile}
        onClose={() => setFundModalOpen(false)}
        onFunded={(tx) => setSelectedReceipt(tx)}
      />

      <ReceiptModal
        transaction={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />

      <NotificationsDrawer
        open={notifOpen}
        uid={user.uid}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MusasubApp />
    </ErrorBoundary>
  );
}
