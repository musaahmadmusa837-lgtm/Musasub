import React, { useEffect, useState } from 'react';
import { Delete, Fingerprint, Lock, ShieldCheck, X } from 'lucide-react';
import { hashPin, triggerBiometricCheck } from '../lib/security';
import { saveTransactionPin } from '../lib/firestoreService';

interface PinModalProps {
  open: boolean;
  uid: string;
  displayName: string;
  pinSet: boolean;
  storedPinHash: string;
  biometricEnabled: boolean;
  actionSummary: string;
  amountLabel?: string;
  onClose: () => void;
  onAuthorized: () => void;
}

export function PinModal({
  open,
  uid,
  displayName,
  pinSet,
  storedPinHash,
  biometricEnabled,
  actionSummary,
  amountLabel,
  onClose,
  onAuthorized,
}: PinModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [setupStage, setSetupStage] = useState<'create' | 'confirm'>('create');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPin('');
      setConfirmPin('');
      setSetupStage('create');
      setError('');
      setBusy(false);
    }
  }, [open]);

  if (!open) return null;

  const currentVal = pinSet ? pin : setupStage === 'create' ? pin : confirmPin;

  const handleDigit = async (digit: string) => {
    if (busy) return;
    setError('');
    if (pinSet) {
      if (pin.length >= 4) return;
      const next = pin + digit;
      setPin(next);
      if (next.length === 4) {
        setBusy(true);
        try {
          const candidateHash = await hashPin(next, uid);
          if (candidateHash === storedPinHash) {
            onAuthorized();
          } else {
            setError('Incorrect 4-digit Transaction PIN. Please try again.');
            setPin('');
          }
        } finally {
          setBusy(false);
        }
      }
      return;
    }

    // Creating a new PIN for first-time users
    if (setupStage === 'create') {
      if (pin.length >= 4) return;
      const next = pin + digit;
      setPin(next);
      if (next.length === 4) {
        setSetupStage('confirm');
      }
    } else {
      if (confirmPin.length >= 4) return;
      const next = confirmPin + digit;
      setConfirmPin(next);
      if (next.length === 4) {
        if (next !== pin) {
          setError('PINs did not match. Enter your new 4-digit PIN again.');
          setPin('');
          setConfirmPin('');
          setSetupStage('create');
          return;
        }
        setBusy(true);
        try {
          await saveTransactionPin(uid, next);
          onAuthorized();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to save Transaction PIN.');
          setConfirmPin('');
        } finally {
          setBusy(false);
        }
      }
    }
  };

  const handleBackspace = () => {
    if (busy) return;
    setError('');
    if (pinSet || setupStage === 'create') {
      setPin((prev) => prev.slice(0, -1));
    } else {
      setConfirmPin((prev) => prev.slice(0, -1));
    }
  };

  const handleBiometric = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await triggerBiometricCheck(uid, displayName);
      if (res.verified) {
        onAuthorized();
      } else {
        setError(res.reason || 'Biometric verification failed. Use your 4-digit PIN.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
        <div className="w-10 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              {pinSet ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {pinSet
                  ? 'Authorize Transaction'
                  : setupStage === 'create'
                    ? 'Create 4-Digit PIN'
                    : 'Confirm 4-Digit PIN'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{actionSummary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN authorization"
            className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {amountLabel && (
          <div className="mt-4 py-3 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">Amount to debit</span>
            <span className="text-base font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {amountLabel}
            </span>
          </div>
        )}

        {/* PIN Indicators */}
        <div className="mt-6 flex items-center justify-center gap-4">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < currentVal.length;
            return (
              <div
                key={idx}
                className={`w-12 h-12 rounded-xl border flex items-center justify-center text-lg font-bold transition-colors ${
                  filled
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-400'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <p className="mt-3 text-center text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
        )}

        {/* Keypad */}
        <div className="mt-6 grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(digit)}
              className="min-h-[52px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.97] text-lg font-bold text-slate-900 dark:text-white tabular-nums transition-all cursor-pointer"
            >
              {digit}
            </button>
          ))}
          {pinSet && biometricEnabled ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleBiometric}
              title="Verify with Fingerprint / Face ID"
              className="min-h-[52px] rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Fingerprint className="w-6 h-6" />
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="min-h-[52px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.97] text-lg font-bold text-slate-900 dark:text-white tabular-nums transition-all cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleBackspace}
            aria-label="Delete digit"
            className="min-h-[52px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
