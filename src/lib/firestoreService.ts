import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { hashPin } from './security';
import type {
  KycDocType,
  KycTier,
  NotificationItem,
  ReferralRecord,
  TransactionRecord,
  TransactionType,
  UserAccount,
  UserPrivateProfile,
  WalletSummary,
} from '../types';

function deterministicDigits(seed: string, length: number): string {
  let acc = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    acc ^= seed.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  let out = '';
  let cur = Math.abs(acc);
  while (out.length < length) {
    cur = Math.abs(Math.imul(cur + 1013904223, 1664525));
    out += String(cur % 10);
  }
  return out.slice(0, length);
}

function makeReferralCode(uid: string, name: string): string {
  const cleanName = name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'MUSA';
  const suffix = deterministicDigits(uid, 4);
  return `${cleanName}${suffix}`;
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureUserBootstrap(
  user: User,
  extra?: { fullName?: string; phone?: string; referredBy?: string }
): Promise<void> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  const walletRef = doc(db, 'users', uid, 'wallet', 'summary');

  try {
    const [userSnap, profileSnap, walletSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(profileRef),
      getDoc(walletRef),
    ]);

    const displayName = (extra?.fullName || user.displayName || user.email?.split('@')[0] || 'Musasub User').slice(0, 80);
    const batch = writeBatch(db);
    let hasWrites = false;

    if (!userSnap.exists()) {
      const accountPayload: Record<string, unknown> = {
        uid,
        displayName,
        referralCode: makeReferralCode(uid, displayName),
        kycTier: 'Tier 1' as KycTier,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (extra?.referredBy && extra.referredBy.trim().length > 0) {
        accountPayload.referredBy = extra.referredBy.trim().toUpperCase().slice(0, 20);
      }
      batch.set(userRef, accountPayload);
      hasWrites = true;
    }

    if (!profileSnap.exists()) {
      const acct1 = `99${deterministicDigits(uid + 'wema', 8)}`;
      const acct2 = `81${deterministicDigits(uid + 'monie', 8)}`;
      batch.set(profileRef, {
        uid,
        email: (user.email || '').slice(0, 120),
        phone: (extra?.phone || '').slice(0, 20),
        fullName: displayName.slice(0, 100),
        pinHash: '',
        pinSet: false,
        biometricEnabled: false,
        kycStatus: 'Unverified',
        kycDocType: 'None',
        kycLast4: '',
        virtualAccountNumber: acct1,
        virtualBankName: 'Wema Bank (Monnify)',
        virtualAccountName: `Musasub - ${displayName}`.slice(0, 100),
        secondaryAccountNumber: acct2,
        secondaryBankName: 'Moniepoint MFB',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (!walletSnap.exists()) {
      batch.set(walletRef, {
        uid,
        balance: 0,
        bonusBalance: 0,
        totalFunded: 0,
        totalSpent: 0,
        currency: 'NGN',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const welcomeNotifId = generateDocId('NTF');
      batch.set(doc(db, 'users', uid, 'notifications', welcomeNotifId), {
        id: welcomeNotifId,
        uid,
        title: 'Welcome to Musasub Data',
        message: 'Set your 4-digit Transaction PIN and fund your wallet via bank transfer to start vending.',
        category: 'security',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

function toMillis(ts?: Timestamp): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  return 0;
}

export function subscribeUserData(
  uid: string,
  callbacks: {
    onAccount: (account: UserAccount | null) => void;
    onProfile: (profile: UserPrivateProfile | null) => void;
    onWallet: (wallet: WalletSummary | null) => void;
    onTransactions: (txs: TransactionRecord[]) => void;
    onNotifications: (items: NotificationItem[]) => void;
    onReferrals: (items: ReferralRecord[]) => void;
  }
): () => void {
  const unsubAccount = onSnapshot(
    doc(db, 'users', uid),
    (snap) => callbacks.onAccount(snap.exists() ? (snap.data() as UserAccount) : null),
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
  );

  const unsubProfile = onSnapshot(
    doc(db, 'users', uid, 'private', 'profile'),
    (snap) => callbacks.onProfile(snap.exists() ? (snap.data() as UserPrivateProfile) : null),
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`)
  );

  const unsubWallet = onSnapshot(
    doc(db, 'users', uid, 'wallet', 'summary'),
    (snap) => callbacks.onWallet(snap.exists() ? (snap.data() as WalletSummary) : null),
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/wallet/summary`)
  );

  const txQuery = query(
    collection(db, 'users', uid, 'transactions'),
    where('uid', '==', uid),
    limit(100)
  );
  const unsubTx = onSnapshot(
    txQuery,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as TransactionRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callbacks.onTransactions(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`)
  );

  const notifQuery = query(
    collection(db, 'users', uid, 'notifications'),
    where('uid', '==', uid),
    limit(30)
  );
  const unsubNotif = onSnapshot(
    notifQuery,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as NotificationItem)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callbacks.onNotifications(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`)
  );

  const refQuery = query(
    collection(db, 'users', uid, 'referrals'),
    where('uid', '==', uid),
    limit(50)
  );
  const unsubRef = onSnapshot(
    refQuery,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ReferralRecord)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callbacks.onReferrals(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/referrals`)
  );

  return () => {
    unsubAccount();
    unsubProfile();
    unsubWallet();
    unsubTx();
    unsubNotif();
    unsubRef();
  };
}

export async function recordWalletFunding(params: {
  uid: string;
  amount: number;
  provider: string;
  reference: string;
  methodLabel: string;
}): Promise<TransactionRecord> {
  const { uid, amount, provider, reference, methodLabel } = params;
  const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
  const txId = generateDocId('TXF');
  const txRef = doc(db, 'users', uid, 'transactions', txId);
  const notifId = generateDocId('NTF');
  const notifRef = doc(db, 'users', uid, 'notifications', notifId);

  try {
    let createdTx!: TransactionRecord;
    await runTransaction(db, async (trx) => {
      const walletSnap = await trx.get(walletRef);
      if (!walletSnap.exists()) throw new Error('Wallet record not initialized.');
      const current = walletSnap.data() as WalletSummary;
      const newBalance = Number((current.balance + amount).toFixed(2));
      const newTotalFunded = Number((current.totalFunded + amount).toFixed(2));

      trx.update(walletRef, {
        balance: newBalance,
        totalFunded: newTotalFunded,
        updatedAt: serverTimestamp(),
      });

      const txPayload: Record<string, unknown> = {
        id: txId,
        uid,
        type: 'funding',
        category: 'Wallet Funding',
        provider: provider.slice(0, 60),
        planName: methodLabel.slice(0, 120),
        recipient: 'Musasub NGN Wallet',
        customerName: '',
        amount,
        discount: 0,
        netAmount: amount,
        balanceBefore: current.balance,
        balanceAfter: newBalance,
        status: 'success',
        reference: reference.slice(0, 80),
        tokenOrPin: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      trx.set(txRef, txPayload);
      trx.set(notifRef, {
        id: notifId,
        uid,
        title: 'Wallet Credited',
        message: `₦${amount.toLocaleString('en-NG')} added via ${provider}. Ref: ${reference}.`,
        category: 'wallet',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      createdTx = txPayload as unknown as TransactionRecord;
    });
    return createdTx;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wallet/summary`);
  }
}

export async function recordWalletPurchase(params: {
  uid: string;
  type: TransactionType;
  category: string;
  provider: string;
  planName: string;
  recipient: string;
  customerName?: string;
  amount: number;
  discount: number;
  netAmount: number;
  reference: string;
  tokenOrPin?: string;
}): Promise<TransactionRecord> {
  const {
    uid,
    type,
    category,
    provider,
    planName,
    recipient,
    customerName = '',
    amount,
    discount,
    netAmount,
    reference,
    tokenOrPin = '',
  } = params;

  const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
  const txId = generateDocId('TXP');
  const txRef = doc(db, 'users', uid, 'transactions', txId);
  const notifId = generateDocId('NTF');
  const notifRef = doc(db, 'users', uid, 'notifications', notifId);

  try {
    let createdTx!: TransactionRecord;
    await runTransaction(db, async (trx) => {
      const walletSnap = await trx.get(walletRef);
      if (!walletSnap.exists()) throw new Error('Wallet record not initialized.');
      const current = walletSnap.data() as WalletSummary;
      if (current.balance < netAmount) {
        throw new Error('Insufficient wallet balance. Please fund your wallet to continue.');
      }

      const newBalance = Number((current.balance - netAmount).toFixed(2));
      const newTotalSpent = Number((current.totalSpent + netAmount).toFixed(2));

      trx.update(walletRef, {
        balance: newBalance,
        totalSpent: newTotalSpent,
        updatedAt: serverTimestamp(),
      });

      const txPayload: Record<string, unknown> = {
        id: txId,
        uid,
        type,
        category: category.slice(0, 40),
        provider: provider.slice(0, 60),
        planName: planName.slice(0, 120),
        recipient: recipient.slice(0, 100),
        customerName: customerName.slice(0, 100),
        amount,
        discount,
        netAmount,
        balanceBefore: current.balance,
        balanceAfter: newBalance,
        status: 'success',
        reference: reference.slice(0, 80),
        tokenOrPin: tokenOrPin.slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      trx.set(txRef, txPayload);
      trx.set(notifRef, {
        id: notifId,
        uid,
        title: `${category} Successful`,
        message: `${planName} to ${recipient} completed. Ref: ${reference}.`,
        category: 'transaction',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      createdTx = txPayload as unknown as TransactionRecord;
    });
    return createdTx;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient wallet balance')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
  }
}

export async function recordAirtimeToCashCredit(params: {
  uid: string;
  provider: string;
  senderPhone: string;
  airtimeAmount: number;
  payoutAmount: number;
  reference: string;
}): Promise<TransactionRecord> {
  const { uid, provider, senderPhone, airtimeAmount, payoutAmount, reference } = params;
  const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
  const txId = generateDocId('TXC');
  const txRef = doc(db, 'users', uid, 'transactions', txId);

  try {
    let createdTx!: TransactionRecord;
    await runTransaction(db, async (trx) => {
      const walletSnap = await trx.get(walletRef);
      if (!walletSnap.exists()) throw new Error('Wallet record not found.');
      const current = walletSnap.data() as WalletSummary;
      const newBalance = Number((current.balance + payoutAmount).toFixed(2));
      const newTotalFunded = Number((current.totalFunded + payoutAmount).toFixed(2));

      trx.update(walletRef, {
        balance: newBalance,
        totalFunded: newTotalFunded,
        updatedAt: serverTimestamp(),
      });

      const txPayload: Record<string, unknown> = {
        id: txId,
        uid,
        type: 'airtime_to_cash',
        category: 'Airtime to Cash',
        provider: provider.slice(0, 60),
        planName: `${provider} ₦${airtimeAmount} Airtime Conversion`,
        recipient: senderPhone.slice(0, 100),
        customerName: '',
        amount: airtimeAmount,
        discount: airtimeAmount - payoutAmount,
        netAmount: payoutAmount,
        balanceBefore: current.balance,
        balanceAfter: newBalance,
        status: 'success',
        reference: reference.slice(0, 80),
        tokenOrPin: `Credited ₦${payoutAmount.toLocaleString('en-NG')}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      trx.set(txRef, txPayload);
      createdTx = txPayload as unknown as TransactionRecord;
    });
    return createdTx;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions/${txId}`);
  }
}

export async function updateProfileDetails(
  uid: string,
  fullName: string,
  phone: string
): Promise<void> {
  try {
    const cleanName = fullName.trim().slice(0, 80);
    const cleanPhone = phone.trim().slice(0, 20);
    await Promise.all([
      updateDoc(doc(db, 'users', uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      }),
      updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
        fullName: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/profile`);
  }
}

export async function saveTransactionPin(uid: string, pin: string): Promise<void> {
  try {
    const hashed = await hashPin(pin, uid);
    await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
      pinHash: hashed,
      pinSet: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/profile`);
  }
}

export async function setBiometricPreference(uid: string, enabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
      biometricEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/profile`);
  }
}

export async function submitKycUpgrade(
  uid: string,
  docType: KycDocType,
  idNumber: string
): Promise<void> {
  const cleanDigits = idNumber.replace(/\D/g, '');
  const last4 = cleanDigits.slice(-4).padStart(4, '0');
  const nextTier: KycTier = docType === 'BVN' ? 'Tier 3' : 'Tier 2';
  try {
    await Promise.all([
      updateDoc(doc(db, 'users', uid, 'private', 'profile'), {
        kycStatus: 'Verified',
        kycDocType: docType,
        kycLast4: last4,
        updatedAt: serverTimestamp(),
      }),
      updateDoc(doc(db, 'users', uid), {
        kycTier: nextTier,
        updatedAt: serverTimestamp(),
      }),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/profile`);
  }
}

export async function addReferralEntry(
  uid: string,
  referredName: string,
  referredMaskedContact: string
): Promise<void> {
  const refId = generateDocId('REF');
  const refDoc = doc(db, 'users', uid, 'referrals', refId);
  const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
  const bonusAmount = 150;
  try {
    await runTransaction(db, async (trx) => {
      const walletSnap = await trx.get(walletRef);
      if (!walletSnap.exists()) return;
      const current = walletSnap.data() as WalletSummary;
      trx.set(refDoc, {
        id: refId,
        uid,
        referredName: referredName.trim().slice(0, 80),
        referredMaskedContact: referredMaskedContact.trim().slice(0, 80),
        commissionEarned: bonusAmount,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      trx.update(walletRef, {
        balance: current.balance,
        bonusBalance: Number((current.bonusBalance + bonusAmount).toFixed(2)),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/referrals/${refId}`);
  }
}

export async function claimReferralBonusToWallet(uid: string): Promise<number> {
  const walletRef = doc(db, 'users', uid, 'wallet', 'summary');
  const txId = generateDocId('TXB');
  const txRef = doc(db, 'users', uid, 'transactions', txId);

  try {
    let claimed = 0;
    await runTransaction(db, async (trx) => {
      const snap = await trx.get(walletRef);
      if (!snap.exists()) return;
      const current = snap.data() as WalletSummary;
      if (current.bonusBalance <= 0) {
        throw new Error('No referral bonus available to transfer.');
      }
      claimed = current.bonusBalance;
      const newBal = Number((current.balance + claimed).toFixed(2));
      trx.update(walletRef, {
        balance: newBal,
        bonusBalance: 0,
        updatedAt: serverTimestamp(),
      });
      trx.set(txRef, {
        id: txId,
        uid,
        type: 'referral_bonus',
        category: 'Referral Bonus',
        provider: 'Musasub Rewards',
        planName: 'Commission Payout to Main Wallet',
        recipient: 'Musasub NGN Wallet',
        customerName: '',
        amount: claimed,
        discount: 0,
        netAmount: claimed,
        balanceBefore: current.balance,
        balanceAfter: newBal,
        status: 'success',
        reference: `BON-${Date.now().toString(36).toUpperCase()}`,
        tokenOrPin: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return claimed;
  } catch (error) {
    if (error instanceof Error && error.message.includes('No referral bonus')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wallet/summary`);
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(uid: string, items: NotificationItem[]): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 20);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread) {
      batch.update(doc(db, 'users', uid, 'notifications', item.id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/notifications`);
  }
}
