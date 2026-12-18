import React, { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Gift,
  GraduationCap,
  MessageSquare,
  PhoneCall,
  Plus,
  Tv,
  Wifi,
  Zap,
} from 'lucide-react';
import { DATA_PLANS, formatNaira } from '../data/catalog';
import type { TransactionRecord, UserAccount, UserPrivateProfile, WalletSummary } from '../types';
import { NetworkBadge } from './NetworkBadge';
import type { ServiceTab } from './ServicesView';

interface HomeDashboardProps {
  account: UserAccount;
  profile: UserPrivateProfile;
  wallet: WalletSummary;
  transactions: TransactionRecord[];
  onFundWallet: () => void;
  onLaunchService: (service: ServiceTab) => void;
  onViewHistory: () => void;
  onSelectTransaction: (tx: TransactionRecord) => void;
}

const QUICK_SERVICES: {
  id: ServiceTab;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}[] = [
  { id: 'data', label: 'Buy Data', sublabel: 'From ₦130', icon: Wifi, tone: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' },
  { id: 'airtime', label: 'Airtime', sublabel: 'Up to 3.5% off', icon: PhoneCall, tone: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' },
  { id: 'cable', label: 'Cable TV', sublabel: 'DStv · GOtv', icon: Tv, tone: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400' },
  { id: 'electricity', label: 'Electricity', sublabel: 'Prepaid Token', icon: Zap, tone: 'bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400' },
  { id: 'exam', label: 'Exam PINs', sublabel: 'WAEC · NECO', icon: GraduationCap, tone: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400' },
  { id: 'airtime_to_cash', label: 'Airtime2Cash', sublabel: 'Instant Payout', icon: ArrowLeftRight, tone: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400' },
  { id: 'bulk_sms', label: 'Bulk SMS', sublabel: '₦4 / page', icon: MessageSquare, tone: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
];

export function HomeDashboard({
  account,
  profile,
  wallet,
  transactions,
  onFundWallet,
  onLaunchService,
  onViewHistory,
  onSelectTransaction,
}: HomeDashboardProps) {
  const [hideBalance, setHideBalance] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);

  const copyAccount = async () => {
    try {
      await navigator.clipboard.writeText(profile.virtualAccountNumber);
      setCopiedBank(true);
      setTimeout(() => setCopiedBank(false), 1800);
    } catch {
      // ignore
    }
  };

  const recentTxs = transactions.slice(0, 5);
  const popularPlans = DATA_PLANS.filter((p) =>
    ['mtn-sme-1gb', 'mtn-sme-2gb', 'airtel-cg-1gb', 'glo-cg-1gb'].includes(p.id)
  );

  return (
    <div className="space-y-6">
      {/* Top Row: Wallet Focal Anchor + Virtual Account / Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Dominant Wallet Card */}
        <section className="lg:col-span-7 rounded-3xl bg-slate-900 dark:bg-gradient-to-br dark:from-slate-900 dark:to-emerald-950/70 text-white p-6 sm:p-7 flex flex-col justify-between border border-slate-800 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-300">
                Available Wallet Balance · {account.kycTier}
              </p>
              <div className="mt-2 flex items-center gap-3">
                <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight">
                  {hideBalance ? '₦ ••••••••' : formatNaira(wallet.balance)}
                </span>
                <button
                  type="button"
                  onClick={() => setHideBalance((prev) => !prev)}
                  aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onFundWallet}
              className="min-h-[46px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-2 shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Fund Wallet
            </button>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-slate-400 block">Referral Bonus</span>
              <span className="mt-1 block text-sm font-bold font-mono text-emerald-400 tabular-nums">
                {hideBalance ? '••••' : formatNaira(wallet.bonusBalance)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Total Funded</span>
              <span className="mt-1 block text-sm font-bold font-mono tabular-nums">
                {hideBalance ? '••••' : formatNaira(wallet.totalFunded)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Total Spent</span>
              <span className="mt-1 block text-sm font-bold font-mono tabular-nums">
                {hideBalance ? '••••' : formatNaira(wallet.totalSpent)}
              </span>
            </div>
          </div>
        </section>

        {/* Dedicated Automated Funding Account Card */}
        <section className="lg:col-span-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Automated Bank Funding
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">0% Transfer Fee</span>
            </div>
            <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
              {profile.virtualBankName}
            </h3>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 px-4 py-3">
              <span className="text-xl font-extrabold font-mono tracking-wider text-slate-900 dark:text-white tabular-nums">
                {profile.virtualAccountNumber}
              </span>
              <button
                type="button"
                onClick={copyAccount}
                className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedBank ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedBank ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              {profile.virtualAccountName}
            </p>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {profile.pinSet ? '4-Digit PIN active' : 'Set Transaction PIN recommended'}
            </span>
            <button
              type="button"
              onClick={onFundWallet}
              className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              Simulate Credit <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Quick Actions Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Quick Services</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">Automated 24/7 delivery</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {QUICK_SERVICES.map((svc) => {
            const Icon = svc.icon;
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => onLaunchService(svc.id)}
                className="min-h-[96px] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/50 hover:shadow-sm flex flex-col items-start justify-between text-left transition-all cursor-pointer"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${svc.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="mt-3">
                  <div className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">{svc.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{svc.sublabel}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Split: Recent Transactions + Popular SME Data Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Transactions</h2>
            <button
              type="button"
              onClick={onViewHistory}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              See All
            </button>
          </div>
          {recentTxs.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">No transactions yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Fund your wallet and purchase MTN SME data or airtime to see instant receipts.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTxs.map((tx) => {
                const isCredit =
                  tx.type === 'funding' || tx.type === 'referral_bonus' || tx.type === 'airtime_to_cash';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onSelectTransaction(tx)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <NetworkBadge provider={tx.provider} type={tx.type} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {tx.planName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate tabular-nums">
                          {tx.recipient}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-bold font-mono tabular-nums ${
                          isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatNaira(tx.netAmount)}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {tx.status}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Popular SME &amp; CG Rates</h2>
            <button
              type="button"
              onClick={() => onLaunchService('data')}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Buy Data
            </button>
          </div>
          <div className="space-y-2.5">
            {popularPlans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                onClick={() => onLaunchService('data')}
                className="w-full p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-emerald-500/50 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <NetworkBadge provider={plan.network} size="sm" />
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{plan.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {plan.category} · {plan.validity}
                    </div>
                  </div>
                </div>
                <span className="text-sm font-extrabold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatNaira(plan.price)}
                </span>
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-emerald-600" />
              Referral Code: <strong className="font-mono text-slate-900 dark:text-white">{account.referralCode}</strong>
            </span>
            <span>₦150 / invite</span>
          </div>
        </section>
      </div>
    </div>
  );
}
