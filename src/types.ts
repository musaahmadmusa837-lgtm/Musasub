import type { Timestamp } from 'firebase/firestore';

export type TransactionType =
  | 'data'
  | 'airtime'
  | 'cable'
  | 'electricity'
  | 'exam'
  | 'airtime_to_cash'
  | 'bulk_sms'
  | 'funding'
  | 'referral_bonus';

export type TransactionStatus = 'pending' | 'success' | 'failed';
export type KycTier = 'Tier 1' | 'Tier 2' | 'Tier 3';
export type KycStatus = 'Unverified' | 'Pending' | 'Verified';
export type KycDocType = 'None' | 'NIN' | 'BVN' | 'Drivers License';

export interface UserAccount {
  uid: string;
  displayName: string;
  referralCode: string;
  referredBy?: string;
  kycTier: KycTier;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  phone: string;
  fullName: string;
  pinHash: string;
  pinSet: boolean;
  biometricEnabled: boolean;
  kycStatus: KycStatus;
  kycDocType: KycDocType;
  kycLast4: string;
  virtualAccountNumber: string;
  virtualBankName: string;
  virtualAccountName: string;
  secondaryAccountNumber: string;
  secondaryBankName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WalletSummary {
  uid: string;
  balance: number;
  bonusBalance: number;
  totalFunded: number;
  totalSpent: number;
  currency: 'NGN';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  uid: string;
  type: TransactionType;
  category: string;
  provider: string;
  planName: string;
  recipient: string;
  customerName: string;
  amount: number;
  discount: number;
  netAmount: number;
  balanceBefore: number;
  balanceAfter: number;
  status: TransactionStatus;
  reference: string;
  tokenOrPin: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface NotificationItem {
  id: string;
  uid: string;
  title: string;
  message: string;
  category: 'transaction' | 'wallet' | 'security' | 'promo';
  read: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReferralRecord {
  id: string;
  uid: string;
  referredName: string;
  referredMaskedContact: string;
  commissionEarned: number;
  status: 'active' | 'pending';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
