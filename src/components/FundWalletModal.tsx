import React, { useState } from 'react';
import { Building2, Check, CheckCircle2, Copy, CreditCard, Loader2, X } from 'lucide-react';
import { formatNaira } from '../data/catalog';
import { recordWalletFunding } from '../lib/firestoreService';
import type { TransactionRecord, UserPrivateProfile } from '../types';

interface FundWalletModalProps {
  open: boolean;
  uid: string;
  profile: UserPrivateProfile;
  onClose: () => void;
  onFunded: (tx: TransactionRecord) => void;
}

const PRESET_AMOUNTS = [1000, 2000, 5000, 10000, 25000];

export function FundWalletModal({ open, uid, profile, onClose, onFunded }: FundWalletModalProps) {
  const [tab, setTab] = useState<'transfer' | 'card'>('transfer');
  const [amount, setAmount] = useState('5000');
  const [gateway, setGateway] = useState<'paystack' | 'flutterwave'>('paystack');
  const [copiedAcct, setCopiedAcct] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const numericAmount = Number(amount) || 0;
  const gatewayFee = tab === 'card' ? Math.min(2000, Math.round(numericAmount * 0.015)) : 0;

  const copyAccount = async (acct: string) => {
    try {
      await navigator.clipboard.writeText(acct);
      setCopiedAcct(acct);
      setTimeout(() => setCopiedAcct(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleFund = async (method: 'bank_transfer' | 'paystack' | 'flutterwave') => {
    setError('');
    if (numericAmount < 100 || numericAmount > 5000000) {
      setError('Enter an amount between ₦100 and ₦5,000,000.');
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method,
          amount: numericAmount,
          email: profile.email || 'user@musasub.ng',
        }),
      });
      const json = (await resp.json()) as {
        error?: string;
        reference?: string;
        authorizationUrl?: string;
        mode?: string;
      };
      if (!resp.ok) {
        throw new Error(json.error || 'Payment initialization failed.');
      }

      if (json.authorizationUrl) {
        window.location.assign(json.authorizationUrl);
        return;
      }

      const providerLabel =
        method === 'bank_transfer'
          ? 'Monnify Virtual Account'
          : method === 'paystack'
            ? 'Paystack Card'
            : 'Flutterwave Card';

      const tx = await recordWalletFunding({
        uid,
        amount: numericAmount,
        provider: providerLabel,
        reference: json.reference || `PAY-${Date.now()}`,
        methodLabel:
          method === 'bank_transfer'
            ? `Automated Bank Transfer (${profile.virtualBankName})`
            : `${providerLabel} Instant Deposit`,
      });
      onFunded(tx);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to credit wallet.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="p-6">
          <div className="w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Fund NGN Wallet</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Automated instant credit via Nigerian bank transfer or card
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close fund wallet"
              className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Method Tabs */}
          <div className="mt-5 flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab('transfer');
                setError('');
              }}
              className={`flex-1 min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tab === 'transfer'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Building2 className="w-4 h-4" />
              Bank Transfer (0% Fee)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('card');
                setError('');
              }}
              className={`flex-1 min-h-[42px] rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tab === 'card'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              Card / USSD
            </button>
          </div>

          {tab === 'transfer' && (
            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/60 dark:bg-emerald-950/30 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    {profile.virtualBankName}
                  </span>
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                    Auto-credits in seconds
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="text-2xl font-extrabold font-mono tracking-wider text-slate-900 dark:text-white tabular-nums">
                    {profile.virtualAccountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyAccount(profile.virtualAccountNumber)}
                    className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedAcct === profile.virtualAccountNumber ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedAcct === profile.virtualAccountNumber ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  Account Name: <span className="font-semibold text-slate-900 dark:text-slate-200">{profile.virtualAccountName}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {profile.secondaryBankName}
                  </span>
                  <div className="text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {profile.secondaryAccountNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyAccount(profile.secondaryAccountNumber)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedAcct === profile.secondaryAccountNumber ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedAcct === profile.secondaryAccountNumber ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {tab === 'card' && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              {(['paystack', 'flutterwave'] as const).map((gw) => (
                <button
                  key={gw}
                  type="button"
                  onClick={() => setGateway(gw)}
                  className={`min-h-[52px] px-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    gateway === gw
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <div className="text-xs font-bold capitalize">{gw}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Visa · Mastercard · Verve</div>
                </button>
              ))}
            </div>
          )}

          {/* Amount Input & Instant Sandbox / Gateway Trigger */}
          <div className="mt-5 space-y-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {tab === 'transfer' ? 'Simulate Instant Transfer Deposit (NGN)' : 'Enter Deposit Amount (NGN)'}
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer ${
                    Number(amount) === preset
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  ₦{preset.toLocaleString('en-NG')}
                </button>
              ))}
            </div>
            <input
              type="number"
              min={100}
              max={5000000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Gateway Processing Fee</span>
              <span className="font-mono tabular-nums">{formatNaira(gatewayFee)}</span>
            </div>
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => handleFund(tab === 'transfer' ? 'bank_transfer' : gateway)}
            className="mt-5 w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing Deposit...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {tab === 'transfer'
                  ? `Confirm Bank Transfer (${formatNaira(numericAmount)})`
                  : `Pay ${formatNaira(numericAmount + gatewayFee)} via ${gateway === 'paystack' ? 'Paystack' : 'Flutterwave'}`}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
