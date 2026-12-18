import React from 'react';
import { Tv, Wallet, Wifi, Zap, GraduationCap, ArrowLeftRight, MessageSquare, PhoneCall } from 'lucide-react';

interface NetworkBadgeProps {
  provider: string;
  type?: string;
  size?: 'sm' | 'md';
}

export function NetworkBadge({ provider, type, size = 'md' }: NetworkBadgeProps) {
  const upper = provider.toUpperCase();
  const box = size === 'sm' ? 'w-9 h-9 text-[10px]' : 'w-11 h-11 text-xs';

  if (upper.includes('MTN')) {
    return (
      <div className={`${box} rounded-xl bg-amber-400 text-slate-950 font-extrabold flex items-center justify-center shrink-0 tracking-tight`}>
        MTN
      </div>
    );
  }
  if (upper.includes('AIRTEL')) {
    return (
      <div className={`${box} rounded-xl bg-rose-600 text-white font-extrabold flex items-center justify-center shrink-0 tracking-tight`}>
        AIR
      </div>
    );
  }
  if (upper.includes('GLO')) {
    return (
      <div className={`${box} rounded-xl bg-emerald-600 text-white font-extrabold flex items-center justify-center shrink-0 tracking-tight`}>
        GLO
      </div>
    );
  }
  if (upper.includes('9MOB')) {
    return (
      <div className={`${box} rounded-xl bg-lime-600 text-white font-extrabold flex items-center justify-center shrink-0 tracking-tight`}>
        9M
      </div>
    );
  }

  const iconClass = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  if (type === 'funding' || type === 'referral_bonus') {
    return (
      <div className={`${box} rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0`}>
        <Wallet className={iconClass} />
      </div>
    );
  }
  if (type === 'cable') {
    return (
      <div className={`${box} rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0`}>
        <Tv className={iconClass} />
      </div>
    );
  }
  if (type === 'electricity') {
    return (
      <div className={`${box} rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0`}>
        <Zap className={iconClass} />
      </div>
    );
  }
  if (type === 'exam') {
    return (
      <div className={`${box} rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0`}>
        <GraduationCap className={iconClass} />
      </div>
    );
  }
  if (type === 'airtime_to_cash') {
    return (
      <div className={`${box} rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0`}>
        <ArrowLeftRight className={iconClass} />
      </div>
    );
  }
  if (type === 'bulk_sms') {
    return (
      <div className={`${box} rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0`}>
        <MessageSquare className={iconClass} />
      </div>
    );
  }
  if (type === 'airtime') {
    return (
      <div className={`${box} rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0`}>
        <PhoneCall className={iconClass} />
      </div>
    );
  }
  return (
    <div className={`${box} rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0`}>
      <Wifi className={iconClass} />
    </div>
  );
}
