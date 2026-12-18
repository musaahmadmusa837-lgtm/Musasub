import React, { useState } from 'react';
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  Fingerprint,
  Gift,
  Headphones,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  Send,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { formatNaira } from '../data/catalog';
import { auth } from '../lib/firebase';
import {
  addReferralEntry,
  claimReferralBonusToWallet,
  saveTransactionPin,
  setBiometricPreference,
  submitKycUpgrade,
  updateProfileDetails,
} from '../lib/firestoreService';
import { triggerBiometricCheck } from '../lib/security';
import type {
  KycDocType,
  ReferralRecord,
  UserAccount,
  UserPrivateProfile,
  WalletSummary,
} from '../types';

interface AccountAndSupportViewProps {
  uid: string;
  account: UserAccount;
  profile: UserPrivateProfile;
  wallet: WalletSummary;
  referrals: ReferralRecord[];
}

export function AccountAndSupportView({
  uid,
  account,
  profile,
  wallet,
  referrals,
}: AccountAndSupportViewProps) {
  const [section, setSection] = useState<'profile' | 'referrals' | 'support'>('profile');
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [newPin, setNewPin] = useState('');
  const [kycDocType, setKycDocType] = useState<KycDocType>('NIN');
  const [kycNumber, setKycNumber] = useState('');

  // Referral invite simulation / recording
  const [inviteName, setInviteName] = useState('');
  const [inviteContact, setInviteContact] = useState('');
  const [copiedRef, setCopiedRef] = useState(false);

  // Live Support chat state
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<{ sender: 'agent' | 'user'; text: string; time: string }[]>([
    {
      sender: 'agent',
      text: 'Welcome to Musasub Data Support. Need help with a pending data order, bank transfer, or meter token?',
      time: 'Now',
    },
  ]);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const showToast = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage('');
    try {
      await updateProfileDetails(uid, fullName, phone);
      showToast('Profile details updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setErrorMessage('Transaction PIN must be exactly 4 digits.');
      return;
    }
    setSaving(true);
    setErrorMessage('');
    try {
      await saveTransactionPin(uid, newPin);
      setNewPin('');
      showToast('4-digit Transaction PIN saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save PIN.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleBiometric = async () => {
    setErrorMessage('');
    if (!profile.biometricEnabled) {
      const check = await triggerBiometricCheck(uid, profile.fullName);
      if (!check.verified) {
        setErrorMessage(check.reason || 'Biometric setup unavailable on this browser.');
        return;
      }
    }
    await setBiometricPreference(uid, !profile.biometricEnabled);
    showToast(!profile.biometricEnabled ? 'Biometric verification enabled.' : 'Biometric verification disabled.');
  };

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = kycNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      setErrorMessage('Enter a valid 11-digit NIN or BVN number.');
      return;
    }
    setSaving(true);
    setErrorMessage('');
    try {
      await submitKycUpgrade(uid, kycDocType, digits);
      setKycNumber('');
      showToast('KYC verification completed. Daily transaction limit upgraded.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to submit KYC.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyReferral = async () => {
    try {
      const link = `${window.location.origin}/?ref=${account.referralCode}`;
      await navigator.clipboard.writeText(link);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleClaimBonus = async () => {
    setErrorMessage('');
    try {
      const claimed = await claimReferralBonusToWallet(uid);
      showToast(`Moved ${formatNaira(claimed)} bonus to your main NGN wallet.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to claim bonus.');
    }
  };

  const handleAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteContact.trim()) return;
    setSaving(true);
    try {
      await addReferralEntry(uid, inviteName, inviteContact);
      setInviteName('');
      setInviteContact('');
      showToast('Referral recorded and ₦150 commission credited to Bonus Wallet.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record referral.');
    } finally {
      setSaving(false);
    }
  };

  const handleSupportChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    const nowLabel = new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' });
    setChatLog((prev) => [
      ...prev,
      { sender: 'user', text, time: nowLabel },
      {
        sender: 'agent',
        text: 'Ticket logged with Musasub Support Desk. For urgent transaction reversal, share your Reference ID via WhatsApp (+234 800 687 2782) for 2-minute resolution.',
        time: nowLabel,
      },
    ]);
    setChatInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Account, Security &amp; Support</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage KYC tier, 4-digit PIN, referral commissions, and live support
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-fit">
          {(
            [
              ['profile', 'Profile & KYC'],
              ['referrals', 'Referrals'],
              ['support', 'Support'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                section === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {section === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Profile Details */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <UserIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Personal Information</h3>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={profile.email}
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/30 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0803 123 4567"
                className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              Save Profile
            </button>
          </form>

          {/* Security: PIN & Biometrics */}
          <div className="lg:col-span-6 space-y-6">
            <form
              onSubmit={handleUpdatePin}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Transaction Security</h3>
                </div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {profile.pinSet ? 'PIN Active' : 'Not Set'}
                </span>
              </div>
              <div className="flex gap-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Enter new 4-digit PIN"
                  className="flex-1 min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono tracking-widest text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[46px] px-5 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {profile.pinSet ? 'Update PIN' : 'Set PIN'}
                </button>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Fingerprint className="w-5 h-5 text-slate-500" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Biometric Authorization</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Fingerprint / Face ID for checkout</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleToggleBiometric}
                  className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    profile.biometricEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {profile.biometricEnabled ? 'Enabled' : 'Enable'}
                </button>
              </div>
            </form>

            {/* KYC Verification */}
            <form
              onSubmit={handleKycSubmit}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <BadgeCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">KYC Tier Verification</h3>
                </div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {account.kycTier} · {profile.kycStatus}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current daily limit:{' '}
                <strong className="text-slate-900 dark:text-white font-mono">
                  {account.kycTier === 'Tier 3' ? '₦5,000,000' : account.kycTier === 'Tier 2' ? '₦500,000' : '₦50,000'}
                </strong>
                {profile.kycLast4 && ` · Verified ID ending ••••${profile.kycLast4}`}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={kycDocType}
                  onChange={(e) => setKycDocType(e.target.value as KycDocType)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="NIN">NIN (Tier 2)</option>
                  <option value="BVN">BVN (Tier 3)</option>
                </select>
                <input
                  type="text"
                  maxLength={11}
                  value={kycNumber}
                  onChange={(e) => setKycNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 11-digit ID"
                  className="sm:col-span-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[42px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  Verify Identity
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="min-h-[42px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {section === 'referrals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <Gift className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Earn ₦150 per Referral</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Share your Musasub Data code with friends and VTU resellers. Earn instant commission when they fund and transact.
            </p>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Your Referral Code</div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-white tracking-wider">
                  {account.referralCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyReferral}
                className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRef ? 'Copied Link' : 'Copy Link'}
              </button>
            </div>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-600 dark:text-slate-400">Claimable Referral Bonus</div>
                <div className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatNaira(wallet.bonusBalance)}
                </div>
              </div>
              <button
                type="button"
                disabled={wallet.bonusBalance <= 0}
                onClick={handleClaimBonus}
                className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Move to Wallet
              </button>
            </div>

            <form onSubmit={handleAddInvite} className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Invite &amp; Credit Demo Referral
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Friend Name"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  required
                  value={inviteContact}
                  onChange={(e) => setInviteContact(e.target.value)}
                  placeholder="0803***1234"
                  className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Send Invite (+₦150 Commission)
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Invited Network</h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {referrals.length} referral{referrals.length === 1 ? '' : 's'}
              </span>
            </div>
            {referrals.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No referrals yet. Share your link to start earning recurring commissions.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {referrals.map((ref) => (
                  <div key={ref.id} className="px-5 py-3.5 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{ref.referredName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {ref.referredMaskedContact} · {ref.status}
                      </div>
                    </div>
                    <div className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{formatNaira(ref.commissionEarned)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <Headphones className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Direct Support Channels</h3>
              </div>
              <a
                href="https://wa.me/2348006872782"
                target="_blank"
                rel="noreferrer"
                className="min-h-[52px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <MessageCircle className="w-5 h-5" />
                  WhatsApp Live Desk
                </span>
                <span className="text-xs text-emerald-100">~2 min reply</span>
              </a>
              <a
                href="tel:+2348006872782"
                className="min-h-[52px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Phone className="w-5 h-5 text-sky-600" />
                  Call Customer Care
                </span>
                <span className="text-xs font-mono text-slate-500">0800-MUSASUB</span>
              </a>
              <a
                href="mailto:support@musasub.ng"
                className="min-h-[52px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-between transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Mail className="w-5 h-5 text-amber-500" />
                  Email Dispute Desk
                </span>
                <span className="text-xs text-slate-500">support@musasub.ng</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-[420px]">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-white">Live Support Desk</span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">24/7 Nigeria Desk</span>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {chatLog.map((item, i) => (
                <div
                  key={i}
                  className={`flex ${item.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                      item.sender === 'user'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <p>{item.text}</p>
                    <span className="block text-[10px] opacity-70 mt-1">{item.time}</span>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleSupportChat} className="p-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Describe an order or wallet issue..."
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
